// How the week went, for the weekend picture. Only the movement of the prices counts: every day is measured on the shares that were
// there when it began, so money paid in or out, and what was bought or sold, never looks like a gain or a loss.
// A share bought during the week counts from the close of the day it was bought, a share sold until the close of the day it was sold.
import { tradingDay, followed } from './time.js';
import { divOn } from './portfolio/prices.js';
const DAY = 864e5,
  add = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10),
  weekday = (d) => (new Date(d + 'T00:00Z').getUTCDay() + 6) % 7;
/* more than this part of the portfolio without prices, and there is no honest number to show */
const MISSING_MAX = 0.1;

/** Which week does the board talk about on `today`, when the market is closed?
    kind: 'done' (Saturday, Sunday, or a holiday that ends the week) · 'sofar' (a holiday in the middle) · 'last' (the week has not had a trading day yet)
    monday: its first day · end: its last day that is over · traded: the last trading day in it */
export function weekOf(today) {
  const own = add(today, -weekday(today)),
    days = (from, to) => {
      const l = [];
      for (let d = from; d <= to; d = add(d, 1)) if (tradingDay(d)) l.push(d);
      return l;
    };
  const over = days(own, add(today, -1));
  if (over.length)
    return {
      kind: days(today, add(own, 6)).length ? 'sofar' : 'done',
      monday: own,
      end: add(today, -1),
      traded: over.at(-1),
    };
  const before = add(own, -7);
  return { kind: 'last', monday: before, end: add(own, -1), traded: days(before, add(own, -1)).at(-1) || before };
}

/** The dates of the daily closes in a price series, one for each of the last ones in s.d. The bundled prices have none: then they are counted back over the trading days */
export function datesOf(s, currency = false) {
  if (s.days) return s.days;
  const open = (d) => (currency ? weekday(d) < 5 : tradingDay(d)),
    l = [s.date];
  while (l.length < Math.min(12, s.d.length)) {
    let d = add(l[0], -1);
    while (!open(d)) d = add(d, -1);
    l.unshift(d);
  }
  return l;
}
/** the last close on or before a day, null when it is not known */
export function closeOn(s, date, currency) {
  if (!s?.d?.length || !s.date) return null;
  const D = datesOf(s, currency),
    first = s.d.length - D.length;
  for (let i = D.length - 1; i >= 0; i--) if (D[i] <= date) return s.d[first + i] ?? null;
  return null;
}
/* units of the base for one unit of a currency on a day: the pair itself, turned round, or both by way of a third */
function rateOn(market, from, to, date) {
  if (from === to) return 1;
  const one = (a, b) => closeOn(market.series(a + b + '=X'), date, true),
    either = (a, b) => one(a, b) || 1 / one(b, a);
  const usable = (x) => Number.isFinite(x) && x > 0,
    direct = either(from, to);
  if (usable(direct)) return direct;
  for (const c of ['DKK', 'USD', 'EUR', 'GBP'])
    if (c !== from && c !== to) {
      const x = either(from, c) * either(c, to);
      if (usable(x)) return x;
    }
  return null;
}
const held = (x, date) =>
  x.histories.reduce((n, { history, factor }) => {
    let q = 0;
    for (const t of history) {
      if (t[0] > date) break;
      q = t[1];
    }
    return n + q * factor(date);
  }, 0);

/** res: the portfolio from calculate · market: the prices · today: the trading date the board shows
    → {kind, pct, amount} with the amount in the base currency, or null when it cannot be said */
export function weekResult(res, market, today) {
  const w = weekOf(today),
    start = add(w.monday, -1),
    here = followed(),
    worth = res.value || 0;
  const value = (x, date) => {
    const s = market.series(x.sym),
      p = closeOn(s, date),
      r = p == null ? null : rateOn(market, s.v, market.base, date);
    return r ? p * r : null;
  };
  /* prices from the exchange the board follows must reach the last trading day; another exchange may have been closed then */
  const fresh = (x) => {
    const s = x.sym && market.series(x.sym);
    if (!s?.date || !s.d?.length) return false;
    const home = here ? x.sym.endsWith('.' + here) : !x.sym.includes('.');
    return datesOf(s).at(-1) >= (home ? w.traded : w.monday);
  };
  const mine = [...res.now, ...res.earlier].filter(
    (x) => x.histories?.length && [start, w.end].some((d) => held(x, d) > 0),
  );
  const known = mine.filter((x) => fresh(x) && value(x, w.end) != null),
    lost = mine.filter((x) => !known.includes(x)).reduce((s, x) => s + (x.value || 0), 0);
  if (!known.length || lost > MISSING_MAX * worth) return null;
  let index = 1,
    amount = 0,
    counted = false;
  for (let d = w.monday; d <= w.end; d = add(d, 1)) {
    let base = 0,
      gain = 0;
    for (const x of known) {
      const q = held(x, add(d, -1)),
        a = q > 0 ? value(x, add(d, -1)) : null,
        b = a == null ? null : value(x, d);
      if (b == null) continue;
      const s = market.series(x.sym),
        div = divOn(s, d),
        divVal = div ? div * (rateOn(market, s.v, market.base, d) || 0) : 0;
      base += q * a;
      gain += q * (b + divVal - a);
    }
    if (base > 0) {
      index *= 1 + gain / base;
      amount += gain;
      counted = true;
    }
  }
  return counted ? { kind: w.kind, pct: (index - 1) * 100, amount } : null;
}
