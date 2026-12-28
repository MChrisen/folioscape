// Run: node --test test/page-parts.test.mjs. What the pages do when the server is slow, away, or has heard something new from somebody else
import test from 'node:test';
import assert from 'node:assert/strict';
import { firstLoad } from '../js/portfolio/first-load.js';
import { merge } from '../js/portfolio/merge.js';
import { version } from '../js/portfolio/validate.js';
import { trade } from './helpers.mjs';
globalThis.document = { documentElement: { dataset: { server: '' } } };
/* EventSource as the browser has it: it mends a broken line by itself, but gives up when it is refused */
const opened = [];
globalThis.EventSource = class extends EventTarget {
  readyState = 0;
  constructor() {
    super();
    opened.push(this);
  }
  say(name, data) {
    this.dispatchEvent(Object.assign(new Event(name), { data: JSON.stringify(data) }));
  }
  close() {
    this.readyState = 2;
  }
};
/* the page asks for the clock again every ten minutes; the test does not wait for that */
const every = setInterval;
globalThis.setInterval = (...a) => every(...a).unref();
const store = await import('../js/portfolio/store.js'),
  { hear } = await import('../js/server-events.js'),
  { isGuest } = await import('../js/guest.js'),
  feed = await import('../js/feed.js');
const E = store.EMPTY,
  state = (o) => ({ ...structuredClone(E), saved: '2026-12-28T10:00:00.000Z', ...o }),
  A = trade({ id: 'a', name: 'Alfa' }),
  B = trade({ id: 'b', name: 'Beta' }),
  C = trade({ id: 'c', name: 'Ceta' }),
  line = (id, o) => ({
    m: 'nordnet',
    account: 'k',
    id,
    date: '2024-03-04',
    kind: 'buy',
    isin: 'US0000000011',
    name: 'Hilltop',
    quantity: 1,
    price: 8,
    currency: 'USD',
    ...o,
  }),
  file = (...ids) => ({
    broker: 'nordnet',
    from: '2024-03-04',
    to: '2024-03-04',
    rows: ids.length,
    others: [],
    lines: ids.map((i) => line(i)),
  });

/* ---- the first load ---- */
test('the example only stands in when the server says there is nothing, never because it is slow', async () => {
  let tries = 0;
  const waited = [],
    go = (o) =>
      firstLoad({ server: true, use: (x) => x.board, locked: () => 'locked', wait: async (n) => waited.push(n), ...o });
  const away = async () => {
    if (++tries < 200) throw Object.assign(new Error('no connection'), { reason: 'offline' });
    return { board: 'mine' };
  };
  assert.equal(await go({ load: away }), 'mine');
  assert.equal(tries, 200);
  assert.deepEqual(waited.slice(0, 3), [1, 2, 3]);
  assert.equal(await go({ load: async () => ({ board: null }) }), null);
  assert.equal(await go({ load: () => Promise.reject(Object.assign(new Error(), { reason: 'locked' })) }), 'locked');
  assert.equal(await go({ server: false, load: () => Promise.reject(new Error('broken storage')) }), null);
});

