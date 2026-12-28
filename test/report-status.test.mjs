// Run: node --test test/report-status.test.mjs. Before the opening, after the close, or out: what the board says, and what it takes to say it
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { reportStatus, sinceCloseMatters } from '../js/report-status.js';
import { rows as rowsFor, LENGTH } from '../js/rules.js';
import { setLanguage } from '../js/i18n.js';
import { times } from '../js/time.js';
import { collectQuote, merge as mix } from '../tools/day.mjs';
import { reportedOn, askEvery, createReported } from '../tools/reported.mjs';
afterEach(() => setLanguage('da'));
const DAY = '2027-01-27',
  t = times(DAY),
  MIN = 6e4,
  HOUR = 60 * MIN,
  s = (ms) => ms / 1000;

/* ---- what Yahoo says ---- */
const entry = (o, now = t.open, symbol = 'X') =>
  collectQuote(
    {
      quoteResponse: {
        result: [
          { symbol, quoteType: 'EQUITY', currency: 'USD', regularMarketPrice: 1, regularMarketTime: s(now), ...o },
        ],
      },
    },
    DAY,
    now,
  )[symbol].earnings;
const at = (ms) => ({ earningsTimestamp: s(ms), earningsTimestampStart: s(ms) });
test('the time only means before or after, and only in America', () => {
  assert.equal(entry(at(t.open - HOUR)).when, 'before');
  assert.equal(entry(at(t.close)).when, 'after');
  assert.equal(entry(at(t.open + HOUR)).when, null);
  assert.equal(entry(at(t.start + 3 * HOUR)).when, null, 'midnight in New York is a filler');
  assert.equal(
    entry(at(Date.parse(DAY + 'T10:00Z')), t.open, 'FJORD.CO').when,
    null,
    'and so is ten o’clock for a Danish stock',
  );
});
test('a report that has been held is a fact, also when Yahoo guesses at the next', () => {
  const flipped = {
    earningsTimestamp: s(t.close),
    earningsTimestampStart: s(Date.parse('2027-04-20T20:00Z')),
    isEarningsDateEstimate: true,
  };
  assert.equal(entry(flipped, t.close + HOUR).estimate, false);
  assert.equal(entry({ ...at(t.close), isEarningsDateEstimate: true }).estimate, true);
});
const answer = (day, time = 'T21:01Z', actual = 1.2) => ({
  quoteSummary: {
    result: [
      {
        earnings: {
          earningsChart: {
            quarterly: [
              { date: '3Q2026', actual: { raw: 1 }, reportedDate: { raw: s(Date.parse('2026-10-21T20:01Z')) } },
              {
                date: '4Q2026',
                ...(actual === null ? {} : { actual: { raw: actual } }),
                reportedDate: { raw: s(Date.parse(day + time)) },
              },
            ],
          },
        },
      },
    ],
  },
});
test('out means that there is a result from today', () => {
  assert.equal(reportedOn(answer(DAY), DAY), Date.parse(DAY + 'T21:01Z'));
  assert.equal(reportedOn(answer('2027-01-26'), DAY), null);
  assert.equal(reportedOn(answer(DAY, 'T21:01Z', null), DAY), null, 'a date without a result');
  for (const x of [null, {}, { quoteSummary: { result: null } }, { quoteSummary: { result: [{}] } }])
    assert.equal(reportedOn(x, DAY), null);
});
test('Yahoo is asked seldom, not too early, and not after the answer', async () => {
  assert.equal(askEvery('after', t.close - MIN, t), null);
  assert.equal(askEvery('after', t.close, t), 5 * MIN);
  assert.equal(askEvery('after', t.close + 3.5 * HOUR, t), 20 * MIN);
  assert.equal(askEvery('before', t.pre, t), null);
  assert.equal(askEvery(null, t.open, t), 15 * MIN);
  assert.equal(askEvery('before', t.end, t), null);
  let calls = 0,
    out = false;
  const check = createReported(async () => {
      calls++;
      return out ? answer(DAY) : answer('2026-10-21');
    }),
    who = [{ sym: 'X', when: 'after' }];
  let known = {};
  for (let now = t.start; now < t.close; now += MIN) known = await check({ day: DAY, now, who, known });
  assert.equal(calls, 0);
  for (let now = t.close; now < t.close + 30 * MIN; now += MIN) known = await check({ day: DAY, now, who, known });
  assert.equal(calls, 6);
  assert.deepEqual(known, {});
  out = true;
  for (let now = t.close + 30 * MIN; now < t.end; now += MIN) known = await check({ day: DAY, now, who, known });
  assert.equal(calls, 7);
  assert.deepEqual(known, { X: Date.parse(DAY + 'T21:01Z') });
});
test('a refusal is a pause, and never an answer', async () => {
  let calls = 0;
  const check = createReported(async () => {
    calls++;
    throw new Error('429');
  });
  let known;
  for (let k = 0; k < 19; k++)
    known = await check({
      day: DAY,
      now: t.close + k * MIN,
      who: [
        { sym: 'X', when: 'after' },
        { sym: 'Y', when: 'after' },
      ],
    });
  assert.equal(calls, 1);
  assert.deepEqual(known, {});
});
test('one company Yahoo cannot answer for does not keep the others waiting', async () => {
  const calls = [],
    check = createReported(async (sym) => {
      calls.push(sym);
      if (sym === 'AAA.CO') throw Object.assign(new Error('Yahoo answered 404'), { code: 404 });
      return answer(DAY);
    }),
    who = ['AAA.CO', 'MSFT'].map((sym) => ({ sym, when: 'after' }));
  let known = {};
  for (let k = 0; k < 40; k++) known = await check({ day: DAY, now: t.close + k * MIN, who, known });
  assert.ok(known.MSFT);
  assert.deepEqual(calls, ['AAA.CO', 'MSFT', 'AAA.CO'], 'and the company itself is left alone for twenty minutes');
});
test('a clock that is set back does not silence the questions', async () => {
  let calls = 0;
  const check = createReported(async () => {
      calls++;
      throw new DOMException('too slow', 'TimeoutError');
    }),
    ask = (now) => check({ day: DAY, now, who: [{ sym: 'X', when: 'after' }] });
  await ask(t.close + 3 * HOUR);
  await ask(t.close + 3 * HOUR + 10 * MIN);
  assert.equal(calls, 1, 'no answer at all is a pause');
  await ask(t.close + HOUR);
  assert.equal(calls, 2);
});
test('what is known stays through the day and is gone the next', () => {
  const X = { close: 1, p: [], price: 1, time: t.open },
    a = { ...mix(null, { X }, null, DAY, t.open), out: { X: 5 } };
  assert.deepEqual(mix(a, { X }, null, DAY, t.open + MIN).out, { X: 5 });
  assert.deepEqual(mix(a, { X }, null, '2027-01-28', times('2027-01-28').open).out, {});
});

