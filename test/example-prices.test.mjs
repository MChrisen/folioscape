// Run: node --test test/example-prices.test.mjs. The invented prices belong to the example. A real portfolio must never be counted with them
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { page } from './fake-page.mjs';
import { market, trade } from './helpers.mjs';
import { EXAMPLE_PRICES } from '../js/example-prices.js';
import { Market } from '../js/portfolio/prices.js';
import { calculate } from '../js/portfolio/engine.js';
import { example } from '../js/example.js';
import { accountCurrency } from '../js/portfolio/import.js';
import { BASES } from '../js/currency.js';
page({
  'GET settings': { settings: { base: 'USD', language: 'en', auto: { base: 'USD' } }, pin: false },
  'GET portfolio': {
    guest: { on: false },
    state: {
      version: 1,
      files: [],
      manual: [trade({ isin: 'US88160R1014', sym: 'TSLA', name: 'Tesla', price: 11, currency: 'USD', quantity: 3 })],
      mappings: {},
      corrections: {},
      earnings: {},
      symbols: ['TSLA'],
      saved: 'v1',
    },
    prices: {},
    waiting: ['TSLA'],
  },
});
const D = await import('../js/data.js');

test('a real portfolio without prices counts with its own trades, not with the example', () => {
  assert.equal(D.EXAMPLE, false);
  assert.equal(D.WAITING, true);
  assert.equal(D.HOLD[0].prev, 11);
  assert.equal(D.PREV, 33);
  assert.ok(D.WEEKS >= 2, 'and there is still a history to draw');
});
test('only the board’s example knows the invented prices', () => {
  const dir = fileURLToPath(new URL('../js/', import.meta.url)),
    users = readdirSync(dir, { recursive: true }).filter(
      (f) => f.endsWith('.js') && /from '[^']*example-prices\.js'/.test(readFileSync(dir + f, 'utf8')),
    );
  assert.deepEqual(users, ['data.js']);
});
test('the example adds up in every currency', () => {
  for (const base of BASES) {
    const m = new Market(EXAMPLE_PRICES);
    m.base = base;
    const r = calculate({ ...example(m), market: m });
    assert.equal(r.now.length, 4, base);
    assert.deepEqual(r.look, [], base);
    assert.ok(r.value > 0 && r.gain > 0, base);
  }
});
test('a symbol without prices is remembered, so the server can fetch it', () => {
  const r = calculate({ files: [], manual: [trade({ isin: 'SYM:NEWX', sym: 'NEWX', name: 'New' })], market: market() });
  assert.equal(r.now[0].sym, null);
  assert.equal(r.now[0].wants, 'NEWX');
  assert.equal(calculate({ files: [], manual: [trade({})], market: market() }).now[0].wants, null);
});
test('without a single exchange rate a Saxo account counts as kroner', () => {
  const l = [{ kind: 'buy', date: '2024-03-04', quantity: 10, price: 80, currency: 'USD', money: -5600 }];
  assert.equal(accountCurrency(l, new Market()), 'DKK');
});
