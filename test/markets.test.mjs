// Run: node --test test/markets.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status, holiday, tradingDay, tradeDate, nextDay, times, localTime, useMarket } from '../js/time.js';
import { marketOf, resolveMarket, marketOfSymbol } from '../js/markets.js';
import { reportsOn } from '../js/reports.js';
import { portfolioFault } from '../js/portfolio/validate.js';
import { clean, faults, resolve } from '../js/settings-schema.js';
import { pause, earningsDay } from '../tools/day.mjs';
const u = (s) => Date.parse(s),
  on = (code, fn) => {
    useMarket(code);
    try {
      fn();
    } finally {
      useMarket(null);
    }
  },
  shut = (y) => {
    const h = [];
    for (let d = Date.UTC(y, 0, 1); d < Date.UTC(y + 1, 0, 1); d += 864e5) {
      const s = new Date(d).toISOString().slice(0, 10);
      if (holiday(s) && ![0, 6].includes(new Date(d).getUTCDay())) h.push(s.slice(5));
    }
    return h;
  };
test('the largest share of portfolio value decides the market by default, and explicit choice overrides it', () => {
  assert.equal(
    marketOf([
      ['TSLA', 1],
      ['NOVO-B.CO', 99],
    ]),
    'CO',
    'a small US holding must not force a 99% Danish portfolio onto New York time',
  );
  assert.equal(
    marketOf([
      ['TSLA', 60],
      ['NOVO-B.CO', 40],
    ]),
    null,
    'majority US value follows New York',
  );
  assert.equal(
    marketOf([
      ['TSLA', 50],
      ['NOVO-B.CO', 50],
    ]),
    null,
    'exact tie prefers New York deterministically',
  );
  assert.equal(
    marketOf([
      ['NOVO-B.CO', 50],
      ['VOLV-B.ST', 99],
      ['DSV.CO', 60],
      ['SEKDKK=X', 0],
    ]),
    'CO',
  );
  assert.equal(marketOf([['0700.HK', 1]]), null);
  assert.equal(marketOf([]), null);

  /* Explicit user preference in settings overrides largest-share default */
  const mostlyDanish = [
    ['TSLA', 10],
    ['NOVO-B.CO', 90],
  ];
  assert.equal(resolveMarket(null, mostlyDanish), 'CO');
  assert.equal(resolveMarket('US', mostlyDanish), null);
  assert.equal(resolveMarket('DE', mostlyDanish), 'DE');
  assert.equal(resolveMarket('ST', [['TSLA', 100]]), 'ST');
  assert.equal(marketOfSymbol('NOVO-B.CO'), 'CO');
  assert.equal(marketOfSymbol('TSLA'), null);
  assert.equal(marketOfSymbol('USDDKK=X'), null);

  /* Settings schema accepts null, 'US', and known exchange codes */
  assert.deepEqual(faults({ market: null }), []);
  assert.deepEqual(faults({ market: 'US' }), []);
  assert.deepEqual(faults({ market: 'CO' }), []);
  assert.deepEqual(faults({ market: 'MARS' }), ['market']);
  assert.equal(clean({ market: 'CO' }).market, 'CO');
  assert.equal(clean({ market: 'MARS' }).market, null);
  assert.equal(resolve({ market: 'US' }, {}).market, 'US');
});
test('per-stock exchange calendar keeps earnings dates accurate across mixed markets without shifting the board clock', () => {
  /* 2027-02-15 is US Presidents' Day (NYSE closed), while Copenhagen is open */
  assert.deepEqual(earningsDay('2027-02-15', false, marketOfSymbol('NOVO-B.CO')), {
    date: '2027-02-15',
    before: false,
  });
  assert.deepEqual(earningsDay('2027-02-15', false, marketOfSymbol('AAPL')), {
    date: '2027-02-16',
    before: true,
  });
  assert.equal(reportsOn('2027-02-15', { own: '2027-02-15', market: 'CO' }), true);
  assert.equal(reportsOn('2027-02-15', { own: '2027-02-15', market: null }), false);
  assert.equal(reportsOn('2027-02-16', { own: '2027-02-15', market: null }), true);

  /* Even when board follows Copenhagen, US stock earnings still respect NYSE holidays */
  on('CO', () => {
    assert.deepEqual(earningsDay('2027-02-15', false, marketOfSymbol('AAPL')), {
      date: '2027-02-16',
      before: true,
    });
    assert.deepEqual(earningsDay('2027-03-25', false, marketOfSymbol('NOVO-B.CO')), {
      date: '2027-03-30',
      before: true,
    });
    assert.deepEqual(earningsDay('2027-03-25', false, marketOfSymbol('AAPL')), {
      date: '2027-03-25',
      before: false,
    });
  });

  /* Manual earnings accept {date, when} alongside plain YYYY-MM-DD strings */
  const base = { version: 1, files: [], manual: [], mappings: {}, corrections: {}, hidden: {} };
  assert.equal(
    portfolioFault({
      ...base,
      earnings: {
        A: '2027-01-27',
        B: { date: '2027-01-27', when: 'before' },
        C: { date: '2027-01-27', when: 'after' },
      },
    }),
    null,
  );
  assert.equal(portfolioFault({ ...base, earnings: { A: { date: '2027-01-27', when: 'noon' } } }), 'earnings');
  assert.equal(reportsOn('2027-01-27', { own: { date: '2027-01-27', when: 'before' }, after: false }), true);
  assert.equal(reportsOn('2027-01-27', { own: { date: '2027-01-27', when: 'before' }, after: true }), false);
  assert.equal(reportsOn('2027-01-27', { own: { date: '2027-01-27', when: 'after' }, after: true }), true);
});
test('a Copenhagen day: closed, open, closed', () =>
  on('CO', () => {
    const s = (t) => {
      const x = status(u('2027-01-20T' + t + '+01:00'));
      return [x.session, x.name, x.next];
    };
    assert.deepEqual(s('04:00'), ['night', 'Børsen er lukket', 'Børsen åbner om 5 t']);
    assert.deepEqual(s('08:30'), ['morning', 'Børsen er lukket', 'Børsen åbner om 30 min']);
    assert.deepEqual(s('10:05'), ['day', 'Børsen er åben', 'Lukker om 6 t 55 min']);
    assert.deepEqual(s('20:00'), ['evening', 'Børsen er lukket', 'Børsen åbner i morgen kl. 09.00']);
    const t = times('2027-01-20');
    assert.deepEqual(
      [t.start, t.end].map((x) => localTime(x).clock),
      ['03.00', '02.00'],
    );
    assert.equal(tradeDate(u('2027-01-21T02:59+01:00')), '2027-01-20');
  }));
