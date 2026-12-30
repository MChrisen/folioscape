// The day's prices from Yahoo. Only the symbols are sent. Two kinds of call:
//   spark  the whole course of the day in 5-minute steps for all symbols at once, also before and after opening hours
//   quote  the very latest price and the next report date. It requires a small key, which is fetched first. If it does not work, spark manages alone
import { times, tradeDate, tradingDay, previousDay, nextDay, status, followed, T5 } from '../js/time.js';
import { normal } from '../js/currency.js';
import { marketOfSymbol } from '../js/markets.js';
export const YAHOO_UA = 'Mozilla/5.0',
  YAHOO_HOSTS = ['https://query1.finance.yahoo.com/', 'https://query2.finance.yahoo.com/'];
const UA = { 'User-Agent': YAHOO_UA },
  wait = (ms) => AbortSignal.timeout(ms),
  RATE_BASE = 6e4,
  RATE_MAX = 18e5,
  HOST_BAD_MS = 10 * 6e4;
const P5 = 5,
  round = (x) => +(+x).toPrecision(7);
export class Travlt extends Error {}
let hostIndex = 0,
  hostBadUntil = [0, 0],
  rateLimitedUntil = 0,
  rateLimitHits = 0;
const hostIsBad = (i, t) => {
  const until = hostBadUntil[i];
  if (!until) return false;
  const left = until - t;
  if (left <= 0 || left > HOST_BAD_MS) {
    hostBadUntil[i] = 0;
    return false;
  }
  return true;
};
/** Remaining shared Yahoo 429 cooldown in ms, or 0 when clear. Handles clock rollback safely. */
export function rateLimitRemaining(now = Date.now()) {
  if (!rateLimitedUntil) return 0;
  const left = rateLimitedUntil - now;
  if (left <= 0 || left > RATE_MAX) {
    rateLimitedUntil = 0;
    return 0;
  }
  return left;
}
export const isRateLimited = (now = Date.now()) => rateLimitRemaining(now) > 0;
export const rateLimitUntil = (now = Date.now()) => (rateLimitRemaining(now) > 0 ? rateLimitedUntil : 0);
export function noteRateLimit(now = Date.now()) {
  const backoff = Math.min(RATE_MAX, RATE_BASE * 2 ** rateLimitHits++);
  rateLimitedUntil = Math.max(rateLimitedUntil, now + backoff);
  return rateLimitedUntil;
}
export function clearRateLimit() {
  rateLimitedUntil = 0;
  rateLimitHits = 0;
}
export function resetYahooState() {
  hostIndex = 0;
  hostBadUntil = [0, 0];
  rateLimitedUntil = 0;
  rateLimitHits = 0;
  key = null;
}
/** Shared Yahoo Finance HTTP helper with query1/query2 failover and unified 429 cooldown */
export async function yahooFetch(
  urlPath,
  { headers = {}, timeout = 12000, fetch: get = globalThis.fetch, now = Date.now, sharedLimit = true } = {},
) {
  const t = now();
  if (isRateLimited(t)) throw new Travlt('Yahoo asks for a pause');
  if (hostIsBad(hostIndex, t) && !hostIsBad(1 - hostIndex, t)) hostIndex = 1 - hostIndex;
  const first = hostIndex,
    alt = 1 - first;
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const idx = attempt === 0 ? first : alt;
    if (attempt === 1) hostIndex = idx;
    let r;
    try {
      r = await get(YAHOO_HOSTS[idx] + urlPath, { headers: { ...UA, ...headers }, signal: wait(timeout) });
    } catch (e) {
      hostBadUntil[idx] = now() + HOST_BAD_MS;
      lastErr = e;
      if (attempt === 0) continue;
      throw e;
    }
    if (r.status === 429) {
      const cur = now();
      if (sharedLimit) hostBadUntil[idx] = cur + HOST_BAD_MS;
      if (attempt === 0 && !hostIsBad(alt, cur)) continue;
      if (sharedLimit) noteRateLimit(cur);
      throw new Travlt('Yahoo asks for a pause');
    }
    if (r.status >= 500) {
      hostBadUntil[idx] = now() + HOST_BAD_MS;
      lastErr = Object.assign(new Error('Yahoo answered ' + r.status), { code: r.status });
      if (attempt === 0) continue;
      return r;
    }
    hostBadUntil[idx] = 0;
    hostIndex = idx;
    if (r.ok && sharedLimit) clearRateLimit();
    return r;
  }
  throw lastErr || new Error('Yahoo does not answer');
}
async function fetchJson(urlPath, h = {}, opts = {}) {
  const r = await yahooFetch(urlPath, { headers: h, ...opts });
  if (!r.ok) throw Object.assign(new Error('Yahoo answered ' + r.status), { code: r.status });
  return r.json();
}
/* Yahoo refuses more than 20 symbols in one spark call */
const PER_CALL = 20;
export async function spark(syms, days = 5) {
  const result = [];
  for (let i = 0; i < syms.length; i += PER_CALL) {
    const j = await fetchJson(
      `v7/finance/spark?symbols=${syms
        .slice(i, i + PER_CALL)
        .map(encodeURIComponent)
        .join(',')}&range=${days}d&interval=5m&includePrePost=true`,
    );
    result.push(...(j?.spark?.result || []));
  }
  return { spark: { result } };
}
let key = null;
/* a call that needs the key; it is fetched again once when Yahoo no longer knows it.
   A 429 on fc.yahoo/getcrumb/quote backs off quote() on its own without blocking spark() or historical chart fetches */
