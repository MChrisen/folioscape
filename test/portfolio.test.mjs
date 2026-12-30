// Run: node --test test/portfolio.test.mjs. All companies, share counts and prices below are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readBrokerFile } from '../js/portfolio/brokers.js';
import { number, numberStyle, date, FileError } from '../js/portfolio/read.js';
import { calculate, overTime, difference, contains } from '../js/portfolio/engine.js';
import { Market, weekNr, parse } from '../js/portfolio/prices.js';
import { readFile } from '../js/portfolio/import.js';
import { yahoo, namePlate, shortName } from '../js/portfolio/stocks.js';
/* ---- invented files ---- */
const E = new TextEncoder(),
  esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function makeZip(files, packed = true) {
  const out = [],
    mid = [];
  let p = 0;
  for (const [n, t] of Object.entries(files)) {
    const name = E.encode(n),
      raw = E.encode(t),
      d = packed ? deflateRawSync(raw) : raw,
      h = Buffer.alloc(30),
      c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt16LE(packed ? 8 : 0, 8);
    h.writeUInt32LE(d.length, 18);
    h.writeUInt32LE(raw.length, 22);
    h.writeUInt16LE(name.length, 26);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(packed ? 8 : 0, 10);
    c.writeUInt32LE(d.length, 20);
    c.writeUInt32LE(raw.length, 24);
    c.writeUInt16LE(name.length, 28);
    c.writeUInt32LE(p, 42);
    out.push(h, name, d);
    mid.push(c, name);
    p += 30 + name.length + d.length;
  }
  const m = Buffer.concat(mid),
    e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0);
  e.writeUInt16LE(Object.keys(files).length, 10);
  e.writeUInt32LE(m.length, 12);
  e.writeUInt32LE(p, 16);
  return new Uint8Array(Buffer.concat([...out, m, e]));
}
const series = (d) => Math.round(Date.parse(d) / 864e5) + 25569,
  col = (i) => String.fromCharCode(65 + i);
const sheet = (rows) => ({
  'xl/workbook.xml': '<workbook/>',
  'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${rows.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => (typeof v === 'number' ? `<c r="${col(x)}${y + 1}"><v>${v}</v></c>` : v === '' ? `<c r="${col(x)}${y + 1}"/>` : `<c r="${col(x)}${y + 1}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`)).join('')}</row>`).join('')}</sheetData></worksheet>`,
});
const HEAD = [
  'Kunde-id',
  'Handelsdato',
  'Valørdato',
  'Type',
  'Instrument',
  'Instrumentets ISIN',
  'Instrumentvaluta',
  'Børsbeskrivelse',
  'Instrumentsymbol',
  'Begivenhed',
  'Beløb',
  'Ordre-ID',
  'Omregningssats',
];
const PEAK = { n: 'Fjeldtop Inc.', i: 'US0000000011', s: 'FJLD:xnas' },
  BIRCH = { n: 'Birkeskov Corp.', i: 'US0000000029', s: 'BIRK:xnys' },
  SPAC = { n: 'Tom Skal Holdings Corporation', i: 'KY0000000037', s: 'SKAL:xnys' },
  NEWEST = { n: 'Nyt Navn Inc', i: 'US0000000045', s: 'NYTN:xnas' };
