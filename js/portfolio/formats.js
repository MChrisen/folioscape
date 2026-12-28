// Exports that are recognised by their headings, so no columns have to be pointed out. Only formats with a public example are here; `source` says where it was seen.
// None of them has been tried on a real account's file by the project. If a broker changes its headings, the file goes through the general reader and the mapping step instead.
//   needs    headings that must all be there (lower case)
//   columns  field → heading
//   shape    optional: rewrites the rows to a plain table first
import { number } from './generic.js';
const GF = 'https://github.com/dickwolff/Export-To-Ghostfolio/tree/main/samples',
  IB = 'https://github.com/oittaa/ibkr-report-parser/tree/master/tests/test-data';
/* Interactive Brokers' activity statement is many tables in one file. Only the orders for shares are kept, and the tables may have different columns */
function activity(rows) {
  const out = [['Date/Time', 'Symbol', 'Quantity', 'T. Price', 'Currency', 'Comm/Fee']];
  let head = null;
  for (const r of rows) {
    if (r[0] !== 'Trades') continue;
    if (r[1] === 'Header') {
      head = r;
      continue;
    }
    if (r[1] !== 'Data' || !head || r[head.indexOf('DataDiscriminator')] !== 'Order') continue;
    const f = (n) => r[head.indexOf(n)] ?? '';
    if (!/^stocks/i.test(f('Asset Category'))) continue;
    out.push([f('Date/Time'), f('Symbol'), f('Quantity'), f('T. Price'), f('Currency'), f('Comm/Fee')]);
  }
  return out;
}
/* DEGIRO's account statement writes the trade as a sentence, "Koop 8 @ 13,93 USD", and the costs as rows of their own with the same order id */
function degiro(rows) {
  const h = rows[0].map((x) => x.toLowerCase()),
    i = (n) => h.findIndex((x) => n.includes(x)),
    d = i(['datum', 'date']),
    t = i(['tijd', 'time']),
    p = i(['product']),
    s = i(['isin']),
    o = i(['omschrijving', 'description']),
    m = i(['mutatie', 'change']),
    n = i(['order id']),
    out = [['Date', 'Type', 'Product', 'ISIN', 'Quantity', 'Price', 'Currency', 'Fee', 'Fee currency', 'Id']],
    costs = new Map();
  for (const r of rows.slice(1))
    if (/transactiekosten|transaction (fee|cost)|transaction and\/or third/i.test(r[o] || '') && r[n]) {
      const c = costs.get(r[n]) || { sum: 0, cur: r[m] };
      c.sum += Math.abs(number(r[m + 1], 'da') || 0);
      costs.set(r[n], c);
    }
  for (const r of rows.slice(1)) {
    const x = /^(?:.*:\s*)?(koop|verkoop|buy|sell)\s+([\d.,]+)\s+(?:.*?)@\s*([\d.,]+)\s*([A-Z]{3})/i.exec(r[o] || '');
    if (!x) continue;
    const c = costs.get(r[n]);
    if (c) costs.delete(r[n]);
    out.push([
      `${r[d]} ${r[t] || ''}`.trim(),
      x[1],
      r[p],
      r[s],
      x[2],
      x[3],
      x[4],
      c ? String(c.sum.toFixed(2)).replace('.', ',') : '',
      c?.cur || '',
      r[n] || '',
    ]);
  }
  return out;
}
export const FORMATS = [
  {
    id: 'trading212',
    account: 'Trading 212',
    source: GF,
    needs: ['action', 'time', 'ticker', 'no. of shares', 'price / share', 'currency (price / share)'],
    columns: {
      date: 'time',
      type: 'action',
      symbol: 'ticker',
      isin: 'isin',
      name: 'name',
      quantity: 'no. of shares',
      price: 'price / share',
      currency: 'currency (price / share)',
      amount: 'total',
      amountCurrency: 'currency (total)',
      id: 'id',
    },
    decimal: 'en',
    dateOrder: 'ymd',
  },
  {
    id: 'avanza',
    account: 'Avanza',
    source: GF,
    needs: ['datum', 'typ av transaktion', 'värdepapper/beskrivning', 'antal', 'kurs', 'belopp'],
    columns: {
      date: 'datum',
      type: 'typ av transaktion',
      isin: 'isin',
      name: 'värdepapper/beskrivning',
      quantity: 'antal',
      price: 'kurs',
      currency: 'instrumentvaluta',
      amount: 'belopp',
      amountCurrency: 'transaktionsvaluta',
      fee: /^courtage/,
    },
    decimal: 'da',
    dateOrder: 'ymd',
    currency: 'SEK',
  },
  {
    id: 'swissquote',
    account: 'Swissquote',
    source: GF,
    needs: ['date', 'order #', 'transaction', 'symbol', 'isin', 'unit price', 'net amount'],
    columns: {
      date: 'date',
      type: 'transaction',
      symbol: 'symbol',
      isin: 'isin',
      name: 'name',
      quantity: 'quantity',
      price: 'unit price',
      currency: 'currency',
      fee: 'costs',
      amount: 'net amount',
      id: 'order #',
    },
    decimal: 'en',
    dateOrder: 'dmy',
  },
  {
    id: 'schwab',
    account: 'Schwab',
    source: GF,
    needs: ['date', 'action', 'symbol', 'description', 'quantity', 'price', 'fees & comm', 'amount'],
    columns: {
      date: 'date',
      type: 'action',
      symbol: 'symbol',
      name: 'description',
      quantity: 'quantity',
      price: 'price',
      fee: 'fees & comm',
      amount: 'amount',
    },
    decimal: 'en',
    dateOrder: 'mdy',
    currency: 'USD',
  },
  {
    id: 'revolut',
    account: 'Revolut',
    source: GF,
    needs: ['date', 'ticker', 'type', 'quantity', 'price per share', 'total amount', 'currency', 'fx rate'],
    columns: {
      date: 'date',
      type: 'type',
      symbol: 'ticker',
      quantity: 'quantity',
      price: 'price per share',
      currency: 'currency',
      amount: 'total amount',
    },
    decimal: 'en',
    dateOrder: 'ymd',
  },
  {
    id: 'freetrade',
    account: 'Freetrade',
    source: GF,
    needs: ['title', 'type', 'timestamp', 'account currency', 'total amount', 'buy / sell', 'ticker', 'isin'],
    columns: {
      date: 'timestamp',
      type: 'buy / sell',
      symbol: 'ticker',
      isin: 'isin',
      name: 'title',
      quantity: 'quantity',
      price: 'price per share',
      currency: 'instrument currency',
      amount: 'total amount',
      amountCurrency: 'account currency',
      id: 'order id',
    },
    decimal: 'en',
    dateOrder: 'ymd',
  },
  {
    id: 'etoro',
    account: 'eToro',
    source: GF,
    needs: ['date', 'type', 'details', 'amount', 'units', 'realized equity change', 'position id'],
    columns: { date: 'date', type: 'type', symbol: 'details', name: 'details', quantity: 'units', amount: 'amount' },
    decimal: 'en',
    dateOrder: 'dmy',
    currency: 'USD',
  },
  {
    id: 'ibkr-flex',
    account: 'Interactive Brokers',
    source: GF,
    needs: ['buy/sell', 'tradedate', 'quantity', 'tradeprice', 'currencyprimary'],
    columns: {
      date: 'tradedate',
      type: 'buy/sell',
      symbol: 'symbol',
      isin: 'isin',
      name: 'description',
      quantity: 'quantity',
      price: 'tradeprice',
      currency: 'currencyprimary',
      fee: 'ibcommission',
      feeCurrency: 'ibcommissioncurrency',
      id: 'tradeid',
    },
    decimal: 'en',
    dateOrder: 'ymd',
  },
  {
    id: 'ibkr-activity',
    account: 'Interactive Brokers',
    source: IB,
    test: (rows) =>
      rows.some(
        (r) => r[0] === 'Trades' && r[1] === 'Header' && r.includes('T. Price') && r.includes('DataDiscriminator'),
      ),
    shape: activity,
    columns: {
      date: 'date/time',
      symbol: 'symbol',
      quantity: 'quantity',
      price: 't. price',
      currency: 'currency',
      fee: 'comm/fee',
    },
    decimal: 'en',
    dateOrder: 'ymd',
  },
  {
    id: 'degiro',
    account: 'DEGIRO',
    source: GF + ' and https://github.com/CNugteren/DGPC/blob/master/src/degiro.py',
    test: (rows) => {
      const h = (rows[0] || []).map((x) => x.toLowerCase());
      return (
        h.includes('isin') &&
        ((h.includes('omschrijving') && h.includes('mutatie')) || (h.includes('description') && h.includes('change')))
      );
    },
    shape: degiro,
    columns: {
      date: 'date',
      type: 'type',
      isin: 'isin',
      name: 'product',
      quantity: 'quantity',
      price: 'price',
      currency: 'currency',
      fee: 'fee',
      feeCurrency: 'fee currency',
      id: 'id',
    },
    decimal: 'da',
    dateOrder: 'dmy',
  },
  /* the project's own file to fill in */
  {
    id: 'template',
    account: null,
    needs: [
      'date',
      'type',
      'ticker',
      'isin',
      'name',
      'quantity',
      'price',
      'currency',
      'fee',
      'fee currency',
      'account',
    ],
    columns: {
      date: 'date',
      type: 'type',
      symbol: 'ticker',
      isin: 'isin',
      name: 'name',
      quantity: 'quantity',
      price: 'price',
      currency: 'currency',
      fee: 'fee',
      feeCurrency: 'fee currency',
      account: 'account',
    },
  },
  {
    id: 'template',
    account: null,
    needs: ['dato', 'type', 'ticker', 'isin', 'navn', 'antal', 'kurs', 'valuta', 'gebyr', 'gebyrvaluta', 'konto'],
    columns: {
      date: 'dato',
      type: 'type',
      symbol: 'ticker',
      isin: 'isin',
      name: 'navn',
      quantity: 'antal',
      price: 'kurs',
      currency: 'valuta',
      fee: 'gebyr',
      feeCurrency: 'gebyrvaluta',
      account: 'konto',
    },
  },
];
const head = (r) =>
  r.map((x) =>
    String(x)
      .replace(/^\ufeff/, '')
      .trim()
      .toLowerCase(),
  );
/** → {format, rows, header, first} or null */
export function recognise(rows) {
  for (const f of FORMATS) {
    if (f.test) {
      if (f.test(rows)) {
        const s = f.shape(rows);
        return { format: f, rows: s, at: 0 };
      }
      continue;
    }
    for (let r = 0; r < Math.min(rows.length, 8); r++) {
      const h = head(rows[r]);
      if (f.needs.every((n) => h.includes(n))) return { format: f, rows, at: r };
    }
  }
  return null;
}
/** The format's columns as positions in this file */
export function columnsOf(format, header) {
  const h = head(header),
    out = {};
  for (const k in format.columns) {
    const n = format.columns[k],
      i = typeof n === 'string' ? h.indexOf(n) : h.findIndex((x) => n.test(x));
    if (i >= 0) out[k] = i;
  }
  return out;
}
