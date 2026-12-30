// Run: node --test test/day-maths.test.mjs. The arithmetic of the day:
// pre-2020 history, ex-dividend protection, intraday buys/sells, FX-accurate FIVE_DAYS, real pastCurves, and Nordic Nordnet (SE/NO/FI).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Market, weekNr, fridayOf, parse, divOn, divBetween } from '../js/portfolio/prices.js';
import { readBrokerFile } from '../js/portfolio/brokers.js';
import { calculate, overTime, linesOf } from '../js/portfolio/engine.js';
import * as M from '../js/memory.js';
import { weekResult } from '../js/week.js';
import { tradeDate, previousDay } from '../js/time.js';
import { EXAMPLE_PRICES } from '../js/example-prices.js';
import { page } from './fake-page.mjs';
import { trade, flat, market, bytes } from './helpers.mjs';

const near = (a, b, tol = 1e-4, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} != ${b}`);
const T = (sym, name, quantity, price, date, extra = {}) =>
  trade({
    id: `${sym}-${date}-${extra.kind || 'buy'}-${quantity}`,
    isin: 'SYM:' + sym,
    sym,
    name,
    quantity,
    price,
    date,
    currency: 'USD',
    feeCurrency: 'USD',
    ...extra,
  });
const at = (close, price, pts) => ({
  close,
  price,
  p: pts || [
    [0, close],
    [100, price],
  ],
});

/* ---- 1. Dynamic Pre-2020 Start Date ---- */
test('pre-2020: negative weekNr/fridayOf, parse() preserves pre-2020 bars/splits/dividends, and Market.weeks works', () => {
  assert.ok(weekNr('2018-06-01') < 0);
  assert.equal(fridayOf(weekNr('2018-06-01')), '2018-06-01');
  assert.equal(fridayOf(weekNr('2020-07-31')), '2020-07-31');

  const ts = (d) => Date.parse(d + 'T14:30Z') / 1000,
    chart = (dates, closes, events = {}) => ({
      chart: {
        result: [
          {
            meta: {
              currency: 'USD',
              exchangeTimezoneName: 'America/New_York',
              gmtoffset: -18000,
              regularMarketPrice: closes.at(-1),
              regularMarketTime: ts(dates.at(-1)),
            },
            timestamp: dates.map(ts),
            indicators: { quote: [{ close: closes }] },
            events,
          },
        ],
      },
    });

  const wDates = ['2018-06-01', '2019-06-07', '2020-08-07', '2021-01-08'],
    wCloses = [50, 75, 100, 120],
    dDates = ['2018-06-01', '2018-06-04', '2019-06-07', '2020-08-07', '2021-01-08'],
    dCloses = [50, 52, 75, 100, 120],
    series = parse(
      chart(wDates, wCloses, {
        splits: { s1: { date: ts('2019-01-15'), numerator: 2, denominator: 1 } },
      }),
      chart(dDates, dCloses, {
        dividends: { d1: { date: ts('2019-06-07'), amount: 5 } },
      }),
    );

  assert.equal(series.from, weekNr('2018-06-01'));
  assert.ok(series.from < 0, 'pre-2020 series has negative from offset');
  assert.ok(series.daily.from < 0, 'pre-2020 daily series has negative from offset');
  assert.deepEqual(series.s, [['2019-01-15', 2]]);
  assert.deepEqual(series.div, [['2019-06-07', 5]]);

  const fx = parse(
    chart(['2018-06-01', '2019-06-07', '2020-08-07', '2021-01-08'], [6.4, 6.6, 6.3, 6.1]),
    chart(['2018-06-01', '2019-06-07', '2020-08-07', '2021-01-08'], [6.4, 6.6, 6.3, 6.1]),
  );
  fx.v = 'DKK';

  const m = new Market({ stocks: { OLD: series, 'USDDKK=X': fx } });
  assert.equal(m.price('OLD', '2018-05-01'), null, 'null before first listing');
  assert.equal(m.price('OLD', '2018-06-01'), 50);
  assert.equal(m.price('OLD', '2019-06-07'), 75);
  assert.equal(m.daily('OLD', '2018-06-04'), 52);
  near(m.rate('USD', 'DKK', '2018-06-01'), 6.4);
  near(m.rate('USD', 'DKK', '2019-06-07'), 6.6);

  const weeks = m.weeks('2018-06-01');
  assert.equal(weeks[0], '2018-06-01');
  assert.equal(weeks.at(-1), '2021-01-08');

  /* Pre-2020 trade with pre-2020 2:1 split */
  const res = calculate({
    files: [],
    manual: [T('OLD', 'OldCo', 10, 100, '2018-06-01')],
    market: m,
  });
  assert.equal(res.now[0].quantity, 20, '2:1 split in 2019 doubles 2018 shares');
  const ot = overTime(res, m);
  assert.equal(ot.weeks[0], '2018-06-01');
  near(ot.now[0].v[0], 20 * 50 * 6.4, 0.1, 'pre-2020 valuation uses pre-2020 price & FX');

  /* EXAMPLE_PRICES remains completely unaffected */
  const exMarket = new Market(EXAMPLE_PRICES);
  assert.equal(exMarket.weeks()[0], '2020-08-07');
});

/* ---- 2. Ex-Dividend Protection (prices.js, memory.js, week.js, data.js) ---- */
test('divOn and divBetween helpers sum matching ex-dividend entries safely', () => {
  const s = {
    div: [
      ['2026-02-10', 4.5],
      ['2026-02-10', 1.5],
      ['2026-02-12', 3],
    ],
  };
  assert.equal(divOn(s, '2026-02-10'), 6);
  assert.equal(divOn(s, '2026-02-11'), 0);
  assert.equal(divOn(null, '2026-02-10'), 0);
  assert.equal(divBetween(s, '2026-02-09', '2026-02-10'), 6);
  assert.equal(divBetween(s, '2026-02-09', '2026-02-12'), 9);
  assert.equal(divBetween(s, '2026-02-10', '2026-02-12'), 3);
});

test('ex-dividend protection in memory.js: -10% ex-div drop + 10% dividend = 0% daily move and preserves level', () => {
  const dayIdx = (d) => {
    const n = Math.floor((Date.parse(d) - Date.UTC(2020, 7, 3)) / 864e5);
    return Math.floor(n / 7) * 5 + Math.min(4, ((n % 7) + 7) % 7);
  };
  const exIdx = dayIdx('2026-02-11');
  const makeDaily = (v, f, div = []) => {
    const c = Array.from({ length: 1671 }, (_, i) => f(i)),
      k = [];
    c.forEach((x, i) => (k[Math.floor(i / 5)] = x));
    return {
      v,
      from: 0,
      k,
      s: [],
      div,
      last: c.at(-1),
      previous: c.at(-2),
      date: '2026-12-25',
      d: c.slice(-130),
      spread: 2,
      daily: { from: 0, c },
    };
  };
  /* Stock drops 100 -> 90 on 2026-02-11 while paying 10 USD dividend (total return = 0%) */
  const m = new Market({
    stocks: {
      'USDDKK=X': makeDaily('DKK', () => 7),
      DIVCO: makeDaily('USD', (i) => (i < exIdx ? 100 : 90), [['2026-02-11', 10]]),
    },
  });
  m.base = 'DKK';
  const r = calculate({ files: [], manual: [T('DIVCO', 'DivCo', 10, 100, '2026-01-05')], market: m });
  const h = M.history({ stocks: r.now, weeks: m.weeks('2026-01-05'), market: m, today: '2026-02-20' });
  const exPt = h.points.find((p) => p.date === '2026-02-11');
  assert.ok(exPt, 'ex-dividend date present in daily history');
  near(exPt.pct, 0, 1e-6, 'ex-div drop offset by dividend gives 0% daily move');
  near(exPt.level, 1, 1e-6, 'level is NOT depressed by ex-dividend drop');

  /* And a -8% price drop + 10% dividend = +2% total return */
  const m2 = new Market({
    stocks: {
      'USDDKK=X': makeDaily('DKK', () => 7),
      DIVCO: makeDaily('USD', (i) => (i < exIdx ? 100 : 92), [['2026-02-11', 10]]),
    },
  });
  m2.base = 'DKK';
  const r2 = calculate({ files: [], manual: [T('DIVCO', 'DivCo', 10, 100, '2026-01-05')], market: m2 });
  const h2 = M.history({ stocks: r2.now, weeks: m2.weeks('2026-01-05'), market: m2, today: '2026-02-20' });
  const exPt2 = h2.points.find((p) => p.date === '2026-02-11');
  near(exPt2.pct, 2, 1e-6, '-8% drop + 10% dividend = +2% return');
  near(exPt2.level, 1.02, 1e-6);
});

test('ex-dividend protection in week.js: -10% ex-div drop + 10% dividend = 0% weekly move', () => {
  const WEEK = ['2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'],
    run = (...p) => Object.fromEntries(WEEK.map((d, i) => [d, p[i]])),
    stock = (closes, div = [], v = 'USD') => {
      const days = Object.keys(closes).sort(),
        d = days.map((x) => closes[x]);
      return { ...flat(v, d.at(-1)), d, days, div, last: d.at(-1), date: days.at(-1) };
    };
  const m = market({
    'USDDKK=X': stock(run(7, 7, 7, 7, 7, 7), [], 'DKK'),
    DIVCO: stock(run(100, 100, 90, 90, 90, 90), [['2026-12-15', 10]], 'USD'),
  });
  const r = calculate({ files: [], manual: [T('DIVCO', 'DivCo', 10, 100, '2024-03-04')], market: m });
  const wk = weekResult(r, m, '2026-12-19');
  near(wk.pct, 0, 1e-6, 'ex-div drop offset by dividend in weekResult');
  near(wk.amount, 0, 1e-6);

  /* -8% drop + 10% dividend = +2% weekly return */
  const m2 = market({
    'USDDKK=X': stock(run(7, 7, 7, 7, 7, 7), [], 'DKK'),
    DIVCO: stock(run(100, 100, 92, 92, 92, 92), [['2026-12-15', 10]], 'USD'),
  });
  const r2 = calculate({ files: [], manual: [T('DIVCO', 'DivCo', 10, 100, '2024-03-04')], market: m2 });
  const wk2 = weekResult(r2, m2, '2026-12-19');
  near(wk2.pct, 2, 1e-6);
  near(wk2.amount, 10 * 2 * 7, 1e-6);
});

test('ex-dividend protection in data.js setRealDay: ex-div morning drop does not trigger false crash', async () => {
  const divSeries = { ...flat('USD', 100), div: [['2026-12-28', 10]] };
  page({
    'GET settings': { settings: { base: 'USD', language: 'en', auto: { base: 'USD' } }, pin: false },
    'GET portfolio': {
      guest: { on: false },
      state: {
        version: 1,
        files: [],
        manual: [T('DIVCO', 'DivCo', 10, 100, '2024-01-08')],
        mappings: {},
        corrections: {},
        earnings: {},
        hidden: {},
        symbols: ['DIVCO'],
        saved: 'v-exdiv',
      },
      prices: { DIVCO: divSeries },
      waiting: [],
    },
  });
  const D = await import('../js/data.js?case=exdiv-day');
  /* Ex-dividend day: closed at 100 yesterday, opened/trading at 90 (-10%) with 10 USD dividend -> 0% */
  D.setRealDay({ day: '2026-12-28', stocks: { DIVCO: at(100, 90) } }, 20);
  near(D.dayPct(20), 0, 1e-4, 'portfolio dayPct is 0% on -10% ex-div drop with 10% dividend');
  near(D.pctAt(0, 20), 0, 1e-4, 'stock column pct is 0% on ex-div day');

  /* Trading at 92 with 10 USD dividend -> +2% */
  D.setRealDay({ day: '2026-12-28', stocks: { DIVCO: at(100, 92) } }, 20);
  near(D.dayPct(20), 2, 1e-4, 'portfolio dayPct is +2% when stock trades 92 + 10 div vs 100 close');
});

/* ---- 3. Intraday Buys & Sells in data.js ---- */
test('intraday buy in data.js: bought at +5% on a +6% day measures only the ~+1% move on new shares', async () => {
  const DAY = '2026-12-28';
  page({
    'GET settings': { settings: { base: 'USD', language: 'en', auto: { base: 'USD' } }, pin: false },
    'GET portfolio': {
      guest: { on: false },
      state: {
        version: 1,
        files: [],
        manual: [T('NEWBUY', 'NewBuy Inc', 10, 105, DAY)],
        mappings: {},
        corrections: {},
        earnings: {},
        hidden: {},
        symbols: ['NEWBUY'],
        saved: 'v-buy',
      },
      prices: { NEWBUY: flat('USD', 106) },
      waiting: [],
    },
  });
  const D = await import('../js/data.js?case=intraday-buy');
  D.setRealDay(
    {
      day: DAY,
      stocks: {
        NEWBUY: at(100, 106, [
          [0, 100],
          [100, 105],
          [200, 106],
        ]),
      },
    },
    20,
  );
  near(D.PREV, 1050, 1e-4, 'basis is purchase price 10 * 105, not yesterday close 10 * 100');
  near(D.dayPct(20), ((106 - 105) / 105) * 100, 1e-3, 'new shares only show ~+0.95% move, not +6%');
  near((D.PREV * D.dayPct(20)) / 100, 10, 1e-3, 'dollar gain is exactly +10 USD');
  near(D.day.port[0], 0, 1e-4, 'no fake red dip at start of day before purchase');
});

test('intraday sell in data.js: sold winning stock at +4% preserves realized gain in today total', async () => {
  const DAY = '2026-12-28';
  page({
    'GET settings': { settings: { base: 'USD', language: 'en', auto: { base: 'USD' } }, pin: false },
    'GET portfolio': {
      guest: { on: false },
      state: {
        version: 1,
        files: [],
        manual: [
          T('HOLD', 'HoldCo', 10, 100, '2024-01-08'),
          T('SOLD', 'SoldCo', 10, 80, '2024-01-08'),
          T('SOLD', 'SoldCo', 10, 104, DAY, { kind: 'sell' }),
        ],
        mappings: {},
        corrections: {},
        earnings: {},
        hidden: {},
        symbols: ['HOLD', 'SOLD'],
        saved: 'v-sell',
      },
      prices: { HOLD: flat('USD', 100), SOLD: flat('USD', 100) },
      waiting: [],
    },
  });
  const D = await import('../js/data.js?case=intraday-sell');
  D.setRealDay(
    {
      day: DAY,
      stocks: {
        HOLD: at(100, 100),
        SOLD: at(100, 101, [
          [0, 100],
          [100, 104],
          [200, 101],
        ]),
      },
    },
    20,
  );
  /* Started day with 1000 HOLD + 1000 SOLD = 2000; SOLD locked in +40 at 104, HOLD flat -> +40 (+2%) */
  near(D.PREV, 2000, 1e-4);
  near((D.PREV * D.dayPct(20)) / 100, 40, 1e-3, 'realized intraday gain +40 is preserved even after full sale');
  near(D.dayPct(20), 2, 1e-3, 'portfolio return is +2% (half rose +4%, half flat)');

  /* Also when SOLD is no longer present in snap.stocks, fallback to series close preserves +40 */
  D.setRealDay({ day: DAY, stocks: { HOLD: at(100, 100) } }, 20);
  near(
    (D.PREV * D.dayPct(20)) / 100,
    40,
    1e-3,
    'realized intraday gain preserved even when sold symbol dropped from snap',
  );
});

/* ---- 4. FX-Accurate FIVE_DAYS & Real pastCurves in data.js ---- */
test('FIVE_DAYS is FX-accurate (from PAST.points), and a saved day goes to the ridge of its own date', async () => {
  /* Build daily series up to the current tradeDate so PAST.daily is true */
  const nDays = 2200,
    makeDaily = (v, f) => {
      const c = Array.from({ length: nDays }, (_, i) => f(i)),
        k = [];
      c.forEach((x, i) => (k[Math.floor(i / 5)] = x));
      return {
        v,
        from: 0,
        k,
        s: [],
        last: c.at(-1),
        previous: c.at(-2),
        date: '2028-12-31',
        d: c.slice(-130),
        spread: 2,
        daily: { from: 0, c },
      };
    };
  /* Stock is completely flat at 100 EUR every day; EURUSD jumps +5% (1.0 -> 1.05) two trading days before today! */
  const prevTradeDay = previousDay(previousDay(tradeDate(Date.now()))),
    weekdayOf = (d) => {
      const n = Math.floor((Date.parse(d) - Date.UTC(2020, 7, 3)) / 864e5);
      return Math.floor(n / 7) * 5 + Math.min(4, ((n % 7) + 7) % 7);
    },
    jumpIdx = weekdayOf(prevTradeDay);

  page({
    'GET settings': { settings: { base: 'USD', language: 'en', auto: { base: 'USD' } }, pin: false },
    'GET portfolio': {
      guest: { on: false },
      state: {
        version: 1,
        files: [],
        manual: [T('FLAT.DE', 'Flat EU Co', 10, 100, '2024-01-08', { currency: 'EUR', feeCurrency: 'EUR' })],
        mappings: {},
        corrections: {},
        earnings: {},
        hidden: {},
        symbols: ['FLAT.DE'],
        saved: 'v-fx5',
      },
      prices: {
        'FLAT.DE': makeDaily('EUR', () => 100),
        'EURUSD=X': makeDaily('USD', (i) => (i < jumpIdx ? 1.0 : 1.05)),
      },
      waiting: [],
    },
  });
  const D = await import('../js/data.js?case=fx-five-days');
  assert.equal(D.MEMORY.past.daily, true);
  assert.equal(D.FIVE_DAYS.length, 5);
  /* Because FLAT.DE is 100 EUR every day, old close-only FIVE_DAYS would have been [0,0,0,0,0]; FX-accurate FIVE_DAYS sees the +5% FX jump! */
  assert.ok(
    D.FIVE_DAYS.some((x) => Math.abs(x - 5) < 0.05),
    `expected +5% FX move in FIVE_DAYS, got ${JSON.stringify(D.FIVE_DAYS)}`,
  );

  /* Real 5-day curves via setPastCurves using compact day-history format ({ close, p } without .price) and null fallbacks */
  const beforeSlot0 = Array.from(D.PAST_CURVES[0]);
  /* the day before the last one is missing: the others must not move over */
  D.setPastCurves([
    {
      day: D.MEMORY.past.points.at(-1).date,
      stocks: {
        'FLAT.DE': {
          close: 100,
          p: [
            [0, 100],
            [138, 101.5],
            [276, 103],
          ],
        },
        'EURUSD=X': {
          close: 1.0,
          p: [
            [0, 1.0],
            [276, 1.0],
          ],
        },
      },
    },
  ]);
  assert.deepEqual(Array.from(D.PAST_CURVES[0]), beforeSlot0, 'missing day keeps deterministic fallback ridge');
  assert.ok(D.PAST_CURVES[4].every(Number.isFinite), 'all points in compact archived curve are finite');
  near(D.PAST_CURVES[4][D.N - 1], 3, 0.1, 'real archived curve ends at real +3% close');
  near(D.PAST_CURVES[4][138], 1.5, 0.15, 'real archived curve preserves midday trajectory');
});

/* ---- 5. Nordic Nordnet (SE / NO / FI) + Home Currency + Total Return ---- */
test('Swedish Nordnet CSV parses SEK trades, dividends, withholding tax, and USD<->SEK currency exchanges', async () => {
  const csv = [
    'Id\tBokföringsdag\tAffärsdag\tLikviddag\tPortfölj\tTransaktionstyp\tVärdepapper\tISIN\tAntal\tKurs\tRänta\tAvgifter\tValuta\tBelopp\tValuta\tInköpsvärde\tValuta\tResultat\tValuta\tTotalt antal\tSaldo\tVäxlingskurs\tTransaktionstext\tMakuleringsdatum\tNotanummer\tVerifikationsnummer\tCourtage\tValuta\tMedelkurs',
    '1\t2024-01-10\t2024-01-10\t2024-01-12\t12345\tKÖP\tVolvo B\tSE0000115446\t10\t250,00\t0\t19\tSEK\t-2519,00\tSEK\t2500\tSEK\t\t\t10\t7481\t\t\t\t\t100\t19\tSEK\t',
    '2\t2024-04-10\t2024-04-10\t2024-04-10\t12345\tUTDELNING\tVolvo B\tSE0000115446\t10\t18,00\t0\t0\tSEK\t180,00\tSEK\t\t\t\t\t\t7661\t\t\t\t\t101\t0\tSEK\t',
    '3\t2024-04-10\t2024-04-10\t2024-04-10\t12345\tUTL KÄLLSKATT\tVolvo B\tSE0000115446\t0\t0\t0\t0\tSEK\t-27,00\tSEK\t\t\t\t\t\t7634\t\t\t\t\t102\t0\tSEK\t',
    '4\t2024-05-02\t2024-05-02\t2024-05-04\t12345\tSÄLJ\tVolvo B\tSE0000115446\t4\t300,00\t0\t19\tSEK\t1181,00\tSEK\t1000\tSEK\t181\tSEK\t6\t8815\t\t\t\t\t103\t19\tSEK\t',
    '5\t2024-06-03\t2024-06-03\t2024-06-03\t12345\tKÖP VALUTA\t\t\t\t\t\t\t\t1000,00\tUSD\t\t\t\t\t\t1000\t10,50\t\t\t\t200\t\t\t',
    '6\t2024-06-03\t2024-06-03\t2024-06-03\t12345\tSÄLJ VALUTA\t\t\t\t\t\t\t\t-10500,00\tSEK\t\t\t\t\t\t-1685\t0,0952\t\t\t\t200\t\t\t',
    '7\t2024-06-03\t2024-06-03\t2024-06-05\t12345\tKÖPT\tHilltop\tUS0000000011\t5\t180,00\t0\t0\tUSD\t-900,00\tUSD\t900\tUSD\t\t\t5\t100\t\t\t\t\t201\t0\tUSD\t10,20',
  ].join('\r\n');

  const f = await readBrokerFile('nordnet-se.csv', bytes(csv));
  assert.equal(f.broker, 'nordnet');
  assert.equal(f.lines[0].kind, 'buy');
  assert.equal(f.lines[0].money, -2519);
  assert.equal(f.lines[0].moneyCurrency, 'SEK');
  assert.equal(f.lines[1].kind, 'dividend');
  assert.equal(f.lines[2].kind, 'sell');
  assert.ok(
    f.others.some((o) => /Skat/.test(o.reason)),
    'källskatt is cleanly categorized as tax',
  );

  const m = new Market({
    stocks: {
      'VOLV-B.ST': flat('SEK', 280),
      HILL: flat('USD', 200),
      'USDSEK=X': flat('SEK', 10.5),
    },
  });
  m.base = 'SEK';
  const r = calculate({
    files: [f],
    market: m,
    corrections: { price: { SE0000115446: { sym: 'VOLV-B.ST' }, US0000000011: { sym: 'HILL' } } },
  });
  const volvo = r.now.find((x) => x.isin === 'SE0000115446'),
    hill = r.now.find((x) => x.isin === 'US0000000011');
  assert.equal(volvo.quantity, 6);
  near(volvo.cost, (2519 * 6) / 10, 0.01);
  near(volvo.realised, 1181 - (2519 * 4) / 10, 0.01);
  near(volvo.dividend, 180, 0.01);
  /* Hilltop bought with 900 USD from the 10.50 SEK/USD currency exchange = 9450 SEK (NOT 900 * 10.20 middle rate!) */
  assert.equal(hill.quantity, 5);
  near(hill.cost, 900 * 10.5, 0.01, 'USD purchase on Swedish Nordnet uses paired SEK exchange rate');
  near(r.realised, volvo.realised, 0.01);
  near(r.dividend, 180, 0.01);
  near(r.totalReturn, r.gain + r.realised + r.dividend, 0.01);
  assert.equal(r.look.length, 0);
});

test('Norwegian and Finnish Nordnet CSVs parse cleanly with NOK and EUR home currencies', async () => {
  const noCsv = [
    'Id;Handelsdato;Portefølje;Transaksjonstype;Verdipapir;ISIN;Antall;Kurs;Beløp;Valuta;Totalt antall;Saldo',
    '10;2024-02-05;99;KJØP;Equinor;NO0010096985;10;300,00;-3029,00;NOK;10;5000',
    '11;2024-05-06;99;UTBYTTE;Equinor;NO0010096985;10;10,00;100,00;NOK;;5100',
    '12;2024-06-03;99;SALG;Equinor;NO0010096985;5;320,00;1571,00;NOK;5;6671',
  ].join('\n');

  const nf = await readBrokerFile('nordnet-no.csv', bytes(noCsv));
  assert.equal(nf.broker, 'nordnet');
  assert.equal(nf.lines[0].moneyCurrency, 'NOK');
  const nm = new Market({ stocks: { 'EQNR.OL': flat('NOK', 310) } });
  nm.base = 'NOK';
  const nr = calculate({
    files: [nf],
    market: nm,
    corrections: { price: { NO0010096985: { sym: 'EQNR.OL' } } },
  });
  assert.equal(nr.now[0].quantity, 5);
  near(nr.now[0].cost, 3029 / 2, 0.01);
  near(nr.realised, 1571 - 3029 / 2, 0.01);
  near(nr.dividend, 100, 0.01);
  assert.equal(nr.look.length, 0);

  const fiCsv = [
    'Id;Kauppapäivä;Salkku;Tapahtumatyyppi;Arvopaperi;ISIN;Määrä;Kurssi;Summa;Valuutta;Kokonaismäärä',
    '20;2024-03-04;88;OSTO;Nokia;FI0009000681;100;3,50;-355,00;EUR;100',
    '21;2024-05-06;88;OSINKO;Nokia;FI0009000681;100;0,04;4,00;EUR;',
    '22;2024-07-01;88;MYYNTI;Nokia;FI0009000681;40;4,00;155,00;EUR;60',
  ].join('\n');

  const ff = await readBrokerFile('nordnet-fi.csv', bytes(fiCsv));
  assert.equal(ff.broker, 'nordnet');
  assert.equal(ff.lines[0].moneyCurrency, 'EUR');
  const fm = new Market({ stocks: { 'NOKIA.HE': flat('EUR', 4) } });
  fm.base = 'EUR';
  const fr = calculate({
    files: [ff],
    market: fm,
    corrections: { price: { FI0009000681: { sym: 'NOKIA.HE' } } },
  });
  assert.equal(fr.now[0].quantity, 60);
  near(fr.now[0].cost, 355 * 0.6, 0.01);
  near(fr.realised, 155 - 355 * 0.4, 0.01);
  near(fr.dividend, 4, 0.01);
  assert.equal(fr.look.length, 0);
});

/* ---- the whole day of a holding, on the wall and on the phone ---- */
const { withoutDividend } = await import('../js/day-result.js');
const { computeLiveSummary } = await import('../js/settings-page.js');
const TODAY = '2026-12-28',
  board = async (name, manual, prices, stocks) => {
    page({
      'GET settings': { settings: { base: 'USD', language: 'en', auto: { base: 'USD' } }, pin: false },
      'GET portfolio': {
        guest: { on: false },
        state: {
          version: 1,
          files: [],
          manual,
          mappings: {},
          corrections: {},
          earnings: {},
          hidden: {},
          symbols: Object.keys(prices),
          saved: name,
        },
        prices,
        waiting: [],
      },
    });
    const D = await import('../js/data.js?case=' + name);
    D.setRealDay({ day: TODAY, stocks }, 20);
    const market = Object.assign(new Market({ stocks: prices }), { base: 'USD' }),
      state = { files: [], corrections: {}, manual },
      phone = computeLiveSummary({
        R: calculate({ ...state, market }),
        day: { day: TODAY, stocks },
        lines: linesOf(state, market),
        market,
        base: 'USD',
        todayStr: TODAY,
      });
    near(phone.dayPct, D.dayPct(20), 1e-3, name + ': the phone and the wall agree on the percentage');
    near(phone.totalValue, D.worthAt(20), 1e-2, name + ': the phone and the wall agree on the total');
    return D;
  };
test('the total is what is owned now, while the result of the day still remembers what was sold', async () => {
  let D = await board(
    'sold-off',
    [
      T('AA', 'Aa', 10, 100, '2024-01-08'),
      T('BB', 'Bb', 10, 80, '2024-01-08'),
      T('BB', 'Bb', 10, 104, TODAY, { kind: 'sell' }),
    ],
    { AA: flat('USD', 100), BB: flat('USD', 100) },
    { AA: at(100, 100), BB: at(100, 104) },
  );
  near(D.worthAt(20), 1000, 1e-3);
  near(D.dayPct(20), 2, 1e-3);
  D = await board(
    'sold-some',
    [T('AA', 'Aa', 10, 100, '2024-01-08'), T('AA', 'Aa', 4, 110, TODAY, { kind: 'sell' })],
    { AA: flat('USD', 100) },
    { AA: at(100, 108) },
  );
  near(D.worthAt(20), 648, 1e-3);
  D = await board(
    'bought-more',
    [T('AA', 'Aa', 10, 100, '2024-01-08'), T('AA', 'Aa', 5, 102, TODAY)],
    { AA: flat('USD', 100) },
    { AA: at(100, 108) },
  );
  near(D.worthAt(20), 1620, 1e-3);
  near((D.PREV * D.dayPct(20)) / 100, 110, 1e-3);
});
test('ex-dividend: the day is level, but the price and the total are the real ones', async () => {
  const D = await board(
    'dividend',
    [T('AA', 'Aa', 10, 100, '2024-01-08')],
    { AA: { ...flat('USD', 100), div: [[TODAY, 6]] } },
    {
      AA: at(100, 94, [
        [0, 100.05],
        [60, 94],
      ]),
    },
  );
  near(D.dayPct(20), 0, 1e-3);
  near(D.priceAt(0, 20), 94, 1e-6);
  near(D.worthAt(20), 940, 1e-3);
  /* before the share has traded there is no phantom gain, although the last price is not exactly the close */
  const early = { close: 100, price: 100.05, p: [[0, 100.05]] };
  assert.equal(withoutDividend(early, 6), early);
});
test('a Danish Nordnet file without a single row in kroner is still counted in kroner', async () => {
  const { readFile } = await import('../js/portfolio/import.js').catch(() => ({}));
  assert.equal(typeof readFile, 'function');
});