let nr = 1000;
const S = (d, a, text, money, o = {}) => [
  '77',
  series(d),
  series(d),
  o.type || 'Handel',
  o.name || a?.n || '',
  a?.i || '',
  o.v || 'USD',
  'NASDAQ',
  o.sym || a?.s || '',
  text,
  money,
  'id' in o ? o.id : String(++nr),
  o.bankRate ?? 7,
];
const saxo = async (rows, name = 'uden-navn.bin') => readBrokerFile(name, makeZip(sheet([HEAD, ...rows])));
const NH = [
  'Id',
  'Bogføringsdag',
  'Handelsdag',
  'Valørdag',
  'Depot',
  'Transaktionstype',
  'Værdipapirer',
  'ISIN',
  'Antal',
  'Kurs',
  'Rente',
  'Samlede afgifter',
  'Valuta',
  'Beløb',
  'Valuta',
  'Indkøbsværdi',
  'Valuta',
  'Resultat',
  'Valuta',
  'Totalt antal',
  'Saldo',
  'Vekslingskurs',
  'Transaktionstekst',
  'Makuleringsdato',
  'Notanummer',
  'Verifikationsnummer',
  'Kurtage',
  'Valuta',
  'Middelkurs',
  'Oprindelig rente',
];
const N = (d, type, o = {}) => {
  const r = Array(30).fill('');
  Object.assign(r, {
    0: String(++nr),
    1: d,
    2: d,
    3: d,
    4: '55',
    5: type,
    6: o.name || '',
    7: o.isin || '',
    8: o.quantity ?? '',
    9: o.price ?? '',
    13: o.amount ?? '',
    14: o.v || 'DKK',
    16: o.moneyCurrency || '',
    19: o.total ?? '',
    21: o.rate ?? '',
    22: o.text || '',
    25: o.voucher || '',
    28: o.middleRate ?? '',
  });
  return r;
};
const nordnet = async (rows, { separator = '\t', code = 'utf16' } = {}) => {
  const t = [NH, ...rows].map((r) => r.join(separator)).join('\r\n') + '\r\n';
  return readBrokerFile(
    'x',
    code === 'utf16'
      ? new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(t, 'utf16le')]))
      : code === 'latin1'
        ? new Uint8Array(Buffer.from(t, 'latin1'))
        : E.encode(t),
  );
};
/* ---- made-up market: round prices, so that everything can be worked out in your head ---- */
const WEEKS = weekNr('2026-12-25') + 1,
  flat = (v, k, s = [], from = 0) => ({
    v,
    from,
    k: Array(WEEKS - from).fill(k),
    s,
    last: k,
    previous: k,
    date: '2026-12-24',
    d: [k, k],
    spread: 2,
  });
const market = (stocks = {}) =>
  new Market({
    stocks: {
      'USDDKK=X': flat('DKK', 7),
      'EURDKK=X': flat('DKK', 7.5),
      FJLD: flat('USD', 100),
      BIRK: flat('USD', 50),
      NYTN: flat('USD', 20),
      ...stocks,
    },
  });
const quantity = (r, i = PEAK.i) => r.now.find((x) => x.isin === i)?.quantity ?? 0,
  near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.01, `${m || ''} ${a} ≠ ${b}`);

test('numbers and dates: comma and point are not mixed up', () => {
  assert.equal(number('1,233.84', 'en'), 1233.84);
  assert.equal(number('1.596,58', 'da'), 1596.58);
  assert.equal(number('7,038', 'da'), 7.038);
  assert.equal(number('−12', 'da'), -12);
  assert.equal(numberStyle(['1,233.84', '60.10']), 'en');
  assert.equal(numberStyle(['1.233,84', '60,10']), 'da');
  assert.equal(date('44410'), '2021-08-02');
  assert.equal(date('2.8.2021'), '2021-08-02');
});
test('the file is recognised by its content, in both zip forms and three character sets', async () => {
  const r = [HEAD, S('2023-01-02', PEAK, 'Købt 3 @ 90.00 USD', -1900)];
  for (const packed of [true, false]) {
    const f = await readBrokerFile('noget.txt', makeZip(sheet(r), packed));
    assert.equal(f.broker, 'saxo');
    assert.equal(f.lines.length, 1);
  }
  const n = [
    N('2023-01-02', 'KØBT', {
      name: 'Fjeldtop',
      isin: PEAK.i,
      quantity: '3',
      price: '630,5',
      amount: '-1900',
      total: '3',
    }),
  ];
  for (const o of [{}, { separator: ';', code: 'utf8' }, { separator: ';', code: 'latin1' }]) {
    const f = await nordnet(n, o);
    assert.equal(f.broker, 'nordnet');
    assert.equal(f.lines[0].price, 630.5);
  }
});
test('wrong files give a message one can use', async () => {
  for (const [b, m] of [
    [new Uint8Array(), /tom/],
    [E.encode('%PDF-1.7 xx'), /PDF/],
    [E.encode('a;b\n1;2'), /ikke transaktioner fra Saxo eller Nordnet/],
    [
      makeZip(
        sheet([
          ['Navn', 'Tal'],
          ['x', 1],
        ]),
      ),
      /ikke transaktioner fra Saxo\. Hent/,
    ],
    [makeZip(sheet([HEAD])), /ingen rækker/],
    [makeZip(sheet([HEAD])).subarray(0, 300), /ikke hel/],
    [new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1]), /gamle format/],
  ])
    await assert.rejects(readBrokerFile('f', b), (e) => e instanceof FileError && m.test(e.message));
});
test('the account number is not stored', async () => {
  const f = await saxo([S('2023-01-02', PEAK, 'Købt 3 @ 90.00 USD', -1900)]);
  assert.ok(!JSON.stringify(f.lines).includes('"77"'));
});

