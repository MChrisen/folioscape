// Run: node --test test/day.test.mjs. The prices are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { collectSpark, collectQuote, merge, pause, split } from '../tools/day.mjs';
import { times } from '../js/time.js';
const D = '2026-12-22',
  F = '2026-12-21',
  t = times(D),
  f = times(F),
  S = (ms) => ms / 1000,
  min = 6e4;
const sp = (syms, meta = {}) => ({
  spark: {
    result: Object.entries(syms).map(([symbol, p]) => ({
      symbol,
      response: [
        {
          meta: { currency: 'USD', instrumentType: 'EQUITY', ...meta },
          timestamp: p.map((x) => S(x[0])),
          indicators: { quote: [{ close: p.map((x) => x[1]) }] },
        },
      ],
    })),
  },
});
test('the day is measured from the close, and at night the after-hours trade is the starting point', () => {
  const r = collectSpark(
    sp(
      {
        X: [
          [f.close - 5 * min, 99],
          [f.close + 60 * min, 103],
        ],
      },
      { regularMarketTime: S(f.close), regularMarketPrice: 100, previousClose: 90 },
    ),
    D,
    t.start + 30 * min,
  ).X;
  assert.equal(r.close, 100);
  assert.deepEqual(r.p, [[0, 103]]);
  assert.equal(r.price, 103);
});
test('once the exchange has opened, the starting point is yesterday’s close', () => {
  const now = t.open + 20 * min,
    r = collectSpark(
      sp(
        {
          X: [
            [f.close - 5 * min, 99],
            [t.pre, 101],
            [t.open, 104],
            [t.open + 15 * min, 105],
          ],
        },
        { regularMarketTime: S(now - min), regularMarketPrice: 105, previousClose: 100 },
      ),
      D,
      now,
    ).X;
  assert.equal(r.close, 100);
  assert.equal(r.price, 105);
  assert.equal(r.p[1][0], (t.pre - t.start) / 3e5 + 1);
});
test('points from the future and gaps are left out', () => {
  const r = collectSpark(
    sp({
      X: [
        [f.close - 5 * min, 100],
        [t.pre, null],
        [t.pre + 5 * min, 101],
        [t.close, 200],
      ],
    }),
    D,
    t.pre + 10 * min,
  ).X;
  assert.equal(r.price, 101);
  assert.equal(r.p.length, 2);
});
test('pence become pounds', () => {
  assert.equal(collectSpark(sp({ X: [[f.close - 5 * min, 250]] }, { currency: 'GBp' }), D, t.start + min).X.close, 2.5);
});
test('the latest of before, during, after and night wins', () => {
  const now = t.start + 3 * 60 * min,
    q = collectQuote(
      {
        quoteResponse: {
          result: [
            {
              symbol: 'X',
              quoteType: 'EQUITY',
              currency: 'USD',
              regularMarketPrice: 100,
              regularMarketTime: S(f.close),
              postMarketPrice: 103,
              postMarketTime: S(f.close + 90 * min),
              overnightMarketPrice: 104,
              overnightMarketTime: S(now - min),
              earningsTimestampStart: S(times('2027-01-27').close),
              isEarningsDateEstimate: true,
            },
          ],
        },
      },
      D,
      now,
    ).X;
  assert.deepEqual([q.price, q.close], [104, 100]);
  assert.deepEqual(q.earnings, { date: '2027-01-27', estimate: true, before: false, when: 'after' });
});
test('night points we have collected ourselves are kept, and a new day starts afresh', () => {
  const now = t.start + 60 * min,
    a = merge(
      null,
      { X: { close: 100, p: [[0, 103]], price: 103, time: f.close } },
      { X: { price: 104, time: now - min, close: 100 } },
      D,
      now,
    ),
    b = merge(a, null, { X: { price: 105, time: now + 9 * min, close: 100 } }, D, now + 10 * min);
  assert.equal(b.stocks.X.price, 105);
  assert.equal(b.stocks.X.p.length, 3);
  const n = merge(
    b,
    { X: { close: 105, p: [[0, 106]], price: 106, time: t.post } },
    null,
    '2026-12-23',
    times('2026-12-23').start + min,
  );
  assert.deepEqual(n.stocks.X.p, [[0, 106]]);
});
test('an old price does not overwrite a newer one', () => {
  const now = t.open + 60 * min,
    a = merge(null, null, { X: { price: 110, time: now, close: 100 } }, D, now),
    b = merge(
      a,
      {
        X: {
          close: 100,
          p: [
            [0, 100],
            [150, 108],
          ],
          price: 108,
          time: now - 8 * min,
        },
      },
      null,
      D,
      now + min,
    );
  assert.equal(b.stocks.X.price, 110);
});
test('when Yahoo does not answer, the numbers of the day stand', () => {
  const now = t.open + 60 * min,
    a = merge(null, null, { X: { price: 110, time: now, close: 100 } }, D, now),
    b = merge(a, null, null, D, now + min);
  assert.equal(b.stocks.X.price, 110);
  assert.equal(b.fetched, now);
});
test('the pause follows the day and gets longer after errors', () => {
  assert.equal(pause(t.open + min), 3e4);
  assert.equal(pause(t.open + min, 3), 24e4);
  assert.ok(pause(Date.parse('2026-12-27T12:00Z')) >= 6e5);
});
test('only a split Yahoo has listed holds the price back: a real fall of 50 % stands', () => {
  const S = [[D, 3]];
  assert.equal(split({ close: 300, price: 101, p: [] }, S, D).price, 300);
  assert.equal(split({ close: 100, price: 101, p: [] }, S, D).price, 101);
  assert.equal(split({ close: 300, price: 101, p: [] }, [['2024-06-10', 3]], D).price, 101);
  for (const k of [50, 33, 25, 10, 200, 300, 400]) assert.equal(split({ close: 100, price: k, p: [] }).price, k);
  assert.equal(split({ close: 100, price: 97, p: [] }, [[D, 1.032]], D).price, 97);
});
test('an empty answer is not fresh prices', () => {
  const now = t.open + 60 * min,
    a = merge(null, null, { X: { price: 101, time: now, close: 100 } }, D, now);
  for (const answer of [
    {},
    { quoteResponse: { result: [] } },
    { quoteResponse: { result: [{ symbol: 'X', price: 1 }] } },
  ])
    assert.equal(merge(a, null, collectQuote(answer, D, now + 36e5), D, now + 36e5).fetched, now);
});
test('one wrong price is held back, but a real jump comes through the second time', () => {
  const now = t.open + 60 * min,
    q = (k, m) => ({ X: { price: k, time: now + m * min, close: 300 } }),
    G = (g, k, m) => merge(g, null, q(k, m), D, now + m * min);
  let a = G(null, 301, 0),
    b = G(a, 240, 1);
  assert.equal(b.stocks.X.price, 301);
  b = G(b, 302, 7);
  assert.equal(b.stocks.X.price, 302);
  assert.ok(Math.min(...b.stocks.X.p.map((p) => p[1])) >= 300);
  let c = G(G(a, 150, 1), 151, 2);
  assert.equal(c.stocks.X.price, 151);
  c = G(c, 149, 3);
  assert.equal(c.stocks.X.price, 149);
});
test('a wrong last point in the curve does not win over the quick price', () => {
  const now = t.open + 60 * min,
    a = merge(null, null, { X: { price: 301, time: now, close: 300 } }, D, now),
    b = merge(
      a,
      {
        X: {
          close: 300,
          p: [
            [0, 300],
            [163, 220],
          ],
          price: 220,
          time: now + min,
        },
      },
      { X: { price: 302, time: now + min, close: 300 } },
      D,
      now + min,
    );
  assert.equal(b.stocks.X.price, 302);
});
test('a lone spike in the curve is not drawn', () => {
  const now = t.open + 60 * min,
    b = merge(
      null,
      {
        X: {
          close: 300,
          p: [
            [0, 300],
            [150, 301],
            [151, 200],
            [152, 302],
            [153, 360],
            [154, 362],
          ],
          price: 362,
          time: now,
        },
      },
      null,
      D,
      now,
    );
  assert.deepEqual(
    b.stocks.X.p.map((p) => p[0]).filter((i) => i && i < 155),
    [150, 152, 153, 154],
  );
});
const REG = (rg, day, m = 600) => {
  const T = times(day),
    now = T.start + m * min;
  return collectQuote(
    {
      quoteResponse: {
        result: [
          {
            symbol: 'X',
            quoteType: 'EQUITY',
            currency: 'USD',
            regularMarketPrice: 1,
            regularMarketTime: S(now),
            earningsTimestamp: S(rg),
            earningsTimestampStart: S(times('2027-04-20').close),
          },
        ],
      },
    },
    day,
    now,
  ).X.earnings;
};
test('the day after a report also works over weekends and holidays', () => {
  for (const [d, e] of [
    ['2026-12-18', '2026-12-21'],
    ['2026-12-24', '2026-12-28'],
    ['2027-03-25', '2027-03-29'],
    ['2026-12-22', '2026-12-23'],
  ])
    assert.deepEqual(REG(times(d).close + 5 * min, e), { date: d, before: false, when: 'after', estimate: false }, d);
});
test('a report on a Saturday belongs to Monday, and there is no extra day after', () => {
  const sat = Date.parse('2027-01-23T13:00Z');
  assert.deepEqual(REG(sat, '2027-01-22'), { date: '2027-01-25', before: true, when: null, estimate: false });
  assert.equal(REG(sat, '2027-01-25').date, '2027-01-25');
});
test('a currency without a curve still has a rate', () => {
  const now = t.open + 60 * min,
    q = collectQuote(
      {
        quoteResponse: {
          result: [
            {
              symbol: 'USDDKK=X',
              quoteType: 'CURRENCY',
              currency: 'DKK',
              regularMarketPrice: 7.02,
              regularMarketTime: S(now),
              regularMarketPreviousClose: 7,
            },
          ],
        },
      },
      D,
      now,
    ),
    a = merge(null, null, q, D, now).stocks['USDDKK=X'];
  assert.deepEqual([a.close, a.price], [7, 7.02]);
});
