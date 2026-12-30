// Run: node --test test/hidden-and-earnings.test.mjs. Tests MIN_SHARE removal, per-stock hidden board setting, and 24-hour automatic earnings calendar cache.
import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { page } from './fake-page.mjs';
import { trade, flat } from './helpers.mjs';
import { portfolioFault } from '../js/portfolio/validate.js';
import { merge } from '../js/portfolio/merge.js';
import { collectCalendar, Travlt, isRateLimited, resetYahooState } from '../tools/day.mjs';
import { createEarningsCache, EARNINGS_TTL } from '../tools/earnings.mjs';
import { times } from '../js/time.js';

const mkTmp = () => fs.mkdtemp(path.join(os.tmpdir(), 'hidden-earnings-'));
const T = (sym, name, quantity, price, date = '2024-06-03') =>
  trade({ id: sym, isin: 'SYM:' + sym, sym, name, quantity, price, date, currency: 'USD', feeCurrency: 'USD' });
const at = (close, price) => ({
  close,
  price,
  p: [
    [0, close],
    [100, price],
  ],
  v: 'USD',
});

/* ---- 1. Board data: MIN_SHARE removed + hidden stocks ---- */
test('small stock below 0.5% (like AMD) is visible in HOLD with no MIN_SHARE cutoff', async () => {
  const state = {
    version: 1,
    files: [],
    manual: [
      T('MSFT', 'Microsoft', 1000, 100, '2024-01-08'), // 100,000 USD (99.9%)
      T('AMD', 'AMD', 1, 100, '2024-06-03'), // 100 USD (0.1% — previously cut off by MIN_SHARE = 0.005)
    ],
    mappings: {},
    corrections: {},
    earnings: {},
    hidden: {},
    symbols: ['MSFT', 'AMD'],
    saved: 'v1',
  };
  page({
    'GET settings': { settings: { base: 'USD', language: 'en', auto: { base: 'USD' } }, pin: false },
    'GET portfolio': {
      guest: { on: false },
      state,
      prices: { MSFT: flat('USD', 100), AMD: flat('USD', 100) },
      waiting: [],
    },
  });
  const D = await import('../js/data.js?case=small-visible');
  assert.deepEqual(
    D.HOLD.map((h) => h.sym),
    ['MSFT', 'AMD'],
    'tiny 0.1% position must appear in HOLD',
  );
  assert.equal(D.OTHERS, null);
  assert.equal(D.SMALL_REST, null);
  assert.equal(D.PREV, 100100);
});

test('hidden stock is excluded from HOLD, OTHERS, and SMALL_REST, yet counts 100% in PREV, CURVE, setRealDay, and weekUntil', async () => {
  const msftSeries = flat('USD', 100);
  const amdSeries = flat('USD', 50);
  /* give AMD a distinct 5-day price change so weekUntil reflects AMD too */
  amdSeries.d = [40, 42, 44, 46, 50];
  msftSeries.d = [100, 100, 100, 100, 100];
  const state = {
    version: 1,
    files: [],
    manual: [
      T('MSFT', 'Microsoft', 10, 100, '2024-01-08'), // 1,000 USD
      T('AMD', 'AMD', 20, 50, '2024-06-03'), // 1,000 USD (hidden!)
    ],
    mappings: {},
    corrections: {},
    earnings: {},
    hidden: { 'SYM:AMD': true },
    symbols: ['MSFT', 'AMD'],
    saved: 'v2',
  };
  page({
    'GET settings': { settings: { base: 'USD', language: 'en', auto: { base: 'USD' } }, pin: false },
    'GET portfolio': {
      guest: { on: false },
      state,
      prices: { MSFT: msftSeries, AMD: amdSeries },
      waiting: [],
    },
  });
  const D = await import('../js/data.js?case=hidden-counts');
  assert.deepEqual(
    D.HOLD.map((h) => h.sym),
    ['MSFT'],
    'hidden AMD is excluded from HOLD',
  );
  assert.equal(D.OTHERS, null, 'no unwanted Others column when <= 8 visible stocks');
  assert.equal(D.SMALL_REST, null, 'no unwanted AMD/Others label when only hidden stock is outside BIG');

  /* PREV and CURVE total/cost still include AMD 100% */
  assert.equal(D.PREV, 2000);
  assert.equal(D.NOW.total, 2000);
  assert.equal(D.NOW.cost, 2000);
  assert.equal(D.NOW.rv, 1000, 'hidden stock value lives in rest layer');
  assert.equal(D.NOW.rc, 1000, 'hidden stock cost lives in rest layer');

  /* Live day movement: MSFT flat (0%), AMD up +20% (50 -> 60, +200 USD) => portfolio +10% (+200 on 2000) */
  D.setRealDay({ stocks: { MSFT: at(100, 100), AMD: at(50, 60) } }, 20);
  assert.equal(D.PREV, 2000);
  assert.ok(Math.abs(D.dayPct(20) - 10) < 0.05, `expected ~10% portfolio gain, got ${D.dayPct(20)}`);
  assert.ok(Math.abs((D.PREV * D.dayPct(20)) / 100 - 200) < 1, 'dollar gain includes hidden stock');

  /* +20% is far above the +5% of a visit, but a hidden stock never comes by, and its name is nowhere */
  assert.deepEqual(
    D.stocksNow(20).map((x) => x.n),
    ['Microsoft'],
  );
  assert.deepEqual(
    D.OWNED.map((x) => x.n),
    ['Microsoft'],
  );

  /* weekUntil still includes hidden AMD's weekly gain */
  const wk = D.weekUntil('2026-12-23');
  assert.ok(wk && wk.amount > 0, 'weekUntil includes hidden stock gain');
});

