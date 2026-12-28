// Run: node --test test/week.test.mjs. How the week went: only the prices count. 7 kroner to the dollar throughout, unless a test says otherwise
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { weekOf, weekResult, closeOn } from '../js/week.js';
import { calculate } from '../js/portfolio/engine.js';
import { parse } from '../js/portfolio/prices.js';
import { useMarket } from '../js/time.js';
import { market, flat, trade } from './helpers.mjs';
afterEach(() => useMarket(null));
/* closes: {date: price}. The dates are the trading days Yahoo gives */
const stock = (closes, s = [], v = 'USD') => {
  const days = Object.keys(closes).sort(),
    d = days.map((x) => closes[x]);
  return { ...flat(v, d.at(-1), s), d, days, last: d.at(-1), date: days.at(-1) };
};
/* an ordinary week: Friday 11 to Friday 18 December 2026 */
const WEEK = ['2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'],
  run = (...p) => Object.fromEntries(WEEK.map((d, i) => [d, p[i]]));
const DOLLAR = stock(run(7, 7, 7, 7, 7, 7), [], 'DKK');
const result = (stocks, trades, today, base) => {
  const m = market({ 'USDDKK=X': DOLLAR, ...stocks }, base);
  return weekResult(calculate({ files: [], manual: trades, market: m }), m, today);
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' is not ' + b);
const old = (o) => trade({ date: '2024-03-04', ...o }),
  SAT = '2026-12-19';

