// Run: node --test test/home-assistant.test.mjs. What Home Assistant builds on: screens, keys, the summary, and being found on the network
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createScreens, screenId } from '../tools/screens.mjs';
import { questions, announcement, announce, TYPE } from '../tools/mdns.mjs';
import { reader, follower, findDisplay, unlocker } from '../tools/screen-helper.mjs';
import { weatherOf, marketAt } from '../tools/home.mjs';
import { createAccess } from '../tools/access.mjs';
import { trade } from './helpers.mjs';
import { sheetAt } from '../js/screen-power.js';
import { addressOf } from '../tools/home-assistant-app.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url)),
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
  read = async (f) => fs.readFile(path.join(ROOT, f), 'utf8');

/* ---- the screens ---- */
test('a screen has a name from its address, and is switched alone or with all the others', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'screens-')),
    file = path.join(dir, 'screens.json'),
    told = [];
  try {
    const s = await createScreens({ file, tell: (l, o) => told.push([l, o]) });
    const gone = s.attach('kitchen', { name: 'Køkken' });
    s.attach('wall', {});
    assert.equal(s.state().connected, 2);
    assert.deepEqual(
      s.state().screens.map((x) => [x.id, x.name, x.on, x.connected]),
      [['koekken', 'Køkken', true, true]],
    );
    told.length = 0;
    await s.set({ id: 'koekken', on: false });
    assert.deepEqual(
      told.map(([l, o]) => [l, o.id, o.on]),
      [['kitchen', 'koekken', false]],
      'only the one that was meant hears it',
    );
    told.length = 0;
    await s.set({ on: false, brightness: 40 });
    assert.deepEqual(
      told.map(([l, o]) => [l, o.on, o.brightness]),
      [
        ['kitchen', false, 40],
        ['wall', false, 40],
      ],
    );
    assert.equal(s.state().on, false);
    gone();
    assert.equal(s.state().screens[0].connected, false);
    /* a restart in the night must not light up the room */
    const again = await createScreens({ file });
    assert.equal(again.state().on, false);
    assert.equal(again.state().screens[0].brightness, 40);
    assert.equal(await again.set({ id: 'nobody', on: true }), false);
    assert.equal(await again.remove('koekken'), true);
    assert.deepEqual(again.state().screens, []);
  } finally {
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 30 });
  }
});
test('the page leaves to the helper what the helper can do', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'screens-')),
    told = [];
  try {
    const s = await createScreens({ file: path.join(dir, 's.json'), tell: (l, o) => told.push([l, o]) });
    s.attach('page', { name: 'Wall' });
    const gone = s.attach('helper', { name: 'Wall', helper: true, can: ['power', 'brightness', 'rubbish'] });
    assert.deepEqual(told.findLast(([l]) => l === 'page')[1].by, { power: true, brightness: true });
    assert.equal(s.state().connected, 1, 'a helper is not a screen');
    gone();
    assert.deepEqual(told.findLast(([l]) => l === 'page')[1].by, { power: false, brightness: false });
  } finally {
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 30 });
  }
});
test('names become ids, and the darkness follows the brightness', () => {
  assert.equal(screenId('Stuen 1'), 'stuen-1');
  assert.equal(screenId('  Living  Room! '), 'living-room');
  assert.equal(screenId('æ/ø/å'), 'ae-oe-aa');
  assert.equal(screenId('<>'), '');
  for (const name of ['リビング', 'Телевизор', '📺']) assert.match(screenId(name), /^s-[0-9a-f]{8}$/);
  assert.notEqual(screenId('リビング 2'), screenId('キッチン 2'));
  assert.equal(screenId(screenId('リビング 2')), screenId('リビング 2'), 'an id stays itself');
  assert.equal(sheetAt({ on: false }), 1);
  assert.equal(sheetAt({ on: true, brightness: 100 }), 0);
  assert.ok(sheetAt({ on: true, brightness: 0 }) < 0.9, 'never so dark that it looks switched off');
  assert.equal(sheetAt({ on: true, brightness: 20, by: { brightness: true } }), 0);
});