test('overflow column (>8 visible stocks) excludes hidden stock from OTHERS while total still counts it', async () => {
  const syms = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'HID'];
  const prices = Object.fromEntries(syms.map((s) => [s, flat('USD', 100)]));
  const manual = [
    ...syms.slice(0, 8).map((s, i) => T(s, 'Stock ' + s, 10 - i * 0.1, 100, `2024-01-0${i + 1}`)),
    T('S9', 'Stock Nine', 2, 100, '2024-02-01'), // 200 USD (9th visible -> OTHERS)
    T('HID', 'Hidden Whale', 50, 100, '2024-02-02'), // 5,000 USD (hidden!)
  ];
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
        hidden: { 'SYM:HID': true },
        symbols: syms,
        saved: 'v3',
      },
      prices,
      waiting: [],
    },
  });
  const D = await import('../js/data.js?case=overflow-and-hidden');
  assert.equal(D.HOLD.length, 8);
  assert.ok(!D.HOLD.some((h) => h.sym === 'HID'));
  assert.ok(D.OTHERS, '9th visible stock creates OTHERS column');
  assert.equal(D.OTHERS.label, 'Stock Nine');
  assert.equal(D.OTHERS.value, 200, 'OTHERS value excludes hidden stock');
  assert.equal(D.SMALL_REST.n, 'Stock Nine');
  assert.equal(D.SMALL_REST.value, 200);

  /* Live day: HID jumps +100% (5000 -> 10000), S9 flat (200 -> 200), others flat */
  const snap = Object.fromEntries(syms.map((s) => [s, at(100, s === 'HID' ? 200 : 100)]));
  D.setRealDay({ stocks: snap }, 20);
  assert.equal(D.OTHERS.value, 200, 'OTHERS live value stays S9 only');
  assert.equal(D.OTHERS.pct, 0, 'OTHERS live pct stays S9 only');
  assert.ok(D.dayPct(20) > 30, 'total portfolio dayPct includes hidden whale gain');
});

test('hiding every single stock does not divide by zero or crash', async () => {
  page({
    'GET settings': { settings: { base: 'USD', language: 'en', auto: { base: 'USD' } }, pin: false },
    'GET portfolio': {
      guest: { on: false },
      state: {
        version: 1,
        files: [],
        manual: [T('ONLY', 'Only Co', 10, 100, '2024-01-08')],
        mappings: {},
        corrections: {},
        earnings: {},
        hidden: { 'SYM:ONLY': true },
        symbols: ['ONLY'],
        saved: 'v4',
      },
      prices: { ONLY: flat('USD', 100) },
      waiting: [],
    },
  });
  const D = await import('../js/data.js?case=all-hidden');
  assert.equal(D.NH, 0);
  assert.deepEqual(D.HOLD, []);
  assert.deepEqual(D.SHARE, []);
  assert.equal(D.OTHERS, null);
  assert.equal(D.SMALL_REST, null);
  assert.equal(D.PREV, 1000);
  assert.equal(D.NOW.total, 1000);
  D.setRealDay({ stocks: { ONLY: at(100, 105) } }, 20);
  assert.ok(Number.isFinite(D.dayPct(20)) && Math.abs(D.dayPct(20) - 5) < 0.05);
});

