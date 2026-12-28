// Run: node --test test/time.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  status,
  holiday,
  halfDay,
  tradingDay,
  tradeDate,
  nextDay,
  previousDay,
  times,
  localTime,
  duration,
} from '../js/time.js';
const u = (s) => Date.parse(s);
test('an ordinary winter day runs from 03.00 to 02.00', () => {
  const t = times('2026-12-28');
  assert.deepEqual(
    [t.start, t.pre, t.open, t.close, t.post].map((x) => localTime(x).clock),
    ['03.00', '10.00', '15.30', '22.00', '02.00'],
  );
  assert.equal(localTime(t.start).date, '2026-12-28');
  assert.equal(localTime(t.end).date, '2026-12-29');
});
test('the day changes at 03.00 and not at midnight', () => {
  assert.equal(tradeDate(u('2026-12-29T00:30+01:00')), '2026-12-28');
  assert.equal(tradeDate(u('2026-12-29T02:59+01:00')), '2026-12-28');
  assert.equal(tradeDate(u('2026-12-29T03:00+01:00')), '2026-12-29');
});
test('the weekend begins on Saturday at 03 and ends on Monday at 03', () => {
  assert.equal(status(u('2026-12-12T01:00+01:00')).session, 'evening');
  assert.equal(status(u('2026-12-12T03:01+01:00')).trade, false);
  assert.equal(status(u('2026-12-14T02:59+01:00')).trade, false);
  assert.equal(status(u('2026-12-14T03:00+01:00')).session, 'night');
  assert.equal(status(u('2026-12-13T12:00+01:00')).name, 'Søndag');
  assert.equal(status(u('2026-12-13T12:00+01:00')).next, 'Børsen åbner i morgen kl. 15.30');
  assert.equal(status(u('2026-12-12T12:00+01:00')).next, 'Børsen åbner mandag kl. 15.30');
});
test('the weeks when summer time is out of step', () => {
  for (const d of ['2027-03-15', '2027-03-25', '2026-10-26'])
    assert.deepEqual(
      [times(d).start, times(d).open, times(d).close].map((x) => localTime(x).clock),
      ['02.00', '14.30', '21.00'],
      d,
    );
  assert.equal(localTime(times('2027-03-29').open).clock, '15.30');
  assert.equal(localTime(times('2027-07-06').open).clock, '15.30');
  assert.equal(status(u('2027-03-15T14:29+01:00')).session, 'morning');
  assert.equal(status(u('2027-03-15T14:31+01:00')).session, 'day');
});
test('helligdage hos NYSE', () => {
  const F = {
    2026: ['01-01', '01-19', '02-16', '04-03', '05-25', '06-19', '07-03', '09-07', '11-26', '12-25'],
    2027: ['01-01', '01-18', '02-15', '03-26', '05-31', '06-18', '07-05', '09-06', '11-25', '12-24'],
    2028: ['01-17', '02-21', '04-14', '05-29', '06-19', '07-04', '09-04', '11-23', '12-25'],
  };
  for (const y in F) {
    const h = [];
    for (let d = Date.UTC(y, 0, 1); d < Date.UTC(+y + 1, 0, 1); d += 864e5) {
      const s = new Date(d).toISOString().slice(0, 10);
      if (holiday(s)) h.push(s.slice(5));
    }
    assert.deepEqual(h, F[y], y);
  }
});
test('half days close at 19', () => {
  for (const d of ['2026-11-27', '2026-12-24', '2027-11-26']) assert.ok(halfDay(d), d);
  for (const d of ['2027-12-24', '2026-07-03', '2026-12-23']) assert.ok(!(halfDay(d) && tradingDay(d)), d);
  assert.equal(localTime(times('2026-12-24').close).clock, '19.00');
  assert.equal(status(u('2026-12-24T18:00+01:00')).next, 'Lukker om 1 t');
  const e = status(u('2026-12-24T23:30+01:00'));
  assert.equal(e.name, 'Børsen er lukket');
  assert.equal(e.next, 'Børsen åbner mandag kl. 15.30');
});
test('a holiday in the middle of the week', () => {
  const s = status(u('2027-01-01T14:00+01:00'));
  assert.equal(s.trade, false);
  assert.equal(s.name, 'Nytårsdag');
  assert.equal(nextDay('2026-12-31'), '2027-01-04');
  assert.equal(previousDay('2026-12-28'), '2026-12-24');
});
test('durations and the hour of the day', () => {
  assert.equal(duration(3 * 36e5 + 48 * 6e4), '3 t 48 min');
  assert.equal(duration(5e4), '1 min');
  assert.ok(Math.abs(status(u('2026-12-28T18:20+01:00')).h - 18.333) < 0.01);
  assert.ok(Math.abs(status(u('2026-12-29T01:30+01:00')).h - 25.5) < 0.01);
});
