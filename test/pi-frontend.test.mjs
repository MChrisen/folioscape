// Pure unit tests for the board on a Raspberry Pi: adaptive scale / ?bench math, dynamic plate slots,
// memory.js prior-day holdings, layers.js readability, winter antics, odo will-change, world disposal, and SSE/WebGL resilience.
// Run: node --test test/pi-frontend.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Market } from '../js/portfolio/prices.js';
import { calculate } from '../js/portfolio/engine.js';
import { trade } from './helpers.mjs';
import * as M from '../js/memory.js';
import { weekResult } from '../js/week.js';
import { SCALE_STEPS, frameStats, createScaler, setup as setupScreen } from '../js/screen.js';
import { page, asked } from './fake-page.mjs';

const readJs = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

/* ---- 1. Adaptive resolution & ?bench frame stats ---- */
test('frameStats computes rolling p50, p95, avg, fps and ignores invalid deltas', () => {
  assert.deepEqual(frameStats([]), { count: 0, p50: 0, p95: 0, avg: 0, fps: 0 });
  assert.deepEqual(frameStats([0, -5, NaN, Infinity]), { count: 0, p50: 0, p95: 0, avg: 0, fps: 0 });
  const steady60 = Array(60).fill(1000 / 60);
  const s60 = frameStats(steady60);
  assert.equal(s60.count, 60);
  assert.equal(s60.p50, 16.7);
  assert.equal(s60.p95, 16.7);
  assert.equal(s60.fps, 60);

  /* alternating every-other-frame heavy render (50ms render, 16.7ms idle): p95 detects the 50ms stall */
  const alt = Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? 50 : 16.7));
  const sa = frameStats(alt);
  assert.equal(sa.p95, 50);
  assert.ok(sa.p95 > 38);
});

test('SCALE_STEPS produce exact even 16:9 canvas dimensions down to 0.7', () => {
  assert.equal(SCALE_STEPS[0], 1);
  assert.equal(SCALE_STEPS.at(-1), 0.7);
  for (const s of SCALE_STEPS) {
    const w = 1920 * s,
      h = 1080 * s;
    assert.equal(w, Math.round(w));
    assert.equal(h, Math.round(h));
    assert.equal(w % 2, 0);
    assert.equal(h % 2, 0);
  }
});

test('createScaler steps down only after sustained >38ms p95 for 10s and steps up after <22ms for 30s', () => {
  const sc = createScaler();
  assert.equal(sc.scale, 1);

  /* feed slow 45ms frames with adaptive=false (?bench mode): never scales down */
  let t = 0;
  for (let i = 0; i < 400; i++) {
    t += 45;
    const r = sc.push(45, t, false);
    assert.equal(r.scaleChanged, false);
  }
  assert.equal(sc.scale, 1);
  sc.reset();

  /* brief 5s spike (>38ms) with adaptive=true: must NOT step down yet */
  t = 0;
  for (let i = 0; i < 120; i++) {
    t += 42;
    assert.equal(sc.push(42, t, true).scaleChanged, false);
  }
  assert.equal(sc.scale, 1);

  /* recover to 33ms (30Hz deadband: between 22 and 38ms) -> resets down timer */
  for (let i = 0; i < 120; i++) {
    t += 33;
    assert.equal(sc.push(33, t, true).scaleChanged, false);
  }
  assert.equal(sc.scale, 1);

  /* sustained >38ms for >10s -> steps down 1.0 -> 0.85 -> 0.75 -> 0.7, never below 0.7 */
  const seen = [sc.scale];
  for (let i = 0; i < 1200; i++) {
    t += 45;
    const r = sc.push(45, t, true);
    if (r.scaleChanged) seen.push(r.scale);
  }
  assert.deepEqual(seen, [1, 0.85, 0.75, 0.7]);
  assert.equal(sc.scale, 0.7);

  /* 30Hz (33ms) stays steady at 0.7 without oscillating back up */
  for (let i = 0; i < 1200; i++) {
    t += 33;
    assert.equal(sc.push(33, t, true).scaleChanged, false);
  }
  assert.equal(sc.scale, 0.7);

  /* fast 16.7ms for only 20s -> must NOT step up yet (needs 30s) */
  for (let i = 0; i < 1200; i++) {
    t += 16.7;
    assert.equal(sc.push(16.7, t, true).scaleChanged, false);
  }
  assert.equal(sc.scale, 0.7);

  /* continue fast 16.7ms -> steps back up cautiously 0.7 -> 0.75 -> 0.85 -> 1.0 */
  const up = [sc.scale];
  for (let i = 0; i < 7000; i++) {
    t += 16.7;
    const r = sc.push(16.7, t, true);
    if (r.scaleChanged) up.push(r.scale);
  }
  assert.deepEqual(up, [0.7, 0.75, 0.85, 1]);
  assert.equal(sc.scale, 1);
});

