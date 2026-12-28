// Does a stock report on this trading day? Pure rule, tried out in test/reports.test.mjs.
import { tradingDay, nextDay, previousDay } from './time.js';
/** day: the trading day asked about · own: the date the user has set · yahoo: {date, estimate, before} · after: asking on behalf of the day after the report.
    The user's own date wins, until it is over: then Yahoo's next date counts again. A date on a weekend or a holiday belongs to the next trading day */
export function reportsOn(day, { own, yahoo, after = false }) {
  const open = own ? tradingDay(own) : true,
    date = own && !open ? nextDay(own) : own;
  if (date && date >= previousDay(day)) {
    if (date !== day) return false;
    return !(after && (!open || (yahoo?.before && yahoo.date === day)));
  }
  /* a report before the opening is answered the same day, so there is no day after */
  return !!yahoo && !yahoo.estimate && yahoo.date === day && !(after && yahoo.before);
}
