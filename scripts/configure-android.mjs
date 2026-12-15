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

import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends BridgeActivity implements TextToSpeech.OnInitListener {
    private final Object ttsLock = new Object();
    private TextToSpeech tts;
    private MediaPlayer activePlayer;
    private boolean ttsReady = false;
    private String activeLang = "";
    private float activeRate = 0f;
    private long utterSeq = 0;

    private String pendingText = null;
    private String pendingLang = "en-US";
    private float pendingRate = 1.05f;

    private String prepRequestKey = null;
    private String prepUtteranceId = null;
    private File prepTempFile = null;
    private String readyKey = null;
    private File readyFile = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        tts = new TextToSpeech(this, this);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new WordNinjaTtsBridge(), "WNAndroidTTS");
        }
    }

    private String cacheKey(String text, String lang) {
        String normLang = "en-GB".equalsIgnoreCase(lang) ? "en-GB" : "en-US";
        return normLang + "|" + (text == null ? "" : text.trim().toLowerCase(Locale.ROOT));
    }

    private void selectOfflineVoiceLocked(Locale locale) {
        if (tts == null) return;
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices == null || voices.isEmpty()) return;
            Voice best = null;
            int bestScore = Integer.MIN_VALUE;
            for (Voice v : voices) {
                if (v == null || v.getLocale() == null) continue;
                if (!locale.getLanguage().equalsIgnoreCase(v.getLocale().getLanguage())) continue;
                int score = 0;
                if (!v.isNetworkConnectionRequired()) score += 1000;
                if (locale.getCountry().equalsIgnoreCase(v.getLocale().getCountry())) score += 200;
                score -= Math.min(500, Math.max(0, v.getLatency()));
                if (score > bestScore) {
                    bestScore = score;
                    best = v;
                }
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

    private void releasePlayerLocked() {
        if (activePlayer != null) {
            try {
                if (activePlayer.isPlaying()) activePlayer.stop();
            } catch (Exception ignored) {}
            try {
                activePlayer.release();
            } catch (Exception ignored) {}
            activePlayer = null;
        }
    }

    private boolean playPreparedFileLocked(File file) {
        if (file == null || !file.exists() || file.length() < 64) return false;
        try {
            releasePlayerLocked();
            MediaPlayer mp = new MediaPlayer();
            mp.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            );
            mp.setDataSource(file.getAbsolutePath());
            mp.prepare();
            mp.setOnCompletionListener(player -> {
                synchronized (ttsLock) {
                    if (activePlayer == player) activePlayer = null;
                }
                try { player.release(); } catch (Exception ignored) {}
            });
            mp.setOnErrorListener((player, what, extra) -> {
                synchronized (ttsLock) {
                    if (activePlayer == player) activePlayer = null;
                }
                try { player.release(); } catch (Exception ignored) {}
                return true;
            });
            activePlayer = mp;
            mp.start();
            return true;
        } catch (Exception ignored) {
            releasePlayerLocked();
            return false;
        }
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS) {
            synchronized (ttsLock) {
                ttsReady = true;
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String utteranceId) {}
                    @Override public void onError(String utteranceId) {}
                    @Override public void onDone(String utteranceId) {
                        synchronized (ttsLock) {
                            if (utteranceId != null && utteranceId.equals(prepUtteranceId) && prepTempFile != null && prepTempFile.exists()) {
                                if (readyFile != null && !readyFile.equals(prepTempFile)) {
                                    try { readyFile.delete(); } catch (Exception ignored) {}
                                }
                                readyKey = prepRequestKey;
                                readyFile = prepTempFile;
                                prepTempFile = null;
                                prepUtteranceId = null;
                            }
                        }
                    }
                });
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

    private void prepareInternalLocked(String text, String lang, float rate) {
        if (tts == null || !ttsReady || text == null || text.trim().isEmpty()) return;
        String key = cacheKey(text, lang);
        if (key.equals(readyKey) && readyFile != null && readyFile.exists()) return;
        if (key.equals(prepRequestKey) && prepUtteranceId != null) return;
        ensureLangAndRateLocked(lang, rate);
        try {
            if (prepTempFile != null && prepTempFile.exists()) {
                try { prepTempFile.delete(); } catch (Exception ignored) {}
            }
            File outFile = new File(getCacheDir(), "wn_tts_" + (++utterSeq) + ".wav");
            String uttId = "wn_prep_" + utterSeq;
            prepRequestKey = key;
            prepUtteranceId = uttId;
            prepTempFile = outFile;
            tts.synthesizeToFile(text.trim(), null, outFile, uttId);
        } catch (Exception ignored) {}
    }

    private void speakInternalLocked(String text, String lang, float rate) {
        if (tts == null || !ttsReady || text == null || text.trim().isEmpty()) return;
        String key = cacheKey(text, lang);
        if (key.equals(readyKey) && playPreparedFileLocked(readyFile)) {
            return;
        }
        releasePlayerLocked();
        ensureLangAndRateLocked(lang, rate);
        tts.speak(text.trim(), TextToSpeech.QUEUE_FLUSH, null, "wn_word_" + (++utterSeq));
    }

    @Override
    public void onDestroy() {
        synchronized (ttsLock) {
            releasePlayerLocked();
            if (readyFile != null) { try { readyFile.delete(); } catch (Exception ignored) {} readyFile = null; }
            if (prepTempFile != null) { try { prepTempFile.delete(); } catch (Exception ignored) {} prepTempFile = null; }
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
        public void prepare(String text, String lang, float rate) {
            synchronized (ttsLock) {
                if (!ttsReady) return;
                prepareInternalLocked(text, lang, rate);
            }
        }

        @JavascriptInterface
        public void speak(String text, String lang, float rate) {
            synchronized (ttsLock) {
                if (!ttsReady) {
                    pendingText = text;
                    pendingLang = lang != null ? lang : "en-US";
                    pendingRate = rate > 0f ? rate : 1.05f;
                    return;
                }
                speakInternalLocked(text, lang, rate);
            }
        }

        @JavascriptInterface
        public void stop() {
            synchronized (ttsLock) {
                pendingText = null;
                releasePlayerLocked();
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
console.log('Configured MainActivity landscape orientation and low-latency pre-synthesized Android TextToSpeech.');
