#!/usr/bin/env node
// Folioscape: serves the board and the settings, stores the portfolio locally and fetches prices. No dependencies.
//   node server.mjs [--open]   http://localhost:8787, and on the machine's address for phone, computer and TV on the same network
//   FOLIOSCAPE_NOW=2026-12-24T17:20Z     trial: the server believes that is the time and plays back the day's prices from there. FOLIOSCAPE_SPEED=60 plays an hour in a minute
//   FOLIOSCAPE_ANNOUNCE=0                do not tell the home network that there is a Folioscape here (Home Assistant finds it that way)
//   FOLIOSCAPE_ADDRESS, FOLIOSCAPE_APP_KEY, FOLIOSCAPE_INGRESS_FROM: set by tools/home-assistant-app.mjs when it runs as an app in Home Assistant
//   PORT=8787  HOST=127.0.0.1 (this machine only)  FOLIOSCAPE_DATA=~/.folioscape (this is where the portfolio lives, outside the folder with the page)
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { setTimeout as wallTimeout } from 'node:timers';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { load } from './tools/fetch.mjs';
import { Logos, company } from './tools/logo.mjs';
import { sectors } from './tools/sector.mjs';
import {
  spark,
  quote,
  earnings,
  calendarEvents,
  collectSpark,
  collectQuote,
  merge,
  hasPrices,
  hasOvernightQuote,
  looksLikeSplit,
  pause,
  tradeDate,
  tradingDay,
  Travlt,
  isRateLimited,
  rateLimitRemaining,
  rateLimitUntil,
} from './tools/day.mjs';
import { nextDay, times, useMarket } from './js/time.js';
import { resolveMarket, marketOfSymbol, MARKET_CHOICES } from './js/markets.js';
import { BASES } from './js/currency.js';
import { LANGUAGES } from './js/i18n.js';
import { FLAGS } from './js/flags.js';
import { createBoard, ACTIVE_TTL, ttlFor, isFresh } from './tools/board-api.mjs';
import { createDayHistory } from './tools/day-history.mjs';
import { createReported } from './tools/reported.mjs';
import { createEarningsCache } from './tools/earnings.mjs';
import { createHome } from './tools/home.mjs';
import { announce } from './tools/mdns.mjs';
import { readJson, writeJson, writeAtomic, createDaySaver } from './tools/storage.mjs';
import { isLocalHost as local } from './tools/access.mjs';
import { pickLanUrls, wantsOpen, alreadyRunning, openBrowser } from './tools/launch.mjs';
import { Market, weekNr } from './js/portfolio/prices.js';
import { calculate } from './js/portfolio/engine.js';
import { version } from './js/portfolio/validate.js';
import { reportsOn } from './js/reports.js';
const execFileAsync = promisify(execFile);
const ROOT = path.dirname(fileURLToPath(import.meta.url)),
  PORT = +process.env.PORT || 8787,
  HOST = process.env.HOST || '0.0.0.0',
  LAN_EXPOSED = HOST !== '127.0.0.1' && HOST !== '::1' && HOST !== 'localhost',
  /* in a container only the machine outside knows its own address */
  ADDRESS = process.env.FOLIOSCAPE_ADDRESS || '',
  INGRESS_FROM = process.env.FOLIOSCAPE_INGRESS_FROM || '',
  lanUrls = () => (ADDRESS ? [ADDRESS] : LAN_EXPOSED && !INGRESS_FROM ? pickLanUrls(os.networkInterfaces(), PORT) : []),
  DATA = path.resolve(
    (process.env.FOLIOSCAPE_DATA || path.join(os.homedir(), '.folioscape')).replace(/^~(?=\/)/, os.homedir()),
  );
const PRICES = path.join(DATA, 'prices'),
  WARM_CHECK = 60 * 60e3,
  TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.ico': 'image/x-icon',
  };
if ((DATA + path.sep).startsWith(ROOT + path.sep)) {
  console.error(
    'FOLIOSCAPE_DATA must not be inside the folder with the page, because then your portfolio could be shared along with it.',
  );
  process.exit(1);
}
await fs.mkdir(PRICES, { recursive: true, mode: 0o700 });
await fs.chmod(DATA, 0o700);
const read = readJson,
  writeTracked = (f, o) => {
    const p = writeJson(f, o);
    writing.add(p);
    return p.finally(() => writing.delete(p));
  };
