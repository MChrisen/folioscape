// What the landscape remembers: the cairn, the grove, the milestones and the year's best and worst day.
// Pure functions of the trades and the price history. Nothing here is ever stored, so the same trades and prices give the same
// landscape after a restore, on another screen, and for someone who imports five years of trades today.
import { tradingDay, plusDays } from './memory-days.js';
import { divBetween } from './portfolio/prices.js';

const DAY = 864e5;
const between = (a, b) => (Date.parse(b) - Date.parse(a)) / DAY;

/* ---- how much of a stock was owned on a day ---- */
/** Shares owned at the end of a day, in today's shares: a later split is already counted in, exactly as in the prices */
export function owned(stock, date) {
  let sum = 0;
  for (const { history, factor } of stock.histories) {
    let last = null;
    for (const step of history) {
      if (step[0] > date) break;
      last = step;
    }
    if (last?.[1]) sum += last[1] * factor(date);
  }
  return sum;
}

/** The latest unbroken time a stock has been owned: the day it began, or null when it is not owned now.
    Sold and bought back within a month is the same tree, and so are shares moved from one bank to another */
export const SAME_TREE = 30;
export function ownedSince(stock) {
  const days = [...new Set(stock.histories.flatMap((t) => t.history.map((s) => s[0])))].sort();
  let since = null,
    soldOn = null;
  for (const d of days) {
    const has = owned(stock, d) > 1e-9;
    if (has && !since) since = d;
    else if (has && soldOn) {
      if (between(soldOn, d) > SAME_TREE) since = d;
      soldOn = null;
    } else if (!has && since && !soldOn) soldOn = d;
  }
  return soldOn ? null : since;
}

/* every time a stock came and went, for the places in the grove */
function visits(stock) {
  const days = [...new Set(stock.histories.flatMap((t) => t.history.map((s) => s[0])))].sort(),
    out = [];
  for (const d of days) {
    const has = owned(stock, d) > 1e-9,
      last = out.at(-1),
      open = last && !last.to;
    if (has && !open) {
      if (last && between(last.to, d) <= SAME_TREE) last.to = null;
      else out.push({ id: stock.isin, from: d, to: null });
    } else if (!has && open) last.to = d;
  }
  return out;
}

/* ---- the grove ---- */
export const PLACES = 8;
/** One tree for every stock owned, at most eight: [{id, planted, months, place}]. A tree keeps its place for as long as the stock is owned,
    whatever is bought and sold around it. When a stock is sold, its tree is gone, and once it is too late for it to come back as the same tree,
    the place is free for the next one */
export function grove(stocks, today) {
  const events = stocks
    .flatMap(visits)
    .flatMap((v) => [
      { date: v.from, v, plant: true },
      ...(v.to ? [v.to, plusDays(v.to, SAME_TREE + 1)].map((date) => ({ date, v, plant: false })) : []),
    ])
    .filter((e) => e.date <= today)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.plant - b.plant || (a.v.id < b.v.id ? -1 : 1)));
  const place = Array(PLACES).fill(null),
    waiting = [];
  const settle = () => {
    for (let i = 0; i < PLACES; i++) if (!place[i] && waiting.length) place[i] = waiting.shift();
  };
  for (const { date, v, plant } of events) {
    const i = place.indexOf(v),
      w = waiting.indexOf(v);
    if (plant) waiting.push(v);
    else if (w >= 0) waiting.splice(w, 1);
    else if (i >= 0 && date > v.to) place[i] = null;
    settle();
  }
  return place.flatMap((v, i) =>
    v && !v.to ? [{ id: v.id, planted: v.from, months: Math.max(0, between(v.from, today) / 30.44), place: i }] : [],
  );
}

/* ---- what the portfolio was worth, day by day ---- */
/** [{date, value, base, pct, level}] from the first trade to the last trading day before today.
    value: that evening's value · base: value before that day's price move on prior-day shares, so deposits never look like milestones ·
    pct & level: time-weighted return measured on prior-day holdings (aligned with week.js), 1 at the start.
    With daily prices for every stock there is a point per trading day (daily: true), otherwise one per week */
export function history({ stocks, weeks, market, today }) {
  const priced = stocks.filter((s) => s.sym),
    first = stocks
      .map((s) => s.first)
      .filter(Boolean)
      .sort()[0];
  const daily = priced.length > 0 && priced.every((s) => market.hasDaily(s.sym));
  const points = [];
  if (!first) return { daily, points };
  const dates = daily ? tradingDays(first, today) : weeks.filter((d) => d < today && d >= first);
  const at = daily ? (s, d) => market.daily(s, d) : (s, d) => market.price(s, d);
  const rate = daily ? (c, d) => market.dailyRate(c, d) : (c, d) => market.currency(c, d);
  const currency = new Map(priced.map((s) => [s, market.series(s.sym).v]));
  const price = (s, d) => (s.sym ? (at(s.sym, d) || 0) * (rate(currency.get(s), d) || 0) : ownPrice(s, d));
  let level = 1,
    before = stocks.map(() => 0);
  for (let idx = 0; idx < dates.length; idx++) {
    const date = dates[idx],
      prevDate = idx ? dates[idx - 1] : null,
      heldDate = prevDate ? (daily ? plusDays(date, -1) : prevDate) : null;
    let value = 0,
      moved = 0,
      from = 0;
    stocks.forEach((s, i) => {
      const nEnd = owned(s, date),
        nPrev = heldDate ? owned(s, heldDate) : 0,
        p = nEnd || nPrev ? price(s, date) : 0,
        old = nPrev ? before[i] || price(s, prevDate) : 0,
        div =
          nPrev && s.sym && prevDate
            ? divBetween(market.series(s.sym), prevDate, date) * (rate(currency.get(s), date) || 0)
            : 0;
      value += nEnd * p;
      if (nPrev && p && old) {
        moved += nPrev * (p + div);
        from += nPrev * old;
      }
      before[i] = p;
    });
    const step = from ? moved / from : 1,
      base = Math.max(0, value - (moved - from));
    level *= step;
    points.push({ date, value, base, pct: (step - 1) * 100, level });
  }
  return { daily, points };
}
function tradingDays(from, before) {
  const out = [];
  for (let d = from; d < before; d = plusDays(d, 1)) if (tradingDay(d)) out.push(d);
  return out;
}
/* no price history: the last price it was traded at. own: [[date, price in the base currency]] */
const ownPrice = (s, d) => s.own.filter((e) => e[0] <= d).at(-1)?.[1] ?? s.own[0]?.[1] ?? 0;

