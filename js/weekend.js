// The weekend picture: which earnings are coming, and when the history is shown once more. Pure rules, tried out in test/weekend.test.mjs.
import { tradingDay, localTime } from './time.js';
const DAY = 864e5,
  add = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10),
  weekday = (d) => new Date(d + 'T00:00Z').getUTCDay();
const AHEAD = 7;
/** The nearest day with earnings within a week. reports(day): who reports on a trading day → {day, who, later: how many report on the days after}, or null */
export function comingReports(today, reports) {
  let first = null,
    later = 0;
  for (let n = 1; n <= AHEAD; n++) {
    const day = add(today, n),
      who = tradingDay(day) ? reports(day) : [];
    if (!who.length) continue;
    if (first) later += who.length;
    else first = { day, who };
  }
  return first && { ...first, later };
}
/* The weekend begins at 03.00, when nobody is up. At half past nine the history grows once more */
const MORNING = 9.5,
  hour = (c) => c.h + c.m / 60;
/** Did the clock pass half past nine between two moments, on a Saturday or on a weekday when the market is closed? */
export function replayDue(before, now) {
  const a = localTime(before),
    b = localTime(now),
    closed = weekday(b.date) > 0 && !tradingDay(b.date);
  return closed && a.date === b.date && hour(a) < MORNING && hour(b) >= MORNING;
}
