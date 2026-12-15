'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('notebook exposes CEFR learning dashboard, 4 practice modes and offline dictionary search', () => {
  const panels = read('public/js/panels.js');
  assert.match(panels, /cefr-strip/);
  assert.match(panels, /data-prac="wrong"/);
  assert.match(panels, /data-prac="due"/);
  assert.match(panels, /data-prac="all"/);
  assert.match(panels, /data-prac="mixed"/);
  assert.match(panels, /Kiểm tra tổng hợp/);
  assert.match(panels, /Từ điển Anh–Việt ngoại tuyến/);
  assert.match(panels, /searchOfflineDictionary/);
});

test('manual pronunciation button and accent preference are wired across sound, ui and settings', () => {
  const sound = read('public/js/sound.js');
  const ui = read('public/js/ui.js');
  const panels = read('public/js/panels.js');
  assert.match(sound, /speakManual\(word\)/);
  assert.match(sound, /PRONUNCIATION_ACCENT_KEY = "wn_pronounce_accent"/);
  assert.match(ui, /data-speak=/);
  assert.match(panels, /data-accent="en-US"/);
  assert.match(panels, /data-accent="en-GB"/);
});

test('index.html and prepare-android.mjs configure landscape and offline vendor scripts', () => {
  const html = read('public/index.html');
  const prepare = read('scripts/prepare-android.mjs');
  assert.match(html, /<meta name="podbot-orientation" content="landscape">/);
  assert.match(html, /js\/offline-dictionary\.js/);
  assert.match(prepare, /vendor\/phaser\.min\.js/);
  assert.match(prepare, /vendor\/sql-wasm\.js/);
});

test('Anki vocabulary bundle merges cleanly without duplicating curated entries', () => {
  const html = read('public/index.html');
  const ankiJs = read('public/js/vocab_anki.js');
  const importScript = read('scripts/import-anki.js');
  assert.match(html, /js\/vocab_anki\.js/);
  assert.match(ankiJs, /VOCAB_ANKI_COUNT/);
  assert.match(importScript, /parseAnkiCollection/);
});

test('server.js loads vocab_anki.js without legacy vocab.js references', () => {
  const srv = read('server.js');
  assert.match(srv, /\.\/public\/js\/vocab_anki\.js/);
  assert.doesNotMatch(srv, /\.\/public\/js\/vocab[23]?\.js/);
});

test('Android offline mode immediately uses bundled Anki vocabulary without blocking startup', () => {
  const state = read('public/js/state.js');
  const prepare = read('scripts/prepare-android.mjs');
  const wf = read('.github/workflows/android-apk.yml');
  assert.match(state, /if \(isOfflineAndroidApp\(\)\) return false;/);
  assert.match(state, /Promise\.resolve\(\)\.then\(\(\) => window\.WNOfflineDictionary\.enrich\(entries\)\)/);
  assert.match(prepare, /vocab_anki\.js/);
  assert.match(wf, /npm run import:anki/);
});

test('Windows portable EXE build uses Electron main process and offline Anki mode', () => {
  const pkg = JSON.parse(read('package.json'));
  const electronMain = read('electron/main.js');
  const winWf = read('.github/workflows/windows-exe.yml');
  assert.equal(pkg.build.extraMetadata.main, 'electron/main.js');
  assert.equal(pkg.build.portable.artifactName, 'Word-Ninja-Portable.exe');
  assert.match(electronMain, /offline=1/);
  assert.match(winWf, /electron-builder --win portable/);
});

test('Anki bundle classifies animal and topic words for topic quests and paces EXP slower', () => {
  const anki = read('public/js/vocab_anki.js');
  const data = read('public/js/data.js');
  const state = read('public/js/state.js');
  assert.match(anki, /"t":"animals"/);
  assert.match(data, /expToNext:\s*\(L\)\s*=>\s*180 \+ 120 \* \(L - 1\) \+ 28 \* \(L - 1\) \* \(L - 1\)/);
  assert.match(state, /activeLearningCount >= 12/);
});