test('Copenhagen is open on a US holiday and closed on its own', () =>
  on('CO', () => {
    assert.ok(tradingDay('2027-02-15'));
    assert.equal(status(u('2027-03-25T10:00+01:00')).name, 'Skærtorsdag');
    assert.equal(nextDay('2027-03-24'), '2027-03-30');
    assert.deepEqual(shut(2027), ['01-01', '03-25', '03-26', '03-29', '05-06', '05-07', '05-17', '12-24', '12-31']);
  }));
test('London moves its days, and Stockholm has Midsummer Eve', () => {
  on('L', () => {
    assert.deepEqual(shut(2027), ['01-01', '03-26', '03-29', '05-03', '05-31', '08-30', '12-27', '12-28']);
    assert.equal(localTime(times('2027-01-20').open).clock, '09.00');
  });
  on('ST', () => assert.equal(status(u('2027-06-25T10:00+02:00')).name, 'Midsommeraften'));
});
test('no hurry while a European exchange is closed, but on time when it opens', () =>
  on('CO', () => {
    assert.equal(pause(u('2027-01-20T20:00+01:00')), 6e5);
    assert.equal(pause(u('2027-01-20T08:59+01:00')), 65e3);
    assert.equal(pause(u('2027-01-20T09:01+01:00')), 3e4);
  }));
test('New York is untouched afterwards', () => {
  assert.equal(status(u('2027-02-15T10:00Z')).name, 'Presidents’ Day');
  assert.equal(status(u('2027-01-20T04:00+01:00')).name, 'Overnight');
});
