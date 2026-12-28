// What the clock says in the demo, when no real day is shown: an ordinary Wednesday in New York, seen from the chosen time zone.
import { TIMES } from './palettes.js';
import { timeAt, localTime, duration, opens } from './time.js';
import { t, clock } from './i18n.js';
const DAY = '2026-12-09',
  SATURDAY = '2026-12-12',
  MONDAY = '2026-12-14',
  MIN = 6e4;
/* what the session is called, what comes next, and when, in New York */
const SESSION = {
  night: ['overnight', 'pre', 4, 0],
  morning: ['pre', 'open', 9, 30],
  day: ['open', 'close', 16, 0],
  evening: ['after', 'end', 20, 0],
};
/** part: night, morning, day or evening → {time, name, next}. hour: when the day is played, the hour on the board's day it has come to */
export function demoClock(part, weekend = false, hour = TIMES[part][0]) {
  const saturday = TIMES[part][1];
  if (weekend) {
    const next = opens(timeAt(SATURDAY, 12), MONDAY),
      name = t('demo.saturday');
    return { time: clock(...saturday), name, next };
  }
  /* the board's hours are Danish, six ahead of New York */
  const now = Math.round(timeAt(DAY, hour - 6) / MIN) * MIN,
    [name, what, h, m] = SESSION[part];
  return {
    time: localTime(now).clock,
    name: t('session.' + name),
    next: t('next.' + what, { time: duration(timeAt(DAY, h, m) - now) }),
  };
}
/** The day before the demo's own. The prices it has may end with a day when nothing moved, and that says nothing: then it is the latest day that did move. days: percent, oldest first */
export const demoYesterday = (days) => days.findLast((p) => Math.abs(p) >= 0.05) ?? 0.8;
