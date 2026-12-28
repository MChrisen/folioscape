// Two questions to Yahoo while someone types in a trade: which share is it, and what did it close at that day. Only the search words, the symbol and the date are sent.
import { normal } from '../js/currency.js';
const HOST = 'https://query1.finance.yahoo.com/',
  HEADERS = { 'User-Agent': 'Mozilla/5.0' };
export const SYMBOL = /^[A-Z0-9][A-Z0-9.^=-]{0,14}$/;
/** A bucket that holds `size` calls and gets `perMinute` new ones */
export function bucket(size, perMinute, now = Date.now) {
  let left = size,
    at = now();
  return () => {
    const t = now();
    left = Math.min(size, left + ((t - at) / 6e4) * perMinute);
    at = t;
    if (left < 1) return false;
    left--;
    return true;
  };
}
const cache = (max, life) => {
  const m = new Map();
  return {
    get(k) {
      const x = m.get(k);
      if (!x) return;
      if (Date.now() - x.at > life) {
        m.delete(k);
        return;
      }
      return x.v;
    },
    set(k, v) {
      m.delete(k);
      m.set(k, { at: Date.now(), v });
      if (m.size > max) m.delete(m.keys().next().value);
    },
  };
};
/** The words, cleaned, or null when it is not something to search for */
export function query(q) {
  q = String(q ?? '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
  return q && q.length <= 40 && /^[\p{L}\p{N} .,&'’\-/^=+]+$/u.test(q) ? q : null;
}
const text = (s, n) =>
  String(s ?? '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
export const results = (answer) =>
  (Array.isArray(answer?.quotes) ? answer.quotes : [])
    .filter((x) => x && SYMBOL.test(x.symbol) && ['EQUITY', 'ETF', 'MUTUALFUND'].includes(x.quoteType))
    .map((x) => ({
      sym: x.symbol,
      name: text(x.longname || x.shortname || x.symbol, 80),
      exchange: text(x.exchDisp || x.exchange, 30),
      type: x.quoteType === 'EQUITY' ? 'share' : 'fund',
    }))
    .slice(0, 8);
/** The last close on or before the day, at most ten days back. offset: the exchange's distance from UTC in seconds */
export function closeOn(answer, date) {
  const r = answer?.chart?.result?.[0],
    c = r?.indicators?.quote?.[0]?.close;
  if (!c || !r.timestamp) return null;
  const [currency, f] = normal(r.meta?.currency);
  let best = null;
  r.timestamp.forEach((s, i) => {
    const d = new Date((s + (r.meta.gmtoffset || 0)) * 1000).toISOString().slice(0, 10);
    if (c[i] != null && d <= date)
      best = { price: +(c[i] * f).toPrecision(8), currency: currency || r.meta.currency, date: d };
  });
  return best;
}
const wrong = (error, status) => Object.assign(new Error(error), { reason: error, status });
export function createLookup({ fetch = globalThis.fetch } = {}) {
  const found = cache(300, 864e5),
    closes = cache(1000, 864e5),
    may = bucket(25, 40);
  const ask = async (path) => {
    if (!may()) throw wrong('busy', 429);
    let r;
    try {
      r = await fetch(HOST + path, { headers: HEADERS, signal: AbortSignal.timeout(8000) });
    } catch {
      throw wrong('unreachable', 502);
    }
    if (r.status === 404 || r.status === 400) return null;
    if (!r.ok) throw wrong(r.status === 429 ? 'busy' : 'unreachable', r.status === 429 ? 429 : 502);
    return r.json().catch(() => null);
  };
  return {
    async search(raw) {
      const q = query(raw);
      if (!q) throw wrong('invalid', 400);
      const k = q.toLowerCase();
      let v = found.get(k);
      if (!v) {
        v = results(await ask(`v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0&listsCount=0`));
        found.set(k, v);
      }
      return v;
    },
    async close(sym, date) {
      const t = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? Date.parse(date) : NaN;
      if (!SYMBOL.test(sym || '') || !(t > Date.UTC(1970, 0, 1)) || t > Date.now() + 864e5) throw wrong('invalid', 400);
      const k = sym + date;
      let v = closes.get(k);
      if (v === undefined) {
        v = closeOn(
          await ask(
            `v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&period1=${t / 1000 - 10 * 86400}&period2=${t / 1000 + 2 * 86400}`,
          ),
          date,
        );
        closes.set(k, v);
      }
      return v;
    },
  };
}
