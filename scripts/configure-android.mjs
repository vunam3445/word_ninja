import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (!fs.existsSync(manifestPath)) {
  throw new Error('AndroidManifest.xml not found. Run npx cap add android first.');
}

let xml = fs.readFileSync(manifestPath, 'utf8');
const activity = /<activity\b(?=[^>]*android:name="[^"]*MainActivity")[^>]*>/s;
const match = xml.match(activity);
if (!match) throw new Error('Could not locate the Capacitor MainActivity declaration.');
let tag = match[0];
if (/android:screenOrientation=/.test(tag)) {
  tag = tag.replace(/android:screenOrientation="[^"]*"/, 'android:screenOrientation="landscape"');
} else {
  tag = tag.replace(/\s*\/?\s*>$/, ' android:screenOrientation="landscape">');
}
xml = xml.replace(match[0], tag);

if (!xml.includes('android.intent.action.TTS_SERVICE')) {
  const ttsQueries = [
    '    <queries>',
    '        <intent>',
    '            <action android:name="android.intent.action.TTS_SERVICE" />',
    '        </intent>',
    '    </queries>',
    '</manifest>'
  ].join('\n');
  xml = xml.replace('</manifest>', ttsQueries);
}
fs.writeFileSync(manifestPath, xml);

function findMainActivity(dir) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return full;
    }
  }
  return null;
}

const javaRoot = path.join(root, 'android', 'app', 'src', 'main', 'java');
const mainActivityPath = findMainActivity(javaRoot) || path.join(javaRoot, 'com', 'wordninja', 'game', 'MainActivity.java');
let pkg = 'com.wordninja.game';
if (fs.existsSync(mainActivityPath)) {
  const existing = fs.readFileSync(mainActivityPath, 'utf8');
  const pkgMatch = existing.match(/^\s*package\s+([a-zA-Z0-9_.]+)\s*;/m);
  if (pkgMatch) pkg = pkgMatch[1];
}

const mainActivityJava = `package ${pkg};

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends BridgeActivity implements TextToSpeech.OnInitListener {
    private final Object ttsLock = new Object();
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private String activeLang = "";
    private float activeRate = 0f;
    private long utterSeq = 0;
    private String pendingText = null;
    private String pendingLang = "en-US";
    private float pendingRate = 1.0f;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        tts = new TextToSpeech(this, this);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new WordNinjaTtsBridge(), "WNAndroidTTS");
        }
    }

    private void selectOfflineVoiceLocked(Locale locale) {
        if (tts == null) return;
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices == null || voices.isEmpty()) return;
            Voice best = null;
            for (Voice v : voices) {
                if (v == null || v.getLocale() == null) continue;
                if (!locale.getLanguage().equalsIgnoreCase(v.getLocale().getLanguage())) continue;
                boolean exactCountry = locale.getCountry().equalsIgnoreCase(v.getLocale().getCountry());
                boolean offline = !v.isNetworkConnectionRequired();
                if (offline && exactCountry) {
                    best = v;
                    break;
                }
                if (offline && best == null) best = v;
            }
            if (best != null) tts.setVoice(best);
        } catch (Exception ignored) {}
    }

    private void ensureLangAndRateLocked(String lang, float rate) {
        if (tts == null) return;
        String targetLang = "en-GB".equalsIgnoreCase(lang) ? "en-GB" : "en-US";
        if (!targetLang.equals(activeLang)) {
            Locale locale = "en-GB".equals(targetLang) ? Locale.UK : Locale.US;
            int res = tts.setLanguage(locale);
            if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts.setLanguage(Locale.ENGLISH);
            } else {
                selectOfflineVoiceLocked(locale);
            }
            activeLang = targetLang;
        }
        float targetRate = rate > 0f ? rate : 1.05f;
        if (Math.abs(targetRate - activeRate) > 0.01f) {
            tts.setSpeechRate(targetRate);
            activeRate = targetRate;
        }
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS) {
            synchronized (ttsLock) {
                ttsReady = true;
                ensureLangAndRateLocked(pendingLang, pendingRate);
                if (pendingText != null) {
                    String text = pendingText;
                    String lang = pendingLang;
                    float rate = pendingRate;
                    pendingText = null;
                    speakInternalLocked(text, lang, rate);
                } else {
                    try {
                        tts.playSilentUtterance(1, TextToSpeech.QUEUE_ADD, "wn_warmup");
                    } catch (Exception ignored) {}
                }
            }
        }
    }

    private void speakInternalLocked(String text, String lang, float rate) {
        if (tts == null || !ttsReady || text == null || text.trim().isEmpty()) return;
        ensureLangAndRateLocked(lang, rate);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "wn_word_" + (++utterSeq));
    }

    @Override
    public void onDestroy() {
        synchronized (ttsLock) {
            if (tts != null) {
                tts.stop();
                tts.shutdown();
                tts = null;
                ttsReady = false;
            }
        }
        super.onDestroy();
    }

    public class WordNinjaTtsBridge {
        @JavascriptInterface
        public void speak(String text, String lang, float rate) {
            synchronized (ttsLock) {
                if (!ttsReady) {
                    pendingText = text;
                    pendingLang = lang != null ? lang : "en-US";
                    pendingRate = rate > 0f ? rate : 1.0f;
                    return;
                }
                speakInternalLocked(text, lang, rate);
            }
        }

        @JavascriptInterface
        public void stop() {
            synchronized (ttsLock) {
                pendingText = null;
                if (tts != null) {
                    tts.stop();
                }
            }
        }
    }
}
`;

fs.mkdirSync(path.dirname(mainActivityPath), { recursive: true });
fs.writeFileSync(mainActivityPath, mainActivityJava);
console.log('Configured MainActivity landscape orientation and native Android TextToSpeech bridge.');
