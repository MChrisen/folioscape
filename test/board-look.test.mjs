// The look of the board: the words for last week, digits that settle without bouncing, and the colour of an industry's land.
import test from 'node:test';
import assert from 'node:assert/strict';
import boardDa from '../js/i18n/board-da.js';
import boardEn from '../js/i18n/board-en.js';
import da from '../js/i18n/da.js';
import en from '../js/i18n/en.js';
import { PALETTES } from '../js/palettes.js';
import { hex } from '../js/math.js';
import { SLOTS } from '../js/themes/general.js';
import { page } from './fake-page.mjs';

test('week.last wording is unambiguous in both Danish and English', () => {
  assert.equal(boardDa['week.last'], 'Forrige uge');
  assert.equal(boardEn['week.last'], 'Previous week');
  assert.equal(da['week.last'], 'Forrige uge');
  assert.equal(en['week.last'], 'Previous week');
  assert.notEqual(boardDa['week.last'], boardDa['week.sofar']);
  assert.notEqual(boardDa['week.last'], boardDa['week.done']);
  assert.notEqual(boardEn['week.last'], boardEn['week.sofar']);
  assert.notEqual(boardEn['week.last'], boardEn['week.done']);
});

page({});
delete document.documentElement.dataset.server;
const { Odo } = await import('../js/odo.js');

test('digits settle without bouncing, also after a dropped frame, and only moving ones get a layer of their own', () => {
  let val = 0;
  const el = document.createElement('span');
  const odo = new Odo(
    el,
    () => val,
    (v) => String(v),
  );
  assert.ok(!odo.ds[0].i.style.willChange);

  val = 5;
  odo.set(false);
  let maxP = 0;
  for (let i = 0; i < 400; i++) {
    odo.step(0.016, false);
    if (i === 0) assert.equal(odo.ds[0].i.style.willChange, 'transform');
    if (odo.ds[0].p > maxP) maxP = odo.ds[0].p;
  }
  assert.equal(odo.ds[0].p, 5);
  assert.equal(odo.ds[0].i.style.willChange, '');
  /* Near-critical damping (0.95) keeps any overshoot negligible (< 0.01 digits) */
  assert.ok(maxP < 5.01, `expected negligible overshoot, peaked at ${maxP}`);
  assert.equal(odo.settling(), false);
  /* Percentage reel transform avoids browser line-height drift across scaled screens */
  assert.match(odo.ds[0].i.style.transform, /translate3d\(0,-45\.4545%,0\)/);

  /* Large dt spikes (e.g. phone/TV frame drops) sub-step stably without oscillating or sticking */
  val = 9;
  odo.set(false);
  for (let i = 0; i < 60; i++) odo.step(0.08, true);
  assert.equal(odo.ds[0].p, 9);
  assert.equal(odo.settling(), false);
  assert.equal(odo.ds[0].i.style.willChange, '');
});

test('the day of an industry tints the land without making it lighter behind the numbers', () => {
  const lum = (rgb) => rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  const slot = SLOTS[0];
  const base = PALETTES.day;
  const baseLand = hex(base.land);

  for (const sector of ['chips', 'health', 'consumer']) {
    slot.take('TEST', sector);
    const toned = slot.tone(base);
    assert.ok(Array.isArray(toned.land), `${sector} land should be RGB array`);
    /* Shifted away from default base land toward the sector's hue family */
    const diff = toned.land.reduce((s, x, i) => s + Math.abs(x - baseLand[i]), 0);
    assert.ok(diff > 0.005, `${sector} land should shift visibly toward sector hue (diff=${diff})`);
    /* Luminance stays preserved so white bottom-row text remains readable */
    assert.ok(
      Math.abs(lum(toned.land) - lum(baseLand)) < 0.015,
      `${sector} land luminance changed too much: ${lum(toned.land)} vs ${lum(baseLand)}`,
    );
  }
});

test('the everyday grass is baked from the first frames on every day, not only when the day is up', async () => {
  const src = await import('node:fs').then((fs) => fs.readFileSync(new URL('../js/sky.js', import.meta.url), 'utf8'));
  assert.match(src, /plate\.update\(u\.sync\)/);
});
