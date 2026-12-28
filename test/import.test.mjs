// The files below are invented, in the layouts described in js/portfolio/formats.js.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  readFile,
  readGuess,
  remember,
  applyMapping,
  template,
  alreadyIn,
  accountCurrency,
} from '../js/portfolio/import.js';
import { number, day, dateOrder, kindOf, yahooSymbol } from '../js/portfolio/generic.js';
import { calculate } from '../js/portfolio/engine.js';
import { setLanguage } from '../js/i18n.js';
import { market, flat, bytes } from './helpers.mjs';
afterEach(() => setLanguage('da'));
const read = (text, o) => readFile('trades.csv', bytes(text), o),
  /* also when the page would have asked first: the guess as it is */
  readAll = async (text) => {
    const r = await read(text);
    return r.file || readGuess(r.guess, 'x');
  },
  short = (f) => f.lines.map((l) => [l.kind, l.date, l.ysym || l.isin, l.quantity, l.price, l.currency]);

test('numbers, dates and words from many places', () => {
  assert.equal(number('$1,234.50'), 1234.5);
  assert.equal(number('(12.5)'), -12.5);
  assert.equal(number('1.234,50-', 'da'), -1234.5);
  assert.equal(number('1’234.50'.replace('’', "'")), 1234.5);
  assert.equal(number(''), null);
  assert.equal(number('abc'), null);
  assert.equal(day('04/03/2024', 'mdy'), '2024-04-03');
  assert.equal(day('04/03/2024', 'dmy'), '2024-03-04');
  assert.equal(day('2024-03-04T10:11:12Z'), '2024-03-04');
  assert.equal(day('20240304'), '2024-03-04');
  assert.equal(day('Mar 4, 2024'), '2024-03-04');
  assert.equal(day('4. marts 2024'), '2024-03-04');
  assert.equal(day('31/02/2024'), null);
  assert.equal(day('45355'), '2024-03-04');
  assert.deepEqual(dateOrder(['04/13/2024', '01/02/2024']), { order: 'mdy', sure: true });
  assert.equal(dateOrder(['04/03/2024']).sure, false);
  assert.equal(dateOrder(['04.03.2024']).sure, true);
  for (const w of [
    'Buy',
    'BOUGHT',
    'Market buy',
    'Köp',
    'Køb',
    'KJØPT',
    'Kauf',
    'Koop',
    'Achat',
    'Compra',
    'Reinvest Shares',
  ])
    assert.equal(kindOf(w), 'buy', w);
  for (const w of ['Sell', 'Limit sell', 'Sälj', 'Salg', 'Verkauf', 'Verkoop', 'Vente'])
    assert.equal(kindOf(w), 'sell', w);
  for (const [w, k] of [
    ['Dividend (Ordinary)', 'dividend'],
    ['Utdelning', 'dividend'],
    ['Withholding tax', 'tax'],
    ['Deposit', 'cash'],
    ['Interest on cash', 'interest'],
    ['Stock split', 'split'],
    ['Currency conversion', 'currency'],
    ['Example: Buy', 'ignore'],
    ['B', 'buy'],
    ['S', 'sell'],
    ['Reinvest Dividend', 'reinvested'],
    ['Dividend reinvestment', 'reinvested'],
    ['Reverse split', 'split'],
    ['Cancelled buy', null],
    ['Buy cancelled, sold', null],
    ['Køb annulleret', null],
    ['Reversal', null],
    ['Blorp', null],
  ])
    assert.equal(kindOf(w), k, w);
});
test('a ticker gets the ending of its exchange', () => {
  assert.equal(yahooSymbol('VOLV B', 'SEK'), 'VOLV-B.ST');
  assert.equal(yahooSymbol('BRK.B', 'USD'), 'BRK-B');
  assert.equal(yahooSymbol('HILL', 'GBP'), 'HILL.L');
  assert.equal(yahooSymbol('HILL', 'EUR'), null);
  assert.equal(yahooSymbol('HILL.DE', 'EUR'), 'HILL.DE');
});

