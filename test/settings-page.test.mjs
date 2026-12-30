// Run: node --test test/settings-page.test.mjs. The real settings page against a server in memory
import test from 'node:test';
import assert from 'node:assert/strict';
import { page, asked, lines, until, El } from './fake-page.mjs';
import { trade, flat } from './helpers.mjs';
import { version } from '../js/portfolio/validate.js';
const T = (id, o) => trade({ id, isin: 'SYM:ZZZ', sym: 'ZZZ', name: 'Zeta', quantity: 10, price: 50, ...o });
let kept = {
    version: 1,
    files: [],
    manual: [T('a')],
    mappings: {},
    corrections: {},
    earnings: {},
    symbols: [],
    saved: 'v1',
  },
  zzz = 60;
let healthAnswer = null,
  oldPrices = [],
  reloadResponse = () => ({ ok: true }),
  clearCount = 0,
  reloadCount = 0;
const saves = [],
  { promise: asking, resolve: ask } =
    Promise.withResolvers(); /* the prices the page asks for itself come when the test says so */
const doc = page({
  'GET settings': { settings: { base: 'USD', language: 'en', auto: { base: 'USD' } }, pin: false },
  'GET portfolio': () => ({ guest: { on: false }, state: kept, prices: { ZZZ: flat('USD', zzz) }, waiting: [] }),
  'PUT portfolio': (u, b) => {
    saves.push(u.searchParams.get('was'));
    if (u.searchParams.get('was') !== version(kept)) return Response.json({ error: 'changed' }, { status: 409 });
    kept = b;
    return { ok: true };
  },
  'GET prices': async (u) => ({
    wait: await asking,
    stocks: Object.fromEntries(
      u.searchParams
        .get('s')
        .split(',')
        .filter((s) => s === 'ZZZ')
        .map((s) => [s, flat('USD', zzz + 5)]),
    ),
    missing: [],
    old: oldPrices,
  }),
  'GET day': {
    day: null,
    earnings: { ZZZ: { date: '2029-05-15', before: false, when: 'after', estimate: false } },
    earningsUpdatedAt: Date.now(),
    clock: Date.now(),
  },
  'GET health': () => healthAnswer,
  'POST reload': () => {
    reloadCount++;
    return reloadResponse();
  },
  'POST sessions/clear': () => {
    clearCount++;
    return { ok: true };
  },
});
const { settingsPage } = await import('../js/settings-page.js'),
  { setHasPin } = await import('../js/settings.js'),
  { pinSheet } = await import('../js/config/preferences.js'),
  root = new El(),
  P = await settingsPage(root),
  value = () => P._.R?.now[0]?.price;
/* a press on a button with data-g */
const press = (g, i) => {
  const b = { dataset: { g, i } },
    was = root.contains;
  root.contains = (x) => x === b || was(x);
  const e = new Event('click');
  Object.defineProperty(e, 'target', { value: { closest: (q) => (q === '[data-g]' ? b : null) } });
  root.dispatchEvent(e);
  root.contains = was;
};
const line = () => root.querySelector('.line').innerHTML,
  names = () =>
    P._.draft.manual
      .map((m) => m.id)
      .sort()
      .join();