/* ---- prices: one call at a time to Yahoo; calm TTLs (6h active/FX, 7d sold-only; missing fetches right away) ---- */
const SYM = /^[A-Z0-9][A-Z0-9.^=-]{0,14}$/,
  DEFAULT_FROM = '2020-08-03',
  DAY_DATE = /^\d{4}-\d{2}-\d{2}$/,
  MOST = 60 /* symbols in one question; js/portfolio/store.js asks for more in several */,
  running = new Map(),
  writing = new Set(),
  file = (s) => path.join(PRICES, encodeURIComponent(s) + '.json');
function earliestDate(t) {
  let min = null;
  for (const f of t?.files || [])
    for (const l of f?.lines || [])
      if (typeof l?.date === 'string' && DAY_DATE.test(l.date) && (!min || l.date < min)) min = l.date;
  for (const m of t?.manual || [])
    if (typeof m?.date === 'string' && DAY_DATE.test(m.date) && (!min || m.date < min)) min = m.date;
  return min && min < DEFAULT_FROM ? min : null;
}
/* goes up when everything is deleted. A price or a logo that was on its way then must not leave its symbol behind */
let round = 0,
  shuttingDown = false;
/* patience: how long to wait for a symbol whose prices are not here yet, in ms. One that is only old is answered with what there is, unless the patience is endless */
async function priceOf(s, patience = Infinity, ttl = ACTIVE_TTL, { from = null, needDiv = false } = {}) {
  const c = await read(file(s)),
    wantFrom = from && from < DEFAULT_FROM ? from : DEFAULT_FROM,
    haveFrom = c?.from || DEFAULT_FROM,
    needsEarlier = !!c?.a && wantFrom < haveFrom && (c.a.from == null || weekNr(wantFrom) < c.a.from),
    needsDiv = needDiv && !s.endsWith('=X') && !s.startsWith('^') && !!c?.a && !Array.isArray(c.a.div),
    fresh =
      isFresh(c, Date.now(), ttl) &&
      !needsEarlier &&
      !needsDiv; /* a clock that has been set back must not keep old prices */
  if (fresh) return c;
  if (!running.has(s)) {
    const mine = round,
      job = load(s, { from: wantFrom < DEFAULT_FROM ? wantFrom : undefined })
        .then(async (a) => {
          const n = {
            fetched: Date.now(),
            from: wantFrom,
            /* a delisted stock keeps its last known prices. No list of dividends is coming either, so it is not asked for one on every visit */
            a: a ?? (c?.a ? { ...c.a, div: c.a.div ?? [] } : null),
          };
          if (mine !== round) return n;
          await writeTracked(file(s), n);
          if (isNews(s, c?.a, n.a)) news = true;
          return n;
        })
        .catch(() => (c ? { ...c, old: true } : { a: null, old: true }))
        .finally(() => {
          if (running.get(s) === job) running.delete(s);
          tellNews();
        });
    running.set(s, job);
  }
  if (patience === Infinity) return running.get(s);
  return c
    ? { ...c, old: true }
    : Promise.race([running.get(s), new Promise((r) => setTimeout(r, patience, { a: null, old: true }))]);
}
/* the screens hear when prices they were not given have come: the first ones for a symbol, or a share's fresher close. Once, when the queue is empty, or every half minute while it is long */
let news = false,
  told = 0;
const isNews = (s, was, is) =>
  !!is &&
  (!was ||
    was.from !== is.from ||
    (!Array.isArray(was.div) && Array.isArray(is.div)) ||
    (!s.endsWith('=X') && (was.date !== is.date || was.last !== is.last)));
