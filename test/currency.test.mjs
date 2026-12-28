import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  normal,
  pair,
  dayRate,
  money,
  moneySigned,
  price,
  short,
  rollingStep,
  nameInText,
  setBase,
  homeCurrency,
  BASES,
} from '../js/currency.js';
import { setLanguage, t } from '../js/i18n.js';
import { calculate, overTime } from '../js/portfolio/engine.js';
import { market, flat, trade } from './helpers.mjs';
afterEach(() => {
  setLanguage('da');
  setBase('DKK');
});
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${m} ${a} is not ${b}`);
const line = (o) => ({
    m: 'saxo',
    id: '1',
    date: '2024-03-04',
    kind: 'buy',
    isin: 'US0000000011',
    sym: 'HILL:xnas',
    name: 'Hilltop',
    quantity: 10,
    price: 80,
    currency: 'USD',
    money: -5629,
    bankRate: 7,
    ...o,
  }),
  file = (...l) => ({ broker: 'saxo', from: '2024-01-01', to: '2026-12-01', rows: l.length, others: [], lines: l });

test('pence and other hundredths become the real currency', () => {
  assert.deepEqual(normal('GBp'), ['GBP', 0.01]);
  assert.deepEqual(normal('GBX'), ['GBP', 0.01]);
  assert.deepEqual(normal('GBP'), ['GBP', 1]);
  assert.deepEqual(normal('€'), ['EUR', 1]);
  assert.deepEqual(normal('12'), [null, 1]);
});
test('a pair for every two base currencies, always the same one whichever way it is asked', () => {
  for (const a of BASES)
    for (const b of BASES) {
      if (a === b) assert.equal(pair(a, b), null);
      else {
        assert.match(pair(a, b), /^[A-Z]{6}=X$/);
        if (a !== 'DKK' && b !== 'DKK') assert.equal(pair(a, b), pair(b, a));
      }
    }
  assert.equal(pair('USD', 'DKK'), 'USDDKK=X');
  assert.equal(pair('SEK', 'USD'), 'USDSEK=X');
});
test('an exchange rate can be had directly, turned round, or through a third currency', () => {
  const m = market();
  near(m.rate('USD', 'DKK'), 7);
  near(m.rate('DKK', 'USD'), 1 / 7);
  near(m.rate('EUR', 'USD'), 7.5 / 7);
  near(m.rate('SEK', 'GBP'), 0.7 / 8.75);
  assert.equal(m.rate('USD', 'XXX'), null);
  assert.equal(m.rate('USD', 'USD'), 1);
});
test('today’s movement of a currency, also when only the opposite pair is there', () => {
  const A = {
    'EURUSD=X': {
      close: 1.25,
      price: 1.2,
      p: [
        [0, 1.25],
        [9, 1.2],
      ],
    },
  };
  near(dayRate(A, 'USD', 'EUR').price, 1 / 1.2);
  assert.equal(dayRate(A, 'EUR', 'USD').price, 1.2);
  assert.equal(dayRate(A, 'USD', 'USD').price, 1);
  assert.equal(dayRate(A, 'NOK', 'USD'), null);
});
test('money is written the way each language does it', () => {
  assert.equal(money(1234.4), '1.234\u00a0kr.');
  assert.equal(money(1234, { cur: 'USD' }), '1.234\u00a0$');
  assert.equal(moneySigned(-5), '−5\u00a0kr.');
  assert.equal(price(397.33, 'USD'), '$397,33');
  assert.equal(price(397.33, 'DKK'), '397,33\u00a0kr.');
  setLanguage('en', 'en-US');
  assert.equal(money(1234, { cur: 'USD' }), '$1,234');
  assert.equal(money(1234, { cur: 'DKK' }), 'DKK\u00a01,234');
  assert.equal(moneySigned(-1234, { cur: 'GBP' }), '−£1,234');
  assert.equal(price(0.1234, 'USD'), '$0.1234');
  assert.equal(money(-0.2, { cur: 'USD' }), '$0');
});
test('what a holding is worth is said shortly from one million on', () => {
  const T = [45, 612, 4512, 9960, 10400, 917400, 999600, 2073000, 9995000, 13406000, 99960000, 134100000];
  const nb = (s) => s.replaceAll('\u00a0', ' ');
  assert.deepEqual(
    T.map((x) => nb(short(x))),
    '45 kr.|612 kr.|4.500 kr.|10.000 kr.|10.000 kr.|917.000 kr.|1,00 mio. kr.|2,07 mio. kr.|10,0 mio. kr.|13,4 mio. kr.|100 mio. kr.|134 mio. kr.'.split(
      '|',
    ),
  );
  assert.equal(nb(short(2073000, { cur: 'USD' })), '2,07 mio. $');
  assert.equal(nb(short(2073000, { cur: 'SEK' })), '2,07 mio. SEK');
  setLanguage('en', 'en-US');
  assert.equal(nb(short(2073000)), 'DKK 2.07M');
  assert.equal(nb(short(917400)), 'DKK 917K');
  assert.equal(nb(short(4512)), 'DKK 4,500');
  assert.equal(short(917400, { code: false }), '917,000');
  assert.equal(short(2073000, { code: false }), '2.07M');
  assert.equal(short(2073000, { cur: 'USD', code: false }), '$2.07M');
  assert.equal(short(917400, { cur: 'USD' }), '$917,000');
  assert.equal(short(45, { cur: 'USD' }), '$45');
});
test('the name of a currency in the middle of a sentence', () => {
  assert.equal(t('start.now', { language: 'Dansk', currency: nameInText('DKK') }), 'Dansk, regnet i danske kroner');
  setLanguage('en', 'en-US');
  assert.deepEqual(['USD', 'EUR', 'DKK'].map(nameInText), ['US dollars', 'euros', 'Danish kroner']);
});
test('while the history grows the step follows the size of the portfolio, and no value rolls as zero', () => {
  assert.deepEqual([0, 45, 999, 4500, 98000, 1.1e6, 4.2e7].map(rollingStep), [1, 1, 1, 10, 100, 1e4, 1e5]);
});
test('the ending of a symbol tells the currency', () => {
  assert.equal(homeCurrency('HILL'), 'USD');
  assert.equal(homeCurrency('HILL-B.CO'), 'DKK');
  assert.equal(homeCurrency('HILL.DE'), 'EUR');
  assert.equal(homeCurrency('HILL.XX'), null);
});

test('in kroner the bank’s own amount counts, exactly', () => {
  const r = calculate({ files: [file(line())], market: market() });
  near(r.cost, 5629);
  near(r.value, 7000);
  assert.equal(r.roughly.quantity, 0);
});
test('in the share’s currency the bank’s amount is turned back with the bank’s own rate, not with a guess', () => {
  const r = calculate({ files: [file(line({ bankRate: 7.036 }))], market: market({}, 'USD') });
  near(r.cost, 5629 / 7.036);
  near(r.value, 1000);
  assert.equal(r.roughly.quantity, 0);
});
test('the bank’s rate may be written the other way round', () => {
  near(calculate({ files: [file(line({ bankRate: 1 / 7.036 }))], market: market({}, 'USD') }).cost, 5629 / 7.036);
});
test('in a third currency it is converted with the market’s rate and marked as approximate', () => {
  const r = calculate({ files: [file(line())], market: market({}, 'EUR') });
  near(r.cost, 5629 / 7.5);
  near(r.value, (1000 * 7) / 7.5);
  assert.deepEqual(r.roughly, { quantity: 1, currencies: ['DKK'] });
});
test('changing the currency changes every number and nothing else', () => {
  const state = {
      files: [file(line(), line({ id: '2', date: '2025-02-03', kind: 'sell', quantity: 4, price: 90, money: 2510 }))],
      manual: [trade({ isin: 'SYM:FOLD', sym: 'FOLD', name: 'Fold', quantity: 6, price: 40 })],
    },
    dkk = calculate({ ...state, market: market() });
  for (const [base, rate] of [
    ['EUR', 7.5],
    ['GBP', 8.75],
    ['SEK', 0.7],
  ]) {
    const m = market({}, base),
      r = calculate({ ...state, market: m });
    near(r.value, dkk.value / rate, base);
    near(r.cost, dkk.cost / rate, base);
    near(r.realised, dkk.realised / rate, base);
    assert.deepEqual(
      r.now.map((x) => [x.isin, x.quantity, x.price, x.currency]),
      dkk.now.map((x) => [x.isin, x.quantity, x.price, x.currency]),
    );
    const t = overTime(r, m),
      u = overTime(dkk, market()),
      i = t.weeks.indexOf('2024-06-07');
    near(t.now[0].v[i], u.now[0].v[i] / rate, 'history');
  }
  near(calculate({ ...state, market: market() }).value, dkk.value, 'and back again');
});
test('a file from an account in another currency', () => {
  const r = calculate({
    files: [file(line({ money: -804, moneyCurrency: 'EUR', bankRate: undefined }))],
    market: market({}, 'EUR'),
  });
  near(r.cost, 804);
  assert.equal(r.roughly.quantity, 0);
  near(
    calculate({ files: [file(line({ money: -804, moneyCurrency: 'EUR', bankRate: undefined }))], market: market() })
      .cost,
    804 * 7.5,
  );
});
test('a share quoted in pence', () => {
  const r = calculate({
    files: [],
    manual: [trade({ isin: 'SYM:PENN.L', sym: 'PENN.L', name: 'Penny', quantity: 100, price: 2.5, currency: 'GBP' })],
    market: market({ 'PENN.L': flat('GBP', 3) }, 'GBP'),
  });
  near(r.value, 300);
  near(r.cost, 250);
});
