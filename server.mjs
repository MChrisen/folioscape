#!/usr/bin/env node
// Folioscape: serves the board and the settings, stores the portfolio locally and fetches prices. No dependencies.
//   node server.mjs            http://localhost:8787, and on the machine's address for phone and Mac on the same network
//   FOLIOSCAPE_NOW=2026-12-24T17:20Z     trial: the server believes that is the time and plays back the day's prices from there. FOLIOSCAPE_SPEED=60 plays an hour in a minute
//   PORT=8787  HOST=127.0.0.1 (this machine only)  FOLIOSCAPE_DATA=~/.folioscape (this is where the portfolio lives, outside the folder with the page)
import http from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { load } from './tools/fetch.mjs';
import { Logos, company } from './tools/logo.mjs';
import { sectors } from './tools/sector.mjs';
import {
  spark,
  quote,
  earnings,
  collectSpark,
  collectQuote,
  merge,
  hasPrices,
  looksLikeSplit,
  pause,
  tradeDate,
  tradingDay,
} from './tools/day.mjs';
import { nextDay, useMarket } from './js/time.js';
import { marketOf } from './js/markets.js';
import { createBoard } from './tools/board-api.mjs';
import { createReported } from './tools/reported.mjs';
import { Market } from './js/portfolio/prices.js';
import { calculate } from './js/portfolio/engine.js';
import { version } from './js/portfolio/validate.js';
import { reportsOn } from './js/reports.js';
const ROOT = path.dirname(fileURLToPath(import.meta.url)),
  PORT = +process.env.PORT || 8787,
  HOST = process.env.HOST || '0.0.0.0',
  DATA = path.resolve(
    (process.env.FOLIOSCAPE_DATA || path.join(os.homedir(), '.folioscape')).replace(/^~(?=\/)/, os.homedir()),
  );
const PRICES = path.join(DATA, 'prices'),
  TTL = 30 * 60e3,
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
const read = async (f) => {
    try {
      return JSON.parse(await fs.readFile(f, 'utf8'));
    } catch {
      return null;
    }
  },
  write = async (f, o, flush = false) => {
    const t = f + '.' + process.pid + Date.now() + '.new';
    try {
      await fs.writeFile(t, JSON.stringify(o), { mode: 0o600, flush });
      await fs.rename(t, f);
    } catch (e) {
      await fs.rm(t, { force: true }).catch(() => {});
      throw e;
    }
  };
/* ---- prices: one call at a time to Yahoo, and at most once every half hour per symbol ---- */
const SYM = /^[A-Z0-9][A-Z0-9.^=-]{0,14}$/,
  MOST = 60 /* symbols in one question; js/portfolio/store.js asks for more in several */,
  running = new Map(),
  writing = new Set(),
  file = (s) => path.join(PRICES, encodeURIComponent(s) + '.json');