test('a scale that did not hold is left alone for hours, so the picture does not go up and down all day', () => {
  const sc = createScaler();
  let t = 0,
    changes = 0;
  /* full size is too slow, one step down is fast */
  while (t < 36e5) {
    const d = sc.scale === 1 ? 50 : 17;
    t += d;
    if (sc.push(d, t, true).scaleChanged) changes++;
  }
  assert.equal(sc.scale, 0.85);
  assert.equal(changes, 3, 'down, one try up again, and down for good');
});

test('createScaler.reset clears accumulated spike history while keeping current scale', () => {
  const sc = createScaler();
  let t = 0;
  /* push 8 seconds of slow frames (not yet 10s) */
  for (let i = 0; i < 190; i++) {
    t += 45;
    sc.push(45, t, true);
  }
  assert.equal(sc.scale, 1);
  sc.reset();
  /* after reset, 4 more seconds of slow frames should not sum with prior 8s */
  for (let i = 0; i < 90; i++) {
    t += 45;
    assert.equal(sc.push(45, t, true).scaleChanged, false);
  }
  assert.equal(sc.scale, 1);
});

/* ---- 2. memory.js prior-day holding behavior ---- */
const dateOfDayIdx = (i) => {
  const weeks = Math.floor(i / 5),
    dow = i % 5;
  return new Date(Date.UTC(2020, 7, 3) + (weeks * 7 + dow) * 864e5).toISOString().slice(0, 10);
};
const daily = (v, f, n = 1671) => {
  const c = Array.from({ length: n }, (_, i) => f(i)),
    k = [],
    days = Array.from({ length: 130 }, (_, j) => dateOfDayIdx(n - 130 + j));
  c.forEach((x, i) => (k[Math.floor(i / 5)] = x));
  return {
    v,
    from: 0,
    k,
    s: [],
    last: c.at(-1),
    previous: c.at(-2),
    date: days.at(-1),
    d: c.slice(-130),
    days,
    spread: 2,
    daily: { from: 0, c },
  };
};
const dayIdx = (d) => {
  const n = Math.floor((Date.parse(d) - Date.UTC(2020, 7, 3)) / 864e5);
  return Math.floor(n / 7) * 5 + Math.min(4, n % 7);
};
const world = (stocks) => {
  const m = new Market({
    stocks: { 'USDDKK=X': daily('DKK', () => 7), ...stocks },
  });
  m.base = 'DKK';
  return m;
};
const buy = (sym, date, quantity = 10, o = {}) =>
    trade({ isin: 'SYM:' + sym, sym, name: sym, date, quantity, price: 100, ...o }),
  sell = (sym, date, quantity = 10) => buy(sym, date, quantity, { kind: 'sell' });

