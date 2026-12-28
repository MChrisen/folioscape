// Pure unit tests for Pakke C (board-side room controls) and Pakke D (custom demo tickers, offline CSV tester, OSS pack).
// Run: node --test test/demo-oss-d.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { EXAMPLE_PRICES } from '../js/example-prices.js';
import { Market } from '../js/portfolio/prices.js';
import { calculate } from '../js/portfolio/engine.js';
import {
  MAX_TICKERS,
  parseTickerParam,
  parseTickersText,
  formatTickerParam,
  buildTickerPortfolio,
  testBrokerFileOffline,
} from '../js/demo-tickers.js';
import { page, asked, lines } from './fake-page.mjs';
import { setClock } from '../js/time.js';
import { clock as formatClock } from '../js/i18n.js';

const read = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');
const exists = (rel) => existsSync(new URL('../' + rel, import.meta.url));

/* ---- 1. Custom demo tickers parser & deterministic synthetic portfolio ---- */
test('parseTickerParam parses weighted tickers, optional currency, deduplicates, sanitizes, and caps at 12', () => {
  assert.equal(parseTickerParam(''), null);
  assert.equal(parseTickerParam('?foo=bar'), null);
  assert.equal(parseTickerParam('?tickers=<script>,!!!'), null);

  const p = parseTickerParam('?tickers=NVDA:40,NOVO-B.CO:30,AAPL:20,VWS.CO:10&cur=eur');
  assert.ok(p);
  assert.equal(p.currency, 'EUR');
  assert.deepEqual(
    p.items.map((x) => [x.sym, x.share, x.name, x.currency, x.sector]),
    [
      ['NVDA', 40, 'NVIDIA', 'USD', 'chips'],
      ['NOVO-B.CO', 30, 'Novo Nordisk', 'DKK', 'health'],
      ['AAPL', 20, 'Apple', 'USD', 'chips'],
      ['VWS.CO', 10, 'Vestas', 'DKK', 'energy'],
    ],
  );
  assert.equal(formatTickerParam(p.items), 'NVDA:40,NOVO-B.CO:30,AAPL:20,VWS.CO:10');

  /* Equal weights when omitted, plus invalid currency ignored */
  const eq = parseTickerParam('?tickers=tsla, msft, sap.de, tsla&cur=ZZZ');
  assert.equal(eq.currency, null);
  assert.equal(eq.items.length, 3);
  for (const it of eq.items) assert.ok(Math.abs(it.weight - 1 / 3) < 1e-6);
  assert.equal(formatTickerParam(eq.items), 'TSLA,MSFT,SAP.DE');

  /* Cap at MAX_TICKERS (12) */
  const many = Array.from({ length: 20 }, (_, i) => `STK${i}`).join(',');
  assert.equal(parseTickersText(many).length, MAX_TICKERS);
});

test('buildTickerPortfolio creates deterministic synthetic curves and matching portfolio weights without warnings', () => {
  const parsed = parseTickerParam('?tickers=NVDA:40,NOVO-B.CO:30,AAPL:20,VWS.CO:10&cur=EUR');
  const m1 = new Market(EXAMPLE_PRICES);
  m1.base = 'EUR';
  const t1 = buildTickerPortfolio(m1, parsed);
  const r1 = calculate({ ...t1, market: m1 });

  const m2 = new Market(EXAMPLE_PRICES);
  m2.base = 'EUR';
  const t2 = buildTickerPortfolio(m2, parsed);
  const r2 = calculate({ ...t2, market: m2 });

  assert.deepEqual(r1.look, []);
  assert.equal(r1.now.length, 4);
  assert.equal(r1.value, r2.value, 'synthetic portfolio must be deterministic');
  assert.deepEqual(m1.series('NOVO-B.CO'), m2.series('NOVO-B.CO'));

  const bySym = new Map(r1.now.map((x) => [x.sym, x.value / r1.value]));
  assert.ok(Math.abs(bySym.get('NVDA') - 0.4) < 0.01);
  assert.ok(Math.abs(bySym.get('NOVO-B.CO') - 0.3) < 0.01);
  assert.ok(Math.abs(bySym.get('AAPL') - 0.2) < 0.01);
  assert.ok(Math.abs(bySym.get('VWS.CO') - 0.1) < 0.01);

  /* Also handles non-base exchange suffix (.HK) cleanly via FX fallback */
  const hk = parseTickerParam('?tickers=0700.HK,MSFT');
  const m3 = new Market(EXAMPLE_PRICES);
  m3.base = 'USD';
  const r3 = calculate({ ...buildTickerPortfolio(m3, hk), market: m3 });
  assert.equal(r3.now.length, 2);
  assert.ok(r3.value > 0);
});