test('only our own page adds a screen, and a full list makes room', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'screens-'));
  try {
    let now = 1;
    const s = await createScreens({ file: path.join(dir, 's.json'), now: () => now++ });
    s.attach('stranger', { name: 'Junk', mayName: false });
    assert.deepEqual(s.state().screens, []);
    s.attach('wall', { name: 'Wall' });
    for (let i = 0; i < 30; i++) s.attach(i, { name: 'TV ' + i })();
    assert.equal(s.state().screens.length, 24);
    assert.ok(s.has('wall'), 'one that is open is never pushed out');
    assert.ok(s.has('tv-29') && !s.has('tv-0'));
    await wait(30);
  } finally {
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 30 });
  }
});

/* ---- the helper beside the browser ---- */
test('the helper makes a wrong PIN only once, and waits when it is told to', async () => {
  let asked = 0,
    now = 0,
    answer = { status: 403, error: 'wrong' };
  const get = async () => (asked++, { status: answer.status, json: async () => answer }),
    of = () => unlocker({ base: 'http://x', pin: '1234', client: 'helper Wall', get, now: () => now });
  let ask = of();
  for (let i = 0; i < 5; i++) await assert.rejects(ask(), /wrong/);
  assert.equal(asked, 1);
  /* somebody else has guessed too often */
  ask = of();
  answer = { status: 429, error: 'wait', seconds: 30 };
  for (let i = 0; i < 5; i++) await assert.rejects(ask(), /Waiting/);
  assert.equal(asked, 2);
  now = 31e3;
  answer = { status: 429, error: 'wait', seconds: 60, tried: true };
  await assert.rejects(ask(), /wrong/);
  now = 1e9;
  await assert.rejects(ask(), /wrong/);
  assert.equal(asked, 3);
  answer = { status: 200, key: 'abc' };
  assert.equal(await of()(), 'abc');
});
test('a display that is slow to wake gets its brightness a moment later', async () => {
  let asleep = true;
  const did = [],
    follow = follower(
      {
        brightness: async (n) => {
          did.push(n);
          if (asleep) throw new Error('no answer');
        },
      },
      { wait: 1, again: 20 },
    );
  follow({ on: true, brightness: 40 });
  await wait(10);
  asleep = false;
  await wait(60);
  assert.deepEqual(did, [40, 40]);
  follow({ on: true, brightness: 40 });
  await wait(10);
  assert.deepEqual(did, [40, 40]);
});
test('the helper reads the stream however it is cut, and only acts on changes', async () => {
  const got = [],
    feed = reader((n, d) => got.push([n, d]));
  for (const c of 'retry: 5000\n\nevent: screen\ndata: {"on":false}\n\nevent: ping\ndata: 1\n\n') feed(c);
  assert.deepEqual(got, [
    ['screen', '{"on":false}'],
    ['ping', '1'],
  ]);
  const did = [],
    follow = follower(
      { power: async (on) => did.push(on ? 'on' : 'off'), brightness: async (n) => did.push(n) },
      { wait: 20 },
    );
  follow({ on: true, brightness: 60 });
  follow({ on: true, brightness: 60 });
  follow({ on: false, brightness: 60 });
  follow({ on: true, brightness: 60 }); /* changed their mind before the picture had faded */
  await wait(50);
  assert.deepEqual(did, ['on', 60]);
  follow({ on: false, brightness: 60 });
  await wait(50);
  follow({ on: true, brightness: 80 });
  await wait(10);
  assert.deepEqual(did, ['on', 60, 'off', 'on', 80]);
});
test('the helper finds out how the display is switched', async () => {
  const calls = [],
    pi = async (c, a) => {
      calls.push([c, ...a].join(' '));
      if (c === 'wlopm') return { stdout: '' };
      throw Object.assign(new Error('not here'), { code: 'ENOENT' });
    },
    d = await findDisplay({}, pi);
  assert.equal(d.how, 'wlopm');
  assert.equal(d.brightness, null);
  await d.power(false);
  assert.equal(calls.at(-1), 'wlopm --off *');
  const own = await findDisplay(
    { FOLIOSCAPE_ON: 'tv on', FOLIOSCAPE_OFF: 'tv off', FOLIOSCAPE_BRIGHTNESS: 'tv b {}' },
    pi,
  );
  await own.power(true).catch(() => {});
  assert.equal(calls.at(-1), 'sh -c tv on');
  await own.brightness(33.3).catch(() => {});
  assert.equal(calls.at(-1), 'sh -c tv b 33');
});