test('memory.history uses prior-day holdings: intraday buy does not distort level, intraday sell still counts', () => {
  const startDay = '2026-12-11',
    jumpDay = '2026-12-16',
    nextDay = '2026-12-17',
    sellDay = '2026-12-18';
  const m = world({
    A: daily('USD', (i) => (i < dayIdx(sellDay) ? 100 : 70)),
    B: daily('USD', (i) => (i < dayIdx(jumpDay) ? 100 : i < dayIdx(nextDay) ? 120 : 132)),
  });
  const res = calculate({
    files: [],
    manual: [buy('A', startDay, 10), buy('B', jumpDay, 100), sell('A', sellDay, 10)],
    market: m,
  });
  const stocks = [...res.now, ...res.earlier];
  const { points } = M.history({ stocks, weeks: m.weeks(startDay), market: m, today: '2026-12-21' });
  const byDate = new Map(points.map((p) => [p.date, p]));

  /* On jumpDay: B surged +20%, but was bought THAT day, while A was flat -> portfolio return MUST be 0% */
  assert.ok(Math.abs(byDate.get(jumpDay).pct) < 1e-9, `expected 0%, got ${byDate.get(jumpDay).pct}`);
  assert.ok(Math.abs(byDate.get(jumpDay).level - 1) < 1e-9);

  /* On nextDay: B (100 shares @ 120 -> 132, +10%) + A (10 shares @ 100 -> 100): (13200+1000)/(12000+1000) - 1 */
  const expectedNext = ((100 * 132 + 10 * 100) / (100 * 120 + 10 * 100) - 1) * 100;
  assert.ok(Math.abs(byDate.get(nextDay).pct - expectedNext) < 1e-9);

  /* On sellDay: A dropped -30% and was sold THAT day -> prior-day shares of A still count on sellDay */
  const expectedSell = ((100 * 132 + 10 * 70) / (100 * 132 + 10 * 100) - 1) * 100;
  assert.ok(Math.abs(byDate.get(sellDay).pct - expectedSell) < 1e-9);

  /* Aligns with week.js over the same week (Mon 2026-12-14 .. Fri 2026-12-18, checked on Sat 2026-12-19) */
  const wk = weekResult(res, m, '2026-12-19');
  assert.ok(wk, 'weekResult should be available for the recent week');
  const histPct = (byDate.get(sellDay).level / byDate.get(startDay).level - 1) * 100;
  assert.ok(Math.abs(wk.pct - histPct) < 1e-6, `week.js=${wk.pct} vs memory.js=${histPct}`);
});

test('memory.milestones does not falsely celebrate when a large buy on a slightly up day crosses 1M', () => {
  /* 1000 shares @ 700 = 700k. On 2024-06-03 price rises +4% to 728 (only +28k gain -> 728k),
     and user deposits 420 more shares (+305.76k -> 1,033,760). Must NOT celebrate 1M milestone. */
  const m = world({
    A: daily('USD', (i) => (i < dayIdx('2024-06-03') ? 100 : 104)),
  });
  const res = calculate({
    files: [],
    manual: [buy('A', '2024-01-02', 1000), buy('A', '2024-06-03', 420)],
    market: m,
  });
  const h = M.history({
    stocks: [...res.now, ...res.earlier],
    weeks: m.weeks('2024-01-02'),
    market: m,
    today: '2024-07-01',
  });
  assert.deepEqual(M.milestones(h.points, 'DKK'), []);
});

/* ---- 3. DOM / Page-backed tests: layers.js, themes/index.js, winter antics, odo.js, world.js, server-events.js ---- */
page({});
delete document.documentElement.dataset.server;
const { columnLayout } = await import('../js/layers.js');
const { SLOTS, assignPlateSlots, rewritePlate, ensureCompiled } = await import('../js/themes/index.js');
const { festive } = await import('../js/season.js');
const { SEQUENCES } = await import('../js/sequences.js');
const { Odo } = await import('../js/odo.js');
const worldMod = await import('../js/world.js');

