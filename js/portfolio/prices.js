// Prices: weekly prices since August 2020, latest price, stock splits and currency. They come from the server. The example has invented ones of its own in js/example-prices.js.
// Yahoo's prices are adjusted for stock splits. Week no. 0 is the one that ended Friday 7 August 2020.
import { normal } from '../currency.js';
const DAY = 864e5,
  START = Date.UTC(2020, 7, 3),
  iso = (ms) => new Date(ms).toISOString().slice(0, 10);
export const weekNr = (d) => Math.floor((Date.parse(d) - START) / DAY / 7),
  fridayOf = (i) => iso(START + (i * 7 + 4) * DAY);
/* the daily closes since then stand one per weekday, so a day can be looked up without its date. A holiday repeats the close before it */
const weekday = (d) => {
  const n = Math.floor((Date.parse(d) - START) / DAY);
  return Math.floor(n / 7) * 5 + Math.min(4, ((n % 7) + 7) % 7);
};
const perWeekday = (l) => {
  const D = l.filter((x) => x[0]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  if (!D.length) return undefined;
  const from = weekday(D[0][0]),
    c = [];
  for (const [d, x] of D) c[weekday(d) - from] = x;
  for (let i = 1; i < c.length; i++) c[i] ??= c[i - 1];
  return { from, c };
};
/** Dividend per share in the stock's currency on ex-dividend date `date`, or 0 */
export function divOn(series, date) {
  if (!series?.div?.length || !date) return 0;
  let sum = 0;
  for (const [d, a] of series.div) if (d === date && Number.isFinite(a) && a > 0) sum += a;
  return sum;
}
/** Sum of dividends per share with ex-dividend date strictly after `after` and on or before `to` */
export function divBetween(series, after, to) {
  if (!series?.div?.length || !after || !to) return 0;
  let sum = 0;
  for (const [d, a] of series.div) if (d > after && d <= to && Number.isFinite(a) && a > 0) sum += a;
  return sum;
}
export const EARLIEST = 1596412800; /* that Monday in seconds; this is where fetching starts */
/* A week from Yahoo begins at midnight on the exchange, in summer or winter time as it was then. gmtoffset is only the offset of today:
   with it the summer's weeks begin on a Sunday when they are fetched in winter, and land a week too early */
const zones = new Map();
const dayIn = (m) => {
  const zone = m.exchangeTimezoneName;
  if (!zone) return (s) => iso((s + (m.gmtoffset || 0)) * 1000);
  if (!zones.has(zone))
    zones.set(
      zone,
      new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }),
    );
  return (s) => zones.get(zone).format(s * 1000);
};

/** Yahoo's answer as a small series. week: chart?interval=1wk, day: chart?interval=1d (the latest months) */
export function parse(week, day) {
  const r = week?.chart?.result?.[0];
  if (!r) return null;
  const m = r.meta,
    dayOf = dayIn(m),
    [major, pence] = normal(m.currency),
    rounded = (x) => (x == null ? null : +(x * pence).toPrecision(5)),
    k = [],
    t = r.timestamp || [],
    c = r.indicators?.quote?.[0]?.close || [];
  const pts = [];
  t.forEach((s, i) => {
    if (c[i] == null) return;
    pts.push([weekNr(dayOf(s)), rounded(c[i])]);
  });
  const from = pts.length ? Math.min(...pts.map((p) => p[0])) : null;
  for (const [u, v] of pts) k[u - from] = v;
  for (let i = 1; i < k.length; i++) k[i] ??= k[i - 1];
  const s = Object.values(r.events?.splits || {})
    .map((e) => [dayOf(e.date), +(e.numerator / e.denominator).toPrecision(8)])
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const D = day?.chart?.result?.[0],
    rawDiv = { ...(r.events?.dividends || {}), ...(D?.events?.dividends || {}) },
    div = Object.values(rawDiv)
      .filter((e) => e?.date != null && Number.isFinite(e.amount) && e.amount > 0)
      .map((e) => [dayOf(e.date), rounded(e.amount)])
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)),
    dc = (D?.indicators?.quote?.[0]?.close || []).map((x, i) => [dayOf(D.timestamp[i]), x]).filter((x) => x[1] != null),
    close = [...new Map(dc)],
    last = rounded(m.regularMarketPrice ?? close.at(-1)?.[1]),
    date = m.regularMarketTime ? dayOf(m.regularMarketTime) : close.at(-1)?.[0];
  if (last == null || !date) return null;
  const d = close.slice(-130).map((x) => rounded(x[1])),
    af = close
      .slice(-62, -1) /* the day itself is not included, otherwise it raises its own bar */
      .map((x, i, a) => (i ? (x[1] / a[i - 1][1] - 1) * 100 : null))
      .slice(1),
    g = af.reduce((x, y) => x + y, 0) / (af.length || 1),
    spread = af.length > 5 ? +Math.sqrt(af.reduce((x, y) => x + (y - g) ** 2, 0) / af.length).toFixed(1) : null;
  return {
    daily: perWeekday(close.map(([d, x]) => [d, rounded(x)])),
    v: major || (/^[A-Za-z]{1,10}$/.test(m.currency) ? m.currency : undefined) /* it is written on the board */,
    from: from ?? weekNr(date),
    k,
    s,
    ...(div.length ? { div } : {}),
    d,
    days: close.slice(-12).map((x) => x[0]) /* the dates of the last closes in d, see week.js */,
    spread,
    last,
    previous: d.at(-2) ?? last,
    date,
  };
}

