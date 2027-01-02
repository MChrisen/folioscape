// Run: node --test test/phone-companion.test.mjs. Phone companion, PWA, room controls & live summary
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page, asked, until, El } from './fake-page.mjs';
import { trade, flat } from './helpers.mjs';
import { clean, faults, resolve, DIM_DEFAULT } from '../js/settings-schema.js';
import { Market } from '../js/portfolio/prices.js';
import { calculate } from '../js/portfolio/engine.js';

const guestCalls = [];
const dimCalls = [];
let weekendCalls = 0;
let closeCalls = [];
let dayAnswer = {
  clock: Date.now(),
  speed: 1,
  day: {
    stocks: {
      ZZZ: { close: 60, price: 66, p: [[10, 66]] },
      AAA: { close: 100, price: 95, p: [[10, 95]] },
    },
  },
  earnings: {
    ZZZ: { date: '2029-05-15', before: false, when: 'after', estimate: false },
  },
  earningsUpdatedAt: Date.now(),
  dimTonight: { on: false, until: null },
};

const movedInLine = {
  m: 'saxo',
  date: '2024-06-10',
  kind: 'in',
  isin: 'US0000000002',
  sym: 'AAA',
  name: 'Alpha',
  quantity: 20,
  price: 90,
  currency: 'USD',
};

const screenCalls = [],
  screensAnswer = {
    on: true,
    brightness: 100,
    connected: 1,
    screens: [
      { id: 'wall', name: 'Wall', on: true, brightness: 100, connected: true, helper: false },
      { id: 'kitchen', name: 'Kitchen <b>', on: false, brightness: 100, connected: false, helper: false },
    ],
  };
let kept = {
  version: 1,
  files: [
    {
      broker: 'saxo',
      from: '2024-06-10',
      to: '2024-06-10',
      read: new Date().toISOString(),
      rows: 1,
      others: [],
      lines: [movedInLine],
    },
  ],
  manual: [
    trade({ id: 't1', date: '2024-05-01', isin: 'SYM:ZZZ', sym: 'ZZZ', name: 'Zeta', quantity: 10, price: 50 }),
    trade({ id: 't2', date: '2025-01-10', isin: 'SYM:ZZZ', sym: 'ZZZ', name: 'Zeta', quantity: 5, price: 55 }),
  ],
  mappings: {},
  corrections: { split: {}, paid: {}, price: {}, became: {}, seen: {}, found: {} },
  earnings: { 'SYM:ZZZ': '2020-01-15' },
  hidden: {},
  symbols: ['ZZZ', 'AAA'],
  saved: 'v1',
};

let storedSettings = { base: 'USD', language: 'en', auto: { base: 'USD' }, nightDim: true };

const doc = page({
  'GET settings': () => ({ settings: storedSettings, pin: false }),
  'PUT settings': (u, b) => {
    storedSettings = b;
    return { ok: true };
  },
  'GET portfolio': () => ({
    guest: { on: false, until: null, indefinite: false },
    state: kept,
    prices: { ZZZ: flat('USD', 60), AAA: flat('USD', 100) },
    waiting: [],
  }),
  'PUT portfolio': (u, b) => {
    kept = b;
    return { ok: true };
  },
  'GET prices': () => ({
    stocks: { ZZZ: flat('USD', 60), AAA: flat('USD', 100) },
    missing: [],
    old: [],
  }),
  'GET day': () => dayAnswer,
  'GET close': (u) => {
    closeCalls.push([u.searchParams.get('s'), u.searchParams.get('d')]);
    return { close: { price: 82.5, currency: 'USD', date: u.searchParams.get('d') } };
  },
  'PUT guest': (u, b) => {
    guestCalls.push(b);
    return {
      on: !!b.on,
      until: b.on && !b.indefinite ? Date.now() + 3600e3 : null,
      indefinite: !!(b.on && b.indefinite),
    };
  },
  'PUT dim-tonight': (u, b) => {
    dimCalls.push(b);
    return { on: !!b.on, until: b.on ? Date.now() + 3600e3 : null };
  },
  'GET screens': () => screensAnswer,
  'PUT screens': (u, b) => {
    screenCalls.push(b);
    screensAnswer.screens.find((s) => s.id === b.id).on = b.on;
    return structuredClone(screensAnswer);
  },
  'POST show-weekend': (u, b) => {
    weekendCalls++;
    return { ok: true, minutes: b?.minutes || 5 };
  },
});

const { settingsPage, computeLiveSummary, parseEarning, encodeEarning, nextMilestone } =
  await import('../js/settings-page.js');
const { guestSwitch, setGuestMode, isGuestIndefinite } = await import('../js/config/guest-switch.js');
const { heldFor, sellable, tradeForm } = await import('../js/config/trade-form.js');
const { isBackupDue } = await import('../js/config/preferences.js');
const { setLanguage } = await import('../js/i18n.js');