test('layers.js has no zoom:.8 and keeps legible font sizes within 1920px for 1..9 columns', () => {
  const src = readJs('js/layers.js');
  assert.doesNotMatch(src, /zoom\s*:/, 'zoom CSS must not be used in layers.js');
  for (let cols = 1; cols <= 9; cols++) {
    const l = columnLayout(cols);
    assert.ok(l.name >= 26, `cols=${cols} name=${l.name}`);
    assert.ok(l.pct >= 34, `cols=${cols} pct=${l.pct}`);
    assert.ok(l.price >= 26, `cols=${cols} price=${l.price}`);
    if (cols <= 8) {
      assert.ok(l.name >= 28, `cols=${cols} name=${l.name}`);
      assert.ok(l.pct >= 38, `cols=${cols} pct=${l.pct}`);
      assert.ok(l.price >= 28, `cols=${cols} price=${l.price}`);
    }
    const used = l.cols * l.colW + (l.cols - 1) * l.gap + 2 * l.margin;
    assert.ok(used <= 1920.001, `cols=${cols} overflows 1920px: ${used}`);
  }
});

test('themes/index.js frees unit 13, supports unlimited themes via dynamic slots, and rewrites all uPlate calls cleanly', () => {
  assert.ok(SLOTS.length <= 3);
  assert.ok(!SLOTS.includes(13), 'unit 13 must stay free below the 16-unit WebGL2 cap');
  /* a theme is only new once: the shaders are not built again for something already in them */
  assert.equal(typeof ensureCompiled([0, -1]), 'boolean');
  assert.equal(ensureCompiled([0, -1]), false);

  /* simulate 6 company themes sharing 3 slots across 2->3 crossfade and eviction */
  const owners = [-1, -1, -1],
    slots = new Int32Array(6).fill(-1);
  /* inactive -> nothing bound */
  assert.deepEqual(assignPlateSlots([0, 0, 0, 0, 0, 0], owners, slots), []);
  assert.deepEqual([...slots], [-1, -1, -1, -1, -1, -1]);

  /* theme 0 (earnings, prio 3) + visitor 4 (prio 1) + incoming visitor 5 (prio 0.5) */
  const first = assignPlateSlots([3, 0, 0, 0, 1, 0.5], owners, slots);
  assert.equal(first.length, 3);
  assert.equal(new Set([slots[0], slots[4], slots[5]]).size, 3);
  assert.ok(slots[0] >= 0 && slots[4] >= 0 && slots[5] >= 0);

  /* steady frame: no redundant rebinds */
  assert.deepEqual(assignPlateSlots([3, 0, 0, 0, 1, 0.8], owners, slots), []);

  /* visitor 4 fades out, theme 2 enters -> reuses freed slot cleanly */
  const freedSlot = slots[4];
  const next = assignPlateSlots([3, 0, 0.7, 0, 0, 0.8], owners, slots);
  assert.deepEqual(next, [[freedSlot, 2]]);
  assert.equal(slots[4], -1);
  assert.equal(slots[2], freedSlot);

  /* 4th theme enters at higher priority -> evicts lowest-priority owner */
  const evicted = assignPlateSlots([3, 2.5, 0.7, 0, 0, 0.8], owners, slots);
  assert.equal(evicted.length, 1);
  assert.equal(evicted[0][1], 1);
  assert.equal(slots[2], -1);
  assert.ok(slots[1] >= 0);

  /* every real theme shader rewrites all uPlate occurrences without dynamic sampler array indexing */
  for (const name of ['spacex', 'tesla', 'palantir', 'anthropic']) {
    const src = readJs(`js/themes/${name}.js`);
    const out = rewritePlate(src, 2);
    assert.doesNotMatch(out, /\buPlate\b/, `${name}.js still contains raw uPlate`);
    assert.match(out, /samplePlateLod\(uPlateSlot\[2\],/);
  }
});

test('main.js winter antics fix keeps night and regular antics active in January/February snow', () => {
  const jan = festive('2026-01-22');
  assert.equal(jan.snow, true);
  assert.equal(jan.december, false);
  assert.equal(jan.christmas, false);

  const dec = festive('2026-12-10');
  assert.equal(dec.december, true);
  assert.equal(dec.christmas, false);

  const xmas = festive('2026-12-24');
  assert.equal(xmas.december, true);
  assert.equal(xmas.christmas, true);

  const mainSrc = readJs('js/main.js');
  assert.doesNotMatch(mainSrc, /christmas:\s*HT\.snow\s*\|\|\s*HT\.december/);
  assert.match(mainSrc, /christmas:\s*HT\.christmas\s*\|\|\s*HT\.december/);

  /* verify both night antics and regular daytime antics are allowed in January snow */
  const byId = Object.fromEntries(SEQUENCES.map((q) => [q.id, q]));
  const janNight = {
    theme: '',
    special: '',
    night: true,
    dry: true,
    d: 0.5,
    t: 'night',
    x: 800,
    christmas: false,
    december: false,
    snow: true,
  };
  assert.equal(byId.stargazing.can(janNight), true);
  assert.equal(byId.fireflies.can(janNight), true);
  assert.equal(byId.stargazing.can({ ...janNight, christmas: true }), false);

  const janDay = {
    theme: '',
    special: '',
    night: false,
    dry: true,
    d: 0.8,
    t: 'day',
    x: 900,
    christmas: false,
    december: false,
    snow: true,
  };
  assert.equal(byId.swing.can(janDay), true);
  assert.equal(byId.theHat.can(janDay), true);
  assert.equal(byId.dance.can(janDay), true);
  assert.equal(byId.paperPlane.can(janDay), true);
  assert.equal(byId.swim.can({ ...janDay, d: -0.9 }), true);
  assert.equal(byId.fisher.can({ ...janDay, d: -2.0, dry: false }), true);
});

test('odo.js toggles will-change only while animating and style.css removes static will-change on .odo .d i', () => {
  const css = readJs('style.css');
  const block = /\.odo\s+\.d\s+i\s*\{[^}]*\}/.exec(css)?.[0] || '';
  assert.ok(block.length > 0);
  assert.doesNotMatch(block, /will-change\s*:/);

  let val = 10;
  const el = document.createElement('span');
  const odo = new Odo(
    el,
    () => val,
    (v) => String(v),
  );
  /* at rest after initial set(true): no will-change */
  for (const d of odo.ds) assert.ok(!d.i.style.willChange);

  /* change target and step once -> moving digit gets will-change: transform */
  val = 15;
  odo.set(false);
  odo.step(0.016, false);
  assert.equal(odo.ds[1].i.style.willChange, 'transform');
  assert.ok(!odo.ds[0].i.style.willChange);

  /* step until settled -> will-change cleared back to empty string */
  for (let i = 0; i < 400; i++) odo.step(0.016, false);
  assert.equal(odo.ds[1].i.style.willChange, '');
  assert.ok(!odo.ds[0].i.style.willChange);
});