test('split 3 for 1: the ratio comes from the price series, also when the file only says Aktiesplit', async () => {
  const f = await saxo([
    S('2022-01-03', PEAK, 'Købt 4 @ 300.00 USD', -8410),
    S('2022-08-25', PEAK, 'Aktiesplit', 0, { type: 'Corporate action', id: '0' }),
    S('2022-08-25', PEAK, 'Aktiesplit', 0, { type: 'Corporate action', id: '0', sym: 'FJ0:xetr' }),
    S('2022-08-25', PEAK, 'Købt 2 @ 101.00 USD', -1420),
    S('2023-01-04', PEAK, 'Solgt -5 @ 100.00 USD', 3490),
  ]);
  const m = market({ FJLD: flat('USD', 100, [['2022-08-25', 3]]) }),
    r = calculate({ files: [f], market: m });
  assert.equal(quantity(r), 4 * 3 + 2 - 5);
  assert.equal(r.look.length, 0);
  near(r.now[0].cost, ((8410 + 1420) * 9) / 14, 'kostpris');
  near(r.realised, 3490 - ((8410 + 1420) * 5) / 14, 'realised');
  const t = overTime(r, m),
    i = t.weeks.indexOf('2022-01-07');
  near(t.now[0].v[i], 12 * 100 * 7, 'old quantities fit the adjusted price series');
  assert.ok(r.notes.some((n) => /3 for 1/.test(n.text)));
});
test('omvendt split 1 for 10', async () => {
  const f = await saxo([S('2022-01-03', PEAK, 'Købt 50 @ 10.00 USD', -3500)]);
  assert.equal(
    quantity(calculate({ files: [f], market: market({ FJLD: flat('USD', 100, [['2023-05-02', 0.1]]) }) })),
    5,
  );
});
test('Yahoo’s correction after a spin-off does not change the number of shares', async () => {
  const f = await saxo([S('2021-01-04', PEAK, 'Købt 10 @ 103.20 USD', -7224)]);
  assert.equal(
    quantity(calculate({ files: [f], market: market({ FJLD: flat('USD', 100, [['2021-11-15', 1.032]]) }) })),
    10,
  );
});
test('split without a known ratio: worked out from one’s own trades, otherwise the user is asked', async () => {
  const earlier = [
    S('2022-01-03', PEAK, 'Købt 4 @ 400.00 USD', -11200),
    S('2022-06-01', PEAK, 'Aktiesplit', 0, { type: 'Corporate action', id: '0' }),
  ];
  let r = calculate({ files: [await saxo(earlier)], market: market() });
  assert.equal(quantity(r), 16);
  assert.match(r.notes[0].text, /4 for 1/);
  const unknown = market();
  unknown.a.delete('FJLD');
  r = calculate({ files: [await saxo(earlier)], market: unknown });
  const s = r.look.find((x) => x.kind === 'split');
  assert.ok(s);
  r = calculate({ files: [await saxo(earlier)], market: unknown, corrections: { split: { [s.field.key]: 5 } } });
  assert.equal(quantity(r), 20);
  assert.ok(!r.look.some((x) => x.kind === 'split'));
});
test('a Danish Nordnet file without a single row in kroner is still counted in kroner', async () => {
  const file = await nordnet([
    N('2024-03-04', 'KØBT', {
      name: 'Fjeldtop',
      isin: PEAK.i,
      quantity: 10,
      price: '100',
      v: 'USD',
      amount: '-1.001',
      moneyCurrency: 'USD',
    }),
  ]);
  assert.equal(file.lines.length, 1);
  assert.equal(file.lines[0].kind, 'buy');
  assert.equal(file.lines[0].moneyCurrency, undefined, 'the account is Danish, so nothing else is claimed');
  assert.equal(file.lines[0].money, undefined, 'dollars must not be read as kroner');
});