function tellNews() {
  if (!news || (running.size && Math.abs(Date.now() - told) < 3e4)) return;
  news = false;
  told = Date.now();
  send('prices', 1);
}
async function pricesFor(syms, patience = Infinity, ttl = ACTIVE_TTL, { from = null, needDiv = false } = {}) {
  const stocks = {},
    missing = [],
    old = [];
  await Promise.all(
    syms.map(async (s) => {
      const c = await priceOf(s, patience, typeof ttl === 'function' ? ttl(s) : ttl, {
        from,
        needDiv: typeof needDiv === 'function' ? needDiv(s) : needDiv,
      });
      if (c.a) stocks[s] = c.a;
      else if (!c.old) missing.push(s);
      if (c.old) old.push(s);
    }),
  );
  return { stocks, missing, old };
}
/* settings, PIN, the portfolio file and which symbols it needs: tools/board-api.mjs */
const board = await createBoard({
    dir: DATA,
    now: () => clock(),
    readBody: (q) => body(q),
    json: (...a) => json(...a),
    send: (...a) => send(...a),
    sendTo: (l, name, o) => writeSse(l, event(name, o)),
    appKey: process.env.FOLIOSCAPE_APP_KEY || '',
    changed() {
      lastSpark = 0;
      refreshDay();
      warm();
    },
    /* a stream is only checked when it is opened, so they all have to be opened again */
    shutOut() {
      for (const [l, cleanup] of [...listeners]) {
        cleanup();
        try {
          l.end();
        } catch {}
      }
    },
    async onForget() {
      day = null;
      daySaver.reset();
      lastQuoteAt = 0;
      lastSparkOkAt = 0;
      hasOvernight = false;
      round++;
      running.clear();
      await Promise.allSettled([...writing]);
      await sector.forget();
      await earningsCache.forget();
      await dayHistory.forget();
      await Promise.allSettled([...writing]);
      await fs.rm(PRICES, { recursive: true, force: true });
      await fs.mkdir(PRICES, { recursive: true, mode: 0o700 });
      await LOGOS.forget();
    },
  }),
  symbolGroups = (t) => board.symbols(t, SYM, async (s) => (await read(file(s)))?.a?.v),
  symbols = async (t, which = 'live') => (await symbolGroups(t))[which];
let soon = null,
  tries = 0;
async function warm() {
  if (shuttingDown) return;
  const t = await board.portfolio(),
    g = await symbolGroups(t),
    from = earliestDate(t),
    activeSet = new Set(g.active);
  if (g.all.length) {
    const p = await pricesFor(g.all, Infinity, ttlFor(g), { from, needDiv: (s) => activeSet.has(s) });
    clearTimeout(soon);
    /* a symbol there are no prices for at all is asked for again after one minute, two, four, and then every five. A screen may be waiting for it */
    if (!shuttingDown && p.old.some((x) => !p.stocks[x])) {
      const waitMs = Math.max(Math.min(3e5, 6e4 * 2 ** tries++), isRateLimited() ? rateLimitRemaining() + 1e3 : 0);
      soon = setTimeout(warm, waitMs);
    } else tries = 0;
  }
  const activeStockSyms = g.live.filter((s) => !/=X$|^\^/.test(s));
  if (!shuttingDown && !TRIAL && activeStockSyms.length) await earningsCache.refresh(activeStockSyms);
  if (!shuttingDown) await warmLogo();
}
/* logos for the report days: fetched at leisure, one company at a time, and stored for months. See tools/logo.mjs */
const LOGOS = new Logos(path.join(DATA, 'logos'));
let logoRunning = false;
async function warmLogo() {
  if (logoRunning) return;
  logoRunning = true;
  try {
    const t = await board.portfolio(),
      mine = round;
    for (const s of await symbols(t)) {
      if (mine !== round) return;
      const a = company(t, s);
      if (a) await LOGOS.load(a);
    }
  } finally {
    logoRunning = false;
  }
}
/* ---- the day's prices: fetched when there is a portfolio, and pushed to the screens. The course of the day is saved, so that a restart in the middle of the day costs nothing ---- */
const START = Date.now(),
  TRIAL = Date.parse(process.env.FOLIOSCAPE_NOW || ''),
  SPEED = +process.env.FOLIOSCAPE_SPEED || 1,
  clock = () => (TRIAL ? TRIAL + (Date.now() - START) * SPEED : Date.now()),
  DAY_FILE = path.join(DATA, 'day.json');
let day = TRIAL ? null : await read(DAY_FILE),
  failures = 0,
  lastSpark = 0,
  lastSparkOkAt = 0,
  lastQuoteAt = 0,
  hasOvernight = false,
  switchDay = '',
  dayClock = null;
const daySaver = createDaySaver({ file: DAY_FILE, write: writeTracked, initial: day });
const dayHistory = await createDayHistory({ dir: DATA, write: writeTracked });
if (!TRIAL && day?.day && day.day < tradeDate(clock())) await dayHistory.saveDay(day, { force: true });
const earningsCache = await createEarningsCache({
  dir: DATA,
  fetchCalendar: calendarEvents,
  now: () => clock(),
  write: (f, text) => {
    const p = writeAtomic(f, text);
    writing.add(p);
    return p.finally(() => writing.delete(p));
  },
  pause: 500,
});
/* the quick prices have their own pause when Yahoo refuses them, and a symbol Yahoo does not know is only asked for once ahead of time */
let quoteError = 0,
  quoteAgain = 0,
  quoteRateLimited = false,
  asked = new Set();