test('world.js avoids allocating invisible things and disposes unused canvases after DISPOSE_MS unless reused', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const stage = document.createElement('div');
  const inserted = [];
  stage.insertBefore = (el) => {
    inserted.push(el);
    el.removed = false;
    el.remove = () => (el.removed = true);
  };
  worldMod.init(stage, null);

  const frame = {
    T: 0,
    fast: false,
    groundY: () => 500,
    K: {},
    wind: 0.2,
    glow: [1, 1, 1],
    strength: 0.5,
    atOnce: true,
    fade: 1,
    lightKey: 'k',
  };

  /* invisible thing (alpha <= 0.003) does not allocate */
  worldMod.start(frame);
  worldMod.thing('invisible', { w: 40, h: 40, ox: 20, oy: 20, x: 100, alpha: 0.001, draw: () => {} });
  worldMod.end();
  assert.equal(worldMod.size(), 0);

  /* visible thing allocates once, stays alive if reused before DISPOSE_MS, disposes after DISPOSE_MS */
  worldMod.start(frame);
  worldMod.thing('propA', { w: 40, h: 40, ox: 20, oy: 20, x: 100, alpha: 1, draw: () => {} });
  worldMod.end();
  assert.equal(worldMod.size(), 1);
  const canvasEl = inserted.at(-1);
  assert.equal(canvasEl.width, 80);

  /* unused for 15s, then reused -> timer cancelled, NOT disposed */
  worldMod.start(frame);
  worldMod.end();
  t.mock.timers.tick(worldMod.DISPOSE_MS / 2);
  assert.equal(worldMod.size(), 1);
  worldMod.start(frame);
  worldMod.thing('propA', { w: 40, h: 40, ox: 20, oy: 20, x: 100, alpha: 1, draw: () => {} });
  worldMod.end();
  t.mock.timers.tick(worldMod.DISPOSE_MS);
  assert.equal(worldMod.size(), 1);
  assert.equal(canvasEl.removed, false);

  /* now unused for full DISPOSE_MS -> canvas zeroed, removed from DOM, deleted from map */
  worldMod.start(frame);
  worldMod.end();
  t.mock.timers.tick(worldMod.DISPOSE_MS);
  assert.equal(worldMod.size(), 0);
  assert.equal(canvasEl.width, 0);
  assert.equal(canvasEl.height, 0);
  assert.equal(canvasEl.removed, true);
});

