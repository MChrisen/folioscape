// Run: node --test test/board-texts.test.mjs. What the board says, in both languages
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readdirSync, readFileSync } from 'node:fs';
import { dense } from './source.mjs';
import da from '../js/i18n/da.js';
import en from '../js/i18n/en.js';
import { setLanguage, setHour12, clock, t, percent } from '../js/i18n.js';
import { setClock, status, useMarket } from '../js/time.js';
import { demoClock, demoYesterday } from '../js/demo-clock.js';
import { TIMES } from '../js/palettes.js';
import { rows as rowsFor, rowsBefore, line, who, LENGTH } from '../js/rules.js';
import { rule } from '../js/special-days.js';
import { closedDays } from '../js/markets.js';
import { currency, apart } from '../js/names.js';
import { streakLine } from '../js/general-text.js';
import { BASES } from '../js/currency.js';
const speak = (l, zone = 'Europe/Copenhagen', twelve = false) => {
  setLanguage(l);
  setHour12(twelve);
  setClock({ timeZone: zone, format: clock });
};
afterEach(() => {
  speak('da');
  useMarket(null);
});
const u = (s) => Date.parse(s),
  see = (s) => {
    const x = status(u(s));
    return [x.clock, x.name, x.next];
  };

test('the clock in English', () => {
  speak('en');
  assert.deepEqual(see('2026-12-28T06:12+01:00'), ['06:12', 'Overnight', 'Pre-market in 3 h 48 min']);
  assert.deepEqual(see('2026-12-28T13:40+01:00'), ['13:40', 'Pre-market', 'Opens in 1 h 50 min']);
  assert.deepEqual(see('2026-12-28T18:20+01:00'), ['18:20', 'Market open', 'Closes in 3 h 40 min']);
  assert.deepEqual(see('2026-12-28T23:30+01:00'), ['23:30', 'After hours', 'Ends in 2 h 30 min']);
  assert.deepEqual(see('2026-12-26T12:40+01:00'), ['12:40', 'Saturday', 'Opens Monday at 15:30']);
  assert.deepEqual(see('2027-01-01T14:00+01:00'), ['14:00', 'New Year’s Day', 'Opens Monday at 15:30']);
  assert.deepEqual(see('2026-12-24T18:00+01:00').slice(1), ['Market open, half day', 'Closes in 1 h']);
  assert.equal(see('2026-12-27T20:00+01:00')[2], 'Opens tomorrow at 15:30');
  speak('en', 'America/New_York', true);
  assert.deepEqual(see('2026-12-28T12:20-05:00'), ['12:20 pm', 'Market open', 'Closes in 3 h 40 min']);
  assert.equal(see('2026-12-26T12:00-05:00')[2], 'Opens Monday at 9:30 am');
  speak('en');
  useMarket('CO');
  assert.deepEqual(see('2027-01-20T04:00+01:00').slice(1), ['Market closed', 'Opens in 5 h']);
  assert.equal(see('2027-03-25T10:00+01:00')[1], 'Maundy Thursday');
});
test('the demo clock in Danish is what it always was, and in English it follows the time zone', () => {
  assert.deepEqual(
    Object.keys(TIMES)
      .flatMap((k) => [demoClock(k), demoClock(k, true)])
      .map((x) => [x.time, x.name, x.next].join('|')),
    [
      '06.12|Overnight|Pre-market åbner om 3 t 48 min',
      '23.48|Lørdag|Børsen åbner mandag kl. 15.30',
      '13.40|Pre-market|Børsen åbner om 1 t 50 min',
      '08.15|Lørdag|Børsen åbner mandag kl. 15.30',
      '18.20|Børsen er åben|Lukker om 3 t 40 min',
      '12.40|Lørdag|Børsen åbner mandag kl. 15.30',
      '23.30|Aftermarket|Slutter om 2 t 30 min',
      '16.10|Lørdag|Børsen åbner mandag kl. 15.30',
    ],
  );
  speak('en', 'America/New_York', true);
  assert.deepEqual(demoClock('day'), { time: '12:20 pm', name: 'Market open', next: 'Closes in 3 h 40 min' });
  assert.deepEqual(demoClock('day', true), { time: '12:40 pm', name: 'Saturday', next: 'Opens Monday at 9:30 am' });
});
test('every English line under the clock is short, all year, for every market and both clocks', () => {
  for (const market of [null, 'CO', 'ST', 'OL', 'L', 'DE'])
    for (const twelve of [false, true]) {
      useMarket(market);
      speak('en', 'Europe/Copenhagen', twelve);
      for (let ms = u('2026-12-20T00:00Z'); ms < u('2027-12-31T00:00Z'); ms += 7 * 36e5 + 13 * 6e4) {
        const s = status(ms);
        assert.ok(s.next.length <= 26, s.next);
        assert.ok(s.name.length <= 26, s.name);
        assert.doesNotMatch(s.name + s.next, /holiday\.|[æøå]|undefined|\{/i);
      }
    }
});

const NAMES = [
    'Berkshire Hathaway B',
    'Taiwan Semiconductor Manufacturing',
    'Microsoft',
    'Meta',
    'O',
    'Internationale Transportmaskinerforsikring',
    'Novo Nordisk',
    'Johnson & Johnson',
    'Occidental Petroleum',
    'Mærsk B',
  ],
  name = (x) => NAMES[+x.slice(1) % NAMES.length];
for (const l of ['da', 'en'])
  test('no row under the clock is too long in ' + l, () => {
    speak(l);
    let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 1; n <= 25; n++)
      for (let k = 0; k < 120; k++) {
        const A = Array.from({ length: n }, (_, i) => ({ t: 'S' + i, pct: ((i * 7.3) % 19) - 6, good: r() < 0.4 })),
          pick = (p) => A.filter(() => r() < p).map((x) => x.t),
          h = who({ stocks: A, earnings: pick(r()), after: pick(r() * 0.6), part: k % 4, turn: k });
        for (const special of [
          '',
          t('event.record'),
          t('event.rainbow', { percent: percent(-13.4) }),
          t('event.waterspout'),
        ])
          for (const yesterday of [false, true]) {
            const { firms, rows } = rowsFor(h, { name: name, pct: () => percent(-123.4), special, yesterday });
            for (const s of [firms, ...rows]) {
              assert.ok(s.length <= LENGTH, s.length + ': ' + s);
              assert.doesNotMatch(s, /\{|row\./);
            }
          }
        for (const next of [true, false]) {
          const { firms, rows } = rowsBefore(
            A.map((x) => name(x.t)),
            next,
          );
          for (const s of [firms, ...rows]) assert.ok(s.length <= LENGTH, s);
        }
      }
    for (const c of ['any', ...BASES])
      assert.ok(t('row.currency', { currency: t('effect.' + c), percent: percent(-12.3) }).length <= LENGTH, c);
    for (const w of ['Wednesday', 'onsdag'])
      assert.ok(t('row.lastDay', { day: w, percent: percent(-12.3) }).length <= LENGTH);
  });
test('yesterday in the demo was a day when something moved', () => {
  assert.equal(demoYesterday([1, -2, 0.4, -0.6, 1.3]), 1.3);
  assert.equal(demoYesterday([1, -2, 0.4, -0.6, 0]), -0.6);
  assert.equal(demoYesterday([0, 0, 0, 0, 0.01]), 0.8);
});
test('days up in a row', () => {
  assert.equal(streakLine(7), 'Syvende dag i plus');
  assert.equal(streakLine(12), '12. dag i plus');
  speak('en');
  assert.equal(streakLine(7), 'Seventh day up in a row');
  assert.equal(streakLine(11), '11 days up in a row');
  for (let n = 5; n < 130; n++) assert.ok(streakLine(n).length <= LENGTH);
});
test('why the sign is another, and half a day', () => {
  const effect = (c) =>
    t('row.currency', { currency: t('effect.' + c), percent: percent(-0.3) }).replaceAll('\u00a0', ' ');
  assert.equal(effect('USD'), 'Dollaren: −0,3 %');
  assert.equal(effect('SEK'), 'Svenske kroner: −0,3 %');
  assert.equal(see('2026-12-24T18:00+01:00')[1], 'Børsen har halv dag');
});
test('the rows in English', () => {
  speak('en');
  const T = { name: (x) => x, pct: () => '+7.4%' },
    L = (o, x = {}) => line(o, { ...T, ...x });
  assert.equal(L({ earnings: ['Visa', 'Meta'] }), 'Visa and Meta: earnings today');
  assert.equal(
    L({ earnings: ['Visa'], good: ['Alphabet', 'Microsoft', 'Coca-Cola'] }),
    'Visa: earnings today · 3 others up 5% or more',
  );
  assert.equal(L({ good: ['Visa'] }, { yesterday: true }), 'Visa +7.4% yesterday');
  assert.equal(L({ after: ['Visa'] }), 'Visa +7.4% after earnings');
  assert.equal(L({ good: ['Visa', 'Meta', 'Uber'] }), 'Visa, Meta and Uber are up');
  assert.equal(L({ good: ['A', 'B', 'C', 'D'] }, { yesterday: true }), '4 stocks up 5%+ yesterday');
  const P = (x) => percent(x, 1);
  assert.deepEqual(rule({ d: 0.8, low: -3.4 }, P), ['rainbow', 'Back from −3.4%']);
  assert.deepEqual(rule({ d: -8, low: -8 }, P), ['waterspout', 'Unusually large drop']);
  assert.equal(rule({ d: 2, record: true }, P)[1], 'All-time high');
});
test('one other, not one others', () => {
  const o = { earnings: ['Novo Nordisk', 'Internationale AB'] },
    T = { name: (x) => x, pct: () => '' };
  assert.equal(line(o, T), 'Novo Nordisk og 1 anden: regnskab i dag');
  speak('en');
  assert.equal(line(o, T), 'Novo Nordisk and 1 other: earnings today');
});

test('no text on the board is replaced by one on the settings page', async () => {
  for (const l of ['da', 'en']) {
    const board = (await import(`../js/i18n/board-${l}.js`)).default,
      own = (await import(`../js/i18n/${l}.js`)).default;
    for (const k in board) assert.equal(own[k], board[k], k);
  }
});
test('a price is written the way the language does it', () => {
  assert.deepEqual(['USD', 'DKK', 'SEK'].map(currency), [
    ['$', ''],
    ['', 'kr.'],
    ['', 'SEK'],
  ]);
  speak('en');
  assert.deepEqual(['USD', 'DKK', 'SEK', 'JPY'].map(currency), [
    ['$', ''],
    ['DKK', ''],
    ['SEK', ''],
    ['¥', ''],
  ]);
});
test('exchanges have names in both languages', () => {
  const L = [
    { name: 'X', sym: 'X' },
    { name: 'X', sym: 'X.CO' },
    { name: 'X', sym: 'X.QQ' },
  ];
  assert.deepEqual(apart(L), ['X\u00a0USA', 'X\u00a0København', 'X\u00a0QQ']);
  speak('en');
  assert.deepEqual(apart(L), ['X\u00a0US', 'X\u00a0Copenhagen', 'X\u00a0QQ']);
});
test('every holiday, season, antic and event has its text', () => {
  for (const m of ['CO', 'ST', 'OL', 'HE', 'DE', 'AS', 'L', 'LS'])
    for (const k of Object.values(closedDays(m, 2027, '2027-03-28'))) assert.ok('holiday.' + k in en, k);
  for (const [, k] of /SAMPLE_DATES=\{([^}]*)\}/
    .exec(dense(new URL('../js/season.js', import.meta.url)))[1]
    .matchAll(/(\w+):/g))
    assert.ok('season.' + k in en, k);
  const dir = fileURLToPath(new URL('../js/', import.meta.url)),
    files = [
      ...readdirSync(dir).filter((f) => /^antics-/.test(f)),
      ...readdirSync(dir + 'themes')
        .filter((f) => f.endsWith('.js'))
        .map((f) => 'themes/' + f),
    ];
  let n = 0;
  for (const f of files)
    for (const m of dense(dir + f).matchAll(/\{id:'(\w+)',(?:name:'[^']*',)?time:/g)) {
      assert.ok('antic.' + m[1] in en, m[1]);
      n++;
    }
  assert.ok(n >= 19, String(n));
});
test('the English texts have no Danish, and the pages ask only for texts that exist', () => {
  for (const [k, x] of Object.entries(en))
    if (!k.startsWith('aside.')) assert.doesNotMatch(JSON.stringify(x), /[æøåÆØÅ]/, k);
  for (const f of ['index.html', 'config.html']) {
    const s = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    for (const m of s.matchAll(/data-t(?:-label)?="([^"]+)"/g)) {
      assert.ok(m[1] in en, m[1]);
      assert.ok(m[1] in da, m[1]);
    }
    for (const m of s.matchAll(/data-t="([^"]+)"[^>]*>([^<]*)</g)) assert.equal(m[2], en[m[1]], m[1]);
    assert.doesNotMatch(s.replace(/<p lang="da">.*?<\/p>/g, ''), /[æøå]|lag på lag/i, f);
    assert.match(s, /<title>(?:Settings · )?Folioscape<\/title>/);
  }
});
/* a Danish word written straight into the code would be seen by an English reader */
test('no Danish text outside the dictionaries in the files that write on the board', () => {
  for (const f of [
    'layers',
    'main',
    'time',
    'palettes',
    'demo-clock',
    'data',
    'rules',
    'general-text',
    'general-demo',
    'special-days',
    'special',
    'markets',
    'names',
    'season',
    'logo',
    'screen',
    'odo',
    'guest',
    'week',
    'weekend',
    'report-status',
    'config/guest-switch',
    'config/first-setup',
  ]) {
    const s = readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[;{}\s])\/\/.*$/gm, '$1');
    for (const m of s.matchAll(/'[^'\n]*'|"[^"\n]*"/g))
      assert.doesNotMatch(m[0], /[æøåÆØÅ]|Børsen|Regnskab |Hverdag|Eksempel/, f + ': ' + m[0].slice(0, 80));
  }
});
