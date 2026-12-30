// Run: node --test test/guest.test.mjs. Guest mode on the real server, seen from the machine itself and from another device, with and without a PIN
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { mkdtempSync, chmodSync, rmSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { trade } from './helpers.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url)),
  dir = mkdtempSync(path.join(tmpdir(), 'guest-test-')),
  data = path.join(dir, 'data'),
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
let port, server;
const free = () =>
  new Promise((r) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => r(p));
    });
  });
const api = (p, o) => fetch(`http://127.0.0.1:${port}/api/${p}`, o);
/* the clock: seven in the evening in Copenhagen, unless a test needs another */
async function start(now = '2026-12-28T18:00:00Z', speed = 1) {
  server = spawn(process.execPath, [ROOT + 'server.mjs'], {
    env: {
      ...process.env,
      PORT: port,
      HOST: '127.0.0.1',
      FOLIOSCAPE_DATA: data,
      FOLIOSCAPE_NOW: now,
      FOLIOSCAPE_SPEED: String(speed),
    },
    stdio: 'ignore',
  });
  for (let i = 0; i < 80; i++) {
    try {
      await api('settings');
      return;
    } catch {
      await wait(50);
    }
  }
  throw new Error('the server did not start');
}
const stop = () =>
  new Promise((r) => {
    server.once('exit', r);
    server.kill();
  });