test('Trading 212: pence, fees in the total, and dividends', async () => {
  const { file: f } =
    await read(`Action,Time,ISIN,Ticker,Name,No. of shares,Price / share,Currency (Price / share),Exchange rate,Result,Currency (Result),Total,Currency (Total),Notes,ID
Market buy,2024-03-04 10:00:00,US0000000011,HILL,"Hilltop, Inc.",10,80.00,USD,1.25000,,,641.00,"GBP",,E1
Limit sell,2024-05-06 10:00:00,GB0000000029,FOLD,Fold plc,100,250.00,GBX,1,,,249.50,"GBP",,E2
Dividend (Ordinary),2024-06-01 08:00:00,US0000000011,HILL,Hilltop,10,0.20,USD,Not available,,,1.36,"GBP",,
Deposit,2024-01-01 08:00:00,,,,,,,,,,500.00,"GBP",Bank Transfer,E0
`);
  assert.equal(f.format, 'trading212');
  assert.equal(f.broker, 'Trading 212');
  assert.deepEqual(short(f).slice(0, 2), [
    ['buy', '2024-03-04', 'HILL', 10, 80, 'USD'],
    ['sell', '2024-05-06', 'FOLD.L', 100, 2.5, 'GBP'],
  ]);
  assert.equal(f.lines[0].money, -641);
  assert.equal(f.lines[0].moneyCurrency, 'GBP');
  assert.equal(f.lines[1].money, 249.5);
  assert.equal(f.lines[2].kind, 'dividend');
  assert.equal(f.others[0].quantity, 1);
});
test('Avanza: Swedish words, decimal comma, and the account number is not kept', async () => {
  const { file: f } =
    await read(`Datum;Konto;Typ av transaktion;Värdepapper/beskrivning;Antal;Kurs;Belopp;Transaktionsvaluta;Courtage (SEK);Valutakurs;Instrumentvaluta;ISIN;Resultat
2024-03-04;9988776;Köp;Hilltop;10;80,00;-8420,5;SEK;20,5;10,50;USD;US0000000011;-
2024-04-04;9988776;Sälj;Fold B;-5;12,50;61,5;SEK;1;;SEK;SE0000000029;3
2024-04-05;9988776;Insättning;Insättning;;;1000;SEK;;;;;-
`);
  assert.equal(f.format, 'avanza');
  assert.deepEqual(short(f), [
    ['buy', '2024-03-04', 'US0000000011', 10, 80, 'USD'],
    ['sell', '2024-04-04', 'SE0000000029', 5, 12.5, 'SEK'],
  ]);
  assert.equal(f.lines[0].money, -8420.5);
  assert.equal(f.lines[0].moneyCurrency, 'SEK');
  assert.ok(!JSON.stringify(f).includes('9988776'));
});
test('Schwab: month first, dollars and the fee', async () => {
  const { file: f } = await read(`"Date","Action","Symbol","Description","Quantity","Price","Fees & Comm","Amount"
"04/03/2024","Buy","HILL","HILLTOP INC","10","$80.00","$1.50","-$801.50"
"05/03/2024","Sell","HILL","HILLTOP INC","4","$90.00","","$360.00"
"06/03/2024","Qualified Dividend","HILL","HILLTOP INC","","","","$3.00"
"06/04/2024","MoneyLink Transfer","","FUNDS RECEIVED","","","","$500.00"
`);
  assert.equal(f.format, 'schwab');
  assert.deepEqual(short(f).slice(0, 2), [
    ['buy', '2024-04-03', 'HILL', 10, 80, 'USD'],
    ['sell', '2024-05-03', 'HILL', 4, 90, 'USD'],
  ]);
  const r = calculate({ files: [f], market: market({}, 'USD') });
  assert.equal(r.now[0].quantity, 6);
  assert.ok(Math.abs(r.cost - 801.5 * 0.6) < 1e-6);
});
test('Interactive Brokers’ activity statement: only the orders for shares', async () => {
  const { file: f } = await read(`Statement,Header,Field Name,Field Value
Statement,Data,Title,Activity Statement
Trades,Header,DataDiscriminator,Asset Category,Currency,Symbol,Date/Time,Quantity,T. Price,C. Price,Proceeds,Comm/Fee,Basis,Realized P/L,Code
Trades,Data,Order,Stocks,USD,HILL,"2024-03-04, 10:00:00","1,000",80,81,-80000,-1,80001,0,O
Trades,Data,Trade,Stocks,USD,HILL,"2024-03-04, 10:00:00","1,000",80,81,-80000,-1,80001,0,O
Trades,SubTotal,,Stocks,USD,HILL,,"1,000",,,-80000,-1,80001,0,
Trades,Data,Order,Stocks,USD,HILL,"2024-05-06, 11:00:00",-300,90,91,27000,-1,-24000,2999,C
Trades,Data,Order,Forex,USD,EUR.USD,"2024-05-06, 11:00:00",-300,1.1,,330,-2,,,
Dividends,Header,Currency,Date,Description,Amount
`);
  assert.equal(f.format, 'ibkr-activity');
  assert.deepEqual(short(f), [
    ['buy', '2024-03-04', 'HILL', 1000, 80, 'USD'],
    ['sell', '2024-05-06', 'HILL', 300, 90, 'USD'],
  ]);
  assert.equal(f.lines[0].fee, 1);
});
test('DEGIRO’s account statement: trades from the sentence, costs from their own rows', async () => {
  const { file: f } = await read(`Datum,Tijd,Valutadatum,Product,ISIN,Omschrijving,FX,Mutatie,,Saldo,,Order Id
04-03-2024,15:30,04-03-2024,HILLTOP INC,US0000000011,DEGIRO transactiekosten,,EUR,"-0,50",EUR,"100,00",abc-1
04-03-2024,15:30,04-03-2024,HILLTOP INC,US0000000011,"Koop 8 @ 13,93 USD",,USD,"-111,44",USD,"0,00",abc-1
06-05-2024,16:30,06-05-2024,HILLTOP INC,US0000000011,"Verkoop 3 @ 15,00 USD",,USD,"45,00",USD,"0,00",abc-2
07-05-2024,16:30,07-05-2024,,,iDEAL storting,,EUR,"100,00",EUR,"0,00",
`);
  assert.equal(f.format, 'degiro');
  assert.deepEqual(short(f), [
    ['buy', '2024-03-04', 'US0000000011', 8, 13.93, 'USD'],
    ['sell', '2024-05-06', 'US0000000011', 3, 15, 'USD'],
  ]);
  assert.equal(f.lines[0].fee, 0.5);
  assert.equal(f.lines[0].feeCur, 'EUR');
});

