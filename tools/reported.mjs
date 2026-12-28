// Is a report out? Yahoo lists the latest quarters with the result and the moment it was reported. Only that counts: the expected time says nothing about it.
// Asked for one share at a time, only on its earnings day, only from the time it can be expected, and never again once the answer is there.
import { tradeDate, times } from '../js/time.js';
const MIN = 6e4,
  HOUR = 60 * MIN,
  QUICK = 5 * MIN,
  SLOW = 20 * MIN,
  UNSURE = 15 * MIN,
  AT_ONCE = 3;
/** The moment the result for `day` was reported, in ms, or null while there is none. answer: quoteSummary with the module earnings */
export function reportedOn(answer, day) {
  for (const q of answer?.quoteSummary?.result?.[0]?.earnings?.earningsChart?.quarterly || []) {
    const at = q?.reportedDate?.raw * 1000;
    if (Number.isFinite(q?.actual?.raw) && Number.isFinite(at) && tradeDate(at) === day) return at;
  }
  return null;
}
/** How long to wait between two questions, or null when it is too early. when: 'before', 'after' or null. t: the day's times */
export function askEvery(when, now, t) {
  const from = when === 'after' ? t.close : when === 'before' ? t.pre + 2 * HOUR : t.start + 3 * HOUR;
  if (now < from || now >= t.end) return null;
  return when ? (now < from + 3 * HOUR ? QUICK : SLOW) : UNSURE;
}
/** ask(symbol) → Yahoo's answer. The function it gives back takes the day, who reports on it ([{sym, when}]) and what is known already, and returns {symbol: ms} */
export function createReported(ask) {
  const asked = new Map(); /* symbol → [when, how long to leave it alone at the least] */
  let refused = -Infinity; /* when Yahoo last asked for a pause or could not be reached */
  const within = (now, at, ms) => Math.abs(now - at) < ms; /* both ways, for a clock can be set back */
  return async function check({ day, now, who, known = {} }) {
    const out = { ...known },
      t = times(day);
    let n = 0;
    for (const { sym, when } of who) {
      const every = askEvery(when, now, t),
        [at, rest] = asked.get(sym) || [-Infinity, 0];
      if (out[sym] || every === null || n >= AT_ONCE) continue;
      if (within(now, refused, SLOW) || within(now, at, Math.max(every, rest))) continue;
      asked.set(sym, [now, 0]);
      n++;
      try {
        const moment = reportedOn(await ask(sym), day);
        if (moment) out[sym] = moment;
      } catch (e) {
        /* a status means that Yahoo did answer, about this company only. Without one it wants a pause, or cannot be reached, and that goes for all of them */
        if (e?.code >= 400) asked.set(sym, [now, SLOW]);
        else refused = now;
      }
    }
    return out;
  };
}
