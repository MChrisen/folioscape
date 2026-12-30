// Run: node --test test/pi-reliability.test.mjs. Pure unit tests for Pi 5 & 24/7 reliability hardening (no HTTP port binding).
import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isLocalHost, createAccess } from '../tools/access.mjs';
import { tidy, createDaySaver, daySignature, DAY_WRITE_INTERVAL } from '../tools/storage.mjs';
import { createBoard, ACTIVE_TTL, SOLD_TTL, ttlFor, isFresh } from '../tools/board-api.mjs';
import {
  YAHOO_UA,
  YAHOO_HOSTS,
  Travlt,
  yahooFetch,
  isRateLimited,
  rateLimitRemaining,
  rateLimitUntil,
  noteRateLimit,
  clearRateLimit,
  resetYahooState,
  hasOvernightQuote,
} from '../tools/day.mjs';
import { load } from '../tools/fetch.mjs';

const mkTmp = () => fs.mkdtemp(path.join(os.tmpdir(), 'pi-reliability-')),
  /* left behind by a power cut two minutes ago */
  aged = (dir, files) =>
    Promise.all(files.map((f) => fs.utimes(path.join(dir, f), new Date(), new Date(Date.now() - 12e4))));

/* ---- local() Host header filtering ---- */
test('isLocalHost allows loopback, RFC1918 LAN, Tailscale CGNAT, *.local, and IPv6-mapped private IPv4', () => {
  for (const ok of [
    'localhost',
    'localhost:8787',
    'LOCALHOST:80',
    '127.0.0.1',
    '127.0.0.1:8787',
    '127.255.255.254:3000',
    '::1',
    '[::1]',
    '[::1]:8787',
    '10.0.0.1',
    '10.255.255.254:8787',
    '172.16.0.1',
    '172.24.10.5:8787',
    '172.31.255.254',
    '192.168.0.1',
    '192.168.1.42:8787',
    '100.64.0.1',
    '100.100.100.100:8787',
    '100.127.255.254',
    '::ffff:192.168.1.5',
    '::ffff:192.168.1.5:8787',
    '[::ffff:192.168.1.5]:8787',
    '[::ffff:127.0.0.1]:8787',
    '[::ffff:10.0.0.2]',
    '[::ffff:172.16.5.4]:8787',
    '[::ffff:100.64.1.2]:8787',
    'raspberrypi:8787',
    'pi.lan:8787',
    'pi.fritz.box',
    'pi.tail1234.ts.net:8787',
    'folioscape.local',
    'pi-5.local:8787',
    'sub.raspberrypi.local:8787',
  ])
    assert.equal(isLocalHost(ok), true, ok);
});

test('isLocalHost rejects public IPs, public domains, out-of-range ranges, and malformed input', () => {
  for (const bad of [
    '',
    null,
    undefined,
    'evil.example',
    'evil.example:8787',
    'localhost.evil.example',
    'folioscape.local.evil.example',
    '.local',
    '-bad.local',
    'bad-.local',
    '2130706433',
    'board.example',
    'ts.net.evil.example',
    '8.8.8.8',
    '1.1.1.1:8787',
    '11.0.0.1',
    '172.15.255.255',
    '172.32.0.1',
    '192.167.1.1',
    '192.169.1.1',
    '100.63.255.255',
    '100.128.0.1',
    '192.168.1.256',
    '127.0.0.01',
    '[2001:db8::1]:8787',
    '[fe80::1]:8787',
    '::ffff:8.8.8.8',
    '[::ffff:8.8.8.8]:8787',
    '[::ffff:172.32.0.1]:8787',
    'localhost:0',
    'localhost:70000',
    'localhost:abc',
    '[::1]extra',
    '192.168.1.1/foo',
  ])
    assert.equal(isLocalHost(bad), false, String(bad));
});