test('server-events.js tracks ping, reconnects after >75s silence, and handles event: reload cleanly', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] });
  const created = [];
  const prevES = globalThis.EventSource;
  const prevFetch = globalThis.fetch;
  globalThis.EventSource = class extends EventTarget {
    readyState = 1;
    closed = false;
    constructor() {
      super();
      created.push(this);
    }
    close() {
      this.closed = true;
      this.readyState = 2;
    }
  };
  globalThis.fetch = async () => Response.json({ ok: true });
  try {
    const { hear, SILENT_MS } = await import('../js/server-events.js');
    const stop = hear('day', () => {});
    assert.equal(created.length, 1);

    /* ping every 30s keeps connection alive indefinitely */
    for (let i = 0; i < 4; i++) {
      t.mock.timers.tick(30e3);
      created[0].dispatchEvent(new Event('ping'));
    }
    assert.equal(created.length, 1);
    assert.equal(created[0].closed, false);

    /* silence past SILENT_MS (75s) closes zombie socket and opens a new EventSource */
    t.mock.timers.tick(SILENT_MS + 15e3);
    assert.equal(created[0].closed, true);
    assert.equal(created.length, 2);

    /* event: reload triggers wall.restart() -> location.reload() on board */
    asked.length = 0;
    created[1].dispatchEvent(new Event('reload'));
    for (let i = 0; i < 6; i++) await Promise.resolve();
    assert.ok(asked.includes('reload'));

    stop();
  } finally {
    globalThis.EventSource = prevES;
    globalThis.fetch = prevFetch;
  }
});

test('screen.js hardens webglcontextlost (preventDefault + no stacked intervals) and data.js/main.js avoid bare location.reload', () => {
  const cv = new EventTarget();
  let intervalCount = 0;
  const origSetInterval = globalThis.setInterval;
  globalThis.setInterval = (...a) => {
    intervalCount++;
    return origSetInterval(...a).unref();
  };
  try {
    setupScreen({ live: () => false, fit: () => {}, canvas: cv });
    const e1 = new Event('webglcontextlost', { cancelable: true });
    const e2 = new Event('webglcontextlost', { cancelable: true });
    cv.dispatchEvent(e1);
    cv.dispatchEvent(e2);
    assert.equal(e1.defaultPrevented, true);
    assert.equal(e2.defaultPrevented, true);
    assert.equal(intervalCount, 1, 'repeated webglcontextlost must not stack intervals');
    cv.dispatchEvent(new Event('webglcontextrestored'));
  } finally {
    globalThis.setInterval = origSetInterval;
  }

  assert.doesNotMatch(readJs('js/data.js'), /\blocation\.reload\s*\(/);
  assert.doesNotMatch(readJs('js/main.js'), /\blocation\.reload\s*\(/);
});
