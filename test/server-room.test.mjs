// Run: node --test test/server-cd.test.mjs. Pure unit tests for Pakke C & D backend features (no HTTP port binding).
import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createGuest } from '../tools/guest.mjs';
import { createDayHistory, MAX_DAYS } from '../tools/day-history.mjs';
import { load, periodStart, extractDividends } from '../tools/fetch.mjs';
import { resetYahooState } from '../tools/day.mjs';
import { createBoard } from '../tools/board-api.mjs';
import { EARLIEST } from '../js/portfolio/prices.js';

const mkTmp = () => fs.mkdtemp(path.join(os.tmpdir(), 'server-cd-'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---- 1. Indefinite vs timed guest mode ---- */
test('createGuest supports indefinite mode, persists across reload, skips 03:00 auto-off, and stays backwards-compatible with legacy guest.json', async () => {
  const dir = await mkTmp();
  try {
    const file = path.join(dir, 'guest.json');
    let now = Date.parse('2026-12-28T18:00:00Z');
    const told = [];
    const guest = await createGuest({
      file,
      zone: () => 'Europe/Copenhagen',
      now: () => now,
      tell: (s) => told.push(s),
      check: 15,
    });

    assert.deepEqual(guest.state(), { on: false, until: null, indefinite: false });

    /* Timed mode turns on until 03:00 Copenhagen (02:00 UTC) and auto-disables when clock passes it */
    const timed = await guest.set(true);
    assert.equal(timed.on, true);
    assert.equal(timed.indefinite, false);
    assert.equal(new Date(timed.until).toISOString(), '2026-12-29T02:00:00.000Z');
    assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')), { until: timed.until });

    now = Date.parse('2026-12-29T02:01:00Z');
    await wait(60);
    assert.deepEqual(guest.state(), { on: false, until: null, indefinite: false });
    assert.deepEqual(told.at(-1), { on: false, until: null, indefinite: false });
    await assert.rejects(fs.access(file), 'timed auto-off removes guest.json');

    /* Indefinite mode stays on past 03:00 and multiple days, never auto-disabling */
    now = Date.parse('2026-12-29T18:00:00Z');
    const indef = await guest.set(true, { indefinite: true });
    assert.deepEqual(indef, { on: true, until: null, indefinite: true });
    assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')), { indefinite: true });

    now = Date.parse('2027-01-10T05:00:00Z');
    await wait(60);
    assert.deepEqual(guest.state(), { on: true, until: null, indefinite: true }, 'indefinite must survive 03:00 timer');

    /* Reload from disk preserves indefinite mode */
    const reloaded = await createGuest({
      file,
      zone: () => 'Europe/Copenhagen',
      now: () => now,
      tell: () => {},
      check: 15,
    });
    assert.deepEqual(reloaded.state(), { on: true, until: null, indefinite: true });

    /* Turning off clears indefinite mode and deletes guest.json */
    assert.deepEqual(await reloaded.set(false), { on: false, until: null, indefinite: false });
    await assert.rejects(fs.access(file));

    /* Backwards-compatible load of legacy { until } file */
    const legacyUntil = now + 3600e3;
    await fs.writeFile(file, JSON.stringify({ until: legacyUntil }));
    const fromLegacy = await createGuest({
      file,
      zone: () => 'Europe/Copenhagen',
      now: () => now,
      tell: () => {},
      check: 1000,
    });
    assert.deepEqual(fromLegacy.state(), { on: true, until: legacyUntil, indefinite: false });
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

/* ---- 2. Real 5-day intraday history archive (tools/day-history.mjs) ---- */
test('day-history saves compact daily curves, avoids SD-card churn, prunes beyond 10 days, and orders recent() oldest to newest', async () => {
  const dir = await mkTmp();
  try {
    let writeCount = 0;
    const history = await createDayHistory({
      dir,
      write: async (f, data) => {
        writeCount++;
        await fs.writeFile(f, JSON.stringify(data));
      },
    });

    assert.deepEqual(history.recent('2026-12-28', 5), []);
    assert.equal(await history.saveDay(null), false);
    assert.equal(await history.saveDay({ day: '2026-12-20', stocks: {} }), false);
    assert.equal(await history.saveDay({ day: '../evil', stocks: { AAPL: { close: 100, p: [[0, 100]] } } }), false);
    assert.equal(writeCount, 0);

    const makeSnap = (day, pts, extra = {}) => ({
      day,
      now: 1700000000000,
      fetched: 1700000000000,
      earnings: { AAPL: { date: '2027-01-28' } },
      out: {},
      stocks: {
        AAPL: { close: 100, price: pts.at(-1)[1], time: 1700000000000, p: pts },
        ...extra,
      },
    });

    /* Initial save writes compact file (without volatile fields) */
    assert.equal(
      await history.saveDay(
        makeSnap('2026-12-10', [
          [0, 100],
          [10, 101],
        ]),
      ),
      true,
    );
    assert.equal(writeCount, 1);
    const saved = JSON.parse(await fs.readFile(path.join(dir, 'days', '2026-12-10.json'), 'utf8'));
    assert.deepEqual(saved, {
      day: '2026-12-10',
      stocks: {
        AAPL: {
          close: 100,
          p: [
            [0, 100],
            [10, 101],
          ],
        },
      },
    });

    /* Identical snapshot and tiny 1-slot update do NOT hammer SD card */
    assert.equal(
      await history.saveDay(
        makeSnap('2026-12-10', [
          [0, 100],
          [10, 101],
        ]),
      ),
      false,
    );
    assert.equal(
      await history.saveDay(
        makeSnap('2026-12-10', [
          [0, 100],
          [10, 101],
          [11, 101.2],
        ]),
      ),
      false,
    );
    assert.equal(writeCount, 1);

    /* Significant slot jump (>= 6 slots) or force=true writes */
    assert.equal(
      await history.saveDay(
        makeSnap('2026-12-10', [
          [0, 100],
          [10, 101],
          [18, 103],
        ]),
      ),
      true,
    );
    assert.equal(writeCount, 2);
    assert.equal(
      await history.saveDay(
        makeSnap('2026-12-10', [
          [0, 100],
          [10, 101],
          [19, 103.5],
        ]),
        { force: true },
      ),
      true,
    );
    assert.equal(writeCount, 3);

    /* Save 12 more days (13 total) -> pruned cleanly to MAX_DAYS (10) */
    const days = [
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
    ];
    for (const d of days)
      await history.saveDay(
        makeSnap(d, [
          [0, 100],
          [50, 102],
        ]),
      );

    const onDisk = (await fs.readdir(path.join(dir, 'days'))).sort();
    assert.equal(onDisk.length, MAX_DAYS);
    assert.equal(onDisk[0], '2026-12-13.json', 'oldest 3 days pruned');
    assert.equal(onDisk.at(-1), '2026-12-22.json');

    /* recent(beforeDay, 5): strictly < beforeDay, ordered oldest -> newest */
    assert.deepEqual(
      history.recent('2026-12-22', 5).map((x) => x.day),
      ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'],
    );
    assert.deepEqual(
      history.recent('2026-12-16', 5).map((x) => x.day),
      ['2026-12-13', '2026-12-14', '2026-12-15'],
    );

    /* Reload restores persisted days and removes leftover .tmp/.new files */
    await fs.writeFile(path.join(dir, 'days', '2026-12-22.json.123.tmp'), 'partial');
    const reloaded = await createDayHistory({ dir });
    assert.deepEqual(
      reloaded.recent('2026-12-23', 5).map((x) => x.day),
      ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'],
    );
    await assert.rejects(fs.access(path.join(dir, 'days', '2026-12-22.json.123.tmp')));

    /* forget() wipes archive */
    await reloaded.forget();
    assert.deepEqual(reloaded.recent('2026-12-23', 5), []);
    await assert.rejects(fs.access(path.join(dir, 'days')));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

/* ---- 3. Dynamic pre-2020 period1 + events=split,div + dividend extraction ---- */
test('fetch.mjs computes dynamic pre-2020 period1, requests events=split,div, and extracts sorted dividends', async () => {
  assert.equal(periodStart(), EARLIEST);
  assert.equal(periodStart('2020-08-03'), EARLIEST);
  assert.equal(periodStart('2024-05-01'), EARLIEST);
  assert.equal(periodStart('2018-06-01'), Math.floor(Date.parse('2018-06-01') / 1000) - 14 * 86400);
  assert.equal(periodStart('1980-01-01'), 631152000, 'clamped to 1990-01-01');
  assert.equal(periodStart('not-a-date'), EARLIEST);

  /* Pure dividend extraction handles sorting, rounding, pence currencies, and empty events */
  assert.deepEqual(extractDividends(null, null), []);
  const gbDiv = extractDividends({
    chart: {
      result: [
        {
          meta: { currency: 'GBp', exchangeTimezoneName: 'Europe/London' },
          events: {
            dividends: {
              b: { date: Date.parse('2025-08-14T08:00:00Z') / 1000, amount: 52.5 },
              a: { date: Date.parse('2025-02-13T08:00:00Z') / 1000, amount: 48 },
            },
          },
        },
      ],
    },
  });
  assert.deepEqual(gbDiv, [
    ['2025-02-13', 0.48],
    ['2025-08-14', 0.525],
  ]);

  /* Live load() with mocked globalThis.fetch verifies query params and returned series shape */
  resetYahooState();
  const origFetch = globalThis.fetch;
  const requestedUrls = [];
  const t1 = Math.floor(Date.parse('2024-01-08T14:30:00Z') / 1000),
    t2 = Math.floor(Date.parse('2024-01-15T14:30:00Z') / 1000),
    d1 = Math.floor(Date.parse('2024-02-09T14:30:00Z') / 1000),
    d2 = Math.floor(Date.parse('2024-05-10T13:30:00Z') / 1000);

  globalThis.fetch = async (url) => {
    requestedUrls.push(String(url));
    return new Response(
      JSON.stringify({
        chart: {
          result: [
            {
              meta: {
                currency: 'USD',
                exchangeTimezoneName: 'America/New_York',
                regularMarketPrice: 190,
                regularMarketTime: t2,
              },
              timestamp: [t1, t2],
              indicators: { quote: [{ close: [185, 190] }] },
              events: {
                splits: { s1: { date: t1, numerator: 2, denominator: 1 } },
                dividends: {
                  later: { date: d2, amount: 0.25 },
                  earlier: { date: d1, amount: 0.24 },
                },
              },
            },
          ],
        },
      }),
      { status: 200 },
    );
  };
  try {
    const res = await load('AAPL', { from: '2017-03-15' });
    const expectedP1 = periodStart('2017-03-15');
    assert.equal(requestedUrls.length, 2);
    for (const u of requestedUrls) {
      const parsed = new URL(u);
      assert.equal(parsed.searchParams.get('period1'), String(expectedP1));
      assert.equal(parsed.searchParams.get('events'), 'split,div');
    }
    assert.equal(res.v, 'USD');
    assert.equal(res.last, 190);
    assert.deepEqual(res.s, [['2024-01-08', 2]]);
    assert.deepEqual(res.div, [
      ['2024-02-09', 0.24],
      ['2024-05-10', 0.25],
    ]);
    assert.ok(Array.isArray(res.k) && Array.isArray(res.d) && Array.isArray(res.days));
    assert.ok(res.daily && typeof res.from === 'number' && typeof res.date === 'string');

    /* Symbol without dividends returns div: [] */
    requestedUrls.length = 0;
    globalThis.fetch = async (url) => {
      requestedUrls.push(String(url));
      return new Response(
        JSON.stringify({
          chart: {
            result: [
              {
                meta: { currency: 'USD', gmtoffset: 0, regularMarketPrice: 50, regularMarketTime: t2 },
                timestamp: [t1, t2],
                indicators: { quote: [{ close: [48, 50] }] },
              },
            ],
          },
        }),
        { status: 200 },
      );
    };
    const noDiv = await load('NODIV');
    assert.equal(new URL(requestedUrls[0]).searchParams.get('period1'), String(EARLIEST));
    assert.deepEqual(noDiv.div, []);
  } finally {
    globalThis.fetch = origFetch;
    resetYahooState();
  }
});

/* ---- 4. board-api room-control endpoints & indefinite guest ---- */
test('board-api handles indefinite guest, POST /api/show-weekend, and PUT /api/dim-tonight with auth, origin, and SSE broadcasts', async () => {
  const dir = await mkTmp();
  try {
    let now = Date.parse('2026-12-28T20:00:00Z');
    const events = [];
    const board = await createBoard({
      dir,
      now: () => now,
      readBody: async (q) => q._body || '',
      json: (r, o, code = 200) => {
        r.status = code;
        r.body = o;
      },
      send: (name, data) => events.push([name, data]),
    });

    const call = async (
      method,
      pathname,
      { phone = false, cookie, origin = 'http://192.168.1.10:8787', body, rawBody } = {},
    ) => {
      const hasBody = body !== undefined || rawBody !== undefined;
      const headers = {
        host: phone ? '192.168.1.10:8787' : '127.0.0.1:8787',
        ...(method !== 'GET' && origin !== null
          ? { origin: !phone && origin === 'http://192.168.1.10:8787' ? 'http://127.0.0.1:8787' : origin }
          : {}),
        ...(hasBody ? { 'content-type': 'application/json' } : {}),
        ...(cookie ? { cookie } : {}),
      };
      const q = {
        method,
        headers,
        socket: { remoteAddress: phone ? '192.168.1.50' : '127.0.0.1' },
        _body: rawBody !== undefined ? rawBody : body === undefined ? '' : JSON.stringify(body),
        resume() {},
      };
      const r = {
        headers: {},
        setHeader(k, v) {
          this.headers[k.toLowerCase()] = v;
        },
      };
      const handled = await board.handle(q, r, new URL('http://x' + pathname));
      return { handled, status: r.status, body: r.body, cookie: r.headers['set-cookie']?.split(';')[0] };
    };

    /* Configure timeZone and PIN */
    assert.equal((await call('PUT', '/api/settings', { body: { timeZone: 'Europe/Copenhagen' } })).status, 200);
    const pinRes = await call('PUT', '/api/pin', { phone: true, body: { pin: '4711-pin' } });
    const cookie = pinRes.cookie;

    /* PUT /api/guest with indefinite: true */
    const gIndef = await call('PUT', '/api/guest', { phone: true, cookie, body: { on: true, indefinite: true } });
    assert.equal(gIndef.status, 200);
    assert.deepEqual(gIndef.body, { on: true, until: null, indefinite: true });
    assert.deepEqual(events.at(-1), ['guest', { on: true, until: null, indefinite: true }]);
    assert.deepEqual(board.guest(), { on: true, until: null, indefinite: true });

    /* POST /api/show-weekend: auth, origin, default, clamping, SSE broadcast */
    assert.equal((await call('POST', '/api/show-weekend', { phone: true, body: { minutes: 5 } })).status, 401);
    assert.equal(
      (
        await call('POST', '/api/show-weekend', {
          phone: true,
          cookie,
          origin: 'http://evil.example',
          body: { minutes: 5 },
        })
      ).status,
      403,
    );

    const wDefault = await call('POST', '/api/show-weekend', { phone: true, cookie });
    assert.equal(wDefault.status, 200);
    assert.deepEqual(wDefault.body, { ok: true, minutes: 5 });
    assert.deepEqual(events.at(-1), ['weekend', { minutes: 5 }]);

    const wCustom = await call('POST', '/api/show-weekend', { phone: true, cookie, body: { minutes: 12 } });
    assert.deepEqual(wCustom.body, { ok: true, minutes: 12 });
    assert.deepEqual(events.at(-1), ['weekend', { minutes: 12 }]);

    const wLow = await call('POST', '/api/show-weekend', { phone: true, cookie, body: { minutes: 0 } });
    assert.deepEqual(wLow.body, { ok: true, minutes: 1 });
    assert.deepEqual(events.at(-1), ['weekend', { minutes: 1 }]);

    const wHigh = await call('POST', '/api/show-weekend', { phone: true, cookie, body: { minutes: 90 } });
    assert.deepEqual(wHigh.body, { ok: true, minutes: 30 });
    assert.deepEqual(events.at(-1), ['weekend', { minutes: 30 }]);

    /* PUT /api/dim-tonight: auth, origin, validation, 03:00 expiry, SSE broadcast */
    assert.deepEqual(board.dimTonight(), { on: false, until: null });
    assert.equal((await call('PUT', '/api/dim-tonight', { phone: true, body: { on: true } })).status, 401);
    assert.equal(
      (
        await call('PUT', '/api/dim-tonight', {
          phone: true,
          cookie,
          origin: 'http://evil.example',
          body: { on: true },
        })
      ).status,
      403,
    );
    assert.equal((await call('PUT', '/api/dim-tonight', { phone: true, cookie, body: { on: 'yes' } })).status, 400);

    const dimOn = await call('PUT', '/api/dim-tonight', { phone: true, cookie, body: { on: true } });
    assert.equal(dimOn.status, 200);
    assert.equal(dimOn.body.on, true);
    assert.equal(new Date(dimOn.body.until).toISOString(), '2026-12-29T02:00:00.000Z');
    assert.deepEqual(board.dimTonight(), dimOn.body);
    assert.deepEqual(events.at(-1), ['dim', dimOn.body]);

    /* Turns off explicitly */
    const dimOff = await call('PUT', '/api/dim-tonight', { phone: true, cookie, body: { on: false } });
    assert.equal(dimOff.status, 200);
    assert.deepEqual(dimOff.body, { on: false, until: null });
    assert.deepEqual(board.dimTonight(), { on: false, until: null });
    assert.deepEqual(events.at(-1), ['dim', { on: false, until: null }]);

    /* Automatically expires after 03:00 */
    await call('PUT', '/api/dim-tonight', { phone: true, cookie, body: { on: true } });
    assert.equal(board.dimTonight().on, true);
    now = Date.parse('2026-12-29T02:05:00Z');
    assert.deepEqual(board.dimTonight(), { on: false, until: null });
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