async function refreshDay() {
  if (shuttingDown) return;
  clearTimeout(dayClock);
  const mine = round;
  let syms = [];
  try {
    const t = await board.portfolio();
    await market(t);
    const now = clock(),
      i = tradeDate(now),
      D = tradingDay(i) ? i : nextDay(i);
    syms = await symbols(t);
    if (syms.length) {
      if (D !== switchDay) {
        if (!TRIAL && day?.day && day.day !== D) await dayHistory.saveDay(day, { force: true });
        switchDay = D;
        lastSpark = 0;
        asked.clear();
      }
      let sp = null,
        qu = null,
        lastFault = null;
      if (!TRIAL && !isRateLimited(now) && (now >= quoteAgain || quoteAgain - now > 18e5))
        /* longer than any pause: the clock was set back */
        await quote(syms)
          .then((q) => {
            qu = collectQuote(q, D, now);
            if (!hasPrices(null, qu)) throw new Error('empty answer');
            quoteError = 0;
            quoteRateLimited = false;
            lastQuoteAt = now;
            if (hasOvernightQuote(q)) hasOvernight = true;
          })
          .catch((e) => {
            lastFault = e;
            qu = null;
            const limited = e instanceof Travlt;
            quoteRateLimited = limited;
            quoteAgain = now + Math.min(18e5, (limited ? 18e4 : 6e4) * 2 ** quoteError++);
          });
      /* the whole course every five minutes, or every other minute when fast prices fail without a rate limit */
      const sparkEvery = qu || quoteRateLimited || isRateLimited(now) ? 3e5 : 12e4;
      if (
        TRIAL
          ? !raw || now - lastSpark > 3e5 * SPEED
          : !isRateLimited(now) &&
            (Math.abs(now - lastSpark) > sparkEvery || syms.some((s) => !day?.stocks?.[s] && !asked.has(s)))
      )
        await (TRIAL && raw ? Promise.resolve(raw) : spark(syms))
          .then((s) => {
            raw = s;
            lastSpark = now;
            lastSparkOkAt = now;
            syms.forEach((x) => asked.add(x));
          })
          .catch((e) => (lastFault = e));
      if (raw && (TRIAL || lastSpark === now)) sp = collectSpark(raw, D, now);
      if (hasPrices(sp, qu)) {
        failures = 0;
        if (!TRIAL && day?.day && day.day !== D) await dayHistory.saveDay(day, { force: true });
        const mixed = await withSplit(D, sp, qu, now, earliestDate(t));
        if (mine !== round)
          return refreshDay(); /* everything was deleted meanwhile. These prices belong to what is gone */
        if (!TRIAL && qu) {
          const fromQuote = {};
          for (const [s, v] of Object.entries(qu)) if (v.earnings) fromQuote[s] = v.earnings;
          await earningsCache.absorb(fromQuote, now);
        }
        day = { ...mixed, earnings: earningsNow(mixed) };
        await checkReports(t, D, now, syms);
        if (mine !== round) {
          day = null;
          return refreshDay();
        }
        send('day', day);
        if (!TRIAL) {
          await daySaver.save(day);
          if (now >= times(D).close) await dayHistory.saveDay(day);
        }
      } else if (lastFault || sp || Math.abs(now - lastSpark) > sparkEvery)
        throw lastFault || new Error('no prices in the answer');
    }
  } catch (e) {
    failures = Math.min(8, failures + 1);
    if (failures === 3)
      console.log(
        'Yahoo is not answering right now (' +
          e.message +
          '). The board shows the latest prices, and it will try again.',
      );
  }
  if (!shuttingDown) {
    const now = clock(),
      waitMs = !syms.length
        ? 6e4
        : TRIAL
          ? Math.max(2e3, 2e4 / SPEED)
          : Math.max(pause(now, failures), isRateLimited(now) ? rateLimitRemaining(now) + 1e3 : 0);
    dayClock = setTimeout(refreshDay, waitMs);
  }
}
/* today's reports: are they out? The date is the user's own or Yahoo's, by the same rule as on the board */
const reported = createReported(earnings);
const ownEntry = (v) =>
  typeof v === 'string'
    ? { date: v, when: null }
    : v && typeof v === 'object'
      ? { date: v.date || '', when: v.when === 'before' || v.when === 'after' ? v.when : null }
      : { date: '', when: null };
