import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, overTime } from '../js/portfolio/engine.js';
import { tradeFaults, shareId } from '../js/portfolio/manual.js';
import { portfolioFault } from '../js/portfolio/validate.js';
import { market, flat, trade } from './helpers.mjs';
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${m} ${a} is not ${b}`),
  calc = (manual, o = {}) => calculate({ files: [], manual, market: market(), ...o });
const file = (m, ...l) => ({
  broker: m,
  from: '2024-01-01',
  to: '2026-12-01',
  rows: l.length,
  others: [],
  lines: l.map((x, i) => ({
    m,
    id: String(100 + i),
    kind: 'buy',
    date: '2024-03-04',
    isin: 'US0000000011',
    sym: 'HILL:xnas',
    name: 'Hilltop',
    quantity: 10,
    price: 80,
    currency: 'USD',
    money: -5600,
    bankRate: 7,
    ...x,
  })),
});

test('bought and sold by hand, with fee and rate', () => {
  const r = calc([
    trade({ fee: 2, rate: 6.5, rateTo: 'DKK' }),
    trade({ kind: 'sell', date: '2025-01-06', quantity: 4, price: 120, fee: 3 }),
  ]);
  assert.equal(r.now[0].quantity, 6);
  near(r.now[0].cost, 802 * 6.5 * 0.6);
  near(r.realised, (480 - 3) * 7 - 802 * 6.5 * 0.4);
});
test('fractions of a share, and a share without a price anywhere', () => {
  const r = calc([
    trade({ quantity: 0.12345678 }),
    trade({
      isin: shareId(null, 'Bakery next door'),
      sym: null,
      name: 'Bakery next door',
      quantity: 5,
      price: 200,
      currency: 'DKK',
      feeCurrency: 'DKK',
    }),
  ]);
  near(r.now.find((x) => x.sym === 'HILL').quantity, 0.12345678);
  near(r.now.find((x) => x.name.startsWith('Bakery')).value, 1000);
  assert.ok(r.look.some((s) => s.kind === 'price'));
});
test('a typed-in rate is only used for the currency it was typed for', () => {
  near(
    calculate({ files: [], manual: [trade({ rate: 6.5, rateTo: 'DKK' })], market: market({}, 'EUR') }).cost,
    (800 * 7) / 7.5,
  );
});
test('trades before a split are counted as they were', () => {
  const m = market({ HILL: flat('USD', 100, [['2025-06-10', 5]]) }),
    r = calculate({ files: [], manual: [trade()], market: m });
  assert.equal(r.now[0].quantity, 50);
  near(r.now[0].cost, 5600);
});

test('“I own this many” needs no date, and is today’s number even when the share has split since', () => {
  const m = market({ HILL: flat('USD', 100, [['2026-06-10', 5]]) }),
    r = calculate({ files: [], manual: [trade({ kind: 'hold', date: null, quantity: 50, price: 16 })], market: m });
  near(r.now[0].quantity, 50);
  near(r.now[0].cost, 5600);
  assert.equal(r.now[0].undated, true);
  assert.ok(overTime(r, m).weeks.length > 8);
});
test('a portfolio typed in today still gives a picture', () => {
  const m = market(),
    r = calculate({ files: [], manual: [trade({ date: '2026-12-21' })], market: m });
  assert.ok(overTime(r, m).weeks.length >= 8);
});
test('later sales count against what was owned', () => {
  const r = calc([
    trade({ kind: 'hold', date: null }),
    trade({ kind: 'sell', date: '2026-12-21', quantity: 3, price: 100 }),
  ]);
  assert.equal(r.now[0].quantity, 7);
  assert.ok(!r.look.some((s) => s.kind === 'missing'));
});

test('a trade that is also in a file counts once', () => {
  const r = calc([trade({ date: '2024-03-05' })], { files: [file('saxo', {})] });
  assert.equal(r.now.length, 1);
  assert.equal(r.now[0].quantity, 10);
  near(r.cost, 5600);
  assert.ok(r.notes.some((n) => n.kind === 'twice'));
});
test('one order filled in two goes is still the same order', () => {
  assert.equal(
    calc([trade()], { files: [file('saxo', { quantity: 4, money: -2240 }, { quantity: 6, money: -3360 })] }).now[0]
      .quantity,
    10,
  );
});
test('two purchases by hand and one in the file: one of them is new', () => {
  assert.equal(calc([trade(), trade()], { files: [file('saxo', {})] }).now[0].quantity, 20);
});
test('the same trade in another named account counts, and the page asks', () => {
  const r = calc([trade({ account: 'Other bank' })], { files: [file('saxo', {})] });
  assert.equal(r.now[0].quantity, 20);
  assert.deepEqual(r.now[0].atBroker.map((v) => v.m).sort(), ['Other bank', 'saxo']);
  assert.ok(r.look.some((s) => s.kind === 'twice'));
});
test('“I own this many” gives way to a file that knows the share', () => {
  const r = calc([trade({ kind: 'hold', date: null, quantity: 99 })], { files: [file('saxo', {})] });
  assert.equal(r.now[0].quantity, 10);
  assert.ok(r.look.some((s) => s.id.startsWith('held|')));
});
test('but not when it lies before the first row of the file', () => {
  assert.equal(
    calc([trade({ kind: 'hold', date: '2022-01-03', quantity: 5 })], { files: [file('saxo', {})] }).now[0].quantity,
    15,
  );
});
test('several accounts hold the same share', () => {
  const r = calc([
    trade({ account: 'A bank' }),
    trade({ account: 'B bank', quantity: 3 }),
    trade({ kind: 'sell', date: '2025-02-03', account: 'B bank', quantity: 1 }),
  ]);
  assert.equal(r.now[0].quantity, 12);
  assert.deepEqual(
    r.now[0].atBroker.map((v) => [v.m, v.quantity]),
    [
      ['A bank', 10],
      ['B bank', 2],
    ],
  );
});

test('what is typed is checked', () => {
  assert.deepEqual(tradeFaults(trade()), []);
  const bad = (o) => tradeFaults(trade(o), '2026-12-24');
  assert.deepEqual(bad({ date: '2026-12-25' }), ['date']);
  assert.deepEqual(bad({ date: '2025-02-30' }), ['date']);
  assert.deepEqual(bad({ date: null }), ['date']);
  assert.deepEqual(bad({ kind: 'hold', date: null }), []);
  assert.deepEqual(bad({ quantity: 0 }), ['quantity']);
  assert.deepEqual(bad({ quantity: '5' }), ['quantity']);
  assert.deepEqual(bad({ price: NaN }), ['price']);
  assert.deepEqual(bad({ price: -1 }), ['price']);
  assert.deepEqual(bad({ isin: '<b>' }), ['share']);
  assert.deepEqual(bad({ sym: 'A B' }), ['share']);
  assert.deepEqual(bad({ account: 'a<b' }), ['account']);
  assert.deepEqual(bad({ rate: 0 }), ['rate']);
});
test('a stored portfolio is checked, and an old one is accepted', () => {
  const ok = {
    version: 1,
    files: [file('saxo', {})],
    corrections: { split: { 'US0000000011|2024-01-01': 3 }, paid: {}, price: {}, became: {}, seen: { x: true } },
    earnings: {},
  };
  assert.equal(portfolioFault(ok), null);
  assert.equal(portfolioFault({ ...ok, manual: [trade()] }), null);
  assert.equal(portfolioFault({ ...ok, manual: [trade({ price: '1' })] }), 'manual');
  const x = trade();
  assert.equal(portfolioFault({ ...ok, manual: [x, x] }), 'manual');
  assert.equal(portfolioFault({ ...ok, version: 2 }), 'version');
  assert.equal(portfolioFault({ ...ok, files: [{ broker: 'saxo', lines: [{ kind: 'buy' }] }] }), 'lines');
  assert.equal(portfolioFault(null), 'version');
  /* from a file somebody was sent: nothing in it may become part of the page */
  const lines = (o) =>
      portfolioFault({
        ...ok,
        files: [{ ...ok.files[0], lines: [{ ...ok.files[0].lines[0], kind: 'buy', date: '2024-03-04', ...o }] }],
      }),
    evil = '<img src=x onerror=alert(1)>';
  assert.equal(lines({}), null);
  for (const isin of ['US0000000011', 'SYM:VOLV-B.ST', 'NAME:big bakery', 'BTC'])
    assert.equal(lines({ isin }), null, isin);
  for (const k of ['isin', 'currency', 'moneyCurrency', 'amountCurrency', 'feeCur', 'rateTo'])
    for (const x of [evil, '"onclick=', "a'b", 'a&b']) assert.equal(lines({ [k]: x }), 'lines', k + ' ' + x);
  assert.equal(portfolioFault({ ...ok, files: [{ ...ok.files[0], from: evil }] }), 'files');
  assert.equal(portfolioFault({ ...ok, files: [{ ...ok.files[0], from: null, to: null }] }), null);
});

test('bought and sold on one day: nothing is left, whatever the random ids are', () => {
  for (const [a, b] of [
    ['a', 'b'],
    ['b', 'a'],
    ['short', 'a-longer-one'],
    ['a-longer-one', 'short'],
  ]) {
    const day = (o) => trade({ date: '2026-03-04', quantity: 10, ...o }),
      r = calc([day({ id: a, kind: 'buy', price: 90 }), day({ id: b, kind: 'sell', price: 95 })]);
    assert.equal(r.now.length, 0, `${a} and ${b}: ${r.now[0]?.quantity} shares left`);
    assert.equal(r.look.length, 0);
    near(r.realised, 10 * 5 * 7);
  }
});