export class Market {
  constructor(...packs) {
    this.a = new Map();
    for (const p of packs) this.lay(p);
  }
  lay(pack) {
    for (const s in pack?.stocks || {}) {
      const n = pack.stocks[s],
        g = this.a.get(s);
      if (n && (!g || n.date >= g.date)) this.a.set(s, n);
    }
    return this;
  }
  series(s) {
    return this.a.get(s) || null;
  }
  /** the price in the week the date falls in; null before the first listing */
  price(s, d) {
    const a = this.a.get(s);
    if (!a) return null;
    const i = weekNr(d) - a.from;
    return i < 0 ? null : i >= a.k.length ? a.last : (a.k[i] ?? null);
  }
  last(s) {
    return this.a.get(s)?.last ?? null;
  }
  hasDaily(s) {
    const a = this.a.get(s);
    return !!a?.daily && (a.v === this.base || !!this.dailyPair(a.v));
  }
  /** the close on a day, or the last one before it. null before the first listing */
  daily(s, d) {
    const a = this.a.get(s)?.daily;
    if (!a) return null;
    const i = weekday(d) - a.from;
    return i < 0 ? null : (a.c[Math.min(i, a.c.length - 1)] ?? null);
  }
  dailyPair(v) {
    for (const [s, turn] of [
      [v + this.base + '=X', 0],
      [this.base + v + '=X', 1],
    ])
      if (this.a.get(s)?.daily) return [s, turn];
    return null;
  }
  dailyRate(v, d) {
    if (v === this.base) return 1;
    const p = this.dailyPair(v);
    if (!p) return this.currency(v, d);
    const x = this.daily(p[0], d) ?? this.a.get(p[0]).daily.c[0];
    return p[1] ? 1 / x : x;
  }
  /** Units of `to` for one unit of `from`, on a day or (without d) now. Uses the pair itself, the pair turned round, or both against a third currency. null when it cannot be known */
  rate(from, to, d) {
    if (!from || !to) return null;
    if (from === to) return 1;
    const one = (a, b) => {
        const s = a + b + '=X',
          r = this.a.get(s);
        return r ? (d ? (this.price(s, d) ?? r.k[0] ?? r.last) : r.last) || null : null;
      },
      either = (a, b) => {
        const x = one(a, b);
        if (x) return x;
        const y = one(b, a);
        return y ? 1 / y : null;
      };
    const x = either(from, to);
    if (x) return x;
    for (const c of ['DKK', 'USD', 'EUR', 'GBP']) {
      if (c === from || c === to) continue;
      const a = either(from, c),
        b = a && either(c, to);
      if (b) return a * b;
    }
    return null;
  }
  /** the base currency for one unit of v. The base is Danish kroner unless js/settings.js says otherwise; whoever makes the Market sets it */
  base = 'DKK';
  currency(v, d) {
    return v ? this.rate(v, this.base, d) : null;
  }
  /** the day most of the prices are from */
  date(syms) {
    return (
      syms
        .map((s) => this.a.get(s)?.date)
        .filter(Boolean)
        .sort()
        .at(-1) || null
    );
  }
  weeks(from) {
    /* without a single price yet the history ends this week */
    const vals = [...this.a.values()].filter((a) => a.k?.length),
      ends = vals.map((a) => a.from + a.k.length - 1),
      to = ends.length ? Math.max(...ends) : weekNr(iso(Date.now())),
      start = from ? weekNr(from) : vals.length ? Math.min(0, ...vals.map((a) => a.from)) : 0,
      out = [];
    for (let i = start; i <= to; i++) out.push(fridayOf(i));
    return out;
  }
}
