// Word Ninja: sound. Files come from assets; the visitor's own switch decides.
(function () {
  const FILES = { slash: "sfx_slash", wrong: "sfx_wrong", stamp: "sfx_stamp", coin: "sfx_coin", levelup: "sfx_levelup", forge: "sfx_forge",
    fizzle: "sfx_fizzle", hurt: "sfx_hurt", tick: "sfx_tick", page: "sfx_pop", village: "music_village", battle: "music_battle" };
  const VOL = { slash: 0.7, wrong: 0.6, stamp: 0.7, coin: 0.55, levelup: 0.7, forge: 0.6, fizzle: 0.5, hurt: 0.6, tick: 0.25, page: 0.4 };
  let ctx = null, master = null, musicGain = null; const buf = {}; let musicSrc = null, musicName = null, wantMusic = null;
  const mb = () => window.mindblown;
  const SND = {
    on: true, ready: false,
    init() {
      const m = mb();
      if (m && m.sound) { this.on = !!m.sound.on; m.sound.onchange?.((v) => { this.on = !!v; this.apply(); }); }
      else { try { this.on = localStorage.getItem("wn_sound") !== "0"; } catch (e) {} }
    },
    unlock() {
      if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination); musicGain = ctx.createGain(); musicGain.gain.value = 0.32; musicGain.connect(master);
      this.apply();
      for (const k in FILES) {
        fetch("audio/" + FILES[k] + ".mp3").then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
          .then((a) => new Promise((res, rej) => { const p = ctx.decodeAudioData(a, res, rej); if (p && p.catch) p.catch(rej); }))
          .then((b) => { buf[k] = b; if (wantMusic === k) this.music(k, true); })
          .catch(() => {});
      }
      this.ready = true;
    },
    apply() { if (master) master.gain.value = this.on ? 1 : 0; },
    set(v) {
      this.on = !!v; const m = mb();
      if (m && m.sound && m.sound.set) m.sound.set(this.on); else { try { localStorage.setItem("wn_sound", this.on ? "1" : "0"); } catch (e) {} }
      this.apply();
    },
    play(k, vol, rate) {
      if (!ctx || !buf[k] || !this.on) return;
      const s = ctx.createBufferSource(); s.buffer = buf[k]; if (rate) s.playbackRate.value = rate;
      const g = ctx.createGain(); g.gain.value = (vol ?? 1) * (VOL[k] ?? 0.6); s.connect(g); g.connect(master); s.start();
    },
    music(k, force) {
      wantMusic = k;
      if (!ctx) return;
      if (musicName === k && !force) return;
      if (!buf[k]) return;
      const old = musicSrc;
      if (old) { try { old.g.gain.setTargetAtTime(0, ctx.currentTime, 0.4); old.s.stop(ctx.currentTime + 1.6); } catch (e) {} }
      const s = ctx.createBufferSource(); s.buffer = buf[k]; s.loop = true;
      const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, ctx.currentTime, 0.5); s.connect(g); g.connect(musicGain); s.start();
      musicSrc = { s, g }; musicName = k;
    },
  };
  window.SND = SND;

  // Optional English pronunciation after a confirmed correct answer. This setting is
  // independent from SND so players can keep music/SFX while muting word speech.
  const PRONUNCIATION_KEY = "wn_auto_pronounce";
  const PRONUNCIATION_ACCENT_KEY = "wn_pronounce_accent";
  const isAppRuntime = () => {
    try {
      if (window.WNAndroidTTS || window.Capacitor) return true;
      if (typeof navigator !== "undefined" && /Electron/i.test(navigator.userAgent || "")) return true;
    } catch (e) {}
    return false;
  };
  const WNPronunciation = {
    enabled: false,
    accent: "en-US",
    _speakTimer: null,
    _activeUtterance: null,
    init() {
      const defaultOn = isAppRuntime();
      try {
        const saved = localStorage.getItem(PRONUNCIATION_KEY);
        this.enabled = saved === null ? defaultOn : saved === "1";
      } catch (e) { this.enabled = defaultOn; }
      try {
        const savedAccent = localStorage.getItem(PRONUNCIATION_ACCENT_KEY);
        this.accent = savedAccent === "en-GB" ? "en-GB" : "en-US";
      } catch (e) { this.accent = "en-US"; }
      if ("speechSynthesis" in window && typeof window.speechSynthesis.getVoices === "function") {
        try { window.speechSynthesis.getVoices(); } catch (e) {}
      }
    },
    set(value) {
      this.enabled = !!value;
      try { localStorage.setItem(PRONUNCIATION_KEY, this.enabled ? "1" : "0"); } catch (e) {}
      if (!this.enabled) {
        if (this._speakTimer) { clearTimeout(this._speakTimer); this._speakTimer = null; }
        this._activeUtterance = null;
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        if (window.WNAndroidTTS && typeof window.WNAndroidTTS.stop === "function") {
          try { window.WNAndroidTTS.stop(); } catch (e) {}
        }
      }
      return this.enabled;
    },
    setAccent(accent) {
      this.accent = accent === "en-GB" ? "en-GB" : "en-US";
      try { localStorage.setItem(PRONUNCIATION_ACCENT_KEY, this.accent); } catch (e) {}
      return this.accent;
    },
    _utter(text) {
      if (!text || !/[a-z]/i.test(text)) return false;
      const lang = this.accent === "en-GB" ? "en-GB" : "en-US";
      if (window.WNAndroidTTS && typeof window.WNAndroidTTS.speak === "function") {
        try {
          window.WNAndroidTTS.speak(text, lang, 1.05);
          return true;
        } catch (e) {}
      }
      if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return false;
      try {
        const synth = window.speechSynthesis;
        if (this._speakTimer) { clearTimeout(this._speakTimer); this._speakTimer = null; }
        const needsCancel = !!(synth.speaking || synth.pending);
        if (needsCancel) synth.cancel();
        const runSpeak = () => {
          this._speakTimer = null;
          try {
            if (synth.paused) synth.resume();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = lang;
            utterance.rate = 0.88;
            utterance.pitch = 1;
            const voices = synth.getVoices();
            const exact = new RegExp("^" + lang + "$", "i");
            const voice = voices.find(v => exact.test(v.lang)) || voices.find(v => /^en(-|_)/i.test(v.lang));
            if (voice) utterance.voice = voice;
            // Hold reference until finished so Chromium/Electron does not GC the utterance early.
            this._activeUtterance = utterance;
            utterance.onend = () => { if (this._activeUtterance === utterance) this._activeUtterance = null; };
            utterance.onerror = () => { if (this._activeUtterance === utterance) this._activeUtterance = null; };
            synth.speak(utterance);
          } catch (e) {}
        };
        // Chromium/Electron drops consecutive utterances if speak() runs synchronously after cancel().
        if (needsCancel) this._speakTimer = setTimeout(runSpeak, 45);
        else runSpeak();
        return true;
      } catch (e) { return false; }
    },
    prepare(word) {
      const text = String(word || "").trim();
      if (!this.enabled || !text || !/[a-z]/i.test(text)) return false;
      const lang = this.accent === "en-GB" ? "en-GB" : "en-US";
      if (window.WNAndroidTTS && typeof window.WNAndroidTTS.prepare === "function") {
        try { window.WNAndroidTTS.prepare(text, lang, 1.05); return true; } catch (e) {}
      }
      return false;
    },
    speak(word) {
      const text = String(word || "").trim();
      if (!this.enabled) return false;
      // Avoid reading shuffled letter tiles or punctuation-only values.
      return this._utter(text);
    },
    speakManual(word) {
      const text = String(word || "").trim();
      return this._utter(text);
    }
  };
  WNPronunciation.init();
  window.WNPronunciation = WNPronunciation;
})();
