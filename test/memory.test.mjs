// Run: node --test test/memory.test.mjs. What the landscape remembers is worked out from trades and prices, and from nothing else
import test from 'node:test';
import assert from 'node:assert/strict';
import { Market, weekNr } from '../js/portfolio/prices.js';
import { calculate } from '../js/portfolio/engine.js';
import { parse } from '../js/portfolio/prices.js';
import { market, trade, flat } from './helpers.mjs';
import * as M from '../js/memory.js';
import { tradingDay } from '../js/time.js';

const TODAY = '2026-12-28';
/* a stock with a price for every weekday: f(number of weekdays since 3 August 2020) */
const daily = (v, f, n = 1671) => {
  const c = Array.from({ length: n }, (_, i) => f(i)),
    k = [];
  c.forEach((x, i) => (k[Math.floor(i / 5)] = x));
  return {
    v,
    from: 0,
    k,
    s: [],
    last: c.at(-1),
    previous: c.at(-2),
    date: '2026-12-25',
    d: c.slice(-130),
    spread: 2,
    daily: { from: 0, c },
  };
};
const world = (stocks, base = 'DKK') => {
  const m = new Market({
    stocks: { 'USDDKK=X': daily('DKK', () => 7), 'EURDKK=X': daily('DKK', () => 7.5), ...stocks },
  });
  m.base = base;
  return m;
};
const count = (m, manual) => {
  const r = calculate({ files: [], manual, market: m });
  return [...r.now, ...r.earlier];
};
const past = (m, stocks, today = TODAY) =>
  M.history({ stocks, weeks: m.weeks(stocks.map((x) => x.first).sort()[0]), market: m, today });
const buy = (sym, date, quantity = 10, o = {}) =>
    trade({ isin: 'SYM:' + sym, sym, name: sym, date, quantity, price: 100, ...o }),
  sell = (sym, date, quantity = 10) => buy(sym, date, quantity, { kind: 'sell' });
const day = (d) => {
  const n = Math.floor((Date.parse(d) - Date.UTC(2020, 7, 3)) / 864e5);
  return Math.floor(n / 7) * 5 + Math.min(4, n % 7);
};