/* ---- found on the network ---- */
test('the announcement waits for a network that comes later', async () => {
  let made = 0;
  const sent = [],
    create = () => {
      const late = made++ > 0;
      return {
        on() {},
        unref() {},
        close() {},
        setMulticastTTL() {},
        bind: (p, ready) => setTimeout(ready, 1),
        addMembership() {
          if (!late) throw new Error('ENETUNREACH');
        },
        send: (b, p, g, done) => (sent.push(b), done()),
      };
    },
    stop = announce(() => ({ name: 'F', host: 'f', port: 1, ips: ['192.168.1.9'], txt: {} }), { create, retry: 20 });
  await wait(80);
  assert.equal(made, 2);
  assert.ok(sent.length);
  await stop();
});
test('a question about Folioscape is recognised, and the answer can be read', () => {
  const ask = (name, type) =>
    Buffer.concat([
      Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]),
      ...name.split('.').map((p) => Buffer.concat([Buffer.from([p.length]), Buffer.from(p)])),
      Buffer.from([0, 0, type, 0, 1]),
    ]);
  assert.deepEqual(questions(ask('_folioscape._tcp.local', 12)), [{ name: TYPE, type: 12 }]);
  assert.deepEqual(questions(Buffer.from([1, 2, 3])), []);
  assert.deepEqual(
    questions(Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0xc0, 12])),
    [],
    'a name that points at itself',
  );
  const a = announcement({
    name: 'Folioscape ab12',
    host: 'folioscape-ab12',
    port: 8787,
    ips: ['192.168.1.10'],
    txt: { id: 'ab12' },
  });
  assert.equal(a.readUInt16BE(2), 0x8400);
  assert.equal(a.readUInt16BE(6), 1);
  assert.equal(a.readUInt16BE(10), 3);
  assert.ok(a.includes(Buffer.from([0x22, 0x53])), 'the port');
  assert.ok(a.includes(Buffer.from([192, 168, 1, 10])));
  assert.ok(a.includes(Buffer.from('id=ab12')));
  assert.deepEqual(questions(a), [], 'an answer is not a question');
});

/* ---- the words ---- */
test('the weather follows the board’s fixed scale', () => {
  assert.deepEqual([-7, -3.5, -2, -1, 0, 1, 3, 5].map(weatherOf), [
    'waterspout',
    'thunder',
    'rain',
    'grey',
    'mist',
    'bright',
    'green',
    'bloom',
  ]);
});
test('the market’s day in New York', () => {
  const at = (s) => marketAt(Date.parse(s));
  assert.equal(at('2027-01-20T15:00Z').state, 'open');
  assert.equal(at('2027-01-20T13:00Z').state, 'pre');
  assert.equal(at('2027-01-20T22:00Z').state, 'after');
  assert.equal(at('2027-01-20T06:00Z').state, 'overnight');
  assert.equal(at('2027-01-23T15:00Z').state, 'closed');
  assert.equal(new Date(at('2027-01-23T15:00Z').opens).toISOString(), '2027-01-25T14:30:00.000Z');
  assert.equal(new Date(at('2027-01-20T15:00Z').closes).toISOString(), '2027-01-20T21:00:00.000Z');
});

