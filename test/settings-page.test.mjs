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
    old: [],
  }),
  'GET day': { day: null, clock: Date.now() },
});
const { settingsPage } = await import('../js/settings-page.js'),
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
