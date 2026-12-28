import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readdirSync } from 'node:fs';
import { dense } from './source.mjs';
import { clean, faults, resolve, automatic, isSouth, ORIGINAL } from '../js/settings-schema.js';
import da from '../js/i18n/da.js';
import en from '../js/i18n/en.js';
import { setLanguage, setHour12, t, num, percent, date, clock, list } from '../js/i18n.js';
import { setClock, status, localTime, times } from '../js/time.js';
import { FLAGS } from '../js/flags.js';
import { BASES } from '../js/currency.js';
afterEach(() => {
  setLanguage('da');
  setHour12(false);
  setClock({ timeZone: 'Europe/Copenhagen', format: clock });
});
const env = (l, z, h = false) => ({ languages: [].concat(l), timeZone: z, hour12: h });

/* ---- languages ---- */
test('Danish and English have the same texts with the same blanks', () => {
  const skip = (k) => k.startsWith('aside.'),
    keys = (o) =>
      Object.keys(o)
        .filter((k) => !skip(k))
        .sort();
  assert.deepEqual(keys(da), keys(en));
  const blanks = (x) => [...new Set(JSON.stringify(x).match(/\{\w+\}/g) || [])].sort();
  for (const k of keys(da)) {
    assert.equal(typeof da[k], typeof en[k], k);
    const a = blanks(da[k]),
      b = blanks(en[k]);
    if (typeof da[k] === 'string') assert.deepEqual(a, b, k);
  }
});
test('every text the code asks for exists', () => {
  const src = [];
  const walk = (d) => {
    for (const f of readdirSync(d, { withFileTypes: true }))
      f.isDirectory()
        ? walk(d + '/' + f.name)
        : /\.js$/.test(f.name) && !d.endsWith('i18n') && src.push(dense(d + '/' + f.name));
  };
  walk(fileURLToPath(new URL('../js', import.meta.url)));
  const used = new Set();
  for (const s of src)
    for (const m of s.matchAll(/\bt[x]?\((?:[\w.!?=&|'()\[\]]+\?)?'([a-zA-Z0-9.]+)'(?::'([a-zA-Z0-9.]+)')?/g))
      for (const k of [m[1], m[2]]) if (k && !k.endsWith('.')) used.add(k);
  for (const k of ['own.count', 'sold.more', 'word.n']) used.delete(k);
  /* only in a comment */ for (const k of used) assert.ok(k in en, k);
  assert.ok(used.size > 150, String(used.size));
});
test('every flag, currency and field has a name', () => {
  for (const f in FLAGS) assert.ok(en['flag.' + f], f);
  for (const c of BASES) {
    assert.ok(en['currency.' + c], c);
    assert.ok(en['effect.' + c], c);
  }
});
test('plurals, numbers, dates and clocks', () => {
  assert.equal(t('trades', { n: 1 }), '1 handel');
  assert.equal(t('trades', { n: 1234 }), '1.234 handler');
  assert.equal(percent(12.34), '+12,3\u00a0%');
  assert.equal(date('2026-12-24'), '24. december 2026');
  assert.equal(clock(15, 30), '15.30');
  assert.equal(list(['a', 'b', 'c']), 'a, b og c');
  setLanguage('en', 'en-US');
  assert.equal(t('trades', { n: 2 }), '2 trades');
  assert.equal(num(-1234.5, 1), '−1,234.5');
  assert.equal(percent(-1.25), '−1.3%');
  assert.equal(date('2026-12-24'), 'December 24, 2026');
  assert.equal(clock(15, 30), '15:30');
  setHour12(true);
  assert.equal(clock(15, 30), '3:30 pm');
  assert.equal(clock(0, 5), '12:05 am');
});

/* ---- what applies when nothing is chosen ---- */
test('language, currency and the rest follow the device', () => {
  const a = (...x) => automatic(env(...x));
  assert.deepEqual(a(['da-DK', 'en'], 'Europe/Copenhagen'), {
    language: 'da',
    base: 'DKK',
    timeZone: 'Europe/Copenhagen',
    clock: '24',
    hemisphere: 'north',
    flag: 'dk',
  });
  assert.deepEqual(a('en-US', 'America/New_York', true), {
    language: 'en',
    base: 'USD',
    timeZone: 'America/New_York',
    clock: '12',
    hemisphere: 'north',
    flag: 'us',
  });
  assert.equal(a('de-DE', 'Europe/Berlin').base, 'EUR');
  assert.equal(a('de-DE', 'Europe/Berlin').language, 'en');
  assert.equal(a('sv-SE', 'Europe/Stockholm').base, 'SEK');
  assert.equal(a('en-GB', 'Europe/London').base, 'GBP');
  assert.equal(a('de-CH', 'Europe/Zurich').base, 'CHF');
  assert.equal(a('nb-NO', 'Europe/Oslo').base, 'NOK');
  assert.deepEqual([a('en-AU', 'Australia/Sydney').base, a('en-AU', 'Australia/Sydney').hemisphere], ['AUD', 'south']);
  assert.equal(a('xx', 'Etc/Unknown').base, 'USD');
  assert.equal(automatic(env('en-US', 'America/New_York'), 'EUR').base, 'EUR', 'the files decide the currency');
});
test('south of the equator', () => {
  for (const z of [
    'Australia/Perth',
    'Pacific/Auckland',
    'America/Santiago',
    'Africa/Johannesburg',
    'America/Sao_Paulo',
  ])
    assert.ok(isSouth(z), z);
  for (const z of ['Europe/Copenhagen', 'America/New_York', 'Asia/Tokyo', 'UTC', 'Africa/Cairo'])
    assert.ok(!isSouth(z), z);
});
test('a choice wins over what was automatic, and nothing invalid gets through', () => {
  const s = clean({
    base: 'EUR',
    language: 'xx',
    timeZone: 'Mars/Base',
    name: ' <b>Me</b> ',
    antics: 'no',
    extra: 1,
    auto: { base: 'SEK', language: 'da', timeZone: 'nope' },
  });
  assert.equal(s.base, 'EUR');
  assert.equal(s.language, null);
  assert.equal(s.name, 'bMe/b');
  assert.equal(s.antics, true);
  assert.ok(!('extra' in s));
  assert.deepEqual(s.auto, { language: 'da', base: 'SEK' });
  const r = resolve(s, env('en-US', 'America/New_York', true));
  assert.equal(r.base, 'EUR');
  assert.equal(r.language, 'da');
  assert.equal(r.timeZone, 'America/New_York');
  assert.deepEqual(faults({ base: 'EUR', timeZone: null, name: 'x', christmas: false }), []);
  assert.deepEqual(faults({ base: 'XXX' }), ['base']);
  assert.deepEqual(faults({ hack: 1 }), ['hack']);
  assert.deepEqual(faults([]), ['settings']);
});
test('an installation from before the settings keeps speaking Danish and counting in kroner', () => {
  const r = resolve(clean({ auto: ORIGINAL }), env('en-US', 'America/New_York', true));
  assert.deepEqual(
    [r.language, r.base, r.timeZone, r.hour12, r.hemisphere, r.flag],
    ['da', 'DKK', 'Europe/Copenhagen', false, 'north', 'dk'],
  );
});

/* ---- the same market, seen from somewhere else ---- */
test('the exchange opens at the same moment, whatever the clock on the wall says', () => {
  const open = times('2026-12-28').open,
    seen = (z) => {
      setClock({ timeZone: z, format: clock });
      return localTime(open).clock;
    };
  assert.equal(seen('Europe/Copenhagen'), '15.30');
  assert.equal(seen('America/New_York'), '09.30');
  assert.equal(seen('Asia/Tokyo'), '23.30');
  assert.equal(seen('Asia/Kolkata'), '20.00');
  for (const z of ['America/New_York', 'Asia/Tokyo'])
    for (const [h, s] of [
      ['2026-12-28T14:29Z', false],
      ['2026-12-28T14:31Z', true],
    ]) {
      setClock({ timeZone: z, format: clock });
      assert.equal(status(Date.parse(h)).session === 'day' || status(Date.parse(h)).session === 'open', s, z + h);
    }
});
