// Does a stock report on this trading day? Pure rule, tried out in test/reports.test.mjs.
import { tradingDay, nextDay, previousDay } from './time.js';
/** day: the trading day asked about · own: the date the user has set (or {date, when}) · yahoo: {date, estimate, before} · after: asking on behalf of the day after the report · market: optional exchange code (or null for US) for per-stock calendar.
    The user's own date wins, until it is over: then Yahoo's next date counts again. A date on a weekend or a holiday belongs to the next trading day */
export function reportsOn(day, { own, yahoo, after = false, market: code } = {}) {
  const ownDate = typeof own === 'string' ? own : own?.date || '',
    ownWhen = typeof own === 'object' && own && (own.when === 'before' || own.when === 'after') ? own.when : null,
    open = ownDate ? tradingDay(ownDate, code) : true,
    date = ownDate && !open ? nextDay(ownDate, code) : ownDate;
  if (date && date >= previousDay(day, code)) {
    if (date !== day) return false;
    if (!after) return true;
    if (!open || ownWhen === 'before') return false;
    if (ownWhen === 'after') return true;
    return !(yahoo?.before && yahoo.date === day);
  }
  /* a report before the opening is answered the same day, so there is no day after */
  return !!yahoo && !yahoo.estimate && yahoo.date === day && !(after && yahoo.before);
}
