// Run: node --test test/board-data.test.mjs. The numbers of the real board (js/data.js) against a server in memory: two companies with the same ticker, and one whose prices have not come yet
import test from 'node:test';
import assert from 'node:assert/strict';
import { page, asked, lines, until } from './fake-page.mjs';
import { trade, flat } from './helpers.mjs';
const T = (sym, name) => trade({ isin: 'SYM:' + sym, sym, name, price: 100, currency: 'EUR', feeCurrency: 'EUR' }),
  state = {
    version: 1,
    files: [],
    manual: [T('SAN.PA', 'Sanofi'), T('SAN.MC', 'Banco Santander'), T('NEW.DE', 'Neu AG')],
    mappings: {},
    corrections: {},
    earnings: {},
    symbols: [],
    saved: 'v1',
  };
let answers = 0;
page({
  'GET /': {},
  'GET settings': { settings: { base: 'EUR', language: 'en', auto: { base: 'EUR' } }, pin: false },
  'GET portfolio': () =>
    ++answers < 2
      ? Response.json({ error: 'busy' }, { status: 503 })
      : {
          guest: { on: false },
          state,
          prices: { 'SAN.PA': flat('EUR', 100), 'SAN.MC': flat('EUR', 100) },
          waiting: ['NEW.DE'],
        },
});
const D = await import('../js/data.js'),
  id = (n) => D.HOLD.find((h) => h.n === n).t;

test('the server was slow, and the board is still not the example', () => {
  assert.equal(answers, 2);
  assert.equal(D.EXAMPLE, false);
  assert.equal(D.WAITING, true, 'and it knows that some prices are on their way');
});
test('two companies with the same ticker: each has its own report day, movement and column', () => {
  assert.notEqual(id('Sanofi'), id('Banco Santander'));
  assert.deepEqual(D.OWNED.map((x) => x.t).sort(), D.HOLD.map((x) => x.t).sort());
  const day = '2027-01-28';
  assert.deepEqual(D.earningsOn(day, { 'SAN.PA': { date: day } }), [id('Sanofi')]);
  const at = (close, price) => ({
    close,
    price,
    p: [
      [0, close],
      [100, price],
    ],
    v: 'EUR',
  });
  D.setRealDay({ stocks: { 'SAN.PA': at(100, 110), 'SAN.MC': at(100, 95) } }, 20);
  const now = Object.fromEntries(D.stocksNow(20).map((x) => [x.n, x]));
  assert.ok(Math.abs(now.Sanofi.pct - 10) < 0.1, now.Sanofi.pct);
  assert.ok(Math.abs(now['Banco Santander'].pct + 5) < 0.1, now['Banco Santander'].pct);
  assert.equal(now.Sanofi.t, id('Sanofi'));
  assert.ok(D.sinceClose(id('Sanofi'), 12, 20) !== undefined);
  assert.equal(D.HOLD.find((h) => h.t === 'NEW').without, true, 'no number is invented for the one without a price');
});
test('a portfolio saved while the line was down redraws the board, the same one does not', async () => {
  lines[0].say('saved', 'v1');
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(!asked.includes('reload'));
  lines[0].say('saved', 'v2');
  await until(() => asked.includes('reload'));
  assert.ok(asked.includes('reload'));
});