const UNKNOWN = `Account statement
Period;2024

Trade date;Side;Security;Units;Unit price;Currency;Commission
05/06/2024;T1;Hilltop;10;80,50;USD;2,00
07/06/2024;T2;Hilltop;4;90,00;USD;2,00
`;
test('an unknown file is guessed, corrected once, and then remembered', async () => {
  const r = await read(UNKNOWN);
  assert.ok(r.guess);
  const g = r.guess;
  assert.equal(g.decimal, 'da');
  assert.deepEqual(
    [
      g.columns.date,
      g.columns.type,
      g.columns.name,
      g.columns.quantity,
      g.columns.price,
      g.columns.currency,
      g.columns.fee,
    ],
    [0, 1, 2, 3, 4, 5, 6],
  );
  assert.ok(g.unsure.includes('dateOrder'));
  assert.deepEqual(g.strange.sort(), ['T1', 'T2']);
  g.dateOrder = 'mdy';
  g.words = { T1: 'buy', T2: 'sell' };
  const f = readGuess(g, 'Village bank');
  assert.deepEqual(
    f.lines.map((l) => [l.kind, l.date, l.quantity, l.price, l.fee, l.m]),
    [
      ['buy', '2024-05-06', 10, 80.5, 2, 'Village bank'],
      ['sell', '2024-07-06', 4, 90, 2, 'Village bank'],
    ],
  );
  const mapping = remember(g, 'Village bank'),
    again = await read(UNKNOWN.replace('10;80,50', '12;81,50'), { mappings: { [g.signature]: mapping } });
  assert.equal(again.file.broker, 'Village bank');
  assert.equal(again.file.lines[0].quantity, 12);
  assert.equal(again.file.lines[0].date, '2024-05-06');
  assert.ok(!JSON.stringify(mapping).includes('Hilltop'));
  assert.equal(applyMapping(g, mapping).dateOrder, 'mdy');
});
test('without a column for buy and sell the sign tells', async () => {
  const r = await read('Date\tTicker\tShares\tPrice\n2024-03-04\tHILL\t10\t80.5\n2024-05-06\tHILL\t-4\t90.25\n'),
    f = readGuess({ ...r.guess, currency: 'USD' }, 'x');
  assert.deepEqual(short(f), [
    ['buy', '2024-03-04', 'HILL', 10, 80.5, 'USD'],
    ['sell', '2024-05-06', 'HILL', 4, 90.25, 'USD'],
  ]);
});
test('a trade that was called off, and dividends that became shares: nothing is guessed', async () => {
  const f = (
    await readAll(`Date,Type,Ticker,Quantity,Price,Amount,Currency
2024-03-04,Buy,HILL,10,80,-800,USD
2024-03-05,Buy cancelled,HILL,10,80,800,USD
2024-06-03,Dividend reinvestment,HILL,0.5,90,-45,USD
2024-06-03,Dividend reinvestment,HILL,,,45,USD
2024-09-03,Reinvest dividend,HILL,2,,,USD
`)
  ).lines.map((l) => [l.kind, l.date, l.quantity, l.price]);
  assert.deepEqual(f, [
    ['buy', '2024-03-04', 10, 80],
    ['unknown', '2024-03-05', 10, undefined],
    ['buy', '2024-06-03', 0.5, 90],
    ['dividend', '2024-06-03', undefined, undefined],
    ['unknown', '2024-09-03', 2, undefined],
  ]);
});
test('a file with nothing but rows nobody knows still says which days it is about', async () => {
  const f = await readAll(
    'Date,Type,Ticker,Quantity,Price,Currency\n2024-03-04,Blorp,HILL,10,80,USD\n2024-03-09,Blorp,HILL,10,80,USD\n',
  );
  assert.deepEqual([f.from, f.to, f.lines.length], ['2024-03-04', '2024-03-09', 2]);
});
test('a file that is something else gets an answer that helps', async () => {
  await assert.rejects(read('name;colour\nhouse;red\nboat;blue\n'), /ingen handler/);
  await assert.rejects(read('%PDF-1.4 x'), /PDF/);
});
test('text from a file stays text', async () => {
  const r = await read(
    'Date,Type,Name,Quantity,Price,Currency\n2024-03-04,Buy,<img src=x onerror=alert(1)>,1,2,USD\n2024-03-05,Buy,Fold & Sons,1,2,USD\n',
  );
  const f = readGuess(r.guess, '<b>me</b>');
  assert.ok(!/[<>|]/.test(f.broker));
});
test('the template can be filled in and read again, in both languages, and its examples are skipped', async () => {
  for (const [l, row] of [
    ['da', '2026-02-03;Køb;HILL;;Hilltop;3;80,25;USD;1,5;USD;Landbobanken\r\n'],
    ['en', '2026-02-03,Buy,HILL,,Hilltop,3,80.25,USD,1.5,USD,Landbobanken\r\n'],
  ]) {
    setLanguage(l);
    const t = template();
    await assert.rejects(read(t));
    const { file: f } = await read(t + row);
    assert.deepEqual(short(f), [['buy', '2026-02-03', 'HILL', 3, 80.25, 'USD']], l);
    assert.equal(f.lines[0].m, 'Landbobanken');
    assert.equal(f.lines[0].fee, 1.5);
  }
});
test('the same trades under another name are found', () => {
  const l = [1, 2, 3].map((i) => ({
      isin: 'US0000000011',
      date: '2024-03-0' + i,
      kind: 'buy',
      quantity: i,
      price: 80,
    })),
    a = { broker: 'A', lines: l },
    b = { broker: 'B', lines: l };
  assert.equal(alreadyIn(b, [a]), a);
  assert.equal(alreadyIn(a, [a]), null);
  assert.equal(alreadyIn({ broker: 'B', lines: l.slice(0, 2) }, [a]), null);
});
test('the currency of a Saxo account is told from the amounts', () => {
  const l = (k) => [{ kind: 'buy', date: '2024-03-04', quantity: 10, price: 80, currency: 'USD', money: -800 * k }];
  assert.equal(accountCurrency(l(7.02), market()), 'DKK');
  assert.equal(accountCurrency(l(7 / 7.5), market()), 'EUR');
  assert.equal(accountCurrency(l(55), market()), 'DKK');
});