/* ---- keys and passes ---- */
test('a program has its own key, a pass works once, and clearing shuts everybody out', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'keys-'));
  try {
    let now = 1e12;
    const a = await createAccess(dir, { now: () => now, appKey: 'k'.repeat(43) }),
      r = { setHeader: (n, v) => ((r.cookie = v.split(';')[0]), (r.path = /Path=([^;]+)/.exec(v)[1])) },
      as = (headers) => ({
        headers: { host: '192.168.1.9:8787', ...headers },
        socket: { remoteAddress: '192.168.1.5' },
      });
    assert.equal(a.pass('screen:tv'), null, 'no PIN, no pass');
    await a.set('4711', r);
    const key = await a.unlock('4711', r, 'home-assistant');
    assert.match(key, /^[\w-]{43}$/);
    assert.ok(a.allowed(as({ authorization: 'Bearer ' + key })));
    assert.ok(a.byKey(as({ authorization: 'Bearer ' + key })));
    assert.ok(!a.allowed(as({ authorization: 'Bearer ' + 'x'.repeat(43) })));
    assert.ok(a.allowed(as({ authorization: 'Bearer ' + 'k'.repeat(43) })), 'the app that started the server');
    /* forty phones later the key still works, and a new key replaces the old one */
    for (let i = 0; i < 40; i++) await a.unlock('4711', r);
    assert.ok(a.allowed(as({ authorization: 'Bearer ' + key })));
    await a.unlock('4711', r, 'home-assistant');
    assert.ok(!a.allowed(as({ authorization: 'Bearer ' + key })));
    const p = a.pass('screen:tv');
    assert.equal(await a.redeem(p, r), true);
    assert.ok(a.allowed(as({ cookie: r.cookie })));
    assert.equal(await a.redeem(p, r), false, 'only once');
    /* two televisions with the same screen do not shut each other out, and thirty of them do not shut a program out */
    await a.redeem(a.pass('screen:tv:one'), r);
    const one = r.cookie,
      program = await a.unlock('4711', r, 'home-assistant');
    await a.redeem(a.pass('screen:tv:two'), r);
    assert.ok(a.allowed(as({ cookie: one })));
    for (let i = 0; i < 40; i++) await a.redeem(a.pass('screen:more:' + i), r);
    assert.ok(a.allowed(as({ authorization: 'Bearer ' + program })));
    const late = a.pass('screen:tv');
    now += 6 * 6e4;
    assert.equal(await a.redeem(late, r), false, 'too old');
    /* inside Home Assistant the other apps share the address, and must not be sent the cookie */
    assert.equal(r.path, '/');
    r.req = { fromHomeAssistant: true, headers: { 'x-ingress-path': '/api/hassio_ingress/a_B-1' } };
    await a.unlock('4711', r);
    assert.equal(r.path, '/api/hassio_ingress/a_B-1/');
    const tv = r.cookie;
    await a.clear(r);
    assert.ok(!a.allowed(as({ cookie: tv })));
  } finally {
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 30 });
  }
});