test('the same ISIN on Xetra and Nasdaq is one share, and amounts in euro become kroner', async () => {
  const f = await saxo([
      S('2022-01-03', PEAK, 'Købt 2 @ 95.00 EUR', -1440, { v: 'EUR', sym: 'FJ0:xetr', bankRate: 7.5 }),
      S('2022-02-03', PEAK, 'Købt 3 @ 1,100.50 USD', -23200),
      S('2023-02-03', PEAK, 'Solgt -1 @ 99.00 EUR', 735, { v: 'EUR', sym: 'FJ0:xetr', bankRate: 7.5 }),
    ]),
    r = calculate({ files: [f], market: market() });
  assert.equal(r.now.length, 1);
  assert.equal(r.now[0].quantity, 4);
  assert.equal(r.now[0].sym, 'FJLD');
  near(r.now[0].cost, ((1440 + 23200) * 4) / 5);
});
test('part sales, commission and sales on the same day in the right order', async () => {
  const f = await saxo([
      S('2022-03-01', PEAK, 'Købt 10 @ 100.00 USD', -7029, { id: '300' }),
      S('2022-03-01', PEAK, 'Solgt -10 @ 101.00 USD', 7041, { id: '301' }),
      S('2022-03-01', PEAK, 'Købt 6 @ 99.00 USD', -4187, { id: '302' }),
      S('2022-04-01', PEAK, 'Solgt -2 @ 110.00 USD', 1511, { id: '303' }),
    ]),
    r = calculate({ files: [f], market: market() });
  assert.equal(quantity(r), 4);
  near(r.now[0].cost, (4187 * 4) / 6);
  near(r.realised, 7041 - 7029 + 1511 - (4187 * 2) / 6);
});
test('merger: a purchase without money just before is the exchange, not new shares, and a new ISIN is found by checking the sums', async () => {
  const merger = [
    S('2021-02-01', SPAC, 'Købt 7 @ 11.00 USD', -560),
    S('2021-02-20', SPAC, 'Købt 5 @ 12.00 USD', -430),
    S('2021-05-31', SPAC, 'Købt 12 @ 15.00 USD', 0, { id: '0', bankRate: 1 }),
    S('2021-06-01', SPAC, 'Fusion', 0, { type: 'Corporate action', id: '0', bankRate: 1 }),
    S('2021-08-02', NEWEST, 'Købt 8 @ 14.00 USD', -800),
  ];
  let r = calculate({
    files: [await saxo([...merger, S('2021-11-09', NEWEST, 'Solgt -20 @ 21.00 USD', 2900)])],
    market: market(),
  });
  assert.equal(r.now.length, 0, 'nothing may be left in the old name');
  assert.equal(r.look.length, 0);
  assert.equal(r.earlier.length, 1);
  near(r.realised, 2900 - (560 + 430 + 800), 'the exchange is not new money');
  near(r.earlier[0].bought, 560 + 430 + 800);
  assert.ok(r.notes.some((n) => n.kind === 'swap' && /ikke et køb/.test(n.text)));
  assert.ok(r.notes.some((n) => /12 Tom Skal blev til 12 Nyt Navn/.test(n.text)));
  /* if they have not been sold yet, it cannot be worked out, and then you are asked. The count is still 12 and not 24 */
  r = calculate({ files: [await saxo(merger)], market: market() });
  assert.equal(quantity(r, SPAC.i), 12);
  const s = r.look.find((x) => x.kind === 'became');
  assert.ok(s);
  r = calculate({ files: [await saxo(merger)], market: market(), corrections: { became: { [s.field.key]: 'NYTN' } } });
  assert.equal(quantity(r, NEWEST.i), 20);
  assert.equal(quantity(r, SPAC.i), 0);
  assert.ok(!r.look.some((x) => x.kind === 'became'));
});
test('a change of ISIN booked as out and in without money, and a move between exchanges', async () => {
  const f = await saxo([
      S('2022-01-03', PEAK, 'Købt 9 @ 100.00 USD', -6300),
      S('2022-05-02', PEAK, 'Solgt -9 @ 100.00 USD', 0, { id: '0' }),
      S('2022-05-02', BIRCH, 'Købt 18 @ 50.00 USD', 0, { id: '0' }),
      S('2022-07-01', BIRCH, 'Solgt -18 @ 50.00 USD', 0, { id: '0' }),
      S('2022-07-01', BIRCH, 'Købt 18 @ 50.00 USD', 0, { id: '0', sym: 'BIRK:xnas' }),
    ]),
    r = calculate({ files: [f], market: market() });
  assert.deepEqual(
    r.now.map((x) => [x.name, x.quantity]),
    [['Birkeskov', 18]],
  );
  near(r.now[0].cost, 6300);
  assert.equal(r.realised, 0);
});
test('names in the file: new symbol and delisting', () => {
  assert.deepEqual(namePlate('**See XYZ:xnys (Fjeld Inc.)'), {
    name: 'Fjeld Inc.',
    newestSym: 'XYZ:xnys',
    delisted: null,
  });
  assert.equal(namePlate('*Delisted 20250303 (Fjeld Inc.)').delisted, '2025-03-03');
  assert.equal(yahoo('NOVOb:xcse'), 'NOVO-B.CO');
  assert.equal(yahoo('FJ0:xetr'), 'FJ0.DE');
  assert.equal(yahoo('FJLD:xnas'), 'FJLD');
  assert.equal(shortName('Fjeldtop Exploration Technologies Corp. - FjeldX'), 'FjeldX');
});