/* ---- tidy() cleaning .tmp and .new across DATA, prices/, logos/ ---- */
test('tidy removes leftover .tmp and .new files in DATA, prices/, and logos/ while keeping real files', async () => {
  const dir = await mkTmp();
  try {
    await fs.mkdir(path.join(dir, 'prices'), { recursive: true });
    await fs.mkdir(path.join(dir, 'logos'), { recursive: true });
    await fs.mkdir(path.join(dir, 'prices', 'keep.tmp'), { recursive: true });
    const leftover = [
      'portfolio.json.101-1700000-0.tmp',
      'day.json.101.new',
      'sectors.json.99.new',
      'prices/AAPL.json.101-1700000-1.tmp',
      'prices/MSFT.json.101.new',
      'logos/AAPL.json.42.new',
      'logos/NVDA.json.42-1700000-2.tmp',
    ];
    const keep = ['portfolio.json', 'salt', 'day.json', 'prices/AAPL.json', 'logos/AAPL.json'];
    for (const f of [...leftover, ...keep]) await fs.writeFile(path.join(dir, f), 'x');
    await aged(dir, leftover);
    await fs.writeFile(path.join(dir, 'busy.tmp'), 'x');

    await tidy(dir);
    await fs.access(path.join(dir, 'busy.tmp')); /* a running server may be about to use it */

    for (const f of leftover) await assert.rejects(fs.access(path.join(dir, f)), `should have removed ${f}`);
    for (const f of keep) await fs.access(path.join(dir, f));
    await fs.access(path.join(dir, 'prices', 'keep.tmp'));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('tidy handles missing prices/ and logos/ subdirectories cleanly', async () => {
  const dir = await mkTmp();
  try {
    await fs.writeFile(path.join(dir, 'a.tmp'), '1');
    await fs.writeFile(path.join(dir, 'b.new'), '2');
    await aged(dir, ['a.tmp', 'b.new']);
    await fs.writeFile(path.join(dir, 'keep.json'), '{}');
    await tidy(dir);
    assert.deepEqual(await fs.readdir(dir), ['keep.json']);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

/* ---- createDaySaver throttling & force-flush ---- */
test('createDaySaver writes brand-new day.json immediately, skips unchanged payloads, throttles to 5m, and force-flushes on shutdown', async () => {
  let t = 1_700_000_000_000;
  const writes = [];
  const saver = createDaySaver({
    file: '/fake/day.json',
    now: () => t,
    write: async (_f, d) => {
      writes.push(structuredClone(d));
    },
  });
  const snap = (price, nowMs, tradeTime = 1_700_000_000_000) => ({
    day: '2026-12-28',
    now: nowMs,
    fetched: nowMs,
    stocks: { AAPL: { close: 100, price, time: tradeTime, p: [[0, 100]] } },
    earnings: {},
    out: {},
  });

  /* brand-new file: immediate write */
  assert.equal(await saver.save(snap(101, t)), true);
  assert.equal(writes.length, 1);
  assert.equal(saver.dirty, false);

  /* same payload with only volatile now/fetched changed: skipped even after 10 min */
  t += 10 * 60e3;
  assert.equal(daySignature(snap(101, t)), daySignature(snap(101, t - 10 * 60e3)));
  assert.equal(await saver.save(snap(101, t)), false);
  assert.equal(writes.length, 1);

  /* changed price after >= 5 min: writes */
  assert.equal(await saver.save(snap(102, t, t)), true);
  assert.equal(writes.length, 2);
  assert.equal(saver.dirty, false);

  /* changed price 1 min later (< 5 min): throttled, marked dirty */
  t += 60e3;
  assert.equal(await saver.save(snap(103, t, t)), false);
  assert.equal(writes.length, 2);
  assert.equal(saver.dirty, true);

  /* still throttled at 4m 59s */
  t += DAY_WRITE_INTERVAL - 61e3;
  assert.equal(await saver.save(snap(104, t, t)), false);
  assert.equal(writes.length, 2);

  /* force-flush (SIGTERM/SIGINT): writes latest pending payload immediately */
  const t104 = t;
  assert.equal(await saver.flush(), true);
  assert.equal(writes.length, 3);
  assert.equal(writes.at(-1).stocks.AAPL.price, 104);
  assert.equal(saver.dirty, false);

  /* flushing again when clean does nothing */
  assert.equal(await saver.flush(), false);
  assert.equal(writes.length, 3);

  /* reverting back to last saved value clears dirty so shutdown does not write stale data */
  t += 30e3;
  assert.equal(await saver.save(snap(105, t, t)), false);
  assert.equal(saver.dirty, true);
  assert.equal(await saver.save(snap(104, t + 10e3, t104)), false);
  assert.equal(saver.dirty, false);
  assert.equal(await saver.flush(), false);
  assert.equal(writes.length, 3);

  /* reset() makes the next save immediate again (brand-new file) */
  saver.reset();
  assert.equal(await saver.save(snap(104, t + 20e3, t104)), true);
  assert.equal(writes.length, 4);

  /* write failure does not throw and backs off instead of hammering a read-only SD card */
  let attempts = 0;
  const failing = createDaySaver({
    file: '/ro/day.json',
    now: () => t,
    initial: snap(104, t, t104),
    write: async () => {
      attempts++;
      throw Object.assign(new Error('read-only'), { code: 'EACCES' });
    },
  });
  t += 10 * 60e3;
  assert.equal(await failing.save(snap(106, t, t)), false);
  assert.equal(attempts, 1);
  t += 30e3;
  assert.equal(await failing.save(snap(107, t, t)), false);
  assert.equal(attempts, 1, 'backed off after write failure');
});

/* ---- access.mjs session clear / rotation ---- */
test('access.clear invalidates all other logged-in sessions and re-issues a fresh cookie for the caller', async () => {
  const dir = await mkTmp();
  try {
    const capture = () => {
      let cookie = '';
      return {
        res: {
          setHeader(k, v) {
            if (k.toLowerCase() === 'set-cookie') cookie = v;
          },
        },
        get full() {
          return cookie;
        },
        get pair() {
          return cookie.split(';')[0];
        },
      };
    };
    const req = (cookie) => ({
      socket: { remoteAddress: '192.168.1.50' },
      headers: { host: '192.168.1.10:8787', ...(cookie ? { cookie } : {}) },
    });

    const a = await createAccess(dir);
    /* no PIN: clear returns false and does not create access.json */
    assert.equal(await a.clear(capture().res), false);

    const devA = capture(),
      devB = capture();
    await a.set('4711-pin', devA.res);
    assert.equal(await a.unlock('4711-pin', devB.res), true);
    assert.equal(a.allowed(req(devA.pair)), true);
    assert.equal(a.allowed(req(devB.pair)), true);

    /* devA clears all other sessions and receives a fresh rotated cookie */
    const fresh = capture();
    assert.equal(await a.clear(fresh.res), true);
    assert.match(fresh.full, /HttpOnly/);
    assert.match(fresh.full, /SameSite=Strict/);
    assert.notEqual(fresh.pair, devA.pair);
    assert.notEqual(fresh.pair, devB.pair);

    assert.equal(a.allowed(req(devB.pair)), false, 'other device is signed out');
    assert.equal(a.allowed(req(devA.pair)), false, 'old caller cookie is rotated');
    assert.equal(a.allowed(req(fresh.pair)), true, 'caller stays signed in with fresh cookie');

    /* persists across reload from disk */
    const reloaded = await createAccess(dir);
    assert.equal(reloaded.allowed(req(devB.pair)), false);
    assert.equal(reloaded.allowed(req(fresh.pair)), true);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

/* ---- shared Yahoo 429 cooldown + query1/query2 failover + User-Agent ---- */
test('yahooFetch sends Yahoo-compatible User-Agent and fails over between query1 and query2 on network/5xx/429', async () => {
  resetYahooState();
  /* Yahoo's v1/test/getcrumb WAF returns 429 to synthetic Chrome UAs without Sec-CH-UA headers, while Mozilla/5.0 gets 200 */
  assert.equal(YAHOO_UA, 'Mozilla/5.0');
  assert.deepEqual(YAHOO_HOSTS, ['https://query1.finance.yahoo.com/', 'https://query2.finance.yahoo.com/']);

  let t = 1_700_000_000_000;
  const seen = [];

  /* 1. Network error on query1 -> failover to query2 */
  const r1 = await yahooFetch('v7/finance/spark?symbols=AAPL', {
    now: () => t,
    fetch: async (url, init) => {
      seen.push({ url, ua: init.headers['User-Agent'] });
      if (url.startsWith(YAHOO_HOSTS[0])) throw new Error('ECONNRESET');
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });
  assert.equal(r1.status, 200);
  assert.equal(seen.length, 2);
  assert.ok(seen[0].url.startsWith(YAHOO_HOSTS[0]));
  assert.ok(seen[1].url.startsWith(YAHOO_HOSTS[1]));
  assert.equal(seen[0].ua, YAHOO_UA);
  assert.equal(isRateLimited(t), false);

  /* 2. Subsequent call sticks to query2; 503 on query2 fails over back to query1 */
  seen.length = 0;
  t += 1000;
  const r2 = await yahooFetch('v7/finance/spark?symbols=MSFT', {
    now: () => t,
    fetch: async (url) => {
      seen.push(url);
      if (url.startsWith(YAHOO_HOSTS[1])) return new Response('bad', { status: 503 });
      return new Response('{}', { status: 200 });
    },
  });
  assert.equal(r2.status, 200);
  assert.ok(seen[0].startsWith(YAHOO_HOSTS[1]));
  assert.ok(seen[1].startsWith(YAHOO_HOSTS[0]));

  /* 3. 429 on query1 when query2 succeeds does NOT trigger global cooldown */
  seen.length = 0;
  t += 11 * 60e3; /* clear query2's previous 503 mark */
  const r3 = await yahooFetch('v7/finance/quote?symbols=AAPL', {
    now: () => t,
    fetch: async (url) => {
      seen.push(url);
      if (url.startsWith(YAHOO_HOSTS[0])) return new Response('{}', { status: 429 });
      return new Response('{}', { status: 200 });
    },
  });
  assert.equal(r3.status, 200);
  assert.equal(seen.length, 2);
  /* A 429 on crumb/quote (sharedLimit: false) throws Travlt without poisoning spark/chart cooldown */
  resetYahooState();
  let crumbCalls = 0;
  await assert.rejects(
    yahooFetch('v1/test/getcrumb', {
      now: () => t,
      sharedLimit: false,
      fetch: async () => {
        crumbCalls++;
        return new Response('{}', { status: 429 });
      },
    }),
    Travlt,
  );
  assert.equal(crumbCalls, 2);
  assert.equal(isRateLimited(t), false, 'getcrumb 429 must not block spark() or fetch.mjs');
  resetYahooState();
});

test('shared Yahoo 429 cooldown blocks yahooFetch and fetch.mjs load() with exponential backoff and clock-rollback safety', async () => {
  resetYahooState();
  let t = 1_700_000_000_000;
  let calls = 0;
  const all429 = async () => {
    calls++;
    return new Response('{}', { status: 429 });
  };

  /* Both hosts 429 -> trips shared 60s cooldown */
  await assert.rejects(yahooFetch('v7/finance/quote?symbols=AAPL', { now: () => t, fetch: all429 }), Travlt);
  assert.equal(calls, 2);
  assert.equal(isRateLimited(t), true);
  assert.equal(rateLimitRemaining(t), 60_000);
  assert.equal(rateLimitUntil(t), t + 60_000);

  /* Spark / subsequent calls during cooldown make ZERO network calls */
  await assert.rejects(yahooFetch('v7/finance/spark?symbols=AAPL', { now: () => t + 10_000, fetch: all429 }), Travlt);
  assert.equal(calls, 2, 'must not touch network during shared cooldown');

  /* fetch.mjs load() also respects the exact same shared cooldown */
  const origFetch = globalThis.fetch;
  let loadCalls = 0;
  globalThis.fetch = async () => {
    loadCalls++;
    return new Response('{}', { status: 200 });
  };
  try {
    noteRateLimit(Date.now());
    await assert.rejects(load('AAPL'), Travlt);
    assert.equal(loadCalls, 0, 'fetch.mjs must skip network while globally rate-limited');
  } finally {
    globalThis.fetch = origFetch;
    resetYahooState();
  }

  /* Exponential backoff after cooldown expires: 60s -> 120s -> 240s, single probe while other host is still marked bad */
  calls = 0;
  t = 1_700_000_000_000;
  await assert.rejects(yahooFetch('v7/finance/quote?symbols=AAPL', { now: () => t, fetch: all429 }), Travlt);
  assert.equal(calls, 2);
  assert.equal(rateLimitRemaining(t), 60_000);

  t += 61_000;
  assert.equal(isRateLimited(t), false);
  await assert.rejects(yahooFetch('v7/finance/quote?symbols=AAPL', { now: () => t, fetch: all429 }), Travlt);
  assert.equal(calls, 3, 'does not double-tap already-bad alternate host on 429');
  assert.equal(rateLimitRemaining(t), 120_000);

  /* Clock rollback beyond RATE_MAX clears stuck cooldown */
  assert.equal(isRateLimited(t - 3_600_000), false);
  assert.equal(rateLimitUntil(t - 3_600_000), 0);

  /* Successful 200 clears cooldown and resets backoff streak */
  noteRateLimit(t);
  clearRateLimit();
  assert.equal(isRateLimited(t), false);
  assert.equal(noteRateLimit(t) - t, 60_000, 'backoff streak reset after clear');
  resetYahooState();
});

test('hasOvernightQuote detects overnight and extended-session quote fields', () => {
  assert.equal(hasOvernightQuote(null), false);
  assert.equal(
    hasOvernightQuote({
      quoteResponse: { result: [{ symbol: 'AAPL', regularMarketPrice: 200, regularMarketTime: 1 }] },
    }),
    false,
  );
  assert.equal(
    hasOvernightQuote({
      quoteResponse: { result: [{ symbol: 'AAPL', overnightMarketPrice: 201, overnightMarketTime: 1735400000 }] },
    }),
    true,
  );
  assert.equal(
    hasOvernightQuote({
      quoteResponse: { result: [{ symbol: 'AAPL', postMarketPrice: 199.5, postMarketTime: 1735400000 }] },
    }),
    true,
  );
  assert.equal(
    hasOvernightQuote({
      quoteResponse: { result: [{ symbol: 'AAPL', overnightMarketPrice: null, overnightMarketTime: 1735400000 }] },
    }),
    false,
  );
});

/* ---- warm() active vs sold TTL decisions ---- */
test('board.symbols separates active holdings + FX pairs from sold-only symbols, and ttlFor/isFresh enforce 6h vs 7d TTLs', async () => {
  const dir = await mkTmp();
  try {
    await fs.writeFile(path.join(dir, 'settings.json'), JSON.stringify({ base: 'DKK' }));
    const board = await createBoard({
      dir,
      readBody: async () => '',
      json() {},
      send() {},
    });
    const SYM = /^[A-Z0-9][A-Z0-9.^=-]{0,14}$/;
    const state = {
      version: 1,
      files: [{ lines: [{ currency: 'EUR', money: -1000, moneyCurrency: 'DKK' }] }],
      manual: [{ currency: 'USD', feeCurrency: 'GBP' }],
      symbols: ['AAPL', 'MSFT', 'USDDKK=X'],
      sold: ['OLD1', 'OLD2', 'AAPL'] /* AAPL re-bought: must be active, not sold-only */,
    };
    const groups = await board.symbols(state, SYM, async (s) => (s === 'AAPL' ? 'USD' : null));
    assert.ok(groups.active.includes('AAPL'));
    assert.ok(groups.active.includes('MSFT'));
    assert.ok(groups.active.includes('USDDKK=X'));
    assert.ok(groups.active.includes('EURDKK=X'));
    assert.ok(groups.active.includes('GBPDKK=X'));
    assert.deepEqual(groups.sold.sort(), ['OLD1', 'OLD2']);
    assert.ok(!groups.sold.includes('AAPL'), 're-bought symbol stays active');
    assert.ok(!groups.live.includes('OLD1'), 'sold symbols stay out of live intraday polling');

    const getTtl = ttlFor(groups);
    assert.equal(ACTIVE_TTL, 6 * 36e5);
    assert.equal(SOLD_TTL, 7 * 864e5);
    assert.equal(getTtl('AAPL'), ACTIVE_TTL);
    assert.equal(getTtl('USDDKK=X'), ACTIVE_TTL);
    assert.equal(getTtl('EURDKK=X'), ACTIVE_TTL);
    assert.equal(getTtl('OLD1'), SOLD_TTL);
    assert.equal(getTtl('OLD2'), SOLD_TTL);

    const now = 1_750_000_000_000;
    /* missing cache always needs immediate fetch, even for sold */
    assert.equal(isFresh(null, now, getTtl('OLD1')), false);
    assert.equal(isFresh(null, now, getTtl('AAPL')), false);

    /* active: fresh at 5h, stale at 7h */
    assert.equal(isFresh({ fetched: now - 5 * 36e5, a: {} }, now, getTtl('AAPL')), true);
    assert.equal(isFresh({ fetched: now - 7 * 36e5, a: {} }, now, getTtl('AAPL')), false);

    /* sold: fresh at 6 days, stale at 8 days */
    assert.equal(isFresh({ fetched: now - 6 * 864e5, a: {} }, now, getTtl('OLD1')), true);
    assert.equal(isFresh({ fetched: now - 8 * 864e5, a: {} }, now, getTtl('OLD1')), false);

    /* clock rollback beyond TTL forces refresh */
    assert.equal(isFresh({ fetched: now + 7 * 36e5, a: {} }, now, getTtl('AAPL')), false);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

/* ---- board.handle routes for reload, sessions/clear, and health auth exemption ---- */
test('board.handle enforces PIN & same-origin on /api/reload and /api/sessions/clear', async () => {
  const dir = await mkTmp();
  try {
    const events = [];
    let shutOuts = 0;
    const board = await createBoard({
      dir,
      readBody: async (q) => q._body || '',
      json: (r, o, code = 200) => {
        r.status = code;
        r.body = o;
      },
      send: (name, data) => events.push([name, data]),
      shutOut: () => shutOuts++,
    });
    const call = async (
      method,
      pathname,
      { phone = false, cookie, origin = 'http://192.168.1.10:8787', body } = {},
    ) => {
      const headers = {
        host: '192.168.1.10:8787',
        ...(method !== 'GET' && origin !== null ? { origin } : {}),
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(cookie ? { cookie } : {}),
      };
      const q = {
        method,
        headers,
        socket: { remoteAddress: phone ? '192.168.1.50' : '127.0.0.1' },
        _body: body === undefined ? '' : JSON.stringify(body),
        resume() {},
      };
      if (!phone) {
        headers.host = '127.0.0.1:8787';
        if (method !== 'GET' && origin === 'http://192.168.1.10:8787') headers.origin = 'http://127.0.0.1:8787';
      }
      const r = {
        headers: {},
        setHeader(k, v) {
          this.headers[k.toLowerCase()] = v;
        },
      };
      const handled = await board.handle(q, r, new URL('http://x' + pathname));
      return {
        handled,
        status: r.status,
        body: r.body,
        cookie: r.headers['set-cookie']?.split(';')[0],
      };
    };

    /* Set a PIN from phone A */
    const pinRes = await call('PUT', '/api/pin', { phone: true, body: { pin: '4711-pin' } });
    assert.equal(pinRes.status, 200);
    const cookieA = pinRes.cookie;
    const unlockB = await call('POST', '/api/unlock', { phone: true, body: { pin: '4711-pin' } });
    const cookieB = unlockB.cookie;

    /* POST /api/reload: 401 without cookie, 403 with bad origin, 200 + SSE event when authorized (even without body) */
    assert.equal((await call('POST', '/api/reload', { phone: true })).status, 401);
    assert.equal(
      (await call('POST', '/api/reload', { phone: true, cookie: cookieA, origin: 'http://evil.example' })).status,
      403,
    );
    const reloadOk = await call('POST', '/api/reload', { phone: true, cookie: cookieA });
    assert.equal(reloadOk.status, 200);
    assert.deepEqual(reloadOk.body, { ok: true });
    assert.deepEqual(events.at(-1), ['reload', 1]);

    /* POST /api/sessions/clear: 401 without cookie, 403 with bad origin, 200 + rotates cookie & shuts out others */
    assert.equal((await call('POST', '/api/sessions/clear', { phone: true })).status, 401);
    assert.equal(
      (await call('POST', '/api/sessions/clear', { phone: true, cookie: cookieA, origin: 'http://evil.example' }))
        .status,
      403,
    );
    const beforeShut = shutOuts;
    const clearOk = await call('POST', '/api/sessions/clear', { phone: true, cookie: cookieA });
    assert.equal(clearOk.status, 200);
    assert.deepEqual(clearOk.body, { ok: true });
    assert.ok(clearOk.cookie && clearOk.cookie !== cookieA);
    assert.equal(shutOuts, beforeShut + 1);

    /* cookieB and old cookieA are rejected; new cookie stays allowed */
    assert.equal((await call('POST', '/api/reload', { phone: true, cookie: cookieB })).status, 401);
    assert.equal((await call('POST', '/api/reload', { phone: true, cookie: cookieA })).status, 401);
    assert.equal((await call('POST', '/api/reload', { phone: true, cookie: clearOk.cookie })).status, 200);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