test('a tree for every stock, as old as the time it has been owned', () => {
  const m = market({ A: flat('USD', 100), B: flat('USD', 100) }),
    g = M.grove(count(m, [buy('A', '2021-01-04'), buy('A', '2023-05-01'), buy('B', '2026-11-27')]), TODAY);
  assert.deepEqual(
    g.map((t) => [t.id, t.planted, Math.round(t.months), t.place]),
    [
      ['SYM:A', '2021-01-04', 72, 0],
      ['SYM:B', '2026-11-27', 1, 1],
    ],
  );
});
test('selling some keeps the tree, selling all takes it away, and buying again much later plants a new one', () => {
  const m = market({ A: flat('USD', 100), B: flat('USD', 100) });
  assert.equal(M.grove(count(m, [buy('A', '2021-01-04'), sell('A', '2022-01-04', 4)]), TODAY)[0].planted, '2021-01-04');
  const S = count(m, [buy('A', '2021-01-04'), buy('B', '2021-02-01'), sell('A', '2022-01-04')]);
  assert.deepEqual(
    M.grove(S, TODAY).map((t) => [t.id, t.place]),
    [['SYM:B', 1]],
  );
  const again = count(m, [
    buy('A', '2021-01-04'),
    buy('B', '2021-02-01'),
    sell('A', '2022-01-04'),
    buy('A', '2025-03-03'),
  ]);
  assert.deepEqual(
    M.grove(again, TODAY).map((t) => [t.id, t.planted, t.place]),
    [
      ['SYM:A', '2025-03-03', 0],
      ['SYM:B', '2021-02-01', 1],
    ],
  );
  const soon = count(m, [buy('A', '2021-01-04'), sell('A', '2022-01-04'), buy('A', '2022-01-20')]);
  assert.equal(M.grove(soon, TODAY)[0].planted, '2021-01-04');
  assert.equal(M.ownedSince(soon[0]), '2021-01-04');
});
test('sold and bought back within a month: its place was kept, and nobody else’s tree has moved', () => {
  const m = market({ A: flat('USD', 100), B: flat('USD', 100), C: flat('USD', 100), D: flat('USD', 100) }),
    before = [buy('A', '2026-01-05'), buy('B', '2026-02-02'), sell('A', '2026-06-01'), buy('C', '2026-06-05')],
    places = (T, today) => Object.fromEntries(M.grove(count(m, T), today).map((t) => [t.id.slice(4), t.place]));
  assert.deepEqual(places(before, '2026-06-19'), { B: 1, C: 2 });
  assert.deepEqual(places([...before, buy('A', '2026-06-20')], '2026-06-20'), { A: 0, B: 1, C: 2 });
  /* and when it does not come back, the next one gets the place */
  assert.deepEqual(places([...before, buy('D', '2026-07-03')], '2026-07-03'), { B: 1, C: 2, D: 0 });
});
test('a split does not plant a new tree and does not change the count', () => {
  const m = market({ A: flat('USD', 100, [['2023-06-05', 10]]) }),
    [a] = count(m, [buy('A', '2021-01-04', 10)]);
  assert.equal(M.owned(a, '2022-01-03'), 100);
  assert.equal(M.owned(a, '2024-01-03'), 100);
  assert.equal(M.ownedSince(a), '2021-01-04');
});
test('never more than eight trees, and a tree never moves when others come and go', () => {
  const names = 'ABCDEFGHIJ'.split(''),
    m = market(Object.fromEntries(names.map((n) => [n, flat('USD', 100)]))),
    T = names.map((n, i) => buy(n, `2021-0${1 + (i % 9)}-1${i}`)),
    g = M.grove(count(m, T), TODAY);
  assert.equal(g.length, 8);
  const later = M.grove(count(m, [...T, sell(g[3].id.slice(4), '2024-01-03')]), TODAY);
  assert.equal(later.length, 8);
  for (const t of later) if (t.place !== g[3].place) assert.equal(g.find((x) => x.id === t.id).place, t.place);
});
test('the same trades give the same landscape, in whatever order they are restored', () => {
  const m = world({ A: daily('USD', (i) => 100 + i * 0.1), B: daily('EUR', (i) => 50 + 20 * Math.sin(i / 40)) }),
    T = [buy('A', '2021-01-04'), buy('B', '2021-06-01', 30, { currency: 'EUR' }), sell('A', '2022-01-04', 4)],
    one = count(m, T),
    two = count(m, structuredClone(T).reverse());
  assert.deepEqual(M.grove(two, TODAY), M.grove(one, TODAY));
  const a = past(m, one).points,
    b = past(m, two).points;
  assert.deepEqual(M.records(b), M.records(a));
  assert.deepEqual(M.milestones(b, 'DKK'), M.milestones(a, 'DKK'));
});