test('PWA manifest, icon.svg, and config.html meta/link tags are valid', () => {
  const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifest.name, 'Folioscape');
  assert.equal(manifest.short_name, 'Folioscape');
  assert.equal(manifest.start_url, 'config.html');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.background_color, '#0e1012');
  assert.equal(manifest.theme_color, '#0e1012');
  assert.deepEqual(manifest.icons, [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }]);

  const svg = readFileSync(new URL('../icon.svg', import.meta.url), 'utf8');
  assert.match(svg, /^<svg[^>]*viewBox="0 0 512 512"/);
  assert.match(svg, /#0e1a2b/i);
  assert.match(svg, /#f2c48d/i);
  assert.match(svg, /#1a2b40/i);
  assert.match(svg, /#0e1012/i);

  const html = readFileSync(new URL('../config.html', import.meta.url), 'utf8');
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<link rel="icon" href="icon\.svg" type="image\/svg\+xml">/);
  assert.match(html, /<meta name="theme-color" content="#0e1012">/);
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  assert.match(html, /<meta name="apple-mobile-web-app-status-bar-style" content="black">/);
  assert.match(html, /<body class="config-page">/);

  /* Board full-viewport overflow:hidden must NOT lock scrolling on /config */
  const styleCss = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.match(styleCss, /html\[data-server\]\s+body:has\(#frame\)/);
  assert.doesNotMatch(styleCss, /html\[data-server\]\s+body\s*\{/);
  const settingsCss = readFileSync(new URL('../settings-page.css', import.meta.url), 'utf8');
  assert.match(settingsCss, /body\.config-page\s*\{[^}]*overflow-y:\s*auto/);
});

test('settings-schema supports dim and lastBackup with backwards-compatible defaults and validation', () => {
  const def = clean({});
  assert.deepEqual(def.dim, DIM_DEFAULT);
  assert.equal(def.lastBackup, '');

  const custom = clean({ dim: { start: 22, end: 7, strength: 0.75 }, lastBackup: '2026-03-10' });
  assert.deepEqual(custom.dim, { start: 22, end: 7, strength: 0.75 });
  assert.equal(custom.lastBackup, '2026-03-10');

  const resolved = resolve(custom, { languages: ['en-US'], timeZone: 'UTC', hour12: false });
  assert.deepEqual(resolved.dim, { start: 22, end: 7, strength: 0.75 });
  assert.equal(resolved.lastBackup, '2026-03-10');

  assert.deepEqual(faults({ dim: { start: 22, end: 6.5, strength: 0.55 }, lastBackup: '2026-03-10' }), []);
  assert.deepEqual(faults({ dim: null, lastBackup: '' }), []);
  assert.deepEqual(faults({ dim: { start: 29 } }), ['dim']);
  assert.deepEqual(faults({ dim: { strength: 1.5 } }), ['dim']);
  assert.deepEqual(faults({ dim: { extra: 1 } }), ['dim']);
  assert.deepEqual(faults({ lastBackup: 'not-a-date' }), ['lastBackup']);

  assert.equal(isBackupDue(''), true);
  assert.equal(isBackupDue('2020-01-01', Date.parse('2026-01-01T00:00Z')), true);
  assert.equal(isBackupDue('2025-12-01', Date.parse('2026-01-01T00:00Z')), false);
});

test('guest-switch sends indefinite payload to PUT api/guest and renders pill + local mask controls', async () => {
  setLanguage('en');
  await setGuestMode(true, { indefinite: false });
  assert.deepEqual(guestCalls.at(-1), { on: true, indefinite: false });
  assert.equal(isGuestIndefinite(), false);
  const timedHtml = guestSwitch({ hideLocal: false, showLocalToggle: true });
  assert.match(timedHtml, /data-g="guestTimed"/);
  assert.match(timedHtml, /data-g="guestIndefinite"/);
  assert.match(timedHtml, /data-hide-local/);

  await setGuestMode(true, { indefinite: true });
  assert.deepEqual(guestCalls.at(-1), { on: true, indefinite: true });
  assert.equal(isGuestIndefinite(), true);
  const indefHtml = guestSwitch({ hideLocal: true, showLocalToggle: true });
  assert.match(indefHtml, /until you switch it off/i);
  assert.match(indefHtml, /data-g="guestIndefinite"[^>]*aria-pressed="true"/);

  await setGuestMode(false);
  assert.deepEqual(guestCalls.at(-1), { on: false });
  assert.equal(isGuestIndefinite(), false);
});

test('trade-form reports held quantity and Sell all fills exact held amount', () => {
  const ownedList = [{ sym: 'ZZZ', name: 'Zeta', isin: 'SYM:ZZZ', quantity: 276 }];
  assert.equal(heldFor({ isin: 'SYM:ZZZ', sym: 'ZZZ', name: 'Zeta' }, ownedList), 276);
  assert.equal(heldFor({ isin: 'OTHER', sym: 'OTH', name: 'Other' }, ownedList), 0);

  const market = new Market();
  market.base = 'USD';
  market.lay({ stocks: { ZZZ: flat('USD', 60) } });

  const elements = {
    kind: { value: 'sell' },
    date: { value: '2025-05-01', toggleAttribute() {}, setAttribute() {} },
    quantity: { value: '', focus() {}, toggleAttribute() {}, setAttribute() {} },
    price: { value: '', toggleAttribute() {}, setAttribute() {} },
    currency: { value: 'USD', innerHTML: '' },
    fee: { value: '', toggleAttribute() {}, setAttribute() {} },
    feeCurrency: { value: 'USD', innerHTML: '' },
    rate: { value: '', toggleAttribute() {}, setAttribute() {} },
    account: { value: '' },
  };
  const formEl = Object.assign(new El(), { elements });
  const heldBox = new El();
  const origCreate = doc.createElement;
  doc.createElement = () => {
    const dlg = new El();
    dlg.showModal = () => {};
    dlg.close = () => {};
    const origQS = dlg.querySelector.bind(dlg);
    dlg.querySelector = (q) => (q === 'form' ? formEl : q === '[data-held]' ? heldBox : origQS(q));
    return dlg;
  };
  const D = tradeForm(new El(), {
    market,
    accounts: [],
    owned: ownedList,
    preset: { kind: 'sell', share: { isin: 'SYM:ZZZ', sym: 'ZZZ', name: 'Zeta' } },
    save() {},
    remove() {},
  });
  doc.createElement = origCreate;

  assert.equal(heldBox.hidden, false);
  assert.match(heldBox.innerHTML, /276/);
  assert.match(heldBox.innerHTML, /data-sell-all/);

  const clickEv = new Event('click');
  Object.defineProperty(clickEv, 'target', { value: { closest: (q) => (q === '[data-sell-all]' ? {} : null) } });
  formEl.dispatchEvent(clickEv);
  assert.equal(elements.quantity.value, '276');
  D.close();
});

test('Sell all follows the account that holds the shares, and keeps quiet about a date before the last trade', () => {
  const owned = [
    {
      isin: 'SYM:ZZZ',
      sym: 'ZZZ',
      quantity: 180,
      accounts: [
        { m: 'saxo', quantity: 120 },
        { m: 'nordnet', quantity: 60 },
      ],
      since: '2025-03-01',
    },
  ];
  assert.deepEqual(
    sellable({ isin: 'SYM:ZZZ' }, owned, '2025-05-01').map((v) => [v.m, v.quantity]),
    [
      ['saxo', 120],
      ['nordnet', 60],
    ],
  );
  assert.deepEqual(sellable({ isin: 'SYM:ZZZ' }, owned, '2025-02-01'), []);
  assert.deepEqual(sellable({ isin: 'OTHER' }, owned, '2025-05-01'), []);
});

test('earnings encoding preserves plain YYYY-MM-DD strings and supports optional timing', () => {
  assert.equal(encodeEarning('2026-05-15', ''), '2026-05-15');
  assert.deepEqual(encodeEarning('2026-05-15', 'before'), { date: '2026-05-15', when: 'before' });
  assert.deepEqual(encodeEarning('2026-05-15', 'after'), { date: '2026-05-15', when: 'after' });
  assert.equal(encodeEarning('', 'before'), null);
  assert.deepEqual(parseEarning('2026-05-15'), { date: '2026-05-15', when: '' });
  assert.deepEqual(parseEarning({ date: '2026-05-15', when: 'after' }), { date: '2026-05-15', when: 'after' });
  assert.equal(nextMilestone(125000, 'DKK'), 130000);
  assert.equal(nextMilestone(1950000, 'DKK'), 2000000);
});

test('settings-page integrates live api/day totals, On the wall card, look.in shortcut, close lookup & room controls', async () => {
  const root = new El();
  const P = await settingsPage(root);
  await until(() => P._.live?.anyLive);

  // Live totals: 15 ZZZ * $66 ($990) + 20 AAA * $95 ($1,900) = $2,890 (prev: 15*60 + 20*100 = $2,900, dayDiff = -$10)
  assert.equal(Math.round(P._.live.totalValue), 2890);
  assert.equal(Math.round(P._.live.dayDiff), -10);
  assert.equal(P._.live.visitors.length, 1, 'ZZZ is +10% today -> active +5% visitor');
  assert.equal(P._.live.visitors[0].name, 'Zeta');
  assert.equal(P._.live.nextEarnings?.name, 'Zeta');

  const head = root.querySelector('header').innerHTML;
  assert.match(head, /class="today-gain"/);
  assert.match(head, /class="wall-now"/);
  assert.match(head, /On the wall right now/);
  assert.doesNotMatch(head, /Visitors \(\+5%\)/, 'the visitor already stands among those that move most');
  assert.match(head, /Next milestone/);

  // look.in attention badge on stock row + Set purchase price shortcut in details()
  const press = (g, i, btn) => {
    const b = btn || { dataset: { g, i } },
      was = root.contains;
    root.contains = (x) => x === b || was(x);
    const ev = new Event('click');
    Object.defineProperty(ev, 'target', { value: { closest: (q) => (q === '[data-g]' ? b : null) } });
    root.dispatchEvent(ev);
    root.contains = was;
  };
  const layersHtml = () => root.querySelector('.layers').innerHTML;
  assert.match(layersHtml(), /class="check-tag"/);
  assert.match(layersHtml(), /cost missing/);
  press('openRow', 'US0000000002');
  assert.match(layersHtml(), /Set purchase price/);

  // Ground has paid form with live calc + date close lookup + file age + manual trades after file + past earnings cleared
  const groundHtml = () => root.querySelector('.ground').innerHTML;
  assert.match(groundHtml(), /data-paid-calc/);
  assert.match(groundHtml(), /Only know the purchase date\?/);
  assert.match(groundHtml(), /data-g="lookupClose"/);
  assert.match(groundHtml(), /Read:/);
  assert.match(groundHtml(), /Previous \(Jan 15, 2020\) has passed/);
  assert.match(groundHtml(), /data-earnings-when="SYM:ZZZ"/);
  assert.match(groundHtml(), /data-dim="start"/);
  assert.match(groundHtml(), /data-g="dimTonight"/);
  assert.match(groundHtml(), /data-g="showWeekend"/);

  // Test close lookup action calls GET api/close
  closeCalls = [];
  const fakeForm = {
    dataset: { sym: 'AAA', cur: 'USD', qty: '20', date: '2024-06-10' },
    elements: { d: { value: '2024-01-15', focus() {} }, v: { value: '', focus() {} } },
    querySelector: () => ({ textContent: '' }),
  };
  const lookupBtn = { dataset: { g: 'lookupClose', i: 'in|US0000000002|2024-06-10|20' }, closest: () => fakeForm };
  press('lookupClose', lookupBtn.dataset.i, lookupBtn);
  await until(() => fakeForm.elements.v.value === '82.50');
  assert.deepEqual(closeCalls[0], ['AAA', '2024-01-15']);
  assert.equal(fakeForm.elements.v.value, '82.50');

  // Test room controls: dim tonight + show weekend
  press('dimTonight');
  await until(() => dimCalls.length === 1 && /Dimmed tonight/.test(groundHtml()));
  assert.deepEqual(dimCalls[0], { on: true });

  /* the screens: one switch each, and a name can never be markup */
  await until(() => /data-screen="wall" checked/.test(groundHtml()));
  assert.match(groundHtml(), /Screen: Kitchen &lt;b&gt; <span class="muted">\(not open right now/);
  assert.doesNotMatch(groundHtml(), /data-screen="kitchen" checked/);
  const flip = new Event('change');
  Object.defineProperty(flip, 'target', { value: { dataset: { screen: 'kitchen' }, checked: true } });
  root.dispatchEvent(flip);
  await until(() => /data-screen="kitchen" checked/.test(groundHtml()));
  assert.deepEqual(screenCalls, [{ id: 'kitchen', on: true }]);

  press('showWeekend');
  await until(() => weekendCalls === 1 && /showing the weekend view for 5 min/i.test(groundHtml()));
});

test('phone QR code renders in settings when health.lanUrl is present and points to /config', async () => {
  setLanguage('en');
  const { preferencesHtml, phoneConfigUrl } = await import('../js/config/preferences.js');
  assert.equal(phoneConfigUrl({ lanUrl: 'http://192.168.1.42:8787/' }), 'http://192.168.1.42:8787/config');
  assert.equal(phoneConfigUrl({ lanUrl: null }), '');
  const html = preferencesHtml({ health: { uptime: 120, lanUrl: 'http://192.168.1.42:8787' } });
  assert.match(html, /class="phone-qr-section"/);
  assert.match(html, /<svg[^>]+viewBox=/);
  assert.match(html, /192\.168\.1\.42:8787\/config/);
  const noLan = preferencesHtml({ health: { uptime: 120, lanUrl: null } });
  assert.doesNotMatch(noLan, /class="phone-qr-section"/);
});