test('two overlapping extracts count nothing twice', async () => {
  const a = S('2022-01-03', PEAK, 'Købt 4 @ 100.00 USD', -2800),
    b = S('2022-02-03', PEAK, 'Købt 4 @ 100.00 USD', -2800),
    c = S('2022-03-03', PEAK, 'Solgt -1 @ 100.00 USD', 700),
    d = S('2022-01-05', PEAK, 'Overførsel ind 5 @ 100.00 USD', 0, { id: '0' });
  const old = await saxo([b, d, a]),
    newer = await saxo([c, b, d]),
    r = calculate({ files: [old, newer], market: market() });
  assert.equal(quantity(r), 12);
  assert.deepEqual(difference(r, calculate({ files: [old, newer, newer], market: market() })), []);
  assert.ok(!contains(newer, old));
  assert.ok(contains(await saxo([a, b, c, d]), old));
  assert.deepEqual(
    difference(calculate({ files: [old], market: market() }), r).map((x) => [x.kind, x.from, x.to]),
    [['quantity', 13, 12]],
  );
  const sameOf = await saxo([a, a]);
  assert.equal(
    quantity(calculate({ files: [sameOf], market: market() })),
    8,
    'two identical part trades in the same file are two trades',
  );
});
test('two brokers are added together, and shares moved between them keep their purchase price', async () => {
  const s = await saxo([
      S('2023-05-01', PEAK, 'Overførsel ind 6 @ 120.00 USD', 0, { id: '0' }),
      S('2023-06-01', PEAK, 'Købt 1 @ 100.00 USD', -720),
    ]),
    n = await nordnet([
      N('2023-01-02', 'KØBT', {
        name: 'Fjeldtop',
        isin: PEAK.i,
        quantity: '10',
        price: '90',
        amount: '-6400',
        total: '10',
      }),
      N('2023-04-27', 'UDTAG OVERFØRSEL', { name: 'Fjeldtop', isin: PEAK.i, quantity: '6', total: '4' }),
    ]),
    r = calculate({ files: [s, n], market: market() });
  assert.equal(quantity(r), 11);
  assert.deepEqual(
    r.now[0].atBroker.map((v) => [v.m, v.quantity]),
    [
      ['saxo', 7],
      ['nordnet', 4],
    ],
  );
  near(r.now[0].cost, 6400 + 720);
  assert.equal(r.look.length, 0);
  const alone = calculate({ files: [s], market: market() }),
    f = alone.look.find((x) => x.kind === 'moved');
  assert.ok(f);
  near(alone.now[0].cost, 6 * 120 * 7 + 720);
  near(
    calculate({ files: [s], market: market(), corrections: { paid: { [f.field.key]: 50 } } }).now[0].cost,
    6 * 50 * 7 + 720,
  );
});
test('Nordnet: the purchase price uses the rate the money was exchanged at, also when the exchange comes afterwards', async () => {
  const f = await nordnet([
      N('2023-07-31', 'KØB VALUTA', { amount: '1000', v: 'USD', rate: '6,8', voucher: '1' }),
      N('2023-07-31', 'SALG VALUTA', { amount: '-6800', rate: '0,147', voucher: '1' }),
      N('2023-07-31', 'KØBT', {
        name: 'Fjeldtop',
        isin: PEAK.i,
        quantity: '5',
        price: '178',
        amount: '-900',
        v: 'USD',
        moneyCurrency: 'USD',
        middleRate: '6,7',
        total: '5',
      }),
      N('2023-08-31', 'KØBT', {
        name: 'Fjeldtop',
        isin: PEAK.i,
        quantity: '2',
        price: '150',
        amount: '-300',
        v: 'USD',
        moneyCurrency: 'USD',
        middleRate: '6,9',
        total: '7',
      }),
      N('2023-09-12', 'KØB VALUTA', { amount: '200', v: 'USD', rate: '7,1', voucher: '2' }),
      N('2023-09-12', 'SALG VALUTA', { amount: '-1420', rate: '0,1408', voucher: '2' }),
    ]),
    r = calculate({ files: [f], market: market() });
  assert.equal(quantity(r), 7);
  near(r.now[0].cost, 900 * 6.8 + 100 * 6.8 + 200 * 7.1);
});
test('Nordnet: voting rights are not shares, voided rows do not count, and Totalt antal is the check', async () => {
  const purchase = N('2023-01-02', 'KØBT', {
      name: 'Fjeldtop',
      isin: PEAK.i,
      quantity: '9',
      price: '700',
      amount: '-900',
      total: '9',
    }),
    voided = N('2023-01-03', 'KØBT', {
      name: 'Fjeldtop',
      isin: PEAK.i,
      quantity: '2',
      price: '100',
      amount: '-200',
      total: '11',
    });
  voided[23] = '2023-01-04';
  const f = await nordnet([
      N('2025-10-02', 'FISSION INDLÆG', {
        name: 'Fjeldtop Voting Right',
        quantity: '9',
        v: 'USD',
        amount: '0',
        text: 'VOTING RIGHT DISTRIBUTION',
      }),
      N('2025-11-04', 'RENSNING OVERF. VP', { name: 'Fjeldtop Voting Right', quantity: '9', v: 'USD', amount: '0' }),
      voided,
      purchase,
    ]),
    r = calculate({ files: [f], market: market(), corrections: { price: { [PEAK.i]: { sym: 'FJLD' } } } });
  assert.equal(r.now.length, 1);
  assert.equal(quantity(r), 9);
  assert.deepEqual(r.look, []);
  assert.equal(f.others.find((a) => /Stemmeret/.test(a.reason)).quantity, 2);
  purchase[19] = '12';
  assert.ok(calculate({ files: [await nordnet([purchase])], market: market() }).look.some((x) => x.kind === 'check'));
});
test('Nordnet: a split in two rows', async () => {
  const f = await nordnet([
    N('2023-01-02', 'KØBT', {
      name: 'Fjeldtop',
      isin: PEAK.i,
      quantity: '9',
      price: '700',
      amount: '-900',
      total: '9',
    }),
    N('2024-01-02', 'SPLIT UDTAG VP', { name: 'Fjeldtop', isin: PEAK.i, quantity: '9', total: '0' }),
    N('2024-01-02', 'SPLIT INDLÆG VP', { name: 'Fjeldtop', isin: PEAK.i, quantity: '90', total: '90' }),
  ]);
  for (const s of [[], [['2023-12-29', 10]]]) {
    const r = calculate({ files: [f], market: market({ FJLD: flat('USD', 100, s) }) });
    assert.equal(quantity(r), 90);
    near(r.now[0].cost, 900);
  }
});
test('sold more than was bought: it is said out loud', async () => {
  const r = calculate({
    files: [
      await saxo([
        S('2022-01-03', PEAK, 'Købt 2 @ 100.00 USD', -1400),
        S('2022-02-03', PEAK, 'Solgt -5 @ 100.00 USD', 3500),
      ]),
    ],
    market: market(),
  });
  assert.equal(r.now.length, 0);
  assert.match(r.look[0].heading, /mangler køb/);
});
test('rows that are not understood are shown', async () => {
  const r = calculate({
    files: [
      await saxo([
        S('2022-01-03', PEAK, 'Købt 2 @ 100.00 USD', -1400),
        S('2022-02-03', PEAK, 'Mystisk begivenhed', 0, { type: 'Corporate action', id: '0' }),
      ]),
    ],
    market: market(),
  });
  assert.equal(quantity(r), 2);
  assert.ok(r.look.some((x) => /Mystisk/.test(x.text)));
});
test('a share without a price, and a symbol that has moved on to another company', async () => {
  const f = await saxo([
      S('2022-01-03', PEAK, 'Købt 2 @ 10.00 USD', -141),
      S('2024-01-03', PEAK, 'Købt 2 @ 30.00 USD', -421),
    ]),
    m = market();
  m.a.delete('FJLD');
  for (const mm of [m, market()]) {
    const r = calculate({ files: [f], market: mm }),
      x = r.now[0];
    assert.equal(x.sym, null);
    near(x.value, 4 * 30 * 7);
    assert.ok(r.look.some((s) => s.kind === 'price'));
    const t = overTime(r, mm);
    assert.ok(t.now[0].estimate);
    const middle = t.now[0].v[t.weeks.indexOf('2023-01-06')];
    assert.ok(middle > 2 * 19 * 7 && middle < 2 * 21 * 7, 'a line between one’s own trades');
  }
  near(calculate({ files: [f], market: m, corrections: { price: { [PEAK.i]: { price: 12 } } } }).value, 4 * 12 * 7);
});
test('the portfolio over time ends exactly at today’s value', async () => {
  const f = await saxo([
      S('2021-01-04', PEAK, 'Købt 3 @ 100.00 USD', -2110),
      S('2021-06-04', BIRCH, 'Købt 4 @ 50.00 USD', -1410),
      S('2022-06-03', BIRCH, 'Solgt -4 @ 50.00 USD', 1390),
    ]),
    m = market(),
    r = calculate({ files: [f], market: m }),
    t = overTime(r, m);
  near(t.now[0].v.at(-1), r.value);
  near(t.now[0].c.at(-1), r.cost);
  assert.equal(t.earlier.length, 1);
  near(t.earlier[0].v[t.weeks.indexOf('2021-12-31')], 4 * 50 * 7);
  assert.equal(t.earlier[0].v.at(-1), 0);
  assert.equal(t.weeks[0], '2021-01-08');
});
test('Yahoo’s answer becomes a series with weeks, splits and daily swings', () => {
  const t = (d) => Date.parse(d + 'T14:30Z') / 1000,
    q = (d, c) => ({
      chart: {
        result: [
          {
            meta: { currency: 'USD', regularMarketPrice: 12, regularMarketTime: t('2020-08-21'), gmtoffset: 0 },
            timestamp: d.map(t),
            indicators: { quote: [{ close: c }] },
            events: { splits: { a: { date: t('2020-08-12'), numerator: 4, denominator: 1 } } },
          },
        ],
      },
    });
  const r = parse(
    q(['2020-08-03', '2020-08-10', '2020-08-17', '2020-08-21'], [10, null, 11, 12]),
    q(['2020-08-20', '2020-08-21'], [11, 12]),
  );
  assert.deepEqual(
    [r.from, r.k, r.s, r.last, r.previous, r.date],
    [0, [10, 10, 12], [['2020-08-12', 4]], 12, 11, '2020-08-21'],
  );
  assert.equal(parse({ chart: { result: null } }), null);
});