test('no record without a new high, and one that waits four weeks', () => {
  const m = world({
    A: daily('USD', () => 100),
    B: daily('USD', (i) => (i < day('2024-05-01') ? 100 : i < day('2024-07-01') ? 90 : 101)),
  });
  assert.deepEqual(M.records(past(m, count(m, [buy('A', '2024-01-02')])).points), []);
  assert.deepEqual(M.records(past(m, count(m, [buy('B', '2024-01-02')])).points), ['2024-07-01']);
});
test('a steady climb is not a record every day, and buying more is not a record', () => {
  const m = world({
    A: daily('USD', (i) => 100 + i * 0.1),
    B: daily('USD', (i) => (i < day('2024-05-01') ? 100 : 90)),
  });
  assert.deepEqual(M.records(past(m, count(m, [buy('A', '2024-01-02')])).points), []);
  assert.deepEqual(M.records(past(m, count(m, [buy('B', '2024-01-02'), buy('B', '2024-09-04', 500)])).points), []);
});
test('300 records are counted, across new years', () => {
  const p = [];
  for (let i = 0; i < 301; i++)
    p.push({ date: new Date(Date.UTC(2001, 0, 1) + i * 30 * 864e5).toISOString().slice(0, 10), level: 1 + i * 0.01 });
  const r = M.records(p);
  assert.equal(r.length, 298 /* the first twelve weeks do not count */);
});
test('a record once laid never goes away when time passes or more is bought', () => {
  const f = (i) => 100 + 30 * Math.sin(i / 60) + i * 0.05,
    m = world({ A: daily('USD', f), B: daily('USD', (i) => 200 - i * 0.02) }),
    T = [buy('A', '2021-01-04')],
    all = M.records(past(m, count(m, T)).points);
  assert.ok(all.length >= 3);
  for (const until of ['2023-03-01', '2025-01-02'])
    assert.deepEqual(
      M.records(past(m, count(m, T), until).points),
      all.filter((d) => d < until),
    );
  const more = M.records(past(m, count(m, [...T, buy('B', '2026-06-01', 50)])).points);
  assert.deepEqual(
    more.filter((d) => d < '2026-06-01'),
    all.filter((d) => d < '2026-06-01'),
  );
});
test('dollars and euros count at the rate of the day', () => {
  const m = new Market({
      stocks: { 'USDDKK=X': daily('DKK', (i) => (i < day('2024-03-01') ? 7 : 7.7)), A: daily('USD', () => 100) },
    }),
    p = past(m, count(m, [buy('A', '2024-01-02')])).points,
    x = p.find((q) => q.date === '2024-03-01');
  assert.ok(Math.abs(x.pct - 10) < 1e-9);
  assert.ok(Math.abs(x.value - 7700) < 1e-6);
  const e = new Market({
    stocks: { 'USDDKK=X': daily('DKK', (i) => (i < day('2024-03-01') ? 7 : 7.7)), A: daily('USD', () => 100) },
  });
  e.base = 'USD';
  assert.ok(past(e, count(e, [buy('A', '2024-01-02')])).points.every((q) => q.pct === 0));
});
test('without daily prices the weeks are used, and the year has no best day', () => {
  const m = market({ A: flat('USD', 100) }),
    h = past(m, count(m, [buy('A', '2021-01-04')]));
  assert.equal(h.daily, false);
  assert.ok(h.points.length > 300);
  assert.equal(M.ofTheYear(h, '2026-12-28', 9), '');
  assert.equal(M.streak(h, 1), 0);
});