/* ---- the real server against an invented Yahoo ---- */
let child, base, dir, port;
const call = async (p, { method = 'GET', body, headers = {} } = {}) => {
  const r = await fetch(base + p, {
    method,
    redirect: 'manual',
    headers: { ...(method === 'GET' ? {} : { Origin: base, 'Content-Type': 'application/json' }), ...headers },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, headers: r.headers, body: await r.json().catch(() => null) };
};
before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'home-'));
  port = await new Promise((r) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => r(p));
    });
  });
  base = `http://127.0.0.1:${port}`;
  const fake = path.join(dir, 'fake.json');
  await fs.writeFile(
    fake,
    JSON.stringify({
      syms: { AAA: { close: 100, price: 106 }, BBB: { close: 50, price: 49 }, CCC: { close: 10, price: 12 } },
    }),
  );
  await fs.writeFile(fake + '.log', '');
  child = spawn(process.execPath, ['--import', path.join(ROOT, 'test/fake-yahoo.mjs'), path.join(ROOT, 'server.mjs')], {
    env: {
      ...process.env,
      FAKE: fake,
      FAKE_NOW: '2027-01-20T17:00:00Z',
      FAKE_SPEED: '20',
      PORT: port,
      HOST: '127.0.0.1',
      FOLIOSCAPE_DATA: path.join(dir, 'data'),
      FOLIOSCAPE_NOW: '',
      FOLIOSCAPE_INGRESS_FROM: '127.0.0.1',
    },
    stdio: 'ignore',
  });
  for (let i = 0; i < 100; i++) {
    if (
      await fetch(base + '/api/health').then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await wait(50);
  }
  const bought = (sym, quantity) =>
    trade({ isin: 'SYM:' + sym, sym, name: sym + ' Inc', quantity, price: 90, date: '2026-06-01' });
  const saved = await call('/api/portfolio', {
    method: 'PUT',
    body: {
      version: 1,
      files: [],
      manual: [bought('AAA', 10), bought('BBB', 20), bought('CCC', 5)],
      corrections: {},
      earnings: {},
      hidden: {},
      labels: {},
      symbols: ['AAA', 'BBB', 'CCC', 'USDDKK=X'],
      sold: [],
    },
  });
  assert.equal(saved.status, 200);
  for (let i = 0; i < 100; i++) {
    const h = (await call('/api/home')).body;
    if (h.ready && h.live && h.stocks.every((s) => s.live)) break;
    await wait(50);
  }
});
after(async () => {
  child.kill();
  await new Promise((r) => child.once('exit', r));
  await fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 30 });
});
test('the day in one answer, and amounts only when they are asked for', async () => {
  const h = (await call('/api/home')).body,
    full = (await call('/api/home?amounts=1')).body;
  /* 10 × 100 + 20 × 50 + 5 × 10 = 2050 became 1060 + 980 + 60 = 2100 */
  assert.equal(h.day.pct, 2.44);
  assert.equal(h.day.weather, 'bright');
  assert.equal(h.market.state, 'open');
  assert.match(h.id, /^[0-9a-f]{16}$/);
  assert.equal(h.version, JSON.parse(await read('package.json')).version);
  assert.deepEqual(h.stocks.map((s) => [s.symbol, s.pct, s.visiting]).sort(), [
    ['AAA', 6, true],
    ['BBB', -2, false],
    ['CCC', 20, true],
  ]);
  assert.ok(
    !/"(value|change|gain|cost|quantity|target|left|return)"/.test(JSON.stringify(h)),
    'no amounts unless asked',
  );
  assert.equal(full.total.value, 2100);
  assert.equal(full.day.change, 50);
});
test('a hidden stock is not in the answer, and a name of its own is', async () => {
  const p = (await call('/api/portfolio')).body.state,
    h0 = (await call('/api/home')).body,
    of = (s) => h0.stocks.find((x) => x.symbol === s).id;
  await call('/api/portfolio', {
    method: 'PUT',
    body: { ...p, hidden: { [of('CCC')]: true }, labels: { [of('AAA')]: 'Alpha' } },
  });
  const h = (await call('/api/home')).body;
  assert.deepEqual(h.stocks.map((s) => s.name).sort(), ['Alpha', 'BBB']);
  assert.equal(h.day.pct, 2.44, 'it still counts');
});
test('one setting is changed without touching the others', async () => {
  const r = await call('/api/settings', { method: 'PATCH', body: { antics: false, dim: { strength: 0.3 } } });
  assert.equal(r.status, 200);
  const s = (await call('/api/settings')).body.settings;
  assert.equal(s.antics, false);
  assert.equal(s.visitors, true);
  assert.deepEqual(s.dim, { start: 23, end: 6.5, strength: 0.3 });
  assert.equal((await call('/api/settings', { method: 'PATCH', body: { antics: 'maybe' } })).status, 400);
  assert.equal((await call('/api/settings', { method: 'PATCH', body: {} })).status, 400);
});
test('a board hears when it is switched off, and guest mode can last an hour', async () => {
  const stop = new AbortController(),
    got = [];
  /* a page elsewhere can open the address, but not add a screen */
  const junk = new AbortController();
  await fetch(base + '/api/events?board&screen=Junk&page=x', { signal: junk.signal });
  await wait(30);
  assert.deepEqual((await call('/api/home')).body.screens.screens, []);
  junk.abort();
  const page = /data-server="([^"]+)"/.exec(await (await fetch(base + '/')).text())[1];
  const r = await fetch(base + '/api/events?board&screen=Kitchen&page=' + page, { signal: stop.signal }),
    feed = reader((n, d) => got.push([n, d]));
  (async () => {
    for await (const b of r.body) feed(Buffer.from(b).toString());
  })().catch(() => {});
  await wait(60);
  assert.equal((await call('/api/home')).body.screens.screens[0].connected, true);
  const off = await call('/api/screens', { method: 'PUT', body: { id: 'kitchen', on: false } });
  assert.equal(off.body.screens[0].on, false);
  await call('/api/idea', { method: 'POST' });
  await wait(60);
  assert.equal(JSON.parse(got.filter(([n]) => n === 'screen').at(-1)[1]).on, false);
  assert.ok(got.some(([n]) => n === 'idea'));
  assert.equal((await call('/api/screens', { method: 'PUT', body: { id: 'cellar', on: false } })).status, 404);
  assert.equal((await call('/api/screens', { method: 'PUT', body: { brightness: 2 } })).status, 400);
  const g = (await call('/api/guest', { method: 'PUT', body: { on: true, minutes: 60 } })).body;
  assert.ok(Math.abs(g.until - Date.parse('2027-01-20T18:00Z')) < 20 * 6e4);
  assert.equal((await call('/api/guest', { method: 'PUT', body: { on: true, minutes: -1 } })).status, 400);
  await call('/api/guest', { method: 'PUT', body: { on: false } });
  stop.abort();
  await wait(60);
  assert.equal((await call('/api/home')).body.screens.screens[0].connected, false);
  assert.deepEqual((await call('/api/screens', { method: 'DELETE', body: { id: 'kitchen' } })).body.screens, []);
});
test('with a PIN a program gets a key, a screen gets in with a pass, and other pages get nowhere', async () => {
  const phone = { 'X-Forwarded-For': '192.168.1.50' };
  await call('/api/pin', { method: 'PUT', body: { pin: '4711-x' } });
  assert.equal((await call('/api/home', { headers: phone })).status, 401);
  const locked = (await call('/api/health', { headers: phone })).body;
  assert.deepEqual(Object.keys(locked).sort(), ['id', 'ok', 'version']);
  const { key } = (
      await call('/api/unlock', { method: 'POST', body: { pin: '4711-x', client: 'Home Assistant' }, headers: phone })
    ).body,
    mine = { ...phone, Authorization: 'Bearer ' + key };
  assert.equal((await call('/api/home', { headers: mine })).status, 200);
  /* the key is enough by itself; without it the address of the page still has to be right */
  assert.equal(
    (
      await call('/api/screens', {
        method: 'PUT',
        body: { on: true },
        headers: { ...mine, Origin: 'http://evil.example' },
      })
    ).status,
    200,
  );
  assert.equal(
    (await call('/api/screens', { method: 'PUT', body: { on: true }, headers: { Origin: 'http://evil.example' } }))
      .status,
    403,
  );
  const { pass } = (await call('/api/screens/pass', { method: 'POST', body: { name: 'TV' }, headers: mine })).body;
  const r = await call('/?tv&screen=TV&pass=' + pass, { headers: phone });
  assert.equal(r.status, 302);
  assert.ok(!r.headers.get('location').includes('pass'));
  assert.match(r.headers.get('location'), /^\.\/\?tv=&screen=TV$/);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('/api/portfolio', { headers: { ...phone, Cookie: cookie } })).status, 200);
  const again = await call('/?tv&pass=' + pass, { headers: phone });
  assert.equal(again.headers.get('set-cookie'), null);
  await call('/api/pin', { method: 'PUT', body: { pin: null } });
});
test('inside Home Assistant the address is Home Assistant’s own, but only from there', async () => {
  const ask = (headers) =>
    new Promise((ok) =>
      http.get({ host: '127.0.0.1', port, path: '/api/settings', headers }, (r) => {
        r.resume();
        ok(r.statusCode);
      }),
    );
  assert.equal(await ask({ Host: 'home.example.com' }), 403);
  assert.equal(await ask({ Host: 'home.example.com', 'X-Forwarded-Prefix': '/api/hassio_ingress/abc' }), 200);
  assert.equal(await ask({ Host: 'home.example.com', 'X-Ingress-Path': '/x', 'Sec-Fetch-Site': 'cross-site' }), 403);
});