async function checkReports(t, D, now, syms) {
  if (TRIAL) return;
  const own = Object.values(t.earnings || {}).some((v) => ownEntry(v).date === D) ? await ownReports(t, D) : new Map(),
    who = syms
      .filter((s) => own.has(s) || reportsOn(D, { yahoo: day.earnings[s], market: marketOfSymbol(s) }))
      .map((s) => ({
        sym: s,
        when: own.get(s) || (day.earnings[s]?.date === D ? day.earnings[s].when : null),
      }));
  if (who.length) day.out = await reported({ day: D, now: now, who, known: day.out });
}
const valued = (stocks) => Object.assign(new Market({ stocks }), { base: board.base() });
async function ownReports(t, D) {
  const stocks = {};
  for (const s of await symbols(t)) {
    const c = await read(file(s));
    if (c?.a) stocks[s] = c.a;
  }
  const out = new Map();
  for (const x of calculate({ ...t, market: valued(stocks) }).now) {
    if (!x.sym) continue;
    const e = ownEntry(t.earnings?.[x.isin]);
    if (e.date === D) out.set(x.sym, e.when);
  }
  return out;
}
/* the calendar is asked every day, while the day itself carries old dates along: when they disagree, the calendar is the newest */
const earningsNow = (d) =>
  TRIAL ? { ...earningsCache.all(), ...d?.earnings } : { ...d?.earnings, ...earningsCache.all() };
let raw = null;
const sector = await sectors(DATA);
/* the exchange the day follows is decided by the user's market setting or by the largest value share of holdings, by the same rule as on the board */
let followed = '',
  exchange = null;