async function withKey(url) {
  if (isRateLimited()) throw new Travlt('Yahoo asks for a pause');
  for (let n = 0; n < 2; n++) {
    if (!key) {
      const r = await fetch('https://fc.yahoo.com/', { headers: UA, redirect: 'manual', signal: wait(8000) });
      if (r.status === 429) throw new Travlt('Yahoo asks for a pause');
      const cookie = (r.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; '),
        cr = await yahooFetch('v1/test/getcrumb', { headers: { cookie }, timeout: 8000, sharedLimit: false }),
        c = cr.ok ? await cr.text() : '';
      if (!c || c.length > 30 || /[<{\s]/.test(c)) throw new Error('no key');
      key = { cookie, c };
    }
    try {
      return await fetchJson(
        `${url}&crumb=${encodeURIComponent(key.c)}`,
        { cookie: key.cookie },
        { sharedLimit: false },
      );
    } catch (e) {
      if (e.code !== 401 && e.code !== 403) throw e;
      key = null;
    }
  }
  throw new Error('the key was refused');
}
export const quote = (syms) => withKey(`v7/finance/quote?symbols=${syms.map(encodeURIComponent).join(',')}`);
/** the latest quarters of one company, with the results that are out, see reported.mjs */
export const earnings = (sym) => withKey(`v10/finance/quoteSummary/${encodeURIComponent(sym)}?modules=earnings`);
/** upcoming earnings dates for one company, used as a slow daily fallback when quote() omits them */
export const calendarEvents = (sym) =>
  withKey(`v10/finance/quoteSummary/${encodeURIComponent(sym)}?modules=calendarEvents`);
/* ---- from Yahoo's response to one trading day ----
   close: latest close BEFORE the day, the one "today" is measured from · p: [[slot, price], …], slot 0 is the start of the day and then one per 5 minutes · price, time: the latest */
const roundPrice = (m, x) => (x == null ? null : round(x * normal(m)[1]));
export function collectSpark(answer, day, now = Date.now()) {
  const t = times(day),
    f = times(previousDay(day)),
    out = {};
  for (const r of answer?.spark?.result || []) {
    const q = r.response?.[0],
      c = q?.indicators?.quote?.[0]?.close || [],
      T = q?.timestamp || [],
      cur = q?.meta?.currency,
      currency = q?.meta?.instrumentType === 'CURRENCY';
    if (!q) continue;
    let close = null,
      before = null,
      beforeTime = 0;
    const p = new Map();
    T.forEach((s, i) => {
      const ms = s * 1000,
        x = roundPrice(cur, c[i]);
      if (x == null || ms > now) return;
      if (ms < t.start) {
        if (ms < f.close) close = x;
        before = x;
        beforeTime = ms;
        return;
      }
      if (ms < t.end + 36e5) p.set(Math.min(276, Math.floor((ms - t.start) / T5) + 1), [x, Math.min(ms + T5, now)]);
    });
    /* the official closing price is better than the last 5-minute point */
    const m = q.meta,
      rt = (m.regularMarketTime || 0) * 1000;
    if (!currency && now >= rt) {
      const o = roundPrice(
        cur,
        rt < t.start && rt >= f.open
          ? m.regularMarketPrice
          : rt >= t.start && tradeDate(rt) === day
            ? m.previousClose
            : null,
      );
      if (o) close = o;
    }
    if (close == null) close = before;
    if (close == null) continue;
    const P = [...p].sort((a, b) => a[0] - b[0]),
      s = P.at(-1);
    out[r.symbol] = {
      close,
      p: [[0, before ?? close], ...P.map(([i, [x]]) => [i, x])],
      price: s ? s[1][0] : (before ?? close),
      time: s ? s[1][1] : beforeTime,
    };
  }
  return out;
}
/** A report on a weekend or a holiday belongs to the next trading day, and that is also the day the market answers */
export const earningsDay = (d, before = false, code) =>
  tradingDay(d, code) ? { date: d, before } : { date: nextDay(d, code), before: true };
/* Yahoo has a time for American companies, 8.30 or 16.00 in New York, and it only means "before the opening" and "after the close". For others it is a filler */
const when = (sym, ms) => {
  const d = tradeDate(ms),
    t = times(d);
  return /[.]/.test(sym) || !tradingDay(d) || ms < t.pre
    ? null
    : ms < t.open
      ? 'before'
      : ms >= t.close && ms < t.end
        ? 'after'
        : null;
};
/* "estimate" is said about the next report. A report that has been held is a fact, also when Yahoo already guesses at the one after it */
const isEstimate = (a, rg, now) =>
  !!a.isEarningsDateEstimate &&
  !(rg === a.earningsTimestamp * 1000 && rg !== a.earningsTimestampStart * 1000 && rg <= now);
/** True when Yahoo returned any non-null overnight or extended-hours quote update */
export const hasOvernightQuote = (answer) =>
  (answer?.quoteResponse?.result || []).some((a) =>
    ['overnight', 'pre', 'post'].some((n) => a?.[n + 'MarketPrice'] != null && Number(a?.[n + 'MarketTime']) > 0),
  );
/** The latest prices: {sym:{price, time, close, earnings:{date, before, when, estimate}}}. The newest of regular, pre-market, after-hours and overnight trading wins */
export function collectQuote(answer, day, now = Date.now()) {
  const t = times(day),
    f = times(previousDay(day)),
    out = {};
  for (const a of answer?.quoteResponse?.result || []) {
    const k = [];
    for (const n of ['regular', 'pre', 'post', 'overnight']) {
      const x = roundPrice(a.currency, a[n + 'MarketPrice']),
        s = (a[n + 'MarketTime'] || 0) * 1000;
      if (x != null && s && s <= now + 6e4) k.push([s, x]);
    }
    k.sort((x, y) => y[0] - x[0]);
    const rt = (a.regularMarketTime || 0) * 1000,
      close = roundPrice(
        a.currency,
        rt < t.start
          ? rt >= f.open
            ? a.regularMarketPrice
            : null
          : tradeDate(rt) === day
            ? a.regularMarketPreviousClose
            : null,
      ),
      rg = [a.earningsTimestampStart, a.earningsTimestamp]
        .map((x) => x * 1000)
        .filter((x) => x >= f.start)
        .sort((x, y) => x - y)[0]; /* yesterday's report is still wanted today, and yesterday may be three days ago */
    out[a.symbol] = {
      price: k[0]?.[1] ?? null,
      time: k[0]?.[0] ?? 0,
      close: a.quoteType === 'CURRENCY' ? null : close,
      ...(a.quoteType === 'CURRENCY' ? { reserve: a.regularMarketPreviousClose ?? null } : {}),
      ...(rg
        ? {
            earnings: {
              ...earningsDay(tradeDate(rg), rg < times(tradeDate(rg)).open, marketOfSymbol(a.symbol)),
              when: when(a.symbol, rg),
              estimate: isEstimate(a, rg, now),
            },
          }
        : {}),
    };
  }
  return out;
}
/** Parses Yahoo quoteSummary calendarEvents into {date, before, when, estimate}, or null when no upcoming date is present */
export function collectCalendar(answer, sym = '', now = Date.now()) {
  const earn = answer?.quoteSummary?.result?.[0]?.calendarEvents?.earnings;
  if (!earn || !Array.isArray(earn.earningsDate)) return null;
  const raw = earn.earningsDate
    .map((x) => (typeof x === 'number' ? x : x?.raw))
    .filter((x) => Number.isFinite(x) && x > 0)
    .map((x) => x * 1000)
    .sort((a, b) => a - b);
  if (!raw.length) return null;
  const today = tradeDate(now),
    day = tradingDay(today) ? today : nextDay(today),
    prev = previousDay(day),
    cutoff = times(prev).start;
  const entries = raw.map((ms) => {
    const hasTime = ms % 864e5 !== 0;
    return { ms, hasTime, date: hasTime ? tradeDate(ms) : new Date(ms).toISOString().slice(0, 10) };
  });
  const upcoming = entries.filter((x) => (x.hasTime ? x.ms >= cutoff : x.date >= prev));
  if (!upcoming.length) return null;
  const first = upcoming[0],
    estimate = Boolean(earn.isEarningsDateEstimate || raw.length > 1);
  return {
    ...earningsDay(
      first.date,
      first.hasTime ? first.ms < times(first.date).open : false,
      sym ? marketOfSymbol(sym) : undefined,
    ),
    when: first.hasTime ? when(sym, first.ms) : null,
    estimate,
  };
}
/** A stock split can look like a fall of 67% until Yahoo has corrected yesterday's price. Only a split that Yahoo itself has on the list makes the stock stand still in the meantime:
    a real fall of 50 % looks exactly the same. splits: [[date, ratio], …] from the price history · day: the trading day */
const NEAR = 4 * 864e5;
export function split(a, splits = [], day = '') {
  const f = a.price / a.close,
    s = splits.find(
      ([d, r]) =>
        (r >= 1.2 || r <= 1 / 1.2) &&
        (!day || Math.abs(Date.parse(day) - Date.parse(d)) <= NEAR) &&
        Math.abs(Math.log(f * r)) < Math.abs(Math.log(f)) / 2,
    );
  return s ? { ...a, price: a.close, p: [[0, a.close]], split: true } : a;
}
/** does the change look like a split? Then it is worth asking for a fresh split list right away */
export const looksLikeSplit = (a) => {
  const f = a.price / a.close;
  return !a.split && (f < 0.7 || f > 1.4);
};
/* One wrong price must not set the weather. A jump of more than 15 % counts when it has been seen twice, or when the day's own curve says the same */
const SPRING = 0.15,
  matches = (x, y, t = 0.05) => x > 0 && y > 0 && Math.abs(x / y - 1) <= t;
/* a single point far from two neighbours that agree with each other is not a trade anyone saw */
const smooth = (p) =>
  p.filter(([i, x], k) => {
    const a = p[k - 1],
      b = p[k + 1];
    return !a || !b || b[0] - a[0] > 6 || !matches(a[1], b[1]) || matches(x, a[1], SPRING);
  });
/** Adds fresh prices on top of the day's course. Points from today that we have collected ourselves remain where Yahoo has nothing. splits: {sym:[[date, ratio], …]} */
export function merge(gl, sp, qu, day, now = Date.now(), splits = {}) {
  const t = times(day),
    stocks = {},
    earnings = { ...gl?.earnings },
    same = gl?.day === day;
  for (const s of new Set([
    ...Object.keys(same ? gl.stocks : {}),
    ...Object.keys(sp || {}),
    ...Object.keys(qu || {}),
  ])) {
    const g = same ? gl.stocks[s] : null,
      b = sp?.[s],
      q = qu?.[s],
      close = b?.close ?? q?.close ?? g?.close ?? q?.reserve;
    if (close == null) continue;
    const p = new Map([...(g?.p || []), ...(b?.p || [])]);
    let price = b?.price ?? g?.price ?? close,
      time = b?.time ?? g?.time ?? 0,
      unsure = null;
    if (g && g.time > time) {
      price = g.price;
      time = g.time;
    }
    if (q?.price != null && q.time >= time - P5 * 6e4 && q.time >= t.start) {
      if (matches(q.price, price, SPRING) || matches(q.price, g?.price, SPRING) || matches(q.price, g?.unsure)) {
        price = q.price;
        time = Math.max(time, q.time);
      } else unsure = q.price;
    } else if (q?.price != null && !p.size) p.set(0, q.price);
    if (time >= t.start) p.set(Math.min(276, Math.max(1, Math.floor((Math.min(time, now) - t.start) / T5) + 1)), price);
    if (!p.has(0)) p.set(0, close);
    stocks[s] = {
      close: q?.close ?? close,
      p: smooth([...p].filter(([i]) => i * T5 <= now - t.start + T5).sort((a, b) => a[0] - b[0])),
      price,
      time,
      ...(unsure ? { unsure } : {}),
    };
  }
  for (const s in stocks) stocks[s] = split(stocks[s], splits[s], day);
  for (const s in qu || {}) if (qu[s].earnings) earnings[s] = qu[s].earnings;
  return {
    day,
    now,
    fetched: hasPrices(sp, qu) ? now : (gl?.fetched ?? 0),
    stocks,
    earnings,
    out: (same && gl.out) || {} /* {symbol: when the report came} */,
  };
}
/** an answer without a single price is not an answer, even if Yahoo calls it a success */
export const hasPrices = (sp, qu) =>
  Object.keys(sp || {}).length > 0 || Object.values(qu || {}).some((q) => q.price != null);
/** how long until the next call, in ms */
export const pause = (now, failures = 0) => {
  const s = status(now),
    b =
      followed() && s.trade && s.session !== 'day'
        ? Math.min(
            6e5,
            now < s.t.open ? s.t.open - now + 5e3 : 6e5,
          ) /* no trade outside the opening hours, but be there when it opens */
        : !s.trade
          ? 18e5
          : s.session === 'day'
            ? 3e4
            : s.session === 'night'
              ? 12e4
              : now > s.t.post
                ? 6e5
                : 6e4;
  return Math.min(9e5, b * 2 ** failures);
};
export { tradingDay, tradeDate };