test('example(market) uses custom tickers when !SERVER and ?tickers= is present, and stays unchanged otherwise', async () => {
  const prevDoc = globalThis.document,
    prevLoc = globalThis.location;
  try {
    page({}, 'http://demo.test/');
    delete document.documentElement.dataset.server;
    const { example } = await import('../js/example.js');

    const mDefault = new Market(EXAMPLE_PRICES);
    mDefault.base = 'USD';
    const rDefault = calculate({ ...example(mDefault), market: mDefault });
    assert.deepEqual(
      rDefault.now.map((x) => x.symbol).sort(),
      ['ANT', 'PLTR', 'SPCX', 'TSLA'],
    );

    globalThis.location = new URL('http://demo.test/?tickers=NOVO-B.CO:60,VWS.CO:40&cur=DKK');
    const mCustom = new Market(EXAMPLE_PRICES);
    mCustom.base = 'USD';
    const rCustom = calculate({ ...example(mCustom), market: mCustom });
    assert.equal(mCustom.base, 'DKK');
    assert.deepEqual(
      rCustom.now.map((x) => x.sym).sort(),
      ['NOVO-B.CO', 'VWS.CO'],
    );
  } finally {
    globalThis.document = prevDoc;
    globalThis.location = prevLoc;
  }
});

/* ---- 2. Offline browser broker CSV format tester ---- */
test('testBrokerFileOffline recognizes known broker exports, flags unknown columns for mapping, and leaks no rows', async () => {
  const enc = (s) => new TextEncoder().encode(s);

  /* Trading 212 format (built-in) */
  const t212 =
    'Action,Time,ISIN,Ticker,Name,No. of shares,Price / share,Currency (Price / share),Total,Currency (Total),ID\n' +
    'Market buy,2026-01-15 10:00:00,US67066G1040,NVDA,NVIDIA,5,130.00,USD,650.00,USD,T1\n' +
    'Market buy,2026-02-10 11:00:00,US0378331005,AAPL,Apple,3,210.00,USD,630.00,USD,T2\n';
  const r1 = await testBrokerFileOffline({ name: 't212.csv', bytes: enc(t212) });
  assert.deepEqual(r1, { status: 'recognized', broker: 'Trading 212', format: 'trading212', rows: 2, trades: 2 });

  /* Generic custom CSV that requires column mapping */
  const customCsv =
    'TradeDate;Operation;StockCode;Shares;UnitCost;Curr\n' +
    '2026-01-10;Purchase;NVDA;10;120.50;USD\n' +
    '2026-02-12;Purchase;AAPL;5;215.00;USD\n';
  const r2 = await testBrokerFileOffline({ name: 'custom.csv', bytes: enc(customCsv) });
  assert.equal(r2.status, 'needs-mapping');
  assert.equal(r2.broker, null);
  assert.equal(r2.rows, 2);
  assert.equal('lines' in r2, false);

  /* Unrecognized plain text */
  const r3 = await testBrokerFileOffline({ name: 'notes.txt', bytes: enc('hello world\nno columns here\n') });
  assert.equal(r3.status, 'unrecognized');
  assert.equal(r3.trades, 0);
});

