// Run: node --test test/weekend.test.mjs. The rows at the weekend, and the morning the history grows once more
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { comingReports, replayDue } from '../js/weekend.js';
import { weekendRows, LENGTH } from '../js/rules.js';
import { setLanguage, date } from '../js/i18n.js';
import { setClock, nextAt } from '../js/time.js';
afterEach(() => {
  setLanguage('da');
  setClock({ timeZone: 'Europe/Copenhagen' });
});
const plan = (o) => (d) => o[d] || [];

test('the nearest day with earnings, and how many come after it', () => {
  assert.deepEqual(comingReports('2027-01-23', plan({ '2027-01-27': ['TSLA'], '2027-01-28': ['AAPL', 'V'] })), {
    day: '2027-01-27',
    who: ['TSLA'],
    later: 2,
  });
  assert.deepEqual(comingReports('2027-01-23', plan({ '2027-01-27': ['TSLA', 'META'] })), {
    day: '2027-01-27',
    who: ['TSLA', 'META'],
    later: 0,
  });
  assert.equal(comingReports('2027-01-23', plan({ '2027-02-03': ['TSLA'] })), null, 'more than a week away');
  assert.equal(comingReports('2027-01-23', plan({})), null);
  assert.equal(
    comingReports('2027-01-15', plan({ '2027-01-18': ['TSLA'] })),
    null,
    'nobody asks about a day when the market is closed',
  );
});
test('the rows in both languages', () => {
  const names = { TSLA: 'Tesla' },
    rows = (n, day, later) => weekendRows(n, day, later);
  assert.deepEqual(rows(['Tesla'], date('2027-01-27', 'weekday')), { firms: 'Tesla', rows: ['Regnskab onsdag'] });
  assert.deepEqual(rows(['Tesla', 'Visa'], date('2027-01-28', 'weekday'), 2), {
    firms: 'Tesla og Visa',
    rows: ['Regnskab torsdag', 'og 2 mere senere'],
  });
  assert.deepEqual(rows(['Tesla'], ''), { firms: 'Tesla', rows: ['Regnskab i morgen'] });
  setLanguage('en');
  assert.deepEqual(rows(['Tesla', 'Visa'], date('2027-01-27', 'weekday'), 1), {
    firms: 'Tesla and Visa',
    rows: ['Earnings Wednesday', '1 more later'],
  });
});
test('no row is too long', () => {
  for (const l of ['da', 'en']) {
    setLanguage(l);
    for (let n = 1; n < 20; n++)
      for (let d = 25; d < 30; d++)
        for (const s of [
          weekendRows(Array(n).fill('Internationale Transportmaskiner'), date('2027-01-' + d, 'weekday'), n),
        ].flatMap((x) => [x.firms, ...x.rows]))
          assert.ok(s.length <= LENGTH, s);
  }
});
test('the history grows once more on Saturday at half past nine, and only then', () => {
  const t = (s) => Date.parse(s),
    due = (a, b) => replayDue(t(a), t(b));
  assert.ok(due('2026-12-19T09:29:59+01:00', '2026-12-19T09:30:00+01:00'));
  assert.ok(!due('2026-12-19T09:30:00+01:00', '2026-12-19T09:30:01+01:00'), 'once');
  assert.ok(!due('2026-12-20T09:29:59+01:00', '2026-12-20T09:30:00+01:00'), 'not on Sunday');
  assert.ok(!due('2026-12-21T09:29:59+01:00', '2026-12-21T09:30:00+01:00'), 'not on a trading day');
  assert.ok(due('2027-01-01T09:29:59+01:00', '2027-01-01T09:30:00+01:00'), 'a holiday has the same picture');
  assert.ok(due('2026-12-19T09:10:00+01:00', '2026-12-19T09:45:00+01:00'), 'the machine was asleep for a while');
  setClock({ timeZone: 'America/New_York' });
  assert.ok(due('2026-12-19T09:29:59-05:00', '2026-12-19T09:30:00-05:00'));
  let n = 0;
  for (let ms = t('2026-12-14T00:00+01:00'); ms < t('2026-12-21T00:00+01:00'); ms += 1e3 * 60) {
    setClock({ timeZone: 'Europe/Copenhagen' });
    n += replayDue(ms - 6e4, ms);
  }
  assert.equal(n, 1);
});
test('three o’clock comes once a night, also when the clocks change', () => {
  const at = (s, z = 'Europe/Copenhagen') => new Date(nextAt(Date.parse(s), 3, z)).toISOString();
  assert.equal(at('2026-12-28T19:00+01:00'), '2026-12-29T02:00:00.000Z');
  assert.equal(at('2026-12-29T01:30+01:00'), '2026-12-29T02:00:00.000Z');
  assert.equal(at('2026-12-29T03:00+01:00'), '2026-12-30T02:00:00.000Z');
  assert.equal(at('2027-03-27T22:00+01:00'), '2027-03-28T01:00:00.000Z', 'summer time');
  assert.equal(at('2027-10-30T22:00+02:00'), '2027-10-31T02:00:00.000Z', 'winter time');
  assert.equal(at('2026-12-28T19:00-05:00', 'America/New_York'), '2026-12-29T08:00:00.000Z');
});