/* ---- what the board makes of it ---- */
const status = (when, now, out = null) =>
  reportStatus({ entry: { date: DAY, when }, out, day: DAY, now, open: t.open });
test('the expected time alone never makes a report out', () => {
  for (let now = t.start; now < t.end; now += 10 * MIN)
    for (const w of ['before', 'after', null]) assert.notEqual(status(w, now), 'out');
  assert.equal(status('before', t.pre), 'before');
  assert.equal(
    status('before', t.open),
    null,
    'the opening has passed and nothing has come: it is today, and no more is known',
  );
  assert.equal(status('after', t.close + HOUR), 'after');
  assert.equal(status('after', t.close + HOUR, t.close + MIN), 'out');
  assert.equal(status('after', t.close, t.close + MIN), null || 'after', 'not before it came');
  assert.equal(
    reportStatus({ entry: { date: '2027-01-28', when: 'after' }, day: DAY, now: t.open, open: t.open }),
    null,
    'the date is the user’s own',
  );
});
test('the movement since the close needs a report after it and a real movement', () => {
  const f = (out, pct) => sinceCloseMatters({ out, close: t.close, pct });
  assert.ok(f(t.close + MIN, -8.3));
  assert.ok(!f(t.close + MIN, 0.9));
  assert.ok(!f(t.open - HOUR, -8.3));
  assert.ok(!f(null, -8.3));
  assert.ok(!f(t.close + MIN, null));
});