test('round amounts are 5 to 10 percent apart', () => {
  for (const [x, a] of [
    [9999, 0],
    [10000, 1e4],
    [11999, 11e3],
    [1199999, 11e5],
    [12e5, 12e5],
    [1999999, 19e5],
    [2199999, 2e6],
    [2.4e6, 2.4e6],
    [5.4e6, 5e6],
    [5.5e6, 5.5e6],
    [1e7, 1e7],
    [123456789, 12e7],
  ])
    assert.equal(M.roundBelow(x), a, String(x));
  for (let v = 1e4; v < 9e7; v *= 1.013) {
    const a = M.roundBelow(v),
      next = [1, 1.02, 1.04, 1.06, 1.08, 1.1].map((q) => M.roundBelow(v * q * 1.001)).find((n) => n > a);
    assert.ok(next && next / a < 1.12, String(v));
  }
  assert.equal(M.roundBelow(1500, 'USD'), 1500);
  assert.equal(M.roundBelow(1500), 0);
  assert.equal(M.roundBelow(5e4, 'JPY'), 0);
});
test('it has to be the price: a deposit across a round amount uses it up in silence', () => {
  const m = world({
    A: daily('USD', (i) => (i < day('2024-06-03') ? 100 : i < day('2024-09-04') ? 104 : 112)),
  }); /* 700 kroner a share */
  const by = (T) => M.milestones(past(m, count(m, T)).points, 'DKK').map((x) => [x.date, x.amount]);
  assert.deepEqual(by([buy('A', '2024-01-02', 1400)]), [['2024-06-03', 1e6]]);
  assert.deepEqual(
    by([buy('A', '2024-01-02', 1400), buy('A', '2024-02-01', 100)]),
    [['2024-09-04', 11e5]],
    '1.05 million by buying, so 1 million is never celebrated',
  );
  assert.deepEqual(
    by([buy('A', '2024-01-02', 1400), buy('A', '2024-06-03', 2)]),
    [['2024-06-03', 1e6]],
    'a small purchase the same day changes nothing',
  );
});
test('an amount is passed only once, however often the value falls back', () => {
  const m = world({ A: daily('USD', (i) => 100 + 3 * Math.sin(i / 9)) });
  assert.equal(
    M.milestones(past(m, count(m, [buy('A', '2021-01-04', 1410)])).points, 'DKK').filter((x) => x.amount === 1e6)
      .length,
    1,
  );
});
test('a wild month gives one milestone, but the great amounts always count', () => {
  const p = [8e5, 8.6e5, 9.1e5, 9.6e5, 1.01e6, 1.11e6].map((value, i) => ({
    date: `2024-03-0${i + 1}`,
    value,
    base: value * 0.95,
  }));
  assert.deepEqual(
    M.milestones(p, 'DKK').map((x) => x.amount),
    [8e5, 1e6],
  );
});
test('today: hovering around the amount does not make it come and go, and a day in the red has none', () => {
  const at = (path, o = {}) =>
    path.map((_, k) => M.passedToday({ path, k, base: 99e4, highest: 98e4, currency: 'DKK', ...o })?.amount || 0);
  assert.deepEqual(at([0, 1.02, 1, 1.02, 1.03, 0.99, 1.02, 0.9, 1.1]), [0, 0, 0, 0, 1e6, 1e6, 1e6, 1e6, 1e6]);
  assert.deepEqual(at([0, 1.2, 1.2, 0.4, 1.2, 1.2]), [0, 0, 1e6, 0, 0, 1e6]);
  assert.deepEqual(at([0, 1.2, 1.2], { highest: 1.05e6 }), [0, 0, 0]);
  assert.deepEqual(at([0, -1, -2]), [0, 0, 0]);
  assert.deepEqual(at([0, 0.5, 0.5], { base: 1.002e6 }), [0, 0, 0], 'reached by buying before the day began');
  assert.equal(M.passedToday({ path: [0, 2, 12, 12], k: 3, base: 99e4, highest: 0, currency: 'DKK' }).amount, 11e5);
});
test('the day after it stands, but not on a day that is down', () => {
  const s = (p) => p.map((_, k) => M.stillStanding(p, k));
  assert.deepEqual(s([0, -0.1, -0.2, -0.4, -0.2, 0.1]), [true, true, true, false, false, true]);
});