/* goes up when everything is deleted. A price or a logo that was on its way then must not leave its symbol behind */
let round = 0;
/* patience: how long to wait for a symbol whose prices are not here yet, in ms. One that is only old is answered with what there is, unless the patience is endless */
async function priceOf(s, patience = Infinity, ttl = TTL) {
  const c = await read(file(s)),
    fresh = c && Math.abs(Date.now() - c.fetched) < ttl; /* a clock that has been set back must not keep old prices */
  if (fresh) return c;
  if (!running.has(s)) {
    const mine = round,
      job = load(s)
        .then(async (a) => {
          const n = { fetched: Date.now(), a: a ?? c?.a ?? null /* a delisted stock keeps its last known prices */ };
          if (mine !== round) return n;
          const w = write(file(s), n);
          writing.add(w);
          await w.finally(() => writing.delete(w));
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
const isNews = (s, was, is) => !!is && (!was || (!s.endsWith('=X') && (was.date !== is.date || was.last !== is.last)));
function tellNews() {
  if (!news || (running.size && Math.abs(Date.now() - told) < 3e4)) return;
  news = false;
  told = Date.now();
  send('prices', 1);
}
async function pricesFor(syms, patience) {
  const stocks = {},
    missing = [],
    old = [];
  await Promise.all(
    syms.map(async (s) => {
      const c = await priceOf(s, patience);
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
    changed() {
      lastSpark = 0;
      refreshDay();
      warm();
    },
    /* a stream is only checked when it is opened, so they all have to be opened again */
    shutOut() {
      for (const l of listeners) l.end();
      listeners.clear();
    },
    async onForget() {
      day = null;
      round++;
      running.clear();
      await sector.forget();
      await Promise.allSettled([...writing]);
      await fs.rm(PRICES, { recursive: true, force: true });
      await fs.mkdir(PRICES, { recursive: true, mode: 0o700 });
      await LOGOS.forget();
    },
  }),
  symbols = async (t, which = 'live') => (await board.symbols(t, SYM, async (s) => (await read(file(s)))?.a?.v))[which];
let soon = null,
  tries = 0;
async function warm() {
  const s = await symbols(await board.portfolio(), 'all');
  if (s.length) {
    const p = await pricesFor(s);
    clearTimeout(soon);
    /* a symbol there are no prices for at all is asked for again after one minute, two, four, and then every five. A screen may be waiting for it */
    if (p.old.some((x) => !p.stocks[x])) soon = setTimeout(warm, Math.min(3e5, 6e4 * 2 ** tries++));
    else tries = 0;
  }
  await warmLogo();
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
  switchDay = '',
  dayClock = null;
/* the quick prices have their own pause when Yahoo refuses them, and a symbol Yahoo does not know is only asked for once ahead of time */
let quoteError = 0,
  quoteAgain = 0,
  asked = new Set();
async function refreshDay() {
  clearTimeout(dayClock);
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
        switchDay = D;
        lastSpark = 0;
        asked.clear();
      }
      let sp = null,
        qu = null,
        lastFault = null;
      if (!TRIAL && (now >= quoteAgain || quoteAgain - now > 18e5))
        /* longer than any pause: the clock was set back */
        await quote(syms)
          .then((q) => {
            qu = collectQuote(q, D, now);
            if (!hasPrices(null, qu)) throw new Error('empty answer');
            quoteError = 0;
          })
          .catch((e) => {
            lastFault = e;
            qu = null;
            quoteAgain = now + Math.min(18e5, 6e4 * 2 ** quoteError++);
          });
      /* the whole course every five minutes, or every other minute when the fast prices do not respond */
      if (
        TRIAL
          ? !raw || now - lastSpark > 3e5 * SPEED
          : Math.abs(now - lastSpark) > (qu ? 3e5 : 12e4) || syms.some((s) => !day?.stocks?.[s] && !asked.has(s))
      )
        await (TRIAL && raw ? Promise.resolve(raw) : spark(syms))
          .then((s) => {
            raw = s;
            lastSpark = now;
            syms.forEach((x) => asked.add(x));
          })
          .catch((e) => (lastFault = e));
      if (raw && (TRIAL || lastSpark === now)) sp = collectSpark(raw, D, now);
      if (hasPrices(sp, qu)) {
        failures = 0;
        const mixed = await withSplit(D, sp, qu, now);
        day = mixed;
        await checkReports(t, D, now, syms);
        send('day', day);
        if (!TRIAL)
          await write(DAY_FILE, day).catch(
            () => {},
          ); /* the screens come first: a full or read-only card must not stop them */
      } else if (lastFault || sp || Math.abs(now - lastSpark) > 12e4)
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
  dayClock = setTimeout(refreshDay, !syms.length ? 6e4 : TRIAL ? Math.max(2e3, 2e4 / SPEED) : pause(clock(), failures));
}
/* today's reports: are they out? The date is the user's own or Yahoo's, by the same rule as on the board */
const reported = createReported(earnings);
async function checkReports(t, D, now, syms) {
  if (TRIAL) return;
  const own = Object.values(t.earnings || {}).includes(D) ? await ownReports(t, D) : [],
    who = syms
      .filter((s) => own.includes(s) || reportsOn(D, { yahoo: day.earnings[s] }))
      .map((s) => ({ sym: s, when: day.earnings[s]?.date === D ? day.earnings[s].when : null }));
  if (who.length) day.out = await reported({ day: D, now: now, who, known: day.out });
}
async function ownReports(t, D) {
  const stocks = {};
  for (const s of await symbols(t)) {
    const c = await read(file(s));
    if (c?.a) stocks[s] = c.a;
  }
  return calculate({ ...t, market: new Market({ stocks }) })
    .now.filter((x) => x.sym && t.earnings[x.isin] === D)
    .map((x) => x.sym);
}
let raw = null;
const sector = await sectors(DATA);
/* the exchange the day follows is decided by the holdings, by the same rule as on the board */
let followed = '';
async function market(t) {
  const S = await symbols(t),
    n = t?.saved + S.join();
  if (n === followed) return;
  let l = S.map((s) => [s, 1]);
  if (!l.some(([s]) => !/[.=]/.test(s)))
    try {
      const stocks = {};
      for (const [s] of l) {
        const c = await read(file(s));
        if (c?.a) stocks[s] = c.a;
      }
      const v = calculate({ ...t, market: new Market({ stocks }) })
        .now.filter((x) => x.sym)
        .map((x) => [x.sym, x.value]);
      if (v.length) l = v;
      if (S.every((s) => stocks[s])) followed = n;
    } catch {}
  else followed = n;
  useMarket(marketOf(l));
}
/* only a split on Yahoo's own list may hold a price back. If a stock jumps like one, its list is fetched again first */
async function withSplit(D, sp, qu, now) {
  const list = async (s, ttl) => (TRIAL ? await read(file(s)) : await priceOf(s, Infinity, ttl))?.a?.s || [],
    out = {};
  for (const s in merge(day, sp, qu, D, now).stocks) out[s] = (await read(file(s)))?.a?.s || [];
  for (const [s, a] of Object.entries(merge(day, sp, qu, D, now, out).stocks))
    if (looksLikeSplit(a)) out[s] = await list(s, 6e5);
  return merge(day, sp, qu, D, now, out);
}
/* ---- answers ---- */
const listeners = new Set(),
  send = (name, o) => {
    for (const l of listeners) l.write(`event: ${name}\ndata: ${JSON.stringify(o)}\n\n`);
  },
  json = (r, o, k = 200) => {
    r.writeHead(k, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    r.end(JSON.stringify(o));
  };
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
/* only this machine and the local network: a foreign website that points its name here is not allowed to read along */
const local = (h) => {
  const n = (h || '').replace(/:\d+$/, '').toLowerCase();
  return (
    n === 'localhost' ||
    /^\d+\.\d+\.\d+\.\d+$/.test(n) ||
    /^\[[0-9a-f:]+\]$/.test(n) ||
    n.endsWith('.local') ||
    (!!n && !n.includes('.'))
  );
};
/* how long a screen waits for prices that are not here yet. It gets what there is, and the rest is announced with the event `prices` */
const PATIENCE = 3e3;
async function api(q, r, u) {
  /* the browser says it itself when a page from elsewhere is asking */
  if (q.headers['sec-fetch-site'] === 'cross-site') return json(r, { error: 'refused' }, 403);
  if (await board.handle(q, r, u)) return;
  if (u.pathname === '/api/portfolio' && q.method === 'GET') {
    const t = await board.portfolio(),
      p = t && (await pricesFor(await symbols(t, 'all'), PATIENCE));
    return json(r, {
      guest: board.guest(),
      state: t,
      prices: p && p.stocks,
      waiting: p ? p.old.filter((s) => !p.stocks[s]) : [],
    });
  }
  if (u.pathname === '/api/day' && q.method === 'GET') {
    const s = await symbols(await board.portfolio());
    sector.ask(s);
    return json(r, { clock: clock(), speed: TRIAL ? SPEED : 1, day, sector: sector.of(s) });
  }
  if (u.pathname === '/api/prices' && q.method === 'GET')
    return json(
      r,
      await pricesFor(
        [...new Set((u.searchParams.get('s') || '').split(',').filter((s) => SYM.test(s)))].slice(0, MOST),
      ),
    );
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
    r.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    r.write(
      `retry: 5000\n\nevent: guest\ndata: ${JSON.stringify(board.guest())}\n\nevent: saved\ndata: ${JSON.stringify(saved)}\n\n`,
    );
    listeners.add(r);
    const p = setInterval(() => r.write(': still here\n\n'), 25e3);
    q.on('close', () => {
      clearInterval(p);
      listeners.delete(r);
    });
    return;
  }
  json(r, { error: 'missing' }, 404);
}
http
  .createServer(async (q, r) => {
    try {
      if (!local(q.headers.host)) return json(r, { error: 'refused' }, 403);
      const u = new URL(q.url, 'http://x');
      if (u.pathname.startsWith('/api/')) return await api(q, r, u);
      if (q.method !== 'GET' && q.method !== 'HEAD') return json(r, { error: 'missing' }, 405);
      let p = decodeURIComponent(u.pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, path.normalize(p)),
        t = TYPES[path.extname(f)];
      if (!t || !f.startsWith(ROOT + path.sep) || /[/\\]\./.test(p)) return json(r, { error: 'missing' }, 404);
      let d = await fs.readFile(f);
      if (f.endsWith('.html')) d = d.toString().replace(/<html\b/, '<html data-server');
      r.writeHead(200, { 'Content-Type': t, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      r.end(q.method === 'HEAD' ? undefined : d);
    } catch (e) {
      if (!r.headersSent)
        json(r, { error: e.code === 'ENOENT' ? 'missing' : 'failed' }, e.code === 'ENOENT' ? 404 : 500);
      else r.end();
    }
  })
  .on('error', (e) => {
    console.error(
      e.code === 'EADDRINUSE'
        ? `Port ${PORT} is already in use. Is Folioscape running already? Otherwise choose another port: PORT=8788 node server.mjs`
        : `The server could not start: ${e.message}`,
    );
    process.exit(1);
  })
  .listen(PORT, HOST, () => {
    const n =
      HOST === '0.0.0.0'
        ? Object.values(os.networkInterfaces())
            .flat()
            .filter((i) => i.family === 'IPv4' && !i.internal)
            .map((i) => i.address)
        : [];
    console.log(
      `Folioscape\nBoard:        http://localhost:${PORT}/\nSettings:     http://localhost:${PORT}/config.html${n.map((a) => `\nFrom a phone: http://${a}:${PORT}/config.html`).join('')}\nPortfolio:    kept in ${DATA}`,
    );
  });
refreshDay();
warm();
setInterval(warm, TTL + 6e4);
