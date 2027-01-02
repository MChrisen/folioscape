// Runs the real server on a folder of its own. The shares have no ticker, so nothing is asked of Yahoo.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
  readFileSync,
  existsSync,
  statSync,
  readdirSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash, createHmac } from 'node:crypto';
import net from 'node:net';
import http from 'node:http';
import { sha256, hmac, fingerprint, isKeyed, newSalt, keyState, alignAccounts } from '../js/portfolio/fingerprint.js';
import { createAccess } from '../tools/access.mjs';
import { query, results, closeOn, bucket } from '../tools/lookup.mjs';
import { replaceJson, readJson, writeAtomic } from '../tools/storage.mjs';
import { trade } from './helpers.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url)),
  dir = mkdtempSync(path.join(tmpdir(), 'board-test-')),
  data = path.join(dir, 'data');
let port, server;
const freePort = () =>
  new Promise((r) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => r(p));
    });
  });
async function start() {
  server = spawn(process.execPath, [ROOT + 'server.mjs'], {
    env: { ...process.env, PORT: port, HOST: '127.0.0.1', FOLIOSCAPE_DATA: data },
    stdio: 'ignore',
  });
  for (let i = 0; i < 80; i++) {
    try {
      await fetch(`http://127.0.0.1:${port}/api/settings`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  throw new Error('the server did not start');
}
const stop = () =>
  new Promise((r) => {
    server.once('exit', r);
    server.kill();
  });
/* a request; phone: from another device, which a forwarded address stands for here */
const ask = async (
  p,
  { method = 'GET', body, phone = false, cookie, origin = `http://127.0.0.1:${port}`, type = 'application/json' } = {},
) => {
  const r = await fetch(`http://127.0.0.1:${port}/api/${p}`, {
    method,
    headers: {
      ...(method !== 'GET' ? { Origin: origin, 'Content-Type': type } : {}),
      ...(phone ? { 'X-Forwarded-For': '192.168.1.50' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  return {
    status: r.status,
    cookie: r.headers.get('set-cookie')?.split(';')[0],
    setCookie: r.headers.get('set-cookie'),
    ...(await r.json().catch(() => ({}))),
  };
};
const OLD = '1a2b3c4d',
  line = (o) => ({
    m: 'nordnet',
    account: OLD,
    id: '1',
    date: '2024-03-04',
    kind: 'buy',
    isin: 'US0000000011',
    name: 'Hilltop',
    quantity: 10,
    price: 80,
    currency: 'USD',
    money: -5600,
    voucher: '5e6f7a8b',
    ...o,
  }),
  V1 = {
    version: 1,
    files: [{ broker: 'nordnet', from: '2024-03-04', to: '2024-03-04', rows: 1, others: [], lines: [line()] }],
    corrections: { split: {}, paid: {}, price: {}, became: {}, seen: { 'moved|x': true } },
    earnings: { US0000000011: '2027-01-28' },
    symbols: [],
    saved: '2026-12-20T10:00:00.000Z',
  };
before(async () => {
  mkdirSync(data, { recursive: true });
  writeFileSync(path.join(data, 'portfolio.json'), JSON.stringify(V1));
  writeFileSync(path.join(data, 'portfolio.previous.json'), JSON.stringify(V1));
  port = await freePort();
  await start();
});
after(async () => {
  await stop();
  rmSync(dir, { recursive: true, force: true });
});

/* ---- a portfolio from before all this ---- */
test('an old portfolio keeps working, untouched except for the account hashes', async () => {
  const { state: s } = await ask('portfolio');
  const l = s.files[0].lines[0];
  assert.ok(isKeyed(l.account));
  assert.ok(isKeyed(l.voucher));
  const back = structuredClone(s);
  back.files[0].lines[0].account = OLD;
  back.files[0].lines[0].voucher = '5e6f7a8b';
  assert.deepEqual(back, V1);
  for (const f of readdirSync(data).filter((f) => f.endsWith('.json')))
    assert.ok(!readFileSync(path.join(data, f), 'utf8').includes(OLD), f);
});
test('and the board goes on in Danish and kroner', async () => {
  const { settings: s } = await ask('settings');
  assert.equal(s.auto.language, 'da');
  assert.equal(s.auto.base, 'DKK');
  assert.equal(s.base, null);
});
test('a new file from the same account gets the same fingerprint', async () => {
  const { keyed } = await ask('fingerprint', { method: 'POST', body: { raw: [OLD, 'other'] } }),
    { state: s } = await ask('portfolio');
  assert.equal(keyed[OLD], s.files[0].lines[0].account);
  assert.notEqual(keyed.other, keyed[OLD]);
});
test('the salt is random, private and not in anything that is sent', async () => {
  const salt = readFileSync(path.join(data, 'salt'), 'utf8').trim();
  assert.match(salt, /^[0-9a-f]{64}$/);
  assert.equal(statSync(path.join(data, 'salt')).mode & 0o77, 0);
  assert.ok(!JSON.stringify([await ask('portfolio'), await ask('settings')]).includes(salt));
});

/* ---- storing ---- */
test('trades typed in are stored, and the previous version is kept', async () => {
  const { state } = await ask('portfolio'),
    next = { ...state, manual: [trade({ isin: 'NAME:bakery', sym: null, name: 'Bakery' })] };
  assert.equal((await ask('portfolio', { method: 'PUT', body: next })).ok, true);
  assert.equal((await ask('portfolio')).state.manual.length, 1);
  assert.equal(JSON.parse(readFileSync(path.join(data, 'portfolio.previous.json'), 'utf8')).manual, undefined);
  assert.ok(!readdirSync(data).some((f) => f.endsWith('.tmp')));
});
test('a page that started from an older portfolio is told so, and nothing is lost', async () => {
  const { state: s } = await ask('portfolio'),
    put = (was, name) =>
      ask('portfolio?was=' + encodeURIComponent(was), {
        method: 'PUT',
        body: {
          ...s,
          saved: '2026-12-21T10:00:0' + name.length + '.000Z',
          manual: [trade({ isin: 'NAME:' + name, sym: null, name })],
        },
      });
  /* both have the page open, and both save at the same moment */
  const [a, b] = await Promise.all([put(s.saved, 'one'), put(s.saved, 'three')]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal((a.status === 409 ? a : b).error, 'changed');
  const now = (await ask('portfolio')).state;
  assert.equal(now.manual[0].name, a.status === 200 ? 'one' : 'three');
  assert.equal((await put('', 'four')).status, 409, 'nor by one that saw no portfolio at all');
  assert.equal((await put(now.saved, 'seven')).status, 200);
  assert.equal((await ask('portfolio', { method: 'PUT', body: s })).status, 200, 'an older page, that does not say');
});
test('nothing unchecked is stored', async () => {
  const { state: s } = await ask('portfolio'),
    put = (body, o) => ask('portfolio', { method: 'PUT', body, ...o });
  assert.equal((await put('{')).status, 400);
  assert.equal((await put({ version: 1 })).status, 400);
  assert.equal((await put({ ...s, manual: [{ ...trade(), price: '<b>' }] })).part, 'manual');
  assert.equal((await put(s, { origin: 'http://elsewhere.example' })).status, 403);
  assert.equal((await put(s, { type: 'text/plain' })).status, 403);
  const bad = { ...s.files[0], lines: [line({ isin: '"><img src=x onerror=alert(1)>' })] };
  assert.equal((await put({ ...s, files: [bad] })).part, 'lines');
  assert.equal((await ask('settings', { method: 'PUT', body: { base: 'XXX' } })).status, 400);
  assert.equal((await ask('settings', { method: 'PUT', body: { base: 'EUR' }, origin: 'null' })).status, 403);
  assert.equal((await ask('search?q=' + encodeURIComponent('<script>'))).status, 400);
  assert.equal((await ask('search')).status, 400);
  assert.equal((await ask('close?s=../x&d=2024-01-01')).status, 400);
  assert.equal((await ask('close?s=HILL&d=yesterday')).status, 400);
  assert.deepEqual((await ask('portfolio')).state, s);
});
test('a page from elsewhere cannot make the server do anything, not even by asking', async () => {
  /* fetch() may not set this header itself, only the browser may */
  const from = (site) =>
    new Promise((r) =>
      http.get({ port, host: '127.0.0.1', path: '/api/settings', headers: { 'Sec-Fetch-Site': site } }, (a) => {
        a.resume();
        r(a.statusCode);
      }),
    );
  assert.equal(await from('cross-site'), 403);
  assert.equal(await from('same-origin'), 200);
  assert.equal(await from('none'), 200, 'typed into the address bar');
});
test('something too large is refused with an answer, not with a broken line', async () => {
  const r = await ask('portfolio', { method: 'PUT', body: ' '.repeat(14e6) });
  assert.equal(r.status, 413);
});
test('settings survive a restart, and a damaged portfolio gives the previous one', async () => {
  await ask('settings', { method: 'PUT', body: { base: 'EUR', name: 'Home', auto: null } });
  await stop();
  writeFileSync(path.join(data, 'portfolio.json'), '{"version":1,"fil');
  await start();
  assert.equal((await ask('settings')).settings.base, 'EUR');
  assert.equal((await ask('portfolio')).state.files.length, 1);
});

/* ---- the PIN ---- */
test('with a PIN other devices can neither read nor change, and the board itself still can', async () => {
  assert.equal((await ask('portfolio', { phone: true })).status, 200, 'open until a PIN is chosen');
  assert.equal((await ask('pin', { method: 'PUT', body: { pin: '123' } })).status, 400);
  const set = await ask('pin', { method: 'PUT', body: { pin: '4711-x' }, phone: true });
  assert.equal(set.pin, true);
  assert.match(set.setCookie, /HttpOnly/);
  assert.match(set.setCookie, /SameSite=Strict/);
  for (const [p, o] of [
    ['portfolio'],
    ['day'],
    ['prices?s=HILL'],
    ['search?q=hill'],
    ['events'],
    ['settings', { method: 'PUT', body: {} }],
    ['portfolio', { method: 'PUT', body: V1 }],
    ['pin', { method: 'PUT', body: { pin: null } }],
    ['reload', { method: 'POST' }],
    ['sessions/clear', { method: 'POST' }],
    ['everything', { method: 'DELETE', body: { confirm: true } }],
    ['whatever'],
  ]) {
    const r = await ask(p, { ...o, phone: true });
    assert.equal(r.status, 401, p);
    assert.equal(r.error, 'locked');
  }
  const s = await ask('settings', { phone: true });
  assert.equal(s.pin, true);
  assert.equal(s.open, false);
  assert.equal((await ask('portfolio')).status, 200, 'the machine itself');
  assert.equal((await ask('portfolio', { phone: true, cookie: set.cookie })).status, 200, 'the phone that chose it');
  const file = readFileSync(path.join(data, 'access.json'), 'utf8');
  /* the whole PIN: four digits alone turn up by chance among the hex of a hash */
  assert.ok(!file.includes('4711-x') && !file.includes(set.cookie.split('=')[1]));
  const ok = await ask('unlock', { method: 'POST', body: { pin: '4711-x' }, phone: true });
  assert.equal(ok.status, 200);
  assert.equal((await ask('portfolio', { phone: true, cookie: ok.cookie })).status, 200);
  assert.equal((await ask('portfolio', { phone: true, cookie: 'board_key=' + 'a'.repeat(43) })).status, 401);
});
test('a new PIN also ends what is already open', async () => {
  const { cookie } = await ask('unlock', { method: 'POST', body: { pin: '4711-x' }, phone: true }),
    r = await fetch(`http://127.0.0.1:${port}/api/events`, {
      headers: { 'X-Forwarded-For': '192.168.1.50', Cookie: cookie },
    });
  assert.equal(r.status, 200);
  const over = (async () => {
    for await (const _ of r.body);
    return 'over';
  })();
  assert.equal((await ask('pin', { method: 'PUT', body: { pin: '4711-x' } })).ok, true);
  assert.equal(await Promise.race([over, new Promise((r) => setTimeout(r, 2000, 'still open'))]), 'over');
  assert.equal((await ask('portfolio', { phone: true, cookie })).status, 401);
});
test('a locked device only learns that the board is there; the rest of the health answer leaks no portfolio data', async () => {
  const locked = await ask('health', { phone: true });
  assert.deepEqual([locked.status, locked.ok, locked.uptime, locked.lanUrl], [200, true, undefined, undefined]);
  const h = await ask('health');
  assert.equal(h.status, 200);
  assert.equal(h.ok, true);
  assert.equal(typeof h.uptime, 'number');
  assert.ok(typeof h.memMB === 'number' && h.memMB > 0);
  assert.ok(h.diskFreeMB === null || typeof h.diskFreeMB === 'number');
  assert.ok(h.piTempC === null || typeof h.piTempC === 'number');
  assert.ok(h.piThrottled === null || typeof h.piThrottled === 'boolean');
  assert.equal(h.lanOpenWithoutPin, false);
  assert.equal(typeof h.screens, 'number');
  assert.equal(typeof h.yahoo?.lastQuoteAt, 'number');
  assert.equal(typeof h.yahoo?.lastSparkAt, 'number');
  assert.equal(typeof h.yahoo?.rateLimitedUntil, 'number');
  assert.equal(typeof h.yahoo?.errors, 'number');
  assert.equal(typeof h.yahoo?.hasOvernight, 'boolean');
  assert.doesNotMatch(JSON.stringify(h), /Hilltop|US0000000011|4711|5600/);
});
test('reload requires auth and same-origin and broadcasts an SSE reload event', async () => {
  assert.equal((await ask('reload', { method: 'POST', phone: true })).status, 401);
  assert.equal((await ask('reload', { method: 'POST', origin: 'http://evil.example' })).status, 403);
  const c = new AbortController();
  const r = await fetch(`http://127.0.0.1:${port}/api/events?board`, { signal: c.signal });
  assert.equal(r.status, 200);
  const gotReload = (async () => {
    let text = '';
    for await (const b of r.body) {
      text += Buffer.from(b);
      if (text.includes('event: reload\ndata: 1\n\n')) return true;
    }
    return false;
  })();
  await new Promise((done) => setTimeout(done, 100));
  assert.ok((await ask('health')).screens >= 1);
  const res = await fetch(`http://127.0.0.1:${port}/api/reload`, {
    method: 'POST',
    headers: { Origin: `http://127.0.0.1:${port}` },
  });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(await Promise.race([gotReload, new Promise((done) => setTimeout(done, 2000, false))]), true);
  c.abort();
});
test('sessions/clear signs out other devices while keeping the caller signed in', async () => {
  assert.equal((await ask('sessions/clear', { method: 'POST', phone: true })).status, 401);
  assert.equal((await ask('sessions/clear', { method: 'POST', origin: 'http://evil.example' })).status, 403);
  const a = await ask('unlock', { method: 'POST', body: { pin: '4711-x' }, phone: true }),
    b = await ask('unlock', { method: 'POST', body: { pin: '4711-x' }, phone: true });
  assert.equal((await ask('portfolio', { phone: true, cookie: a.cookie })).status, 200);
  assert.equal((await ask('portfolio', { phone: true, cookie: b.cookie })).status, 200);
  const ev = await fetch(`http://127.0.0.1:${port}/api/events`, {
    headers: { 'X-Forwarded-For': '192.168.1.50', Cookie: b.cookie },
  });
  assert.equal(ev.status, 200);
  const over = (async () => {
    for await (const _ of ev.body);
    return 'over';
  })();
  const cleared = await ask('sessions/clear', { method: 'POST', phone: true, cookie: a.cookie });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.ok, true);
  assert.match(cleared.setCookie, /HttpOnly/);
  assert.match(cleared.setCookie, /SameSite=Strict/);
  assert.notEqual(cleared.cookie, a.cookie);
  assert.equal(await Promise.race([over, new Promise((done) => setTimeout(done, 2000, 'still open'))]), 'over');
  assert.equal((await ask('portfolio', { phone: true, cookie: b.cookie })).status, 401);
  assert.equal((await ask('portfolio', { phone: true, cookie: a.cookie })).status, 401);
  assert.equal((await ask('portfolio', { phone: true, cookie: cleared.cookie })).status, 200);
});
test('/config serves settings directly with 200 and /config/ redirects to /config preserving query parameters', async () => {
  const direct = await fetch(`http://127.0.0.1:${port}/config?board`);
  assert.equal(direct.status, 200);
  assert.match(direct.headers.get('content-type') || '', /text\/html/);
  const html = await direct.text();
  assert.match(html, /<html data-server/);
  assert.match(html, /class="config-page"/);
  const slash = await fetch(`http://127.0.0.1:${port}/config/?board`, { redirect: 'manual' });
  assert.equal(slash.status, 302);
  assert.equal(slash.headers.get('location'), '/config?board');
  const legacy = await fetch(`http://127.0.0.1:${port}/config.html`);
  assert.equal(legacy.status, 200);
});
test('non-private Host headers are refused', async () => {
  const sendHost = (host) =>
    new Promise((resolve) =>
      http.get({ port, host: '127.0.0.1', path: '/api/health', headers: { Host: host } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      }),
    );
  assert.equal(await sendHost('8.8.8.8:' + port), 403);
  assert.equal(await sendHost('evil.example:' + port), 403);
  assert.equal(await sendHost('raspberrypi:' + port), 200, 'the plain name of the machine works on a home network');
  assert.equal(await sendHost('127.0.0.1:' + port), 200);
  assert.equal(await sendHost('folioscape.local:' + port), 200);
});
test('guessing is slowed down', async () => {
  const guess = (pin) => ask('unlock', { method: 'POST', body: { pin }, phone: true });
  for (let i = 0; i < 4; i++) assert.equal((await guess('000' + i)).error, 'wrong');
  assert.equal((await guess('0009')).error, 'wait');
  const r = await guess('4711-x');
  assert.equal(r.status, 429, 'also the right one has to wait');
  assert.ok(r.seconds > 20 && r.seconds <= 30);
});
test('the pause doubles, and many guesses at once are taken one by one', async () => {
  const d = path.join(dir, 'access');
  mkdirSync(d);
  let now = 1e6;
  const a = await createAccess(d, { now: () => now }),
    r = { setHeader() {} };
  await a.set('secret', r);
  const all = await Promise.all(Array.from({ length: 12 }, (_, i) => a.unlock('guess' + i, r)));
  assert.ok(all.every((x) => x === false));
  assert.equal(a.wait(), 30);
  now += 30e3;
  assert.equal(await a.unlock('nope', r), false);
  assert.equal(a.wait(), 60);
  now += 60e3;
  assert.equal(await a.unlock('secret', r), true);
  assert.equal(a.wait(), 0);
});
test('a damaged access file locks others out instead of letting them in', async () => {
  const d = path.join(dir, 'broken');
  mkdirSync(d);
  writeFileSync(path.join(d, 'access.json'), '{');
  const a = await createAccess(d);
  assert.equal(a.allowed({ socket: { remoteAddress: '192.168.1.5' }, headers: { host: 'board:8787' } }), false);
  assert.equal(a.allowed({ socket: { remoteAddress: '127.0.0.1' }, headers: { host: 'localhost:8787' } }), true);
  assert.equal(a.allowed({ socket: { remoteAddress: '127.0.0.1' }, headers: { host: 'evil.example' } }), false);
  /* and a new PIN from the machine itself mends it, without a restart */
  let cookie;
  await a.set('4711-x', { setHeader: (_, c) => (cookie = c.split(';')[0]) });
  assert.equal(a.allowed({ socket: { remoteAddress: '192.168.1.5' }, headers: { host: 'board:8787', cookie } }), true);
  writeFileSync(path.join(d, 'access.json'), '{');
  const b = await createAccess(d);
  await b.set(null, {});
  assert.equal(b.allowed({ socket: { remoteAddress: '192.168.1.5' }, headers: { host: 'board:8787' } }), true);
});

test('delete everything leaves nothing', async () => {
  const salt = readFileSync(path.join(data, 'salt'), 'utf8');
  assert.equal((await ask('everything', { method: 'DELETE', body: {} })).status, 400);
  assert.equal((await ask('everything', { method: 'DELETE', body: { confirm: true } })).ok, true);
  assert.equal((await ask('portfolio')).state, null);
  const s = await ask('settings', { phone: true });
  assert.equal(s.pin, false);
  assert.equal(s.settings.base, null);
  for (const f of ['portfolio.json', 'portfolio.previous.json', 'settings.json', 'access.json'])
    assert.ok(!existsSync(path.join(data, f)), f);
  assert.notEqual(readFileSync(path.join(data, 'salt'), 'utf8'), salt);
});

/* ---- the parts by themselves ---- */
test('the fingerprint is HMAC-SHA-256, the same as Node’s', () => {
  for (const n of [0, 1, 55, 56, 63, 64, 65, 200]) {
    const b = new Uint8Array(n).fill(97);
    assert.equal(Buffer.from(sha256(b)).toString('hex'), createHash('sha256').update(b).digest('hex'), String(n));
  }
  const k = Buffer.from('00ff'.repeat(16), 'hex');
  assert.equal(
    Buffer.from(hmac(k, new TextEncoder().encode(OLD))).toString('hex'),
    createHmac('sha256', k).update(OLD).digest('hex'),
  );
  const a = newSalt(),
    b = newSalt();
  assert.equal(fingerprint(a, OLD), fingerprint(a, OLD));
  assert.notEqual(fingerprint(a, OLD), fingerprint(b, OLD));
  assert.equal(fingerprint(a, fingerprint(b, OLD)), fingerprint(b, OLD), 'never twice');
});
test('after a move to another machine the same account is still one account', () => {
  const old = keyState(V1, newSalt()).files,
    fresh = keyState(
      { ...V1, files: [{ ...V1.files[0], lines: [line(), line({ id: '2', date: '2024-05-06' })] }] },
      newSalt(),
    ).files[0],
    [f] = alignAccounts(old, fresh);
  assert.equal(f.lines[0].account, fresh.lines[0].account);
});
test('what may be searched for, and what comes back', () => {
  assert.equal(query('  Novo   Nordisk '), 'Novo Nordisk');
  assert.equal(query('a<b'), null);
  assert.equal(query('x'.repeat(41)), null);
  assert.equal(query('AT&T'), 'AT&T');
  assert.deepEqual(
    results({
      quotes: [
        { symbol: 'HILL', longname: 'Hill<b>top', exchDisp: 'NASDAQ', quoteType: 'EQUITY' },
        { symbol: 'HILL=F', quoteType: 'FUTURE' },
        { symbol: '<x>', quoteType: 'EQUITY' },
        null,
      ],
    }),
    [{ sym: 'HILL', name: 'Hillbtop', exchange: 'NASDAQ', type: 'share' }],
  );
  assert.deepEqual(results(null), []);
});
test('the close on a day, or the last one before it', () => {
  const at = (d) => Date.parse(d + 'T14:30Z') / 1000,
    a = {
      chart: {
        result: [
          {
            meta: { currency: 'GBp', gmtoffset: 0 },
            timestamp: [at('2024-03-01'), at('2024-03-04'), at('2024-03-05')],
            indicators: { quote: [{ close: [250, null, 260] }] },
          },
        ],
      },
    };
  assert.deepEqual(closeOn(a, '2024-03-04'), { price: 2.5, currency: 'GBP', date: '2024-03-01' });
  assert.equal(closeOn(a, '2024-02-01'), null);
  assert.equal(closeOn({}, '2024-02-01'), null);
});
test('the bucket lets a few through and then fills slowly', () => {
  let now = 0;
  const b = bucket(3, 60, () => now);
  assert.deepEqual([b(), b(), b(), b()], [true, true, true, false]);
  now = 1000;
  assert.equal(b(), true);
  assert.equal(b(), false);
});
test('two changes in a row keep the one before', async () => {
  const f = path.join(dir, 'x.json'),
    p = path.join(dir, 'x.old.json');
  await replaceJson(f, p, { a: 1 });
  await replaceJson(f, p, { a: 2 });
  assert.deepEqual(await readJson(f, p), { a: 2 });
  assert.deepEqual(await readJson(p), { a: 1 });
});
test('a save that fails leaves nothing behind', async () => {
  const d = path.join(dir, 'full');
  mkdirSync(path.join(d, 'x.json'), { recursive: true });
  /* a full card: the file can be made, but not written */
  const h = await fs.open(path.join(d, 'probe'), 'w'),
    proto = Object.getPrototypeOf(h),
    write = proto.writeFile;
  await h.close();
  proto.writeFile = async () => {
    throw Object.assign(new Error('full'), { code: 'ENOSPC' });
  };
  try {
    await assert.rejects(writeAtomic(path.join(d, 'y.json'), '1'), { code: 'ENOSPC' });
  } finally {
    proto.writeFile = write;
  }
  await assert.rejects(writeAtomic(path.join(d, 'x.json'), '1'), 'a folder is in the way');
  assert.deepEqual(readdirSync(d).sort(), ['probe', 'x.json']);
});