/* ---- records ---- the board's own rule: a new high, at least four weeks after the one before, and not in the first twelve weeks */
const QUIET = 28,
  NEW = 84;
/** The dates of all record days */
export function records(points) {
  const out = [];
  let high = 0,
    when = '';
  for (const p of points) {
    if (p.level > high) {
      if (when && between(when, p.date) >= QUIET && between(points[0].date, p.date) >= NEW) out.push(p.date);
      high = p.level;
      when = p.date;
    }
  }
  return out;
}
/** The same history as pairs of date and level, with the last close as 1. This is what isRecord in data.js measures against */
export const asIndex = (points) => points.map((p) => [p.date, p.level / points.at(-1).level]);

/* ---- milestones ---- */
const SMALLEST = { DKK: 1e4, SEK: 1e4, NOK: 1e4, JPY: 1e5 };
/** The highest round amount at or below x: 100.000 apart between one and two million, 200.000 between two and five, 500.000 between five and ten, and so on. 0 when there is none */
export function roundBelow(x, currency = 'DKK') {
  if (!(x >= (SMALLEST[currency] || 1e3))) return 0;
  const size = 10 ** Math.floor(Math.log10(x) + 1e-12),
    m = x / size,
    step = m < 2 ? 0.1 : m < 5 ? 0.2 : 0.5;
  return (Math.round(Math.floor(m / step + 1e-9) * step * 10) * size) / 10;
}
/** The amount a day carried the portfolio past for the first time, or 0. highest: the highest value before that day · base: the day's shares at the close before ·
    value: what they are worth now. An amount reached by buying more is passed in silence and never comes back */
export function passed({ highest, base, value, currency }) {
  const a = roundBelow(value, currency);
  return value > base && a > Math.max(highest, base) ? a : 0;
}
/* In a wild month a portfolio can pass three amounts in a week. At least four weeks go between two milestones, except for the great ones: 1, 2 and 5 with zeros after */
const great = (a) => /^[125]0*$/.test(String(Math.round(a)));
export const mayStand = (last, date, amount) => !last || between(last, date) >= QUIET || great(amount);
/** All milestones in a history: [{date, amount}] */
export function milestones(points, currency) {
  const out = [];
  let highest = 0;
  for (const p of points) {
    const amount = passed({ highest, base: p.base, value: p.value, currency });
    if (amount && mayStand(out.at(-1)?.date, p.date, amount)) out.push({ date: p.date, amount });
    highest = Math.max(highest, p.value);
  }
  return out;
}
/** Today's milestone from the day's own curve: {amount, k} with k the point where it was passed, or null.
    It takes two points in a row to pass, and the stone stands until the value is half a percent below the amount, or the day is no longer up.
    Worked out from the day's points every time, so it is the same after a restart */
export function passedToday({ path, k, base, highest, currency, last = '', today = '' }) {
  let on = null;
  for (let i = 1; i <= k; i++) {
    const value = base * (1 + path[i] / 100);
    if (on && (path[i] <= 0 || value < on.amount * 0.995)) on = null;
    const amount = passed({ highest, base, value: Math.min(value, base * (1 + path[i - 1] / 100)), currency });
    if (amount && mayStand(last, today, amount) && (!on || amount > on.amount)) on = { amount, k: i };
  }
  return on;
}
/** The day after: the stone still stands, but not on a day that is down. path: the day so far in percent */
export function stillStanding(path, k) {
  let on = true;
  for (let i = 0; i <= k; i++) on = on ? path[i] > -0.3 : path[i] >= 0;
  return on;
}

/* ---- the quiet lines ---- */
const ENOUGH = 40;
/** 'best' or 'worst' when today is the best or the worst day of the year so far. Not before March, and only when every day of the year is known.
    was: the answer a moment ago. It stays a little past the limit, so the line does not come and go */
export function ofTheYear({ daily, points }, today, pct, was = '') {
  if (!daily || today.slice(5) < '03-01') return '';
  const year = points.filter((p) => p.date.slice(0, 4) === today.slice(0, 4));
  if (year.length < ENOUGH) return '';
  const give = (k) => (was === k ? 0.1 : 0),
    all = year.map((p) => p.pct);
  if (pct > 0.5 && pct > Math.max(...all) - give('best')) return 'best';
  if (pct < -0.5 && pct < Math.min(...all) + give('worst')) return 'worst';
  return '';
}
/** How many trading days in a row have been up, today included. 0 when today is not */
export function streak({ daily, points }, pct) {
  if (!daily || !(pct > 0)) return 0;
  let n = 1;
  for (let i = points.length - 1; i >= 0 && points[i].pct >= 0.005; i--) n++;
  return n;
}