/* ---- 3. dim.js custom schedule & "Dim tonight" / cinema dim ---- */
test('dim.js supports customizable settings.dim schedule and temporary setDimTonight cinema dim', async () => {
  page({});
  delete document.documentElement.dataset.server;
  document.hidden = false;
  const dim = await import('../js/dim.js?dim-test');
  await new Promise((r) => setTimeout(r, 0));
  setClock({ timeZone: 'UTC', format: formatClock });
  assert.deepEqual(dim.dimConfig({ nightDim: false }), { on: false, start: 23, end: 6.5, strength: 0.55 });
  assert.deepEqual(dim.dimConfig({ nightDim: true, dim: { start: 21.5, end: 7, strength: 0.7 } }), {
    on: true,
    start: 21.5,
    end: 7,
    strength: 0.7,
  });
  assert.deepEqual(dim.dimConfig({ nightDim: true, dim: { start: '22:30', end: '06:00', strength: 1.5 } }), {
    on: true,
    start: 22.5,
    end: 6,
    strength: 0.9,
  });

  const noon = Date.UTC(2026, 5, 10, 12, 0, 0),
    late = Date.UTC(2026, 5, 10, 22, 30, 0),
    customCfg = dim.dimConfig({ nightDim: true, dim: { start: 21.5, end: 7, strength: 0.7 } });

  assert.equal(dim.dimAlpha(noon, customCfg, { on: false, until: null }), 0);
  assert.equal(dim.dimAlpha(late, customCfg, { on: false, until: null }), 0.7);

  /* Cinema dim uses Math.max(strength, 0.55) until `until` and turns off after expiry */
  const weakCfg = dim.dimConfig({ nightDim: false, dim: { strength: 0.35 } });
  assert.equal(dim.dimAlpha(noon, weakCfg, { on: true, until: noon + 3600e3 }), 0.55);
  assert.equal(dim.dimAlpha(noon, customCfg, { on: true, until: noon + 3600e3 }), 0.7);
  assert.equal(dim.dimAlpha(noon + 3600e3, weakCfg, { on: true, until: noon + 3600e3 }), 0);

  /* setDimTonight activates and deactivates cleanly */
  const future = Date.now() + 3600e3;
  assert.deepEqual(dim.setDimTonight({ on: true, until: future }), { on: true, until: future });
  assert.equal(dim.getDimTonight().on, true);
  assert.deepEqual(dim.setDimTonight({ on: false, until: null }), { on: false, until: null });
  assert.equal(dim.getDimTonight().on, false);
});

/* ---- 4. guest.js indefinite mode & server-events.js weekend/dim ---- */
test('guest.js supports indefinite mode without auto-off and sends indefinite flag to PUT api/guest', async () => {
  const sent = [];
  page({
    'PUT guest': (_u, body) => {
      sent.push(body);
      return { on: body.on, until: body.on && !body.indefinite ? Date.now() + 3600e3 : null, indefinite: !!body.indefinite };
    },
  });
  const guest = await import('../js/guest.js?guest-indef-test');
  const seen = [];
  const stop = guest.onGuest((v) => seen.push(v));

  guest.receive({ on: true, until: null, indefinite: true });
  assert.equal(guest.isGuest(), true);
  assert.equal(guest.isIndefinite(), true);
  assert.equal(guest.guestUntil(), null);

  await guest.setGuest(false);
  assert.equal(guest.isGuest(), false);
  assert.equal(guest.isIndefinite(), false);
  assert.deepEqual(sent.at(-1), { on: false });

  await guest.setGuest(true, { indefinite: true });
  assert.equal(guest.isGuest(), true);
  assert.equal(guest.isIndefinite(), true);
  assert.equal(guest.guestUntil(), null);
  assert.deepEqual(sent.at(-1), { on: true, indefinite: true });

  await guest.setGuest(true);
  assert.equal(guest.isGuest(), true);
  assert.equal(guest.isIndefinite(), false);
  assert.ok(guest.guestUntil() > Date.now());
  assert.deepEqual(sent.at(-1), { on: true });
  assert.ok(seen.length >= 2);
  stop();
});

