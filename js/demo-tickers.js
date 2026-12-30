// Static demo helpers (100% browser-only, zero network calls):
// 1. Parse ?tickers=NVDA:40,NOVO-B.CO:30,AAPL:20,VWS.CO:10&cur=EUR and build a deterministic synthetic portfolio.
// 2. Test a local broker CSV/XLSX export offline inside the browser, returning only a safe summary.
import { known as knownStock } from './portfolio/stocks.js';
import { known as knownSector } from './sector.js';
import { BASES, homeCurrency } from './currency.js';
import { fridayOf } from './portfolio/prices.js';
import { FileError } from './portfolio/read.js';
import { readFile } from './portfolio/import.js';
import { FORMATS } from './portfolio/formats.js';

export const MAX_TICKERS = 12;
const TICKER_RE = /^[A-Z0-9][A-Z0-9.-]{0,14}$/;
const REF_WEEKS = 335;
const REF_DAYS = [
  '2026-12-10',
  '2026-12-11',
  '2026-12-14',
  '2026-12-15',
  '2026-12-16',
  '2026-12-17',
  '2026-12-18',
  '2026-12-21',
  '2026-12-22',
  '2026-12-23',
  '2026-12-24',
  '2026-12-28',
];

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Parses a free-form ticker list like "NVDA:40, NOVO-B.CO:30, AAPL:20" into normalized weighted entries. */
export function parseTickersText(raw) {
  if (raw == null) return null;
  const tokens = String(raw)
    .replace(/\s*:\s*/g, ':')
    .split(/[,;\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (!tokens.length) return null;
  const seen = new Set(),
    entries = [];
  for (const token of tokens) {
    if (entries.length >= MAX_TICKERS) break;
    const parts = token.split(':');
    if (parts.length > 2) continue;
    const sym = parts[0].toUpperCase();
    if (!TICKER_RE.test(sym) || seen.has(sym)) continue;
    let rawWeight = null;
    if (parts.length === 2 && parts[1] !== '') {
      const w = Number(parts[1]);
      if (Number.isFinite(w) && w > 0) rawWeight = w;
    }
    seen.add(sym);
    entries.push({ sym, rawWeight });
  }
  if (!entries.length) return null;
  const explicit = entries.filter((e) => e.rawWeight != null),
    fallback = explicit.length ? explicit.reduce((s, e) => s + e.rawWeight, 0) / explicit.length : 1,
    total = entries.reduce((s, e) => s + (e.rawWeight ?? fallback), 0);
  return entries.map((e) => {
    const stock = knownStock(null, e.sym),
      weight = (e.rawWeight ?? fallback) / total;
    return {
      sym: e.sym,
      weight,
      share: Math.round(weight * 1000) / 10,
      isin: stock?.isin || 'SYM:' + e.sym,
      name: stock?.name || e.sym.replace(/\.[A-Z]{1,3}$/, ''),
      currency: homeCurrency(e.sym) || 'USD',
      sector: knownSector(e.sym) || 'neutral',
    };
  });
}

/** Parses URL query parameters (?tickers=...&cur=...). Returns null when no valid tickers are present. */
export function parseTickerParam(search) {
  const params = search instanceof URLSearchParams ? search : new URLSearchParams(String(search || ''));
  const items = parseTickersText(params.get('tickers'));
  if (!items) return null;
  const rawCur = (params.get('cur') || '').trim().toUpperCase(),
    currency = BASES.includes(rawCur) ? rawCur : null;
  return { items, currency };
}

/** Formats parsed ticker items back into a compact shareable query value (e.g. "NVDA:40,NOVO-B.CO:30"). */
export function formatTickerParam(items) {
  if (!items?.length) return '';
  const equal = items.every((x) => Math.abs(x.weight - items[0].weight) < 1e-4);
  return items
    .map((x) => {
      if (equal) return x.sym;
      const pct = Math.round(x.weight * 1000) / 10;
      return `${x.sym}:${Number.isInteger(pct) ? pct : pct.toFixed(1)}`;
    })
    .join(',');
}

const CURRENCY_SCALE = { JPY: 25, DKK: 3.5, SEK: 2.5, NOK: 2.5, HKD: 4 };
const FALLBACK_DKK_RATE = { HKD: 0.88, SGD: 5.1, NZD: 4.1, ZAR: 0.37, INR: 0.08, KRW: 0.005, TWD: 0.21 };

/** Deterministic synthetic weekly + daily price series compatible with Market and EXAMPLE_PRICES. */
export function buildSyntheticSeries(sym, currency = homeCurrency(sym) || 'USD') {
  const r = prng(hashSeed('series:' + sym)),
    scale = CURRENCY_SCALE[currency] || 1,
    start = (45 + r() * 145) * scale,
    drift = 0.0018 + r() * 0.0032,
    vol = 0.022 + r() * 0.026,
    k = new Array(REF_WEEKS);
  let p = start;
  for (let i = 0; i < REF_WEEKS; i++) {
    const wave = Math.sin(i * 0.055 + r() * 0.4) * 0.005,
      step = drift + wave + (r() + r() + r() - 1.5) * vol;
    p = Math.max(start * 0.25, p * Math.exp(step));
    k[i] = +p.toPrecision(5);
  }
  const last = k[REF_WEEKS - 1],
    d = new Array(REF_DAYS.length);
  let dp = k[REF_WEEKS - 3] || last;
  for (let i = 0; i < REF_DAYS.length - 1; i++) {
    const blend = (i + 1) / REF_DAYS.length;
    dp = dp * (1 + (r() - 0.5) * 0.018);
    d[i] = +(dp * (1 - blend * 0.35) + last * (blend * 0.35)).toPrecision(5);
  }
  d[REF_DAYS.length - 1] = last;
  const spread = +(1.4 + r() * 3.1).toFixed(1);
  return {
    v: currency,
    from: 0,
    k,
    s: [],
    d,
    days: REF_DAYS.slice(),
    spread,
    last,
    previous: d[d.length - 2],
    date: REF_DAYS[REF_DAYS.length - 1],
  };
}

function buildFxFallback(currency) {
  const rate = FALLBACK_DKK_RATE[currency] || 1,
    k = new Array(REF_WEEKS).fill(rate),
    d = new Array(REF_DAYS.length).fill(rate);
  return {
    v: 'DKK',
    from: 0,
    k,
    s: [],
    d,
    days: REF_DAYS.slice(),
    spread: 0.3,
    last: rate,
    previous: rate,
    date: REF_DAYS[REF_DAYS.length - 1],
  };
}

const TARGET_TOTAL = { JPY: 15000000, DKK: 680000, SEK: 1000000, NOK: 1050000, PLN: 400000 };

/** Builds a synthetic portfolio and lays missing synthetic price curves onto `market`. */
export function buildTickerPortfolio(market, parsed) {
  const { items } = parsed,
    stocks = {};
  for (const item of items) {
    const cur = item.currency;
    if (cur !== 'DKK' && !market.rate(cur, 'DKK') && !stocks[cur + 'DKK=X'])
      stocks[cur + 'DKK=X'] = buildFxFallback(cur);
    const existing = market.series(item.sym);
    if (!existing || existing.v !== cur) stocks[item.sym] = buildSyntheticSeries(item.sym, cur);
  }
  if (Object.keys(stocks).length) market.lay({ stocks });

  const targetTotal = TARGET_TOTAL[market.base] || 100000,
    n = items.length,
    manual = [];
  for (let i = 0; i < n; i++) {
    const item = items[i],
      series = market.series(item.sym),
      fxNow = market.rate(item.currency, market.base) || 1,
      w1 = Math.round(20 + (n > 1 ? (i / (n - 1)) * 180 : 40)),
      w2 = Math.min(315, w1 + 52),
      d1 = fridayOf(w1),
      d2 = fridayOf(w2),
      totalQty = (targetTotal * item.weight) / Math.max(1e-6, series.last * fxNow),
      q1 = Math.max(0.001, +(totalQty * 0.6).toFixed(4)),
      q2 = Math.max(0.001, +(totalQty - q1).toFixed(4)),
      p1 = market.price(item.sym, d1) || series.last,
      p2 = market.price(item.sym, d2) || series.last;
    manual.push(
      {
        id: `demo-${i}-1`,
        kind: 'buy',
        date: d1,
        isin: item.isin,
        sym: item.sym,
        name: item.name,
        quantity: q1,
        price: p1,
        currency: item.currency,
        fee: 0,
        feeCurrency: item.currency,
        account: 'example',
      },
      {
        id: `demo-${i}-2`,
        kind: 'buy',
        date: d2,
        isin: item.isin,
        sym: item.sym,
        name: item.name,
        quantity: q2,
        price: p2,
        currency: item.currency,
        fee: 0,
        feeCurrency: item.currency,
        account: 'example',
      },
    );
  }
  return { version: 1, files: [], manual, corrections: {}, earnings: {} };
}

const BROKER_LABELS = {
  saxo: 'Saxo',
  nordnet: 'Nordnet',
  template: 'Folioscape template',
};

function brokerLabel(file) {
  if (file.format) {
    const fmt = FORMATS.find((f) => f.id === file.format);
    if (fmt?.account) return fmt.account;
    if (BROKER_LABELS[file.format]) return BROKER_LABELS[file.format];
  }
  return BROKER_LABELS[file.broker] || file.broker || 'CSV';
}

/** Tests a CSV or XLSX broker export 100% locally in the browser, returning only a safe summary (no data leaves the device). */
export async function testBrokerFileOffline(input) {
  let name = 'file.csv',
    bytes;
  if (input instanceof Uint8Array) {
    bytes = input;
  } else if (input && typeof input.arrayBuffer === 'function') {
    name = input.name || name;
    bytes = new Uint8Array(await input.arrayBuffer());
  } else if (input && input.bytes instanceof Uint8Array) {
    name = input.name || name;
    bytes = input.bytes;
  } else {
    return { status: 'unrecognized', broker: null, format: null, rows: 0, trades: 0, kind: 'input' };
  }
  try {
    const res = await readFile(name, bytes);
    if (res.file) {
      const f = res.file,
        trades =
          typeof f.trades === 'number'
            ? f.trades
            : (f.lines || []).filter((l) => l.kind === 'buy' || l.kind === 'sell').length;
      return {
        status: 'recognized',
        broker: brokerLabel(f),
        format: f.format || f.broker || null,
        rows: f.rows ?? f.lines?.length ?? 0,
        trades,
      };
    }
    if (res.guess) {
      return {
        status: 'needs-mapping',
        broker: null,
        format: null,
        rows: res.guess.rows?.length ?? 0,
        trades: 0,
      };
    }
    return { status: 'unrecognized', broker: null, format: null, rows: 0, trades: 0, kind: 'contents' };
  } catch (e) {
    return {
      status: 'unrecognized',
      broker: null,
      format: null,
      rows: 0,
      trades: 0,
      kind: e instanceof FileError ? e.kind : 'error',
    };
  }
}