test('a symbol the user has chosen stands, also when the prices are far from the trade', async () => {
  const f = await saxo([S('2022-01-03', PEAK, 'Købt 2 @ 700.00 USD', -9800)]),
    m = market();
  assert.equal(calculate({ files: [f], market: m }).now[0].source, 'trade');
  const r = calculate({ files: [f], market: m, corrections: { price: { [PEAK.i]: { sym: 'NYTN' } } } });
  assert.equal(r.now[0].source, 'market');
  near(r.now[0].value, 2 * 20 * 7);
  assert.equal(r.look.length, 0);
});

test('a merger where only the counts are known: the old shares are counted as the new ones back in time too', () => {
  const line = (o) => ({ m: 'saxo', account: 'k', sym: null, currency: 'USD', price: 0, ...o }),
    r = calculate({
      files: [
        {
          broker: 'saxo',
          from: '2026-01-05',
          to: '2026-06-02',
          lines: [
            line({
              id: '1',
              kind: 'buy',
              date: '2026-01-05',
              isin: PEAK.i,
              name: 'Peak',
              quantity: 40,
              price: 5,
              money: -1400,
            }),
            line({ id: '0', kind: 'swap', date: '2026-06-01', isin: PEAK.i, name: 'Peak', text: 'Fusion' }),
            line({ kind: 'buy', date: '2026-06-02', isin: NEWEST.i, sym: NEWEST.s, name: 'Nyt Navn', quantity: 10 }),
          ],
        },
      ],
      market: market(),
    });
  assert.deepEqual(
    r.now.map((x) => [x.isin, x.quantity]),
    [[NEWEST.i, 10]],
  );
  const t = overTime(r, market()),
    v = t.now[0].v[t.weeks.findIndex((d) => d >= '2026-03-04')];
  near(v, 10 * 20 * 7, 'ten new shares in March, not forty');
});