/* ---- as an app on the computer Home Assistant runs on ---- */
test('the app finds the address the house knows it by', () => {
  const net = {
    interfaces: [
      { primary: false, ipv4: { address: ['10.0.0.5/24'] } },
      { primary: true, ipv4: { address: ['192.168.1.10/24'] } },
    ],
  };
  assert.equal(addressOf({ self: { network: { '8787/tcp': 8787 } }, net }), 'http://192.168.1.10:8787');
  assert.equal(addressOf({ self: { network: { '8787/tcp': 9000 } }, net }), 'http://192.168.1.10:9000');
  assert.equal(addressOf({ self: { network: { '8787/tcp': null } }, net }), '', 'the port is closed');
  assert.equal(
    addressOf({ self: null, net: null, info: { hostname: 'homeassistant' } }),
    'http://homeassistant.local:8787',
  );
  assert.equal(addressOf({}), '');
});
test('the app starts the server and tells Home Assistant where it is, with a key that works', async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'app-')),
    asked = [];
  const supervisor = http.createServer(async (q, r) => {
    let text = '';
    for await (const b of q) text += b;
    asked.push([q.method, q.url, q.headers.authorization, text && JSON.parse(text)]);
    const data = {
      '/addons/self/info': { hostname: 'a1-folioscape', network: { '8787/tcp': 8787 } },
      '/network/info': { interfaces: [{ primary: true, ipv4: { address: ['192.168.1.10/24'] } }] },
    }[q.url];
    r.end(JSON.stringify({ result: 'ok', data: data || {} }));
  });
  await new Promise((r) => supervisor.listen(0, '127.0.0.1', r));
  const own = await new Promise((r) => {
      const s = net.createServer().listen(0, '127.0.0.1', () => {
        const p = s.address().port;
        s.close(() => r(p));
      });
    }),
    app = spawn(process.execPath, [path.join(ROOT, 'tools/home-assistant-app.mjs')], {
      env: {
        ...process.env,
        PORT: own,
        HOST: '127.0.0.1',
        FOLIOSCAPE_DATA: home,
        FOLIOSCAPE_SUPERVISOR: 'http://127.0.0.1:' + supervisor.address().port,
        SUPERVISOR_TOKEN: 'invented',
      },
      stdio: 'ignore',
    });
  try {
    for (let i = 0; i < 100 && !asked.some((a) => a[1] === '/discovery'); i++) await wait(50);
    const [, , token, told] = asked.find((a) => a[1] === '/discovery');
    assert.equal(token, 'Bearer invented');
    assert.equal(told.service, 'folioscape');
    assert.equal(told.config.host, 'a1-folioscape');
    assert.equal(told.config.port, own);
    const there = `http://127.0.0.1:${own}`,
      from = { 'X-Forwarded-For': '172.30.32.1' };
    await fetch(there + '/api/pin', {
      method: 'PUT',
      headers: { Origin: there, 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '4711-x' }),
    });
    assert.equal((await fetch(there + '/api/home', { headers: from })).status, 401);
    const r = await fetch(there + '/api/home', {
      headers: { ...from, Authorization: 'Bearer ' + told.config.key },
    });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).address, 'http://192.168.1.10:8787');
    assert.equal((await fs.stat(path.join(home, 'app.key'))).mode & 0o77, 0, 'nobody else may read the key');
  } finally {
    app.kill();
    await new Promise((r) => app.once('exit', r));
    supervisor.close();
    await fs.rm(home, { recursive: true, force: true });
  }
});
test('the versions agree, and both languages say the same things', async () => {
  const version = JSON.parse(await read('package.json')).version,
    there = 'custom_components/folioscape/';
  assert.equal(JSON.parse(await read(there + 'manifest.json')).version, version);
  assert.match(await read('home-assistant/folioscape/config.yaml'), new RegExp(`^version: "${version}"$`, 'm'));
  assert.ok((await read('home-assistant/folioscape/CHANGELOG.md')).includes('## ' + version));
  const keys = (o, p = '') =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, p + k + '.') : [p + k])),
    [en, da] = await Promise.all(
      ['en', 'da'].map(async (l) => JSON.parse(await read(`${there}translations/${l}.json`))),
    );
  assert.deepEqual(keys(da), keys(en));
  /* every entity has an icon or a device class of its own, and every icon belongs to something */
  const { entity } = JSON.parse(await read(there + 'icons.json'));
  for (const [kind, list] of Object.entries(entity))
    for (const k of Object.keys(list))
      assert.ok(en.entity[kind]?.[k] || ['stock', 'screen_power'].includes(k), `${kind}.${k} has an icon but no name`);
});