test('the best and the worst day of the year', () => {
  const h = { daily: true, points: [] };
  for (let i = 0; i < 200; i++) {
    const d = new Date(Date.UTC(2025, 10, 1) + i * 864e5).toISOString().slice(0, 10);
    if (tradingDay(d)) h.points.push({ date: d, pct: d === '2025-11-20' ? 9 : d === '2026-01-15' ? 3 : -1 });
  }
  const y = (d, p, was) => M.ofTheYear({ daily: true, points: h.points.filter((x) => x.date < d) }, d, p, was);
  assert.equal(y('2026-03-10', 3.2), 'best', 'last year does not count');
  assert.equal(y('2026-03-10', 2.9), '');
  assert.equal(y('2026-03-10', 2.95, 'best'), 'best');
  assert.equal(y('2026-03-10', -1.2), 'worst');
  assert.equal(y('2026-02-27', 5), '');
  assert.equal(y('2026-03-04', 5), 'best');
  assert.equal(
    M.ofTheYear(
      { daily: true, points: h.points.filter((x) => x.date > '2026-02-01' && x.date < '2026-03-10') },
      '2026-03-10',
      5,
    ),
    '',
    'a portfolio from February has too few days',
  );
});
test('days in a row', () => {
  const h = (l) => ({ daily: true, points: l.map((pct) => ({ pct })) });
  assert.equal(M.streak(h([1, -1, 1, 1, 1, 1]), 0.4), 5);
  assert.equal(M.streak(h([1, 1, 1, 1]), -0.1), 0);
  assert.equal(M.streak(h([]), 1), 1);
});
test('an empty portfolio and a stock without a price', () => {
  const m = market({});
  assert.deepEqual(M.history({ stocks: [], weeks: [], market: m, today: TODAY }), { daily: false, points: [] });
  assert.deepEqual(M.grove([], TODAY), []);
  assert.deepEqual(M.records([]), []);
  const S = count(m, [buy('NOWHERE', '2024-01-02', 10)]),
    h = past(m, S);
  assert.ok(h.points.every((p) => Number.isFinite(p.value) && Number.isFinite(p.pct)));
  assert.equal(M.grove(S, TODAY).length, 1);
});
test("Yahoo's daily closes are laid out one per weekday, and a holiday repeats the day before", () => {
  const T = (d) => Date.parse(d + 'T14:30Z') / 1000,
    C = (ts, c) => ({
      chart: {
        result: [
          {
            meta: { currency: 'USD', gmtoffset: -18000, regularMarketPrice: c.at(-1), regularMarketTime: ts.at(-1) },
            timestamp: ts,
            indicators: { quote: [{ close: c }] },
          },
        ],
      },
    }),
    a = parse(
      C([T('2024-06-17')], [14]),
      C(['2024-06-14', '2024-06-17', '2024-06-18', '2024-06-20'].map(T), [11, 12, 13, 14]),
    ),
    m = new Market({ stocks: { A: a } });
  m.base = 'USD';
  assert.deepEqual(
    ['2024-06-13', '2024-06-14', '2024-06-16', '2024-06-17', '2024-06-19', '2024-06-20', '2024-07-01'].map((d) =>
      m.daily('A', d),
    ),
    [null, 11, 11, 12, 13, 14, 14],
  );
  assert.ok(m.hasDaily('A'));
});

/* ---- how it looks: the parts that are numbers ---- */
const trees = await import('../js/memory-trees.js'),
  { heap, heapHeight } = await import('../js/memory-heap.js');
test('a tree is a sapling at first, grows ever more slowly and never higher than 122 pixels', () => {
  for (const seed of [1, 50, 96, 12345]) {
    const h = (m) => trees.heightAt(m, seed);
    assert.ok(h(0) <= 24 && h(1) < 30 && h(12) > 45 && h(12) < 57 && h(72) > 92 && h(72) < 112 && h(600) <= 122);
    for (let m = 1; m < 100; m++)
      assert.ok(h(m) > h(m - 1) && (m < 2 || h(m) - h(m - 1) <= h(m - 1) - h(m - 2) + 1e-9));
  }
  assert.equal(trees.seedOf('SYM:A'), trees.seedOf('SYM:A'));
  assert.notEqual(trees.seedOf('SYM:A'), trees.seedOf('SYM:B'));
  assert.equal(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((p) => trees.kindOf(1, p))).size, 3);
});
test('the cairn: empty at first, one stone for a record, never higher than the man, and a stone never moves', () => {
  assert.deepEqual(heap(0).stones, []);
  const all = heap(300).stones,
    high = (n) => heapHeight(heap(n).stones);
  assert.equal(all.length, 300);
  assert.deepEqual(heap(40).stones, all.slice(0, 40));
  assert.ok(
    high(1) < 16 && high(10) < 32 && high(200) < 72 && high(300) < 78 && high(2000) < 84,
    [1, 10, 200, 300, 2000].map(high).join(),
  );
  assert.ok(high(300) - high(200) < high(110) - high(10));
  assert.ok(all.every((s) => s.y > 0 && Math.abs(s.x) + s.w / 2 < 72));
});
