// Pure unit tests for Pakke B: weekend shader polish, poster-balanced weekday columns,
// calmer odometer physics, industry/Palantir foreground grounding, and clear guest-mode week copy.
// Run: node --test test/package-b.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import boardDa from '../js/i18n/board-da.js';
import boardEn from '../js/i18n/board-en.js';
import da from '../js/i18n/da.js';
import en from '../js/i18n/en.js';
import { PALETTES } from '../js/palettes.js';
import { hex } from '../js/math.js';
import { SLOTS, GLSL as GENERAL_GLSL } from '../js/themes/general.js';
import { page } from './fake-page.mjs';

const read = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

/* ---- 1. Unambiguous guest-mode week wording ---- */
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

/* ---- 2. style.css: flex .cols, typography hierarchy, tightened .odo mask, preserved server/TV rules ---- */
test('style.css switches .cols to flex space-between, tightens .odo mask, and preserves server and TV rules', () => {
  const css = read('style.css');
  const colsBlock = /\.cols\s*\{[^}]*\}/.exec(css)?.[0] || '';
  assert.match(colsBlock, /display:\s*flex;/);
  assert.match(colsBlock, /justify-content:\s*space-between;/);
  assert.match(colsBlock, /align-items:\s*flex-end;/);
  assert.doesNotMatch(colsBlock, /display:\s*grid;/);

  const nameBlock = /\.cols\s+\.col-name\s*\{[^}]*\}/.exec(css)?.[0] || '';
  assert.match(nameBlock, /opacity:\s*0\.86;/);
  assert.match(nameBlock, /letter-spacing:\s*0\.03em;/);

  const priceBlock = /\.cols\s+\.col-price\s*\{[^}]*\}/.exec(css)?.[0] || '';
  assert.match(priceBlock, /opacity:\s*0\.76;/);

  const odoBlock = /\.odo\s*\{[^}]*\}/.exec(css)?.[0] || '';
  assert.doesNotMatch(odoBlock, /mask-image/, 'static punctuation like commas must not be masked on .odo');
  const rollBlock = /\.odo\s+\.d\.roll\s*\{[^}]*\}/.exec(css)?.[0] || '';
  assert.match(rollBlock, /mask-image:\s*linear-gradient\(transparent 0%,\s*#000 12%,\s*#000 88%,\s*transparent 100%\)/);

  /* Recent server and TV rules stay intact */
  assert.match(css, /html\[data-server\]\s+main\s*\{[^}]*display:\s*none\s*!important;/);
  assert.match(css, /body\.tv\s+\.cols\s*\{[^}]*left:\s*96px;\s*right:\s*96px;/);
  assert.match(css, /#tvCard\s*\{[^}]*right:\s*96px;/);
});

/* ---- 3. odo.js: high damping without bounce + dynamic will-change ---- */
page({});
delete document.documentElement.dataset.server;
const { Odo } = await import('../js/odo.js');
const { safeLayout, columnLayout } = await import('../js/layers.js');

test('odo.js uses high damping (>= 0.94), settles smoothly without spring bounce, and preserves dynamic will-change', () => {
  const src = read('js/odo.js');
  const m = /2\s*\*\s*Math\.sqrt\(k\)\s*\*\s*(0\.\d+)/.exec(src);
  assert.ok(m, 'expected damping coefficient in odo.js');
  assert.ok(Number(m[1]) >= 0.94, `expected damping >= 0.94, got ${m[1]}`);

  let val = 0;
  const el = document.createElement('span');
  const odo = new Odo(el, () => val, (v) => String(v));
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

/* ---- 4. layers.js: weekend shader polish, label opacity, rim contrast, flex weekday cols, safeLayout intact ---- */
test('layers.js weekend shader adds vignette, grain, soft valley floor, amount dimming, and preserves safeLayout/columnLayout', () => {
  const src = read('js/layers.js');

  /* Photographic vignette + film grain matching sky.js */
  assert.match(src, /dot\(q,q\)\*1\.15/);
  assert.match(src, /h\(gl_FragCoord\.xy\*\.731\+fract\(floor\(uT\*12\.\)\*\.137\)\*91\.\)/);

  /* Soft valley-floor transition replaces hard i < 0 FOOT bar */
  assert.doesNotMatch(src, /if\(i<0\)/);
  assert.match(src, /mix\(uNear\*\.78,c,smoothstep\(/);

  /* Weekend monetary amount dimmed to ~0.80 and top-rim contrast protects labels near crest even when not thin */
  assert.match(src, /text-anchor="end"\s+font-weight="400"\s+opacity="\.8"/);
  assert.match(src, /smooth\(64,\s*24,\s*o\.y\s*-\s*o\.top\)/);

  /* Weekday bottom row uses flex .cols (no grid-template-columns, no zoom), with col-name/col-price hierarchy */
  assert.doesNotMatch(src, /grid-template-columns/);
  assert.doesNotMatch(src, /zoom\s*:/);
  assert.match(src, /class="col-name"/);
  assert.match(src, /class="row col-price"/);

  /* safeLayout(TV) and columnLayout preserved intact */
  assert.deepEqual(safeLayout(false), { side: 72, top: 50, clockTop: 52, bottom: 46, yearY: 1050 });
  assert.deepEqual(safeLayout(true), { side: 96, top: 56, clockTop: 58, bottom: 64, yearY: 1024 });
  assert.equal(columnLayout(4, false).margin, 72);
  assert.equal(columnLayout(4, true).margin, 96);
});

/* ---- 5. general.js & palantir.js: foreground hue integration, shoreline mist, silky relief map ---- */
test('general.js tone() tints land toward the sector hue while preserving luminance, and softens lake shoreline near uH', () => {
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

  /* Lake shoreline morning mist near uH */
  assert.match(GENERAL_GLSL.behind, /exp\(-abs\(uv\.y-uH\)\*48\.\)/);
});

test('palantir.js softens foreground relief sampling to lod 0.6 with gentler relief contrast', () => {
  const src = read('js/themes/palantir.js');
  assert.match(src, /palP\(uv\.x\*1920\.\+60\.,\$\{LAND\[0\]\}\.\+y\+1\.,\.6\)/);
  assert.match(src, /mix\(1\.,re\*1\.04,\.9\*down\)/);
});