/* ---- 2. Schema validation, store backwards compatibility, and merge ---- */
test('validate.js, store.js, and merge.js preserve, validate, and merge hidden cleanly (and accept legacy states)', async () => {
  const { EMPTY, complete } = await import('../js/portfolio/store.js');
  assert.deepEqual(EMPTY.hidden, {});

  /* Legacy portfolio lacking hidden */
  const legacy = { version: 1, files: [], manual: [], mappings: {}, corrections: {}, earnings: {} };
  assert.equal(portfolioFault(legacy), null, 'legacy state without hidden is valid');
  assert.deepEqual(complete(legacy).hidden, {}, 'complete() defaults missing hidden to {}');

  /* Valid & invalid hidden maps */
  assert.equal(portfolioFault({ ...legacy, hidden: { 'SYM:AMD': true } }), null);
  assert.equal(portfolioFault({ ...legacy, hidden: { 'SYM:AMD': 'yes' } }), 'hidden');
  assert.equal(portfolioFault({ ...legacy, hidden: ['SYM:AMD'] }), 'hidden');

  /* Per-ISIN merge across devices */
  const base = complete({ ...legacy, hidden: { 'SYM:OLD': true }, saved: 'v1' });
  const mine = complete({ ...legacy, hidden: { 'SYM:AMD': true }, saved: 'v1' }); // unhid OLD, hid AMD
  const theirs = complete({ ...legacy, hidden: { 'SYM:OLD': true, 'SYM:NVDA': true }, saved: 'v2' }); // hid NVDA
  const merged = merge(base, mine, theirs);
  assert.deepEqual(merged.state.hidden, { 'SYM:AMD': true, 'SYM:NVDA': true });
  assert.deepEqual(merged.clashes, []);

  /* so are the names you have given the stocks */
  const named = (labels) => complete({ ...legacy, labels });
  assert.deepEqual(merge(named({ A: 'Old' }), named({ A: 'New' }), named({ A: 'Old', B: 'Theirs' })).state.labels, {
    A: 'New',
    B: 'Theirs',
  });

  /* Merging legacy states without hidden property does not throw */
  const legacyMerge = merge(legacy, { ...legacy, hidden: { 'SYM:AMD': true } }, legacy);
  assert.deepEqual(legacyMerge.state.hidden, { 'SYM:AMD': true });
});

/* ---- 3. collectCalendar() pure parser ---- */
test('collectCalendar parses Yahoo calendarEvents { raw } dates (confirmed vs range estimate vs midnight UTC)', () => {
  const now = times('2027-01-20').open;
  const wrap = (earnings) => ({ quoteSummary: { result: [{ calendarEvents: { earnings } }] } });

  /* Single confirmed date with after-close timestamp */
  const confirmedTs = Math.floor(times('2027-01-27').close / 1000);
  assert.deepEqual(
    collectCalendar(
      wrap({ earningsDate: [{ raw: confirmedTs, fmt: '2027-01-27' }], isEarningsDateEstimate: false }),
      'AAPL',
      now,
    ),
    { date: '2027-01-27', before: false, when: 'after', estimate: false },
  );

  /* Single confirmed midnight UTC timestamp does NOT shift backward to previous day */
  const midnightTs = Math.floor(Date.parse('2027-01-28T00:00:00Z') / 1000);
  assert.deepEqual(
    collectCalendar(
      wrap({ earningsDate: [{ raw: midnightTs, fmt: '2027-01-28' }], isEarningsDateEstimate: false }),
      'NOVO-B.CO',
      now,
    ),
    { date: '2027-01-28', before: false, when: null, estimate: false },
  );

  /* Multi-day range is always marked estimate: true even if flag is absent/false */
  const rangeStart = Math.floor(Date.parse('2027-02-02T00:00:00Z') / 1000);
  const rangeEnd = Math.floor(Date.parse('2027-02-06T00:00:00Z') / 1000);
  assert.deepEqual(
    collectCalendar(
      wrap({
        earningsDate: [
          { raw: rangeStart, fmt: '2027-02-02' },
          { raw: rangeEnd, fmt: '2027-02-06' },
        ],
        isEarningsDateEstimate: false,
      }),
      'AMD',
      now,
    ),
    { date: '2027-02-02', before: false, when: null, estimate: true },
  );

  /* Single date flagged isEarningsDateEstimate: true */
  assert.equal(
    collectCalendar(wrap({ earningsDate: [{ raw: confirmedTs }], isEarningsDateEstimate: true }), 'AAPL', now).estimate,
    true,
  );

  /* Weekend date rolls to Monday with before: true */
  const satTs = Math.floor(Date.parse('2027-01-23T00:00:00Z') / 1000);
  assert.deepEqual(
    collectCalendar(wrap({ earningsDate: [{ raw: satTs }], isEarningsDateEstimate: false }), 'AAPL', now),
    { date: '2027-01-25', before: true, when: null, estimate: false },
  );

  /* Past date or empty response returns null */
  const pastTs = Math.floor(Date.parse('2026-11-01T00:00:00Z') / 1000);
  assert.equal(collectCalendar(wrap({ earningsDate: [{ raw: pastTs }] }), 'AAPL', now), null);
  assert.equal(collectCalendar({}, 'AAPL', now), null);
  assert.equal(collectCalendar(null, 'AAPL', now), null);
});