/* Yahoo's weekly bars begin at midnight in the exchange's own zone, and gmtoffset is only what the offset is today */
const weekly = (zone, offset, bars, more = {}) => ({
  chart: {
    result: [
      {
        meta: {
          currency: 'USD',
          exchangeTimezoneName: zone,
          gmtoffset: offset,
          regularMarketPrice: 9,
          regularMarketTime: Date.parse('2026-12-24T18:00Z') / 1000,
          ...more,
        },
        timestamp: bars.map((b) => Date.parse(b[0]) / 1000),
        indicators: { quote: [{ close: bars.map((b) => b[1]) }] },
      },
    ],
  },
});
test('a week stays the same week in summer and winter, for shares and for currencies', () => {
  const at = (r, friday) => r.k[weekNr(friday) - r.from];
  for (const [zone, winter, summer, S1, W1] of [
    ['America/New_York', -18000, -14400, '2026-07-06T04:00Z', '2026-11-02T05:00Z'],
    ['Europe/Copenhagen', 3600, 7200, '2026-07-05T22:00Z', '2026-11-01T23:00Z'],
    ['Europe/London', 0, 3600, '2026-07-05T23:00Z', '2026-11-02T00:00Z'],
  ])
    for (const offset of [winter, summer]) {
      const r = parse(
        weekly(zone, offset, [
          [new Date(Date.parse(S1) - 7 * 864e5), 4],
          [S1, 5],
          [new Date(Date.parse(S1) + 7 * 864e5), 5.5],
          [W1, 6],
        ]),
      );
      assert.equal(at(r, '2026-07-03'), 4);
      assert.equal(at(r, '2026-07-10'), 5, `${zone} in summer, fetched at ${offset}`);
      assert.equal(at(r, '2026-11-06'), 6, `${zone} in winter, fetched at ${offset}`);
      assert.equal(r.k.at(-1), 6);
    }
});
test('a currency from outside is letters and nothing else', () => {
  const v = (currency) =>
    parse({ chart: { result: [{ meta: { currency, regularMarketPrice: 5, regularMarketTime: 1780000000 } }] } }).v;
  assert.equal(v('USD'), 'USD');
  assert.equal(v('GBp'), 'GBP');
  assert.equal(v('<img src=x onerror=alert(1)>'), undefined);
});
test('a symbol without a single price or time is no series', () => {
  const r = parse(weekly('America/New_York', -18000, [], { regularMarketTime: undefined }));
  assert.equal(r, null);
});
test('the page fetches the exchange rates a Saxo file needs before it tells the currency', async () => {
  const known = market(),
    read = async (money) => {
      const m = new Market(),
        asked = [],
        r = await readFile('x.bin', makeZip(sheet([HEAD, S('2023-01-02', PEAK, 'Købt 3 @ 90.00 USD', money)])), {
          market: m,
          rates: async (pairs) => {
            for (const p of pairs.filter(Boolean)) {
              asked.push(p);
              if (known.series(p)) m.lay({ stocks: { [p]: known.series(p) } });
            }
          },
        });
      return [asked, r.file.lines[0].moneyCurrency || 'DKK'];
    };
  assert.deepEqual(await read(-1890), [['USDDKK=X'], 'DKK'], 'kroner: one rate is enough');
  const [asked, currency] = await read(-252);
  assert.equal(currency, 'EUR');
  assert.ok(asked.includes('EURDKK=X'));
});
