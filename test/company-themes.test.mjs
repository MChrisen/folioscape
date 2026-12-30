// Structural and runtime checks for all custom company themes (palettes, plates, GLSL hooks, aliases, and 2D draw).
// Run: node --test test/company-themes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page } from './fake-page.mjs';

page({});

const { V, on } = await import('../js/man.js');
const IDS = ['spacex', 'tesla', 'palantir', 'anthropic', 'apple', 'nvidia', 'google', 'amazon'];
const themes = await Promise.all(IDS.map((id) => import(`../js/themes/${id}.js`).then((m) => m.default)));
const byId = Object.fromEntries(themes.map((t) => [t.id, t]));

const HEX = /^#[0-9a-f]{6}$/i;
const TIMES = ['night', 'morning', 'day', 'evening'];
const DAYS = [-4.5, 0, 5.5];

const isColor = (c) =>
  (typeof c === 'string' && HEX.test(c)) ||
  (Array.isArray(c) && c.length === 3 && c.every((n) => typeof n === 'number' && Number.isFinite(n)));

const fakeCtx = (bad, label) => {
  const check = (k, args) => {
    for (const v of args) {
      if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${label}: ${String(k)}(${args})`);
    }
  };
  return new Proxy(
    {},
    {
      get: (t, k) =>
        k in t
          ? t[k]
          : (...args) => {
              check(k, args);
              if (k === 'createLinearGradient' || k === 'createRadialGradient') {
                return { addColorStop: (...b) => check('addColorStop', b) };
              }
              if (k === 'createImageData') {
                const w = Math.max(1, args[0] | 0),
                  h = Math.max(1, args[1] | 0);
                return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
              }
              return undefined;
            },
      set: (t, k, v) => {
        check(k, [v]);
        t[k] = v;
        return true;
      },
    },
  );
};

test('every company theme has unique id, valid ticker, and is registered in themes/index.js', () => {
  const src = readFileSync(new URL('../js/themes/index.js', import.meta.url), 'utf8');
  assert.equal(new Set(themes.map((t) => t.id)).size, IDS.length);
  for (const t of themes) {
    assert.ok(t.id && typeof t.id === 'string');
    assert.ok(t.ticker && typeof t.ticker === 'string');
    assert.match(src, new RegExp(`\\b${t.id}\\b`), `${t.id} should be wired into js/themes/index.js`);
  }
});

test('Google theme matches both GOOGL and GOOG ticker classes', () => {
  const matchesTheme = (q, ticker) => !!q && (q.ticker === ticker || !!q.tickers?.includes(ticker));
  assert.equal(matchesTheme(byId.google, 'GOOGL'), true);
  assert.equal(matchesTheme(byId.google, 'GOOG'), true);
  assert.equal(matchesTheme(byId.google, 'AAPL'), false);
  assert.equal(matchesTheme(byId.apple, 'AAPL'), true);
  assert.equal(matchesTheme(byId.nvidia, 'NVDA'), true);
  assert.equal(matchesTheme(byId.amazon, 'AMZN'), true);
});

test('logo-pack bundles public-domain wordmarks for NVDA, GOOGL, GOOG, and AMZN alongside the original 4', async () => {
  const { LOGO_PACK } = await import('../js/logo-pack.js');
  for (const sym of ['SPCX', 'TSLA', 'PLTR', 'ANT', 'NVDA', 'GOOGL', 'GOOG', 'AMZN']) {
    assert.ok(LOGO_PACK[sym]?.svg, `expected bundled wordmark SVG for ${sym}`);
    assert.match(LOGO_PACK[sym].licence, /^(public domain|cc0)/i);
  }
});

test('portfolio validation accepts custom board labels (e.g. S&P500 for an index ETF) and rejects oversized labels', async () => {
  const { portfolioFault } = await import('../js/portfolio/validate.js');
  const { EMPTY, complete } = await import('../js/portfolio/store.js');
  const good = { ...EMPTY, labels: { IE00B5BMR087: 'S&P500' } };
  assert.equal(portfolioFault(good), null);
  assert.deepEqual(complete(good).labels, { IE00B5BMR087: 'S&P500' });
  assert.equal(portfolioFault({ ...EMPTY, labels: { IE00B5BMR087: 'x'.repeat(30) } }), 'labels');
  assert.equal(portfolioFault({ ...EMPTY, labels: { IE00B5BMR087: 123 } }), 'labels');
});

for (const q of themes) {
  test(`${q.id}: colours(t, d) returns valid hex palette for every time of day`, () => {
    for (const t of TIMES) {
      for (const d of DAYS) {
        const pal = q.colours(t, d);
        assert.ok(pal && typeof pal === 'object', `${q.id} colours(${t}, ${d}) missing`);
        assert.equal(Array.isArray(pal.sky) && pal.sky.length, 3, `${q.id}.sky must have 3 stops`);
        for (const c of pal.sky) assert.ok(isColor(c), `${q.id}.sky stop at (${t}, ${d}) invalid: ${c}`);
        for (const key of ['glow', 'land', 'far', 'mist']) {
          assert.ok(isColor(pal[key]), `${q.id}.${key} at (${t}, ${d}) invalid: ${pal[key]}`);
        }
        assert.ok(Number.isFinite(pal.g), `${q.id}.g must be finite`);
      }
    }
  });

  test(`${q.id}: GLSL hooks declare matching <id><Hook> functions`, () => {
    const Large = (s) => s[0].toUpperCase() + s.slice(1);
    for (const [hook, code] of Object.entries(q.glsl || {})) {
      if (!code || hook === 'head') continue;
      const fnName = `${q.id}${Large(hook)}`;
      assert.match(code, new RegExp(`\\b${fnName}\\s*\\(`), `${q.id}.glsl.${hook} must declare ${fnName}(...)`);
    }
  });

  test(`${q.id}: plate draws cleanly with finite coordinates`, () => {
    if (!q.plate?.draw) return;
    assert.ok(q.plate.w > 0 && q.plate.h > 0);
    const bad = [];
    const ctx = fakeCtx(bad, `${q.id}.plate`);
    q.plate.draw(ctx);
    assert.deepEqual(bad, []);
  });

  test(`${q.id}: 2D draw() runs cleanly in both earnings-day and +5% guest mode`, () => {
    const bad = [];
    const light = {
      hor: [0.8, 0.72, 0.65],
      top: [0.22, 0.34, 0.56],
      far: () => [0.4, 0.45, 0.5],
      distant: () => [0.4, 0.45, 0.5],
      land: [0.18, 0.24, 0.22],
      glow: [1, 0.86, 0.62],
      wind: 0.35,
    };
    for (const mode of [
      { a: 1, g: 0, label: 'earnings' },
      { a: 0, g: 1, label: 'guest' },
    ]) {
      const k = {
        T: 14.5,
        dt: 0.016,
        t: 'day',
        d: mode.g ? 5.4 : 2.1,
        a: mode.a,
        g: mode.g,
        x: 920,
        night: false,
        dry: true,
        after: false,
        sun: 1100,
        wind: 0.35,
        H: 594,
        groundY: (x) => 594 + Math.sin(x * 0.004) * 18,
        slope: () => 0.02,
        light,
        thing: (id, spec) => {
          if (spec?.draw) {
            const c = fakeCtx(bad, `${q.id}.${mode.label}.${id}`);
            on(c, () => spec.draw({ c, K: light, V, T: 14.5, t: 'day', d: k.d }));
          }
        },
        uniforms: () => {},
        act: null,
      };
      if (typeof q.draw === 'function') q.draw(k);
    }
    assert.deepEqual(bad, []);
  });
}