test('which week it is', () => {
  assert.deepEqual(weekOf(SAT), { kind: 'done', monday: '2026-12-14', end: '2026-12-18', traded: '2026-12-18' });
  assert.equal(weekOf('2026-12-20').kind, 'done');
  assert.deepEqual(
    weekOf('2026-12-26'),
    { kind: 'done', monday: '2026-12-21', end: '2026-12-25', traded: '2026-12-24' },
    'Christmas Day was closed',
  );
  assert.equal(weekOf('2026-12-25').kind, 'done', 'a holiday that ends the week');
  assert.deepEqual(
    weekOf('2026-11-26'),
    { kind: 'sofar', monday: '2026-11-23', end: '2026-11-25', traded: '2026-11-25' },
    'Thanksgiving, with Friday to come',
  );
  assert.deepEqual(
    [weekOf('2027-01-18').kind, weekOf('2027-01-18').traded],
    ['last', '2027-01-15'],
    'a Monday holiday looks back',
  );
});
test('an ordinary week', () => {
  const r = result({ HILL: stock(run(100, 101, 102, 99, 103, 104)) }, [old({ quantity: 10 })], SAT);
  near(r.pct, 4);
  near(r.amount, 10 * 4 * 7);
  assert.equal(r.kind, 'done');
});
test('a holiday in the week: the days that were open', () => {
  const r = result(
    { HILL: stock({ '2026-12-18': 100, '2026-12-21': 101, '2026-12-22': 102, '2026-12-23': 103, '2026-12-24': 105 }) },
    [old({})],
    '2026-12-26',
  );
  near(r.pct, 5);
});
test('a holiday in the middle counts until the day before', () => {
  const r = result(
    {
      'USDDKK=X': stock({ '2026-11-20': 7, '2026-11-25': 7 }, [], 'DKK'),
      HILL: stock({ '2026-11-20': 100, '2026-11-23': 101, '2026-11-24': 102, '2026-11-25': 103 }),
    },
    [old({})],
    '2026-11-26',
  );
  near(r.pct, 3);
  assert.equal(r.kind, 'sofar');
});
test('buying more is not a gain, however much it is', () => {
  const H = { HILL: stock(run(100, 101, 102, 102, 102, 102)) },
    before = result(H, [old({ quantity: 10 })], SAT),
    after = result(H, [old({ quantity: 10 }), trade({ date: '2026-12-18', quantity: 1000, price: 102 })], SAT);
  near(after.pct, before.pct);
  near(after.amount, before.amount);
  near(after.pct, 2);
});
test('a stock bought during the week counts from the close that day', () => {
  const r = result(
    { HILL: stock(run(100, 100, 100, 100, 100, 100)), FOLD: stock(run(40, 45, 50, 50, 55, 55)) },
    [
      old({ quantity: 10 }),
      trade({ date: '2026-12-15', isin: 'SYM:FOLD', sym: 'FOLD', name: 'Folding', quantity: 20, price: 48 }),
    ],
    SAT,
  );
  near(r.amount, 20 * 5 * 7);
  near(r.pct, 5);
});
test('a stock sold during the week counts until it was sold', () => {
  const r = result(
    { HILL: stock(run(100, 110, 110, 90, 90, 90)) },
    [old({ quantity: 10 }), trade({ kind: 'sell', date: '2026-12-15', quantity: 10, price: 110 })],
    SAT,
  );
  near(r.pct, 10);
});
test('a split in the week is not a movement', () => {
  /* Yahoo writes the whole curve in new shares: 100 became 50 */
  const H = stock(run(50, 50, 50, 51, 51, 51), [['2026-12-16', 2]]),
    r = result({ HILL: H }, [old({ quantity: 10, price: 80 })], SAT);
  near(r.pct, 2);
  near(r.amount, 20 * 1 * 7);
});
test('the currency is a part of it, as it is in the total', () => {
  const m = { HILL: stock(run(100, 100, 100, 100, 100, 100)), 'USDDKK=X': stock(run(7, 7, 7, 7, 7, 7.07), [], 'DKK') };
  near(result(m, [old({})], SAT).pct, 1);
  near(result(m, [old({})], SAT, 'USD').pct, 0);
});
test('no data, and it says nothing', () => {
  assert.equal(result({ HILL: { ...flat('USD', 100), d: [], days: [] } }, [old({})], SAT), null);
  assert.equal(
    result({ HILL: stock({ '2026-12-10': 90, '2026-12-11': 100 }) }, [old({})], SAT),
    null,
    'the prices are from last week',
  );
  assert.equal(
    result({ HILL: stock({ '2026-12-11': 100, '2026-12-14': 101 }) }, [old({})], SAT),
    null,
    'the prices stopped on Monday',
  );
  assert.equal(
    result({ HILL: stock(run(100, 101, 102, 103, 104, 105)) }, [trade({ date: '2026-12-18' })], SAT),
    null,
    'everything was bought on Friday',
  );
  const half = [
    old({ quantity: 10 }),
    old({ isin: 'NAME:bakery', sym: null, name: 'Bakery', quantity: 100, price: 100 }),
  ];
  assert.equal(
    result({ HILL: stock(run(100, 101, 102, 103, 104, 105)) }, half, SAT),
    null,
    'most of the portfolio has no price',
  );
});
test('another exchange may have had a holiday of its own', () => {
  const r = result(
    {
      HILL: stock(run(100, 100, 100, 100, 100, 100)),
      'FJORD.CO': stock(
        { '2026-12-11': 200, '2026-12-14': 200, '2026-12-15': 210, '2026-12-16': 210, '2026-12-17': 220 },
        [],
        'DKK',
      ),
    },
    [
      old({ quantity: 1 }),
      old({ isin: 'SYM:FJORD.CO', sym: 'FJORD.CO', name: 'Fjord', currency: 'DKK', quantity: 10, price: 150 }),
    ],
    SAT,
  );
  near(r.amount, 200);
});
test('a series without dates is counted back over the trading days', () => {
  const s = { ...flat('USD', 5), d: [1, 2, 3, 4, 5], date: '2026-12-28' };
  assert.equal(closeOn(s, '2026-12-27'), 4, 'Christmas Day is skipped');
  assert.equal(closeOn(s, '2026-12-23'), 3);
  assert.equal(closeOn(s, '2026-12-18'), null);
});
test('the dates of the closes come along from Yahoo', () => {
  const at = (d) => Date.parse(d + 'T14:30Z') / 1000,
    chart = (D, c) => ({
      chart: {
        result: [
          {
            meta: { currency: 'USD', gmtoffset: -18000, regularMarketPrice: c.at(-1), regularMarketTime: at(D.at(-1)) },
            timestamp: D.map(at),
            indicators: { quote: [{ close: c }] },
          },
        ],
      },
    });
  const s = parse(chart(['2026-12-14'], [104]), chart(WEEK, [100, 101, null, 103, 104, 105]));
  assert.deepEqual(
    s.days,
    WEEK.filter((d) => d !== '2026-12-15'),
  );
  assert.equal(closeOn(s, '2026-12-15'), 101);
});
