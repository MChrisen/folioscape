// Run: node --test test/names.test.mjs. Invented funds
import test from 'node:test';
import assert from 'node:assert/strict';
import { shorten, apart, identities, decimals, currency } from '../js/names.js';
const max = (n) => (t) => t.length <= n,
  F = ['Fjord Invest Globale Aktier Indeks KL', 'Fjord Invest Danmark Indeks KL', 'Tesla'];
test('a name that fits is left alone', () => assert.equal(shorten('Tesla', max(12)), 'Tesla'));
test('two funds from the same house do not end up with the same name', () => {
  for (const n of [30, 24, 20, 16, 12, 9]) {
    const a = F.map((x) => shorten(x, max(n), F));
    assert.equal(new Set(a).size, 3, a.join('|'));
    a.forEach((x) => assert.ok(x.length <= n, x));
  }
  assert.equal(shorten(F[0], max(16), F), 'Fjord Globale');
  assert.equal(shorten(F[1], max(9), F), 'Danmark');
});
test('one long word is cut with an ellipsis', () =>
  assert.equal(shorten('Kommunikationsselskabet', max(10)), 'Kommunika…'));
test('the same company on two exchanges', () => {
  assert.deepEqual(
    apart([
      { name: 'ASML', sym: 'ASML' },
      { name: 'ASML', sym: 'ASML.AS' },
      { name: 'Tesla', sym: 'TSLA' },
    ]),
    ['ASML\u00a0USA', 'ASML\u00a0Amsterdam', 'Tesla'],
  );
  assert.equal(shorten('ASML\u00a0Amsterdam', max(10), ['ASML\u00a0USA']), 'ASML\u00a0Amst…');
});
test('two companies with the same ticker are not each other', () => {
  const paris = { name: 'Sanofi', symbol: 'SAN', sym: 'SAN.PA', isin: 'FR0000120578' },
    madrid = { name: 'Banco Santander', symbol: 'SAN', sym: 'SAN.MC', isin: 'ES0113900J37' },
    york = { name: 'Santander ADR', symbol: 'SAN', sym: 'SAN', isin: 'US05964H1059' },
    tesla = { name: 'Tesla', symbol: 'TSLA', sym: 'TSLA', isin: 'US88160R1014' },
    unknown = { name: 'Santa', symbol: 'SAN', sym: null, isin: 'NAME:santa' };
  assert.deepEqual(identities([paris, madrid, tesla]), ['SAN.PA', 'SAN.MC', 'TSLA']);
  assert.deepEqual(
    identities([paris, york, madrid]),
    ['SAN.PA', 'SAN', 'SAN.MC'],
    'the ticker is the one without an ending',
  );
  assert.deepEqual(identities([unknown, york]), ['NAME:santa', 'SAN']);
  assert.deepEqual(identities([madrid]), ['SAN'], 'alone it keeps its ticker, so its world and its picture stay');
  assert.deepEqual(identities([{ name: 'Bakery', symbol: null, sym: null, isin: 'NAME:bakery' }]), ['Bakery']);
});
test('small prices and other currencies', () => {
  assert.deepEqual([393, 1, 0.45, 0.05, 0.0004].map(decimals), [2, 2, 2, 3, 5]);
  assert.deepEqual(currency('SEK'), ['', 'SEK']);
  assert.deepEqual(currency('USD'), ['$', '']);
});
