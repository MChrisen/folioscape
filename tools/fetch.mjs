// Fetches one stock or currency from Yahoo. Only the symbol is sent. One call at a time and a short pause in between.
import { parse, EARLIEST } from '../js/portfolio/prices.js';
import { normal } from '../js/currency.js';
import { yahooFetch } from './day.mjs';
const wait = (ms) => new Promise((r) => setTimeout(r, ms)),
  MIN_PERIOD1 = 631152000 /* 1990-01-01T00:00:00Z */,
  DEFAULT_FROM = '2020-08-03',
  iso = (ms) => new Date(ms).toISOString().slice(0, 10),
  zones = new Map();
const dayIn = (m) => {
  const zone = m?.exchangeTimezoneName;
  if (!zone) return (s) => iso((s + (m?.gmtoffset || 0)) * 1000);
  if (!zones.has(zone))
    zones.set(
      zone,
      new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }),
    );
  return (s) => zones.get(zone).format(s * 1000);
};
/** Computes Yahoo chart period1 (Unix seconds): defaults to EARLIEST (2020-08-03), or 14 days before `from` clamped to 1990-01-01 */
export function periodStart(from) {
  if (!from || typeof from !== 'string' || from >= DEFAULT_FROM) return EARLIEST;
  const ms = Date.parse(from);
  if (!Number.isFinite(ms)) return EARLIEST;
  return Math.max(MIN_PERIOD1, Math.floor(ms / 1000) - 14 * 86400);
}
/** Extracts chronologically sorted [[date, amount], ...] ex-dividend events from Yahoo chart responses */
export function extractDividends(week, day) {
  const r = week?.chart?.result?.[0] || day?.chart?.result?.[0];
  if (!r) return [];
  const m = r.meta || {},
    dayOf = dayIn(m),
    [, pence] = normal(m.currency),
    byDate = new Map();
  for (const src of [week?.chart?.result?.[0], day?.chart?.result?.[0]]) {
    for (const e of Object.values(src?.events?.dividends || {})) {
      if (!e || !Number.isFinite(e.date) || !Number.isFinite(e.amount) || e.amount <= 0) continue;
      byDate.set(dayOf(e.date), +(e.amount * pence).toPrecision(5));
    }
  }
  return [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}
let queue = Promise.resolve();
async function call(sym, q) {
  const path = `v8/finance/chart/${encodeURIComponent(sym)}?${q}`;
  for (let n = 0; n < 2; n++) {
    const r = await yahooFetch(path, { timeout: 12000 });
    if (r.status >= 500) {
      await wait(1500 * (n + 1) ** 2);
      continue;
    }
    const j = await r.json().catch(() => null);
    if (j?.chart?.result?.[0] || j?.chart?.error?.code === 'Not Found') return j;
    throw new Error(
      'Yahoo answered ' + r.status + ' without prices',
    ); /* only Yahoo's own "Not Found" means that the symbol does not exist: a block page or a new format must never look like that */
  }
  throw new Error('Yahoo does not answer');
}
/** null: the symbol does not exist. Throws when there is no connection. */
export function load(sym, { from } = {}) {
  const job = queue.then(async () => {
    const p1 = periodStart(from),
      p2 = Math.floor(Date.now() / 1000),
      u = await call(sym, `interval=1wk&period1=${p1}&period2=${p2}&events=split,div`);
    await wait(250);
    if (!u?.chart?.result) return null;
    const d = await call(sym, `interval=1d&period1=${p1}&period2=${p2}&events=split,div`);
    await wait(250);
    const out = parse(u, d);
    if (!out) return null;
    return { ...out, div: out.div?.length ? out.div : extractDividends(u, d) };
  });
  queue = job.catch(() => {});
  return job;
}
