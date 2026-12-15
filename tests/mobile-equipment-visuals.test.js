'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

test('Android world controls use an analog pointer-captured joystick and clear it on release/blur', () => {
  const html = read('public/index.html');
  const main = read('public/js/main.js');
  const world = read('public/js/world.js');
  const css = read('public/css/style.css');
  assert.match(html, /id="moveStick"/);
  assert.match(html, /id="moveStickKnob"/);
  assert.match(main, /setPointerCapture\(e\.pointerId\)/);
  assert.match(main, /G\.touch\.left = axis < -\.2/);
  assert.match(main, /G\.touch\.right = axis > \.2/);
  assert.match(main, /pointercancel/);
  assert.match(world, /G\.resetMoveStick\(\)/);
  assert.match(css, /\.move-stick-knob/);
});

test('equipped armor, hat, mask, necklace, gloves and boots are part of the generated character look', () => {
  const main = read('public/js/main.js');
  const art = read('public/js/art.js');
  const ui = read('public/js/ui.js');
  for (const slot of ['hat', 'mask', 'necklace', 'armor', 'gloves', 'boots']) {
    assert.match(main, new RegExp('"' + slot + '"'));
    assert.match(art, new RegExp('gear\.' + slot));
    assert.match(ui, new RegExp('"' + slot + '"'));
  }
  assert.match(main, /S\.on\("change"/);
  assert.match(main, /equipment: equippedLook\(\)/);
  assert.match(art, /equipment: look\.equipment/);
});


test('battle HUD exposes live learning progress, accuracy and combo feedback', () => {
  const html = read('public/index.html');
  const ui = read('public/js/ui.js');
  const css = read('public/css/style.css');
  for (const id of ['bCombatStats', 'bCombo', 'bAccuracy', 'bProgress']) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(ui, /B\.answered/);
  assert.match(ui, /B\.correctN/);
  assert.match(ui, /Math\.round\(correct \/ answered \* 100\)/);
  assert.match(ui, /Chuỗi \$\{Number\(B\.combo/);
  assert.match(css, /\.b-combat-stats/);
});