/* phone: another device, which a forwarded address stands for here */
async function ask(p, { method = 'GET', body, phone = false, cookie, origin = `http://127.0.0.1:${port}` } = {}) {
  const r = await api(p, {
    method,
    headers: {
      ...(method === 'GET' ? {} : { Origin: origin, 'Content-Type': 'application/json' }),
      ...(phone ? { 'X-Forwarded-For': '192.168.1.50' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body && JSON.stringify(body),
  });
  return {
    status: r.status,
    cookie: r.headers.get('set-cookie')?.split(';')[0],
    ...(await r.json().catch(() => ({}))),
  };
}
const switchTo = (on, o) =>
  ask('guest', {
    method: 'PUT',
    body: { on, ...(o?.indefinite !== undefined ? { indefinite: o.indefinite } : {}) },
    ...o,
  });
/** collects the events of a kind until the function it gives back is called */
function listen(name, o = {}) {
  const c = new AbortController(),
    got = [];
  (async () => {
    try {
      let text = '';
      for await (const b of (
        await api('events', {
          signal: c.signal,
          headers: o.phone ? { 'X-Forwarded-For': '192.168.1.50', ...(o.cookie ? { Cookie: o.cookie } : {}) } : {},
        })
      ).body) {
        text += Buffer.from(b);
        for (const m of text.matchAll(new RegExp(`event: ${name}\\ndata: (.*)\\n\\n`, 'g'))) got.push(JSON.parse(m[1]));
        text = text.slice(text.lastIndexOf('\n\n') + 2);
      }
    } catch {}
  })();
  return { got, stop: () => c.abort() };
}
before(async () => {
  port = await free();
  await start();
  const t = {
    version: 1,
    files: [],
    manual: [trade({ isin: 'NAME:bakery', sym: null, name: 'Bakery', quantity: 1234, price: 98765 })],
    mappings: {},
    corrections: {},
    earnings: {},
    symbols: [],
  };
  assert.equal((await ask('settings', { method: 'PUT', body: { timeZone: 'Europe/Copenhagen' } })).ok, true);
  assert.equal((await ask('portfolio', { method: 'PUT', body: t })).ok, true);
});
after(async () => {
  await stop();
  rmSync(dir, { recursive: true, force: true });
});

test('off to begin with, and the state comes along with the portfolio', async () =>
  assert.deepEqual((await ask('portfolio')).guest, { on: false, until: null, indefinite: false }));
test('one tap on the phone, and every screen hears it at once', async () => {
  const wall = listen('guest');
  await wait(200);
  assert.deepEqual(
    wall.got,
    [{ on: false, until: null, indefinite: false }],
    'a screen hears the state when it connects',
  );
  const r = await switchTo(true, { phone: true });
  assert.equal(r.on, true);
  assert.equal(new Date(r.until).toISOString(), '2026-12-29T02:00:00.000Z', 'three o’clock in Copenhagen');
  await wait(200);
  assert.equal(wall.got.at(-1).on, true);
  assert.equal((await ask('portfolio')).guest.on, true);
  wall.stop();
});
test('a restart in the evening does not bring the amounts back', async () => {
  await stop();
  await start('2026-12-28T20:00:00Z');
  assert.equal((await ask('portfolio')).guest.on, true);
});
test('it is checked like everything else', async () => {
  assert.equal((await switchTo(false, { origin: 'http://elsewhere.example' })).status, 403);
  assert.equal((await switchTo('no')).status, 400);
  assert.equal((await ask('guest', { method: 'PUT', body: {} })).status, 400);
  assert.equal((await ask('portfolio')).guest.on, true);
});
test('with a PIN a device without it gets no amounts, in guest mode or not, and cannot switch it', async () => {
  const { cookie } = await ask('pin', { method: 'PUT', body: { pin: '4711-x' }, phone: true });
  for (const on of [true, false]) {
    await switchTo(on);
    for (const [p, o] of [
      ['portfolio'],
      ['day'],
      ['events'],
      ['prices?s=HILL'],
      ['guest', { method: 'PUT', body: { on: !on } }],
    ]) {
      const r = await ask(p, { ...o, phone: true });
      assert.equal(r.status, 401, p);
      assert.deepEqual(
        Object.keys(r).filter((k) => r[k] !== undefined),
        ['status', 'error'],
        p,
      );
    }
    const open = JSON.stringify(await ask('settings', { phone: true }));
    assert.doesNotMatch(open, /Bakery|98765|1234|guest/);
    assert.equal((await ask('portfolio')).guest.on, on, 'the machine itself');
    assert.equal((await ask('portfolio', { phone: true, cookie })).guest.on, on, 'the phone with the PIN');
  }
  const phone = listen('guest', { phone: true, cookie });
  await wait(200);
  await switchTo(true, { phone: true, cookie });
  await wait(200);
  assert.equal(phone.got.at(-1).on, true);
  phone.stop();
  assert.equal((await ask('pin', { method: 'PUT', body: { pin: null } })).ok, true);
});
test('it ends by itself at three o’clock, and the screens are told', async () => {
  await stop();
  await start('2026-12-29T01:00:00Z', 1200);
  const wall = listen('guest');
  await wait(300);
  assert.equal(wall.got.at(-1).on, true, 'two o’clock at night');
  for (let i = 0; i < 120 && wall.got.at(-1).on; i++) await wait(100);
  assert.deepEqual(wall.got.at(-1), { on: false, until: null, indefinite: false });
  assert.deepEqual((await ask('portfolio')).guest, { on: false, until: null, indefinite: false });
  assert.ok(!existsSync(path.join(data, 'guest.json')));
  wall.stop();
});
test('the server was off at three o’clock: it is over when it comes back', async () => {
  await stop();
  await start('2026-12-29T01:00:00Z');
  await switchTo(true);
  await stop();
  await start('2026-12-29T08:00:00Z');
  assert.equal((await ask('portfolio')).guest.on, false);
});
test('indefinite guest mode survives three o’clock and restarts until switched off', async () => {
  const r = await switchTo(true, { indefinite: true });
  assert.deepEqual({ on: r.on, until: r.until, indefinite: r.indefinite }, { on: true, until: null, indefinite: true });
  assert.deepEqual(JSON.parse(readFileSync(path.join(data, 'guest.json'), 'utf8')), { indefinite: true });
  await stop();
  await start('2026-12-29T08:00:00Z');
  assert.deepEqual((await ask('portfolio')).guest, { on: true, until: null, indefinite: true });
  const off = await switchTo(false);
  assert.deepEqual(
    { on: off.on, until: off.until, indefinite: off.indefinite },
    { on: false, until: null, indefinite: false },
  );
  assert.ok(!existsSync(path.join(data, 'guest.json')));
});
test('a card that cannot be written to does not leave the amounts on the wall', async () => {
  await switchTo(false);
  const wall = listen('guest');
  await wait(200);
  chmodSync(data, 0o500);
  try {
    const r = await switchTo(true);
    assert.equal(r.on, true);
    await wait(200);
    assert.equal(wall.got.at(-1).on, true);
  } finally {
    chmodSync(data, 0o700);
    wall.stop();
  }
});
test('a damaged file is off, and starting over clears it', async () => {
  await switchTo(true);
  assert.ok(readFileSync(path.join(data, 'guest.json'), 'utf8').includes('until'));
  assert.equal((await ask('everything', { method: 'DELETE', body: { confirm: true } })).ok, true);
  assert.ok(!existsSync(path.join(data, 'guest.json')));
  await stop();
  writeFileSync(path.join(data, 'guest.json'), '{"until":"never"');
  await start();
  assert.equal((await ask('portfolio')).guest.on, false);
});