test('fresh prices from the server reach the page: with the portfolio, and when it asks for them', async () => {
  assert.equal(value(), 60);
  ask();
  await until(() => value() === 65);
  assert.ok(asked.indexOf('GET portfolio') < asked.indexOf('GET prices'));
  assert.equal(P._.R.value, 650);
});
test('a save from the phone while a trade is typed here: both are kept, and it is said', async () => {
  P._.draft.manual.push(T('b', { quantity: 1 }));
  kept = { ...kept, manual: [T('a'), T('c', { quantity: 2 })], saved: 'v2' };
  press('save');
  await until(() => /changed on another device/.test(line()));
  assert.equal(names(), 'a,b,c');
  assert.equal(kept.saved, 'v2', 'nothing is saved before it has been seen');
  press('save');
  await until(() => kept.saved !== 'v2');
  assert.deepEqual(saves, ['v1', 'v2']);
  assert.deepEqual(kept.manual.map((m) => m.id).sort(), ['a', 'b', 'c']);
});
test('it hears of a save elsewhere at once, and names what both have changed', async () => {
  P._.draft.manual.find((m) => m.id === 'a').price = 51;
  kept = { ...kept, manual: kept.manual.map((m) => (m.id === 'a' ? { ...m, price: 52 } : m)), saved: 'v4' };
  lines[0].say('portfolio', 1);
  await until(() => /Also changed on another device: Zeta/.test(line()));
  assert.equal(P._.draft.manual.find((m) => m.id === 'a').price, 51, 'what was typed here stays');
  press('undo');
  assert.equal(P._.draft.manual.find((m) => m.id === 'a').price, 52);
});
test('nobody’s typing is disturbed: the page waits until the field is left', async () => {
  const field = Object.assign(new El(), { matches: () => true }),
    was = root.contains;
  root.contains = (x) => x === field || was(x);
  doc.activeElement = field;
  kept = { ...kept, manual: [T('d')], saved: 'v5' };
  lines[0].say('portfolio', 1);
  await new Promise((r) => setTimeout(r, 60));
  assert.notEqual(names(), 'd');
  doc.activeElement = null;
  root.contains = was;
  root.dispatchEvent(new Event('focusout'));
  await until(() => names() === 'd');
});
test('a file without a single date does not stop the page', async () => {
  const line = { m: 'Village bank', date: '2024-03-04', kind: 'unknown', isin: 'SYM:ZZZ', name: 'Zeta', quantity: 1 };
  kept = { ...kept, files: [{ broker: 'general', rows: 1, others: [], lines: [line] }], saved: 'v6' };
  lines[0].say('portfolio', 1);
  await until(() => P._.draft.files.length === 1);
  await until(() => /Village bank/.test(root.querySelector('.ground').innerHTML));
  assert.equal(root.dataset.phase, 'ready');
});
test('Sweden appears in the flag list, and missing /api/health is ignored gracefully', () => {
  const ground = root.querySelector('.ground').innerHTML;
  assert.match(ground, /<option value="se">Sweden<\/option>/);
  assert.doesNotMatch(ground, /id="i-system"/);
  assert.equal(P._.health, null);
});
test('system status shows health metrics, LAN-without-PIN notice, conditional warnings, and reloads the board', async () => {
  const ground = () => root.querySelector('.ground').innerHTML;
  healthAnswer = {
    ok: true,
    uptime: 93600,
    memMB: 52,
    diskFreeMB: 14336,
    piTempC: 48.5,
    piThrottled: false,
    lanOpenWithoutPin: true,
    screens: 2,
    yahoo: {
      lastQuoteAt: Date.now() - 120000,
      lastSparkAt: Date.now() - 300000,
      rateLimitedUntil: 0,
      errors: 0,
      hasOvernight: true,
    },
  };
  await P._.fetchHealth();
  assert.match(ground(), /Anyone on your home network can see and change the portfolio until you choose a PIN/);
  assert.match(ground(), /id="i-system"/);
  assert.match(ground(), /1 d 2 h/);
  assert.match(ground(), /2 screens/);
  assert.match(ground(), /52\u00a0MB/);
  assert.match(ground(), /14\.0\u00a0GB/);
  assert.match(ground(), /48\.5\u00a0°C/);
  assert.doesNotMatch(ground(), /throttling|Yahoo is paused|Log out other devices/);
  press('reloadBoard');
  await until(() => reloadCount === 1 && /The board is reloading/.test(ground()));

  healthAnswer = {
    ...healthAnswer,
    piTempC: null,
    piThrottled: true,
    yahoo: { ...healthAnswer.yahoo, rateLimitedUntil: Date.now() + 180000 },
  };
  await P._.fetchHealth();
  assert.doesNotMatch(ground(), /CPU temperature/);
  assert.match(ground(), /The Pi is throttling/);
  assert.match(ground(), /Yahoo is paused for about 3 minutes/);
});
test('when a PIN is set, the LAN notice hides and other devices can be logged out', async () => {
  const ground = () => root.querySelector('.ground').innerHTML;
  setHasPin(true);
  await P._.fetchHealth();
  assert.doesNotMatch(ground(), /Anyone on your home network can see and change the portfolio until you choose a PIN/);
  assert.match(ground(), /data-g="clearSessions"/);
  press('clearSessions');
  await until(() => clearCount === 1 && /Other devices have been logged out/.test(ground()));
  setHasPin(false);
});
test('price errors render in both the desktop sidebar and mobile status line', async () => {
  oldPrices = ['ZZZ'];
  kept = { ...kept, saved: 'v7' };
  lines[0].say('portfolio', 1);
  await until(() => /mobileOnly price-error/.test(root.querySelector('header').innerHTML));
  const head = root.querySelector('header').innerHTML;
  assert.match(
    head,
    /<span class="mobileOnly price-error" role="alert">New prices cannot be fetched right now<\/span>/,
  );
  assert.match(head, /<p class="price-error" role="alert">New prices cannot be fetched right now<\/p>/);
  oldPrices = [];
});
test('stock details can hide/show a stock on the board, and earnings shows cold-start auto-fetched dates', () => {
  const layers = () => root.querySelector('.layers').innerHTML;
  const ground = () => root.querySelector('.ground').innerHTML;
  assert.match(ground(), /Earnings dates are fetched automatically from Yahoo and updated daily/);
  assert.match(ground(), /May 15 according to Yahoo/);

  press('openRow', 'SYM:ZZZ');
  assert.match(layers(), /data-g="toggleHidden"[^>]*>Hide on board<\/button>/);
  assert.doesNotMatch(layers(), /hidden-tag/);

  press('toggleHidden', 'SYM:ZZZ');
  assert.equal(P._.draft.hidden['SYM:ZZZ'], true);
  assert.match(layers(), /<small class="muted hidden-tag">Hidden<\/small>/);
  assert.match(layers(), /data-g="toggleHidden"[^>]*>Show on board<\/button>/);
  assert.match(line(), /Board visibility has changed\./);

  press('toggleHidden', 'SYM:ZZZ');
  assert.equal('SYM:ZZZ' in P._.draft.hidden, false, 'key is deleted cleanly when unhidden');
  assert.doesNotMatch(layers(), /hidden-tag/);
  assert.equal(root.querySelector('.line').hidden, true);
});
test('clicking See the board with unsaved changes opens a confirmation sheet instead of losing drafts', () => {
  P._.draft.hidden = { 'SYM:ZZZ': true };
  let dialogEl = null;
  const origCreate = doc.createElement;
  doc.createElement = () => {
    const el = new El();
    el.showModal = () => {};
    el.close = () => {};
    dialogEl = el;
    return el;
  };
  const link = { getAttribute: () => 'index.html' },
    was = root.contains;
  root.contains = (x) => x === link || was(x);
  let prevented = false;
  const ev = new Event('click');
  ev.preventDefault = () => {
    prevented = true;
  };
  Object.defineProperty(ev, 'target', { value: { closest: (q) => (q === 'a[data-board-link]' ? link : null) } });
  root.dispatchEvent(ev);
  root.contains = was;
  doc.createElement = origCreate;
  assert.equal(prevented, true);
  assert.ok(dialogEl);
  assert.match(dialogEl.innerHTML, /You have unsaved changes/);
  assert.match(dialogEl.innerHTML, /Save and see the board/);
  delete P._.draft.hidden['SYM:ZZZ'];
});
test('PIN inputs allow alphanumeric characters and offer a show/hide toggle', async () => {
  let dialogEl = null;
  const origCreate = doc.createElement;
  doc.createElement = () => {
    const el = new El();
    el.showModal = () => {};
    el.close = () => {};
    dialogEl = el;
    return el;
  };
  pinSheet(root, () => {});
  doc.createElement = origCreate;
  assert.doesNotMatch(dialogEl.innerHTML, /inputmode="numeric"/);
  assert.match(dialogEl.innerHTML, /id="pf"[^>]*type="password"/);
  assert.match(dialogEl.innerHTML, /class="text pin-eye"/);

  reloadResponse = () => Response.json({ error: 'locked' }, { status: 401 });
  press('reloadBoard');
  await until(() => root.dataset.phase === 'locked');
  const head = root.querySelector('header').innerHTML;
  assert.doesNotMatch(head, /inputmode="numeric"/);
  assert.match(head, /id="code"[^>]*type="password"/);
  assert.match(head, /data-g="toggleCode"/);
});
