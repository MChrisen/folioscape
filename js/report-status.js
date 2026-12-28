// How far is an earnings report on its day? Pure rules, tried out in test/report-status.test.mjs.
// Yahoo gives a time that only means "before the opening" or "after the close", so nothing here is read as a clock.
// A report is out when Yahoo has its result, never because the expected time has passed.
/* a smaller movement after the report is not worth a row */
const SINCE_MIN = 1;
/** entry: what the server knows, {date, when: 'before' | 'after' | null} · out: when it came, in ms, or nothing · day: today · now, open: ms
    → 'out', 'before', 'after' or null (today, and no more is known) */
export function reportStatus({ entry, out, day, now, open }) {
  if (out && out <= now) return 'out';
  if (entry?.date !== day) return null;
  if (entry.when === 'before') return now < open ? 'before' : null;
  return entry.when || null;
}
/** The movement since the close, when a report came after it and the price has answered. pct: a number, or null */
export const sinceCloseMatters = ({ out, close, pct }) =>
  !!out && out >= close && Number.isFinite(pct) && Math.abs(pct) >= SINCE_MIN;