const follow = (code) => {
  exchange = code;
  useMarket(code);
};
async function market(t) {
  const choice = board.market(),
    S = await symbols(t),
    n = (choice || '') + '|' + t?.saved + S.join();
  if (n === followed) return;
  if (choice) {
    followed = n;
    follow(resolveMarket(choice, []));
    return;
  }
  let l = S.map((s) => [s, 1]);
  try {
    const stocks = {};
    for (const [s] of l) {
      const c = await read(file(s));
      if (c?.a) stocks[s] = c.a;
    }
    const v = calculate({ ...t, market: valued(stocks) })
      .now.filter((x) => x.sym)
      .map((x) => [x.sym, x.value]);
    if (v.length) l = v;
    if (S.every((s) => stocks[s])) followed = n;
  } catch {}
  follow(resolveMarket(null, l));
}
/* only a split on Yahoo's own list may hold a price back. If a stock jumps like one, its list is fetched again first */
async function withSplit(D, sp, qu, now, from = null) {
  const list = async (s, ttl) => (TRIAL ? await read(file(s)) : await priceOf(s, Infinity, ttl, { from }))?.a?.s || [],
    out = {};
  for (const s in merge(day, sp, qu, D, now).stocks) out[s] = (await read(file(s)))?.a?.s || [];
  for (const [s, a] of Object.entries(merge(day, sp, qu, D, now, out).stocks))
    if (looksLikeSplit(a)) out[s] = await list(s, 6e5);
  return merge(day, sp, qu, D, now, out);
}
/* ---- answers ---- */
const SSE_MAX_BUFFER = 262144,
  listeners = new Map(),
  dropListener = (l) => {
    const cleanup = listeners.get(l);
    if (cleanup) cleanup();
    else listeners.delete(l);
    try {
      if (!l.destroyed) l.destroy();
    } catch {}
  },
  writeSse = (l, payload) => {
    if (l.destroyed || l.writableEnded || l.writableLength > SSE_MAX_BUFFER) {
      dropListener(l);
      return;
    }
    try {
      l.write(payload);
    } catch {
      dropListener(l);
    }
  },
  event = (name, o) => `event: ${name}\ndata: ${JSON.stringify(o)}\n\n`,
  send = (name, o) => {
    const payload = event(name, o);
    for (const l of [...listeners.keys()]) writeSse(l, payload);
  },
  json = (r, o, k = 200) => {
    r.writeHead(k, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    r.end(JSON.stringify(o));
  };
/* ---- health: lightweight status without any portfolio values, trades, or secrets ---- */
async function diskFreeMB(dir) {
  try {
    const s = await fs.statfs(dir),
      bytes = Number(s.bavail) * Number(s.bsize);
    return Number.isFinite(bytes) ? Math.floor(bytes / 1048576) : null;
  } catch {
    return null;
  }
}
async function readPiTempC() {
  try {
    const n = Number((await fs.readFile('/sys/class/thermal/thermal_zone0/temp', 'utf8')).trim());
    return Number.isFinite(n) ? Math.round((n / 1000) * 10) / 10 : null;
  } catch {
    return null;
  }
}
const throttled = { at: 0, value: null, unavailable: process.platform !== 'linux', pending: null };
async function readPiThrottled() {
  if (throttled.unavailable) return null;
  if (throttled.at && Math.abs(Date.now() - throttled.at) < 60e3) return throttled.value;
  if (throttled.pending) return throttled.pending;
  throttled.pending = (async () => {
    try {
      const { stdout } = await execFileAsync('vcgencmd', ['get_throttled'], { timeout: 1500 }),
        m = /throttled=0x([0-9a-f]+)/i.exec(stdout);
      throttled.value = m ? parseInt(m[1], 16) !== 0 : null;
      throttled.at = Date.now();
    } catch (e) {
      if (e?.code === 'ENOENT' || e?.code === 'EACCES') throttled.unavailable = true;
      throttled.value = null;
      throttled.at = Date.now();
    } finally {
      throttled.pending = null;
    }
    return throttled.value;
  })();
  return throttled.pending;
}
async function health() {
  const [freeMB, piTempC, piThrottled] = await Promise.all([diskFreeMB(DATA), readPiTempC(), readPiThrottled()]);
  return {
    ok: true,
    uptime: Math.floor(process.uptime()),
    memMB: Math.round(process.memoryUsage.rss() / 1048576),
    diskFreeMB: freeMB,
    piTempC,
    piThrottled,
    lanOpenWithoutPin: Boolean(!board.access.on && LAN_EXPOSED),
    lanUrl: lanUrls()[0] || null,
    screens: board.screens.state().connected,
    yahoo: {
      lastQuoteAt,
      lastSparkAt: lastSparkOkAt,
      rateLimitedUntil: rateLimitUntil(clock()),
      errors: failures,
      hasOvernight,
    },
  };
}
/* ---- for Home Assistant, see tools/home.mjs ---- */
const VERSION = JSON.parse(await fs.readFile(path.join(ROOT, 'package.json'), 'utf8')).version;
const home = createHome({
  portfolio: () => board.portfolio(),
  async stocks(t) {
    const out = {};
    for (const s of (await symbolGroups(t)).all) {
      const c = await read(file(s));
      if (c?.a) out[s] = c.a;
    }
    return out;
  },
  day: () => day,
  earnings: () => earningsNow(day),
  base: board.base,
  zone: board.zone,
  clock,
  exchange: () => exchange,
});
async function homeAnswer(amounts) {
  const [h, s] = await Promise.all([home({ amounts }), health()]);
  return {
    id: board.id,
    version: VERSION,
    name: board.settings().name,
    address: lanUrls()[0] || null,
    pin: board.access.on,
    guest: board.guest(),
    dimTonight: board.dimTonight(),
    screens: board.screens.state(),
    settings: board.settings(),
    choices: { language: Object.keys(LANGUAGES), base: BASES, market: MARKET_CHOICES, flag: Object.keys(FLAGS) },
    health: s,
    ...h,
  };
}
/* a request that is too large is heard to the end and thrown away, otherwise the sender never gets to read the answer. There is an end to that too */
const LARGEST = 12e6,
  body = (q) =>
    new Promise((ok, refuse) => {
      const d = [];
      let n = 0;
      q.on('data', (c) => {
        n += c.length;
        if (n <= LARGEST) d.push(c);
        else {
          d.length = 0;
          if (n > LARGEST * 20) q.destroy();
        }
      });
      q.on('end', () =>
        n > LARGEST
          ? refuse(Object.assign(new Error('too large'), { code: 413 }))
          : ok(Buffer.concat(d).toString('utf8')),
      );
      q.on('error', refuse);
    });
/* how long a screen waits for prices that are not here yet. It gets what there is, and the rest is announced with the event `prices` */
const PATIENCE = 3e3;
async function api(q, r, u) {
  /* the browser says it itself when a page from elsewhere is asking */
  if (q.headers['sec-fetch-site'] === 'cross-site') return json(r, { error: 'refused' }, 403);
  if (u.pathname === '/api/health' && q.method === 'GET')
    /* a locked device only learns that the board is there */
    return json(r, { ...(board.access.allowed(q) ? await health() : { ok: true }), id: board.id, version: VERSION });
  if (await board.handle(q, r, u)) return;
  if (u.pathname === '/api/home' && q.method === 'GET')
    return json(r, await homeAnswer(u.searchParams.get('amounts') === '1'));
  if (u.pathname === '/api/portfolio' && q.method === 'GET') {
    const t = await board.portfolio(),
      g = t && (await symbolGroups(t)),
      from = earliestDate(t),
      activeSet = new Set(g?.active || []),
      p = g && (await pricesFor(g.all, PATIENCE, ttlFor(g), { from, needDiv: (s) => activeSet.has(s) }));
    return json(r, {
      guest: board.guest(),
      state: t,
      prices: p && p.stocks,
      waiting: p ? p.old.filter((s) => !p.stocks[s]) : [],
    });
  }
  if (u.pathname === '/api/day' && q.method === 'GET') {
    const s = await symbols(await board.portfolio()),
      mergedEarnings = earningsNow(day),
      dayOut = day ? { ...day, earnings: mergedEarnings } : null;
    sector.ask(s);
    return json(r, {
      clock: clock(),
      speed: TRIAL ? SPEED : 1,
      day: dayOut,
      earnings: mergedEarnings,
      earningsUpdatedAt: earningsCache.lastUpdated,
      sector: sector.of(s),
      dimTonight: board.dimTonight(),
      pastCurves: dayHistory.recent(day?.day || tradeDate(clock()), 5),
    });
  }
  if (u.pathname === '/api/prices' && q.method === 'GET') {
    const from = earliestDate(await board.portfolio());
    return json(
      r,
      await pricesFor(
        [...new Set((u.searchParams.get('s') || '').split(',').filter((s) => SYM.test(s)))].slice(0, MOST),
        Infinity,
        ACTIVE_TTL,
        { from, needDiv: true },
      ),
    );
  }
  if (u.pathname === '/api/logo' && q.method === 'GET') {
    const s = u.searchParams.get('s') || '',
      a = SYM.test(s) ? company(await board.portfolio(), s) : null,
      svg = a && (await LOGOS.load(a));
    if (!svg) return json(r, { error: svg === undefined ? 'busy' : 'missing' }, svg === undefined ? 503 : 404);
    /* the file has been redrawn from scratch by ourselves, but is still not allowed to do anything. Other websites cannot use it to guess what is in the portfolio */
    r.writeHead(200, {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cross-Origin-Resource-Policy': 'same-origin',
    });
    return r.end(svg);
  }
  if (u.pathname === '/api/events' && q.method === 'GET') {
    /* saved: which portfolio is the newest, so a screen that was cut off finds out what it missed */
    const saved = version(await board.portfolio());
    q.socket?.setKeepAlive?.(true, 15000);
    r.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    let closed = false,
      detach = null;
    const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(p);
        listeners.delete(r);
        detach?.();
      },
      p = setInterval(() => writeSse(r, 'event: ping\ndata: 1\n\n'), 30e3);
    listeners.set(r, cleanup);
    q.on('close', cleanup);
    r.on('close', cleanup);
    r.on('error', cleanup);
    const dim = board.dimTonight();
    writeSse(
      r,
      `retry: 5000\n\nevent: guest\ndata: ${JSON.stringify(board.guest())}\n\nevent: saved\ndata: ${JSON.stringify(saved)}\n\n` +
        (dim.on ? `event: dim\ndata: ${JSON.stringify(dim)}\n\n` : ''),
    );
    /* a board, or the helper beside one. Phones and programs only listen */
    const helper = u.searchParams.has('helper');
    if (!closed && (helper || u.searchParams.has('board')))
      detach = board.screens.attach(r, {
        name: u.searchParams.get('screen') || '',
        /* a page on the internet can open this address too, but it can neither read our page nor send a header of its own */
        mayName:
          u.searchParams.get('page') === board.pageKey || q.headers['x-folioscape'] === '1' || board.access.byKey(q),
        helper,
        can: (u.searchParams.get('helper') || '').split(','),
      });
    return;
  }
  json(r, { error: 'missing' }, 404);
}
const server = http.createServer(async (q, r) => {
  try {
    /* opened inside Home Assistant: it has checked who is asking, and the address is Home Assistant's own. Only believed from the one place it can come from */
    q.fromHomeAssistant =
      !!INGRESS_FROM &&
      (q.socket.remoteAddress || '').replace(/^::ffff:/, '') === INGRESS_FROM &&
      !!(q.headers['x-forwarded-prefix'] || q.headers['x-ingress-path']);
    if (!q.fromHomeAssistant && !local(q.headers.host)) return json(r, { error: 'refused' }, 403);
    const u = new URL(q.url, 'http://x');
    if (u.pathname.startsWith('/api/')) return await api(q, r, u);
    if (q.method !== 'GET' && q.method !== 'HEAD') return json(r, { error: 'missing' }, 405);
    let p = decodeURIComponent(u.pathname);
    /* a screen that cannot type a PIN: the pass becomes a cookie, and the address is cleaned */
    if (u.searchParams.has('pass')) {
      await board.access.redeem(u.searchParams.get('pass'), r);
      u.searchParams.delete('pass');
      r.writeHead(302, { Location: './' + path.posix.basename(u.pathname) + u.search, 'Cache-Control': 'no-store' });
      return r.end();
    }
    if (p === '/config/') {
      r.writeHead(302, { Location: (q.fromHomeAssistant ? '../config' : '/config') + u.search });
      return r.end();
    }
    if (p === '/config') p = '/config.html';
    else if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, path.normalize(p)),
      t = TYPES[path.extname(f)];
    if (!t || !f.startsWith(ROOT + path.sep) || /[/\\]\./.test(p)) return json(r, { error: 'missing' }, 404);
    let d = await fs.readFile(f);
    if (f.endsWith('.html')) d = d.toString().replace(/<html\b/, `<html data-server="${board.pageKey}"`);
    r.writeHead(200, { 'Content-Type': t, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    r.end(q.method === 'HEAD' ? undefined : d);
  } catch (e) {
    if (!r.headersSent) json(r, { error: e.code === 'ENOENT' ? 'missing' : 'failed' }, e.code === 'ENOENT' ? 404 : 500);
    else r.end();
  }
});
let warmInterval = null,
  goodbye = null;
server.on('error', async (e) => {
  if (e.code === 'EADDRINUSE' && wantsOpen() && !TRIAL && (await alreadyRunning(`http://127.0.0.1:${PORT}`))) {
    console.log(`Folioscape is already running at http://localhost:${PORT}/`);
    openBrowser(`http://localhost:${PORT}/`);
    process.exit(0);
  }
  console.error(
    e.code === 'EADDRINUSE'
      ? `Port ${PORT} is already in use. Is Folioscape running already? Otherwise choose another port: PORT=8788 node server.mjs`
      : `The server could not start: ${e.message}`,
  );
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  const urls = lanUrls();
  console.log(
    `Folioscape\nBoard:        http://localhost:${PORT}/\nSettings:     http://localhost:${PORT}/config${urls.map((u) => `\nFrom a phone: ${u}/config\nOn a TV:      ${u}/?tv`).join('')}\nPortfolio:    kept in ${DATA}`,
  );
  if (wantsOpen() && !TRIAL) openBrowser(`http://localhost:${PORT}/`);
  /* not from a trial or a container: there the address would be wrong */
  if (LAN_EXPOSED && !ADDRESS && !INGRESS_FROM && !TRIAL && process.env.FOLIOSCAPE_ANNOUNCE !== '0')
    goodbye = announce(() => ({
      name: 'Folioscape ' + board.id.slice(0, 4),
      host: 'folioscape-' + board.id.slice(0, 8),
      port: PORT,
      /* only the best one: Home Assistant takes whichever it likes, and that could be Docker's or Tailscale's */
      ips: lanUrls()
        .slice(0, 1)
        .map((x) => new URL(x).hostname),
      txt: { id: board.id, version: VERSION },
    }));
  refreshDay();
  warm();
  warmInterval = setInterval(warm, WARM_CHECK);
});
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  const forceExit = wallTimeout(() => process.exit(0), 5000);
  forceExit.unref();
  clearInterval(warmInterval);
  clearTimeout(soon);
  clearTimeout(dayClock);
  await goodbye?.();
  for (const [l, cleanup] of [...listeners]) {
    cleanup();
    try {
      l.end();
    } catch {}
  }
  const closed = new Promise((done) => server.close(done));
  server.closeIdleConnections?.();
  if (!TRIAL) await daySaver.flush().catch(() => {});
  await Promise.allSettled([...writing]);
  server.closeAllConnections?.();
  await closed;
  clearTimeout(forceExit);
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.on('SIGHUP', shutdown); /* the window it was started from was closed */