/* ---- 4. createEarningsCache 24-hour TTL, quote absorption, 429 handling, atomic disk persistence ---- */
test('createEarningsCache enforces 24h TTL, absorbs quote earnings for free, stops on Travlt, and persists atomically', async () => {
  resetYahooState();
  const dir = await mkTmp();
  try {
    let clock = times('2027-01-20').open;
    const calls = [];
    const answers = {
      AMD: {
        quoteSummary: {
          result: [
            {
              calendarEvents: {
                earnings: {
                  earningsDate: [
                    { raw: Math.floor(Date.parse('2027-02-02T00:00:00Z') / 1000) },
                    { raw: Math.floor(Date.parse('2027-02-06T00:00:00Z') / 1000) },
                  ],
                  isEarningsDateEstimate: true,
                },
              },
            },
          ],
        },
      },
      'NOVO-B.CO': {
        quoteSummary: {
          result: [
            {
              calendarEvents: {
                earnings: {
                  earningsDate: [{ raw: Math.floor(Date.parse('2027-02-05T00:00:00Z') / 1000) }],
                  isEarningsDateEstimate: false,
                },
              },
            },
          ],
        },
      },
    };
    let failOn = null;
    const fetchCalendar = async (sym) => {
      calls.push(sym);
      if (sym === failOn) throw new Travlt('Yahoo asks for a pause');
      return answers[sym] || { quoteSummary: { result: [{ calendarEvents: { earnings: { earningsDate: [] } } }] } };
    };

    assert.equal(EARNINGS_TTL, 24 * 36e5);
    const cache = await createEarningsCache({ dir, fetchCalendar, now: () => clock });

    /* Absorb fresh quote earnings for AAPL for free */
    const absorbed1 = await cache.absorb(
      { AAPL: { date: '2027-01-28', before: false, when: 'after', estimate: false } },
      clock,
    );
    assert.equal(absorbed1, true);
    /* Absorbing identical quote earnings within 24h does not rewrite disk */
    const absorbed2 = await cache.absorb(
      { AAPL: { date: '2027-01-28', before: false, when: 'after', estimate: false } },
      clock + 30e3,
    );
    assert.equal(absorbed2, false);

    /* Refresh: skips AAPL (fresh from quote) and skips FX USDDKK=X & index ^GSPC; fetches AMD & NOVO-B.CO */
    const res1 = await cache.refresh(['AAPL', 'AMD', 'NOVO-B.CO', 'USDDKK=X', '^GSPC'], clock);
    assert.deepEqual(calls, ['AMD', 'NOVO-B.CO']);
    assert.equal(res1.checked, 2);
    assert.equal(res1.updated, 2);
    assert.equal(res1.stopped, false);
    assert.deepEqual(cache.all().AAPL, {
      date: '2027-01-28',
      before: false,
      when: 'after',
      estimate: false,
      source: 'quote',
    });
    assert.deepEqual(cache.all().AMD, {
      date: '2027-02-02',
      before: false,
      when: null,
      estimate: true,
      source: 'calendar',
    });
    assert.deepEqual(cache.all()['NOVO-B.CO'], {
      date: '2027-02-05',
      before: false,
      when: null,
      estimate: false,
      source: 'calendar',
    });
    assert.equal(cache.lastUpdated, clock);

    /* Within 24h: ZERO duplicate fetches */
    calls.length = 0;
    clock += 23 * 36e5;
    const res2 = await cache.refresh(['AAPL', 'AMD', 'NOVO-B.CO'], clock);
    assert.deepEqual(calls, []);
    assert.equal(res2.checked, 0);

    /* Persisted atomically to disk and survives reload */
    const disk = JSON.parse(await fs.readFile(path.join(dir, 'earnings.json'), 'utf8'));
    assert.equal(disk.dates.AMD.date, '2027-02-02');
    const reloaded = await createEarningsCache({ dir, fetchCalendar, now: () => clock });
    assert.deepEqual(reloaded.all(), cache.all());
    assert.equal(reloaded.lastUpdated, cache.lastUpdated);

    /* After 24h: Travlt stops cleanly mid-loop without tripping global rate limit */
    clock += 2 * 36e5;
    calls.length = 0;
    failOn = 'NOVO-B.CO';
    const res3 = await reloaded.refresh(['AMD', 'NOVO-B.CO', 'MSFT'], clock);
    assert.deepEqual(calls, ['AMD', 'NOVO-B.CO'], 'stopped cleanly on Travlt before MSFT');
    assert.equal(res3.stopped, true);
    assert.equal(res3.checked, 1, 'AMD succeeded and was recorded before Travlt');
    assert.equal(isRateLimited(clock), false, 'calendarEvents Travlt must not trip global rate limit');

    /* forget() removes earnings.json and clears memory */
    await reloaded.forget();
    assert.deepEqual(reloaded.all(), {});
    assert.equal(reloaded.lastUpdated, 0);
    await assert.rejects(fs.access(path.join(dir, 'earnings.json')));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
