// Plays every antic of the man from beginning to end without a browser: nothing may throw, and every number that reaches the brush has to be a number.
// Run: node --test test/antics.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { page } from './fake-page.mjs';

/* a brush that only looks at what it is given */
const bad = [];
let doing = '';
const look = (k, a) => {
  for (const x of a) if (typeof x === 'number' && !Number.isFinite(x)) bad.push(`${doing}: ${String(k)}(${a})`);
};
const brush = () =>
  new Proxy(
    {},
    {
      get: (t, k) =>
        k in t
          ? t[k]
          : (...a) => {
              look(k, a);
              return { addColorStop: (...b) => look('addColorStop', b) };
            },
      set: (t, k, v) => {
        look(k, [v]);
        t[k] = v;
        return true;
      },
    },
  );
page({});
const man = await import('../js/man.js'),
  { SEQUENCES } = await import('../js/sequences.js'),
  { newWishes } = await import('../js/sequence.js'),
  own = (
    await Promise.all(
      ['tesla', 'spacex', 'palantir', 'anthropic', 'apple', 'nvidia', 'google', 'amazon'].map(
        (x) => import(`../js/themes/${x}.js`),
      ),
    )
  ).flatMap((m) => m.default.sequences.map((q) => ({ ...q, theme: m.default.id })));

const light = { hor: [0.8, 0.7, 0.6], top: [0.2, 0.3, 0.6], land: [0.2, 0.3, 0.2], glow: [1, 0.8, 0.5], wind: 0.4 };
for (const q of [...SEQUENCES, ...own])
  test(`${q.theme ? q.theme + ': ' : ''}${q.id}, from beginning to end`, () => {
    const K = man.palette(light, 0),
      c = brush();
    for (const x of [420, 1240])
      for (const slope of [0, 0.12]) {
        const land = (X) => 620 + (X - x) * slope,
          s = { x, d: 1, t: 'day', T: 0, night: false, dry: true, wind: 0.4, theme: q.theme || '', special: '' };
        Object.assign(s, { visitor: '', groundY: land, layerY: (_, X) => land(X), horY: 540, B: 1920, rgb: light.hor });
        for (let t = 0; t < q.time; t += 0.2) {
          doing = `${q.id} at ${t.toFixed(1)} s`;
          s.T = t;
          const things = [],
            A = newWishes((id, o) => things.push(o));
          q.step(t, A, s);
          look('place', [A.x, A.y, A.turn, A.scale, A.sight, ...(A.abs || [])]);
          const p = typeof A.pose === 'object' && A.pose ? man.pose(A.pose) : man.pose('stand');
          for (const k in p) look(k, [p[k]].flat());
          const v = { c, K, T: t, q: p, wind: 0.4, V: man.V };
          man.on(c, () => {
            A.before?.(v);
            A.after?.(v);
          });
          for (const o of things) {
            look('thing', [o.x, o.y ?? 0, o.alpha ?? 1, o.scale ?? 1]);
            if ((o.alpha ?? 1) > 0.003) man.on(c, () => o.draw(v));
          }
        }
      }
    assert.deepEqual(bad.splice(0).slice(0, 5), []);
  });