/* ---- two pages change the same portfolio ---- */
test('a trade typed here is laid on top of what was saved from the phone in the meantime', () => {
  const from = state({ manual: [A] }),
    mine = state({ manual: [A, B] }),
    theirs = state({ manual: [A, C], earnings: { US0000000011: '2027-01-28' }, saved: '2026-12-28T11:00:00.000Z' }),
    { state: s, clashes } = merge(from, mine, theirs);
  assert.deepEqual(s.manual.map((x) => x.id).sort(), ['a', 'b', 'c']);
  assert.deepEqual(s.earnings, theirs.earnings);
  assert.equal(version(s), theirs.saved);
  assert.deepEqual(clashes, []);
});
test('what is taken away on one of them does not come back from the other', () => {
  const from = state({ manual: [A, B], files: [file('1')], earnings: { x: '2027-01-28' } });
  const phone = merge(
    from,
    state({ manual: [A, B, C], files: [file('1')], earnings: { x: '2027-01-28' } }),
    state({ manual: [B], files: [], earnings: {} }),
  );
  assert.deepEqual(
    phone.state.manual.map((x) => x.id),
    ['b', 'c'],
  );
  assert.deepEqual(phone.state.files, []);
  assert.deepEqual(phone.state.earnings, {});
  const here = merge(from, state({ manual: [B] }), state({ ...from, manual: [A, B, C] }));
  assert.deepEqual(
    here.state.manual.map((x) => x.id),
    ['b', 'c'],
  );
  assert.deepEqual(here.state.files, []);
  assert.deepEqual([...phone.clashes, ...here.clashes], []);
});
test('the same trade changed on both: this one stays, and it is said', () => {
  const from = state({ manual: [A] }),
    { state: s, clashes } = merge(
      from,
      state({ manual: [{ ...A, price: 81 }] }),
      state({ manual: [{ ...A, price: 82 }] }),
    );
  assert.equal(s.manual[0].price, 81);
  assert.deepEqual(clashes, [{ kind: 'manual', key: 'a', name: 'Alfa' }]);
  assert.deepEqual(
    merge(from, state({ manual: [{ ...A, price: 81 }] }), state({ manual: [{ ...A, price: 81 }] })).clashes,
    [],
    'the same change is no clash',
  );
  const gone = merge(from, state({ manual: [{ ...A, price: 81 }] }), state());
  assert.equal(gone.state.manual[0].price, 81);
  assert.equal(gone.clashes.length, 1, 'taken away there, and changed here');
});
test('the same goes for corrections and earnings days, one share at a time', () => {
  const c = (o) => ({ corrections: { ...E.corrections, ...o } }),
    m = merge(
      state(c({ price: { x: 10 }, seen: { q: 1 } })),
      state({ ...c({ price: { x: 11 }, seen: { q: 1, r: 1 } }), earnings: { n: '2027-02-01' } }),
      state({ ...c({ price: { x: 12, y: 5 }, seen: { q: 1, r: 2 } }), earnings: { z: '2027-02-02' } }),
    );
  assert.deepEqual(m.state.corrections.price, { x: 11, y: 5 });
  assert.deepEqual(m.state.earnings, { n: '2027-02-01', z: '2027-02-02' });
  assert.deepEqual(m.clashes, [{ kind: 'price', key: 'x' }]);
});
test('files from both, and a longer copy replaces the shorter one', () => {
  const m = merge(state(), state({ files: [file('1', '2')] }), state({ files: [file('1'), file('9')] }));
  assert.deepEqual(
    m.state.files.map((f) => f.lines.map((l) => l.id).join()),
    ['9', '1,2'],
  );
  assert.equal(merge(state(), state({ files: [file('1')] }), state({ files: [file('1', '2')] })).state.files.length, 1);
});

/* ---- the line to the server ---- */
test('one page has one line to the server, however many listen', async () => {
  globalThis.fetch = async () => Response.json({ clock: Date.now(), day: null });
  await feed.start();
  let saves = 0;
  const stop = store.listen(
    () => saves++,
    () => 'v1',
  );
  assert.equal(opened.length, 1);
  const s = opened[0];
  s.say('guest', { on: true, until: Date.now() + 1e6 });
  assert.equal(isGuest(), true);
  s.say('portfolio', 1);
  assert.equal(saves, 1);
  s.say('saved', 'v1');
  assert.equal(saves, 1, 'nothing was missed');
  s.say('saved', 'v2');
  assert.equal(saves, 2, 'saved while the line was down');
  stop();
  s.say('portfolio', 1);
  assert.equal(saves, 2);
  assert.notEqual(s.readyState, 2, 'the others still listen');
});
test('refused before the PIN, and open again as soon as it is entered', async () => {
  const s = opened.at(-1);
  let heard = 0;
  const stop = hear('prices', () => heard++);
  s.close();
  s.dispatchEvent(new Event('error'));
  globalThis.fetch = async () => Response.json({ ok: true });
  await store.unlock('4711');
  assert.equal(opened.length, 2);
  opened[1].say('prices', 1);
  assert.equal(heard, 1);
  stop();
});

/* ---- prices for many ---- */
test('more shares than one question can hold are asked for in several, and none is forgotten', async () => {
  const all = Array.from({ length: 70 }, (_, i) => 'S' + i),
    asked = [];
  let fail = 9;
  globalThis.fetch = async (url) => {
    const s = new URL(url, 'http://x').searchParams.get('s').split(',');
    asked.push(s.length);
    if (asked.length >= fail) throw new TypeError('gone');
    const known = s.slice(0, 60).filter((x) => x !== 'S69');
    return Response.json({
      stocks: Object.fromEntries(known.map((x) => [x, { last: 1 }])),
      missing: s.filter((x) => x === 'S69'),
      old: [],
    });
  };
  const r = await store.prices(all);
  assert.equal(Object.keys(r.stocks).length, 69);
  assert.deepEqual(r.missing, ['S69']);
  assert.ok(Math.max(...asked) <= 60);
  /* the line breaks on the way: what came is kept, and the rest is known to be old */
  asked.length = 0;
  fail = 2;
  const half = await store.prices(all);
  assert.ok(half.stocks.S0 && !half.stocks.S69);
  assert.equal(Object.keys(half.stocks).length + half.old.length, 70);
  asked.length = 0;
  fail = 1;
  await assert.rejects(store.prices(all), { reason: 'offline' });
});
test('a save says what it started from', async () => {
  let url;
  globalThis.fetch = async (u) => ((url = u), Response.json({ error: 'changed' }, { status: 409 }));
  await assert.rejects(store.save(state(), [], 'v:1'), { reason: 'changed', status: 409 });
  assert.equal(new URL(url, 'http://x').searchParams.get('was'), 'v:1');
});