test('server-events.js delivers weekend and dim SSE events cleanly', async () => {
  lines.length = 0;
  page({});
  const { hear } = await import('../js/server-events.js?sse-room-test');
  const got = [];
  const stopW = hear('weekend', (m) => got.push(['weekend', JSON.parse(m.data)]));
  const stopD = hear('dim', (m) => got.push(['dim', JSON.parse(m.data)]));
  const es = lines.at(-1);
  es.say('weekend', { minutes: 5 });
  es.say('dim', { on: true, until: 123456789 });
  assert.deepEqual(got, [
    ['weekend', { minutes: 5 }],
    ['dim', { on: true, until: 123456789 }],
  ]);
  stopW();
  stopD();
});

test('main.js integrates Pakke C room controls, stale weekday date, strong FX line, and preserves Pakke B', () => {
  const src = read('js/main.js');
  /* Pakke C features */
  assert.match(src, /hear\('weekend',/);
  assert.match(src, /hear\('dim',/);
  assert.match(src, /dim\.setDimTonight/);
  assert.match(src, /prices\.dayAt/);
  assert.match(src, /Intl\.DateTimeFormat\(locale\(\)/);
  assert.match(src, /opacity\s*=\s*LIVE\s*&&\s*staleText\(\)\s*\?\s*'0\.72'\s*:\s*''/);
  assert.match(src, /Math\.abs\(fxDiff\)\s*>=\s*0\.75/);
  assert.match(src, /dominantForeignCurrency/);
  /* Pakke B invariants stay intact */
  for (const token of ['daylightMix', 'uClose', 'snowCover', 'sunX', 'glowLevel', 'CREST', 'ensureCompiled']) {
    assert.ok(src.includes(token), `main.js must preserve Pakke B token: ${token}`);
  }
});

/* ---- 5. Wall-ready open-source pack ---- */
test('package.json is valid JSON with zero dependencies and Node >=22 bin/scripts', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.name, 'folioscape');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.engines?.node, '>=22');
  assert.equal(pkg.bin?.folioscape, './server.mjs');
  assert.equal(pkg.scripts?.start, 'node server.mjs');
  assert.equal(pkg.scripts?.open, 'node server.mjs --open');
  assert.equal(pkg.scripts?.test, 'node --test test/*.test.mjs');
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});

test('Dockerfile, CONTRIBUTING.md, and GitHub issue templates exist with expected contents', () => {
  const df = read('Dockerfile');
  assert.match(df, /^FROM node:22-alpine/m);
  assert.match(df, /^ENV FOLIOSCAPE_DATA=\/data/m);
  assert.match(df, /^VOLUME \/data/m);
  assert.match(df, /^EXPOSE 8787/m);
  assert.match(df, /^CMD \["node", "server\.mjs"\]/m);
  assert.doesNotMatch(df, /\.git|docs\/images/);

  const contrib = read('CONTRIBUTING.md');
  assert.match(contrib, /One horizon glow/i);
  assert.match(contrib, /Calm surfaces/i);
  assert.match(contrib, /Fixed thresholds/i);
  assert.match(contrib, /Nothing flashes/i);
  assert.match(contrib, /Nothing man-made bends along the curve/i);
  assert.match(contrib, /node --test test\/\*\.test\.mjs/);

  for (const tpl of ['new-broker.md', 'new-theme.md', 'raspberry-pi.md']) {
    assert.ok(exists(`.github/ISSUE_TEMPLATE/${tpl}`), tpl);
  }
  assert.match(read('.github/ISSUE_TEMPLATE/new-broker.md'), /invented/i);
  assert.match(read('.github/ISSUE_TEMPLATE/new-theme.md'), /horizon glow/i);
  assert.match(read('.github/ISSUE_TEMPLATE/raspberry-pi.md'), /\?bench/);
});