const NAME = { T: 'Tesla', J: 'JPMorgan', V: 'Visa', L: 'Internationale Transportmaskiner' },
  rows = (R, S = {}, more = {}, day = {}) => {
    const r = rowsFor(
      { earnings: R, ...day },
      { name: (x) => NAME[x], pct: () => '+7,4 %', status: (x) => S[x] ?? null, ...more },
    );
    return [r.firms, ...r.rows];
  };
const since = (o) => ({ since: (x) => o[x] || '' });
test('one report, in Danish', () => {
  assert.deepEqual(rows(['T']), ['Tesla', 'Regnskab i dag']);
  assert.deepEqual(rows(['T'], { T: 'before' }), ['Tesla', 'Regnskab før åbning']);
  assert.deepEqual(rows(['T'], { T: 'after' }), ['Tesla', 'Regnskab efter luk']);
  assert.deepEqual(rows(['T'], { T: 'out' }), ['Tesla', 'Regnskabet er ude']);
  assert.deepEqual(rows(['T'], { T: 'out' }, since({ T: '−8,3 %' }), { good: ['V'] }), [
    'Tesla',
    'Regnskabet er ude',
    'Siden luk −8,3 %',
  ]);
});
test('two on one day', () => {
  assert.deepEqual(rows(['T', 'J'], { T: 'after', J: 'before' }), [
    '',
    'Regnskab i dag',
    'JPMorgan før åbning',
    'Tesla efter luk',
  ]);
  assert.deepEqual(rows(['T', 'J'], { T: 'after', J: 'out' }), [
    '',
    'Regnskab i dag',
    'JPMorgan har meldt',
    'Tesla efter luk',
  ]);
  assert.deepEqual(rows(['T', 'J'], { T: 'out', J: 'after' }).slice(2), [
    'Tesla har meldt regnskab',
    'JPMorgan efter luk',
  ]);
  assert.deepEqual(rows(['T', 'J'], { T: 'after' }), ['', 'Regnskab i dag', 'Tesla efter luk', 'JPMorgan']);
  assert.deepEqual(rows(['T', 'V'], { T: 'after', V: 'after' }), ['Tesla og Visa', 'Regnskab efter luk']);
  assert.deepEqual(rows(['T', 'V'], { T: 'out', V: 'out' }, since({ T: '−8,3 %' })), [
    'Tesla og Visa',
    'Regnskaberne er ude',
    'Tesla siden luk −8,3 %',
  ]);
});
test('three, and some of them are out', () => {
  assert.deepEqual(rows(['T', 'J', 'V'], { J: 'out', T: 'after' }).slice(1), ['1 af 3 regnskaber er ude']);
  assert.deepEqual(rows(['T', 'J', 'V'], { T: 'after' }).slice(1), ['Regnskab i dag']);
});
test('the same in English', () => {
  setLanguage('en');
  assert.deepEqual(rows(['T'], { T: 'before' }), ['Tesla', 'Earnings before the open']);
  assert.deepEqual(rows(['T'], { T: 'after' }), ['Tesla', 'Earnings after the close']);
  assert.deepEqual(rows(['T'], { T: 'out' }, since({ T: '−8.3%' })), [
    'Tesla',
    'Earnings are out',
    'Since the close −8.3%',
  ]);
  assert.deepEqual(rows(['T', 'J'], { T: 'after', J: 'out' }), [
    '',
    'Earnings today',
    'JPMorgan has reported',
    'Tesla after the close',
  ]);
  assert.deepEqual(rows(['T', 'J', 'V'], { J: 'out' }).slice(1), ['1 of 3 reports out']);
});
test('every mix is short enough, in both languages', () => {
  const K = Object.keys(NAME),
    W = ['out', 'before', 'after', null];
  for (const l of ['da', 'en']) {
    setLanguage(l);
    for (let i = 0; i < 256; i++) {
      const S = Object.fromEntries(K.map((k, n) => [k, W[(i >> (2 * n)) & 3]]));
      for (let n = 1; n <= 4; n++)
        for (const R of [K.slice(0, n), K.slice(-n)]) {
          const x = rows(
            R,
            S,
            { ...since({ L: '−123,4 %', T: '−8,3 %' }), special: 'Højeste værdi nogensinde' },
            { good: ['V'], after: ['J'] },
          );
          assert.ok(x.length <= 4);
          for (const s of x) assert.ok(s.length <= LENGTH, s);
        }
    }
  }
});
