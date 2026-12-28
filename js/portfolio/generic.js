// Any broker's file: finds out which column is what, how numbers and dates are written, and turns the rows into the same lines the other readers make.
//   analyse(rows)          → a guess: {signature, header, rows, columns, decimal, dateOrder, typeWords, unsure, …}
//   build(guess, mapping)  → {broker, lines, others, from, to, rows, …} like readBrokerFile, plus {skipped, sample}
// The person can correct everything in `mapping`; js/portfolio/import.js remembers it for the next file with the same header.
import { numberStyle, plusDays } from './read.js';
import { normal } from '../currency.js';
import { known } from './stocks.js';
import { shareId } from './manual.js';
export const FIELDS = [
  'date',
  'type',
  'symbol',
  'isin',
  'name',
  'quantity',
  'price',
  'currency',
  'fee',
  'feeCurrency',
  'amount',
  'amountCurrency',
  'id',
  'account',
];
const plain = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
/* the words columns go by. An exact match counts more than one inside a longer heading */
const HEADINGS = {
  date: [
    'date',
    'trade date',
    'transaction date',
    'run date',
    'time',
    'date/time',
    'datum',
    'dato',
    'handelsdag',
    'handelsdato',
    'affarsdag',
    'transaktionsdag',
    'boekdatum',
    'buchungstag',
    'ausfuhrung',
    'fecha',
    'data',
    'date operation',
    'tradedate',
    'timestamp',
    'kaupankayntipaiva',
  ],
  type: [
    'type',
    'action',
    'transaction',
    'transaction type',
    'buy/sell',
    'buy / sell',
    'side',
    'typ',
    'typ av transaktion',
    'transaktionstyp',
    'transaktionstype',
    'transactietype',
    'transaksjonstype',
    'art',
    'operation',
    'tipo',
    'sens',
    'tapahtumalaji',
    'order type',
    'handling',
  ],
  symbol: [
    'symbol',
    'ticker',
    'ticker symbol',
    'instrument symbol',
    'kortnavn',
    'kortnamn',
    'kurzel',
    'details',
    'security symbol',
  ],
  isin: ['isin', 'isin code', 'isin-kode', 'isin kod', 'instrument isin', 'isin code/symbol'],
  name: [
    'name',
    'security',
    'security name',
    'instrument',
    'product',
    'title',
    'description',
    'vardepapper/beskrivning',
    'vaerdipapir',
    'vaerdipapirer',
    'vardepapper',
    'verdipapir',
    'aktie',
    'navn',
    'namn',
    'wertpapier',
    'bezeichnung',
    'libelle',
    'titolo',
    'producto',
    'opmerking',
    'instrument name',
    'company',
  ],
  quantity: [
    'quantity',
    'shares',
    'units',
    'no. of shares',
    'number of shares',
    'qty',
    'antal',
    'antall',
    'aantal',
    'stk',
    'stuck',
    'stuck/nominale',
    'anzahl',
    'quantite',
    'cantidad',
    'quantita',
    'kpl',
    'maara',
    'volume',
    'number',
  ],
  price: [
    'price',
    'price / share',
    'price per share',
    'unit price',
    't. price',
    'tradeprice',
    'trade price',
    'execution price',
    'kurs',
    'koers',
    'pris',
    'cours',
    'precio',
    'prezzo',
    'kurssi',
    'ausfuhrungskurs',
    'price/share',
    'avg price',
    'average price',
  ],
  currency: [
    'currency',
    'instrument currency',
    'currency (price / share)',
    'currencyprimary',
    'valuta',
    'instrumentvaluta',
    'waehrung',
    'wahrung',
    'devise',
    'divisa',
    'moneda',
    'currency code',
    'handelsvaluta',
    'valuutta',
  ],
  fee: [
    'fee',
    'fees',
    'commission',
    'commissions',
    'costs',
    'comm/fee',
    'ibcommission',
    'fees & comm',
    'kurtage',
    'courtage',
    'gebyr',
    'gebuhren',
    'gebuhr',
    'provision',
    'transactiekosten',
    'kosten',
    'frais',
    'comision',
    'commissione',
    'transaction costs',
    'transaction and/or third',
  ],
  feeCurrency: ['fee currency', 'ibcommissioncurrency', 'gebyrvaluta', 'commission currency'],
  amount: [
    'amount',
    'total',
    'total amount',
    'net amount',
    'proceeds',
    'trademoney',
    'belob',
    'belopp',
    'belop',
    'totaal',
    'waarde (netto)',
    'betrag',
    'montant',
    'importe',
    'importo',
    'value',
    'summa',
    'amount with fees',
    'net proceeds',
  ],
  amountCurrency: [
    'currency (total)',
    'transaktionsvaluta',
    'account currency',
    'kontovaluta',
    'settlement currency',
    'amount currency',
  ],
  id: [
    'id',
    'order id',
    'order-id',
    'trade id',
    'transaction id',
    'order #',
    'reference',
    'ordre-id',
    'position id',
    'orderid',
    'ordernummer',
  ],
  account: [],
};
const NEVER =
  /balance|saldo|result|realized|realised|p\/l|profit|gevinst|resultat|exchange rate|fx rate|valutakurs|wisselkoers|settle|value date|valorda|valutadatum|tax|skat|accrued|interest|rente|c\. price|basis|market value|conversion|stamp|bps/;
const isIsin = (s) => /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(String(s).trim()),
  isCode = (s) =>
    /^[A-Za-z]{3}$/.test(String(s).trim()) &&
    normal(s)[0] &&
    /^(DKK|EUR|USD|GBP|GBX|SEK|NOK|CHF|CAD|AUD|NZD|JPY|PLN|CZK|HUF|HKD|SGD|ZAR|ZAC|ILS|ILA|INR|CNY|KRW|TWD|MXN|BRL|TRY|ISK|RON|THB)$/i.test(
      String(s).trim(),
    );

/* ---- numbers ---- */
const strip = (s) =>
  String(s ?? '')
    .replace(/[^\d.,()\-−–+']/g, '')
    .replace(/'/g, '');
/** "$1,234.50", "(12,5)", "1.234,50-" → a number, or null. style: 'da' has a decimal comma, 'en' a decimal point */
export function number(s, style = 'en') {
  let v = strip(s).replace(/[−–]/g, '-');
  if (!/\d/.test(v)) return null;
  const minus = /^\(.*\)$/.test(v) || /^-|-$/.test(v);
  v = v.replace(/[()\-+]/g, '');
  v = style === 'da' ? v.replace(/\./g, '').replace(',', '.') : v.replace(/,/g, '');
  const n = Number(v);
  return Number.isFinite(n) ? (minus ? -n : n) : null;
}

/* ---- dates ---- */
const MONTHS = [
  ['jan', 'ene', 'gen'],
  ['feb', 'fev'],
  ['mar', 'mrt'],
  ['apr', 'abr', 'avr'],
  ['may', 'maj', 'mei', 'mai', 'mag'],
  ['jun', 'giu'],
  ['jul', 'lug'],
  ['aug', 'ago', 'aou'],
  ['sep', 'set'],
  ['oct', 'okt', 'ott'],
  ['nov'],
  ['dec', 'dez', 'des', 'dic'],
];
/** order: dmy, mdy or ymd for the dates that are only numbers */
export function day(s, order = 'dmy') {
  s = String(s ?? '')
    .trim()
    .replace(/^[A-Za-z]{3},\s*/, '');
  let m, y, mo, d;
  if ((m = s.match(/^(\d{4})[-./]?(\d{2})[-./]?(\d{2})(?!\d)/))) [, y, mo, d] = m;
  else if ((m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4}|\d{2})(?!\d)/)))
    [, d, mo, y] = order === 'mdy' ? [0, m[2], m[1], m[3]] : m;
  else if ((m = plain(s).match(/^(\d{1,2})[-. ]+([a-z]{3})[a-z]*[-. ,]+(\d{4})/))) {
    d = m[1];
    mo = MONTHS.findIndex((x) => x.includes(m[2])) + 1;
    y = m[3];
  } else if ((m = plain(s).match(/^([a-z]{3})[a-z]*[-. ]+(\d{1,2})[-., ]+(\d{4})/))) {
    d = m[2];
    mo = MONTHS.findIndex((x) => x.includes(m[1])) + 1;
    y = m[3];
  } else {
    const n = Number(s);
    if (s && n > 20000 && n < 80000) return plusDays('1899-12-30', Math.floor(n));
    return null;
  }
  y = +y < 100 ? 2000 + +y : +y;
  const t = Date.UTC(y, mo - 1, +d),
    r = new Date(t);
  return y > 1949 && y < 2100 && r.getUTCMonth() === mo - 1 && r.getUTCDate() === +d
    ? r.toISOString().slice(0, 10)
    : null;
}
/** → {order, sure}. A day above 12 settles it; 04/05/2024 alone does not */
export function dateOrder(values) {
  let dmy = 0,
    mdy = 0,
    slash = 0,
    any = 0;
  for (const v of values) {
    const m = String(v)
      .trim()
      .match(/^(\d{1,2})([-./])(\d{1,2})\2(\d{4}|\d{2})(?!\d)/);
    if (!m) continue;
    any++;
    if (m[2] === '/') slash++;
    if (+m[1] > 12) dmy++;
    if (+m[3] > 12) mdy++;
  }
  return dmy && !mdy
    ? { order: 'dmy', sure: true }
    : mdy && !dmy
      ? { order: 'mdy', sure: true }
      : { order: 'dmy', sure: !any || (!slash && !dmy && !mdy) };
}
/** Is the decimal sign clear from the values themselves? */
export function decimalStyle(values) {
  const v = values.map(strip).filter((x) => /\d/.test(x)),
    a = numberStyle(v, '?');
  if (a !== '?') return { decimal: a, sure: true };
  return { decimal: 'en', sure: !v.some((x) => /[.,]/.test(x)) };
}

/* ---- what kind of row? ---- */
/** buy, sell, reinvested, dividend, split, in, out, cash, fee, tax, interest, currency, ignore or null */
export function kindOf(word) {
  const s = plain(word);
  if (!s) return null;
  if (s === 'b' || s === 's') return s === 'b' ? 'buy' : 'sell';
  const has = (r) => r.test(s);
  if (has(/\b(example|eksempel)\b/)) return 'ignore';
  /* a trade that was called off is not a trade, and whether the first row of it is still in the file cannot be known: the person decides */
  if (has(/cancel|annul|makul|storn|reversal|reversed|voided/)) return null;
  if (has(/withholding|\btax\b|\bskat|kupongskatt|steuer|belasting|impuesto|imposta/)) return 'tax';
  if (has(/reinvest(ed)? (shares|dividends? shares)|^reinvestment$/)) return 'buy';
  if (has(/reinvest|geninvest|aterinvest|wiederanlage|herbeleg/)) return 'reinvested';
  if (has(/dividend|udbytte|utdelning|utbytte|osinko|ausschuttung|distribution|\bdiv\b|dividendo/) && !has(/stock div/))
    return 'dividend';
  if (has(/split/)) return 'split';
  if (has(/forex|\bfx\b|valuta|currency exchange|conversion|vaxling/)) return 'currency';
  if (has(/interest|\brente|\branta|zinsen|\bkorko/)) return 'interest';
  if (has(/\b(sell|sold|sale|salg|solgt|salj|salt|verkauf|verkoop|vente|vendita|venta|myynti|position closed)\b/))
    return 'sell';
  if (
    has(
      /\b(buy|bought|purchase|purchased|kob|kobt|koeb|kop|kopt|kjop|kjopt|kauf|koop|aankoop|achat|compra|acquisto|osto|open position|subscription|tegning)\b/,
    )
  )
    return 'buy';
  if (has(/transfer in|overforsel ind|indlaeg|inlaggning|shares? in\b/)) return 'in';
  if (has(/transfer out|overforsel ud|udtag overforsel|shares? out\b/)) return 'out';
  if (has(/\bfee|gebyr|courtage|kosten|gebuhr|avgift|commission/)) return 'fee';
  if (
    has(
      /deposit|withdraw|insattning|uttag|indbetaling|udbetaling|haevning|storting|onttrekking|einzahlung|auszahlung|top.?up|transfer|debit|credit|sweep|wire|cash/,
    )
  )
    return 'cash';
  return null;
}

/* ---- the header ---- */
const words = (h) =>
  plain(h)
    .replace(/\s*\((usd|eur|gbp|dkk|sek|nok|chf|cad|aud|\$|€|£)\)\s*$/, '')
    .replace(/[:*]+$/, '');
const score = (field, h) => {
  const w = words(h);
  if (!w) return 0;
  const l = HEADINGS[field],
    i = l.indexOf(w);
  if (i >= 0) return 100 - i;
  if (NEVER.test(w)) return 0;
  return l.some((x) => x.length > 3 && (' ' + w + ' ').includes(' ' + x + ' '))
    ? 40 - l.findIndex((x) => x.length > 3 && (' ' + w + ' ').includes(' ' + x + ' ')) * 0.5
    : 0;
};
function headerRow(rows) {
  let best = null;
  for (let r = 0; r < Math.min(rows.length, 30); r++) {
    const h = rows[r];
    if (h.filter((x) => x).length < 3) continue;
    const hit = FIELDS.filter((f) => h.some((x) => score(f, x) >= 40)),
      s = hit.length + (hit.includes('date') ? 1 : 0) + (hit.includes('quantity') ? 1 : 0);
    if (hit.length >= 3 && (!best || s > best.s)) best = { r, s };
  }
  return best?.r ?? -1;
}
/** The same header gives the same signature, whatever is in the rows */
export const signature = (header) => {
  let a = 2166136261,
    b = 5381;
  for (const c of header.map(plain).join('\u0001')) {
    a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    b = Math.imul(b, 33) ^ c.charCodeAt(0);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
};

export function analyse(rows, { preset } = {}) {
  const at = headerRow(rows),
    width = Math.max(0, ...rows.slice(0, 200).map((r) => r.length)),
    header = at >= 0 ? Array.from({ length: width }, (_, i) => rows[at][i] ?? '') : Array(width).fill(''),
    data = rows.slice(at + 1).filter((r) => r.filter((x) => x).length > 1);
  if (!data.length || width < 3) return null;
  const anyDay = (s) =>
      (!!(day(s, 'dmy') || day(s, 'mdy')) && !/^\d+([.,]\d+)?$/.test(String(s))) || /^(19|20)\d{6}$/.test(String(s)),
    numeric = (s) => number(s) !== null && !/[a-z]{4}/i.test(String(s)),
    /* headings in words the reader does not know are still in the data. They say nothing about what the columns hold */
    sample = at < 0 && data.length > 1 && !data[0].some((x) => x && (anyDay(x) || numeric(x))) ? data.slice(1) : data;
  const col = (i) =>
      sample
        .slice(0, 400)
        .map((r) => r[i] ?? '')
        .filter((x) => x !== ''),
    share = (i, f) => {
      const v = col(i);
      return v.length ? v.filter(f).length / v.length : 0;
    },
    columns = {};
  const fits = {
    date: (i) => share(i, (s) => anyDay(s) || /^\d{5}(\.\d+)?$/.test(s)) > 0.8,
    quantity: (i) => share(i, numeric) > 0.8,
    price: (i) => share(i, numeric) > 0.8,
    amount: (i) => share(i, numeric) > 0.8,
    fee: (i) => !col(i).length || share(i, numeric) > 0.8,
    isin: (i) => share(i, isIsin) > 0.5,
    currency: (i) => share(i, isCode) > 0.7,
    feeCurrency: (i) => share(i, isCode) > 0.7,
    amountCurrency: (i) => share(i, isCode) > 0.7,
  };
  const taken = new Set();
  for (const f of FIELDS) {
    let b = -1,
      s = 0;
    for (let i = 0; i < width; i++) {
      if (taken.has(i) && f !== 'account') continue;
      const x = score(f, header[i]);
      if (x > s && (fits[f]?.(i) ?? true)) {
        s = x;
        b = i;
      }
    }
    if (b >= 0) {
      columns[f] = b;
      taken.add(b);
    }
  }
  /* a currency column belongs to the number just before it, or just after it when it has no heading of its own */
  const codes = Array.from({ length: width }, (_, i) => i).filter(
      (i) => share(i, isCode) > 0.7 && ![columns.feeCurrency, columns.amountCurrency].includes(i),
    ),
    beside = (n, f) => {
      if (columns[n] === undefined) return;
      const c = columns[n],
        i =
          codes.find((i) => i === c + 1 && (!words(header[i]) || /^valuta|currency/.test(words(header[i])))) ??
          (words(header[c - 1] ?? 'x') === '' ? codes.find((i) => i === c - 1) : undefined);
      if (i !== undefined && (columns[f] === undefined || header[columns[f]] === header[i] || f === 'currency'))
        columns[f] = i;
    };
  beside('price', 'currency');
  beside('amount', 'amountCurrency');
  if (columns.amountCurrency !== undefined && columns.amountCurrency === columns.currency)
    delete columns.amountCurrency;
  /* no heading: the contents say what they are */
  const free = () => Array.from({ length: width }, (_, i) => i).filter((i) => !Object.values(columns).includes(i));
  if (columns.isin === undefined) {
    const i = free().find(fits.isin);
    if (i !== undefined) columns.isin = i;
  }
  if (columns.date === undefined) {
    const i = free().find((i) => share(i, anyDay) > 0.8);
    if (i !== undefined) columns.date = i;
  }
  if (columns.type === undefined) {
    const i = free().find(
      (i) => share(i, (s) => ['buy', 'sell'].includes(kindOf(s))) > 0.5 && new Set(col(i)).size < 12,
    );
    if (i !== undefined) columns.type = i;
  }
  if (columns.currency === undefined) {
    const i = free().find(fits.currency);
    if (i !== undefined) columns.currency = i;
  }
  if (columns.type !== undefined && columns.name === undefined) {
    const i = free().find(
      (i) =>
        share(i, (s) => /[a-z]{3}/i.test(s) && !anyDay(s) && !isCode(s)) > 0.5 && share(i, (s) => /\s/.test(s)) > 0.3,
    );
    if (i !== undefined) columns.name = i;
  }
  const order = dateOrder(columns.date === undefined ? [] : col(columns.date)),
    num = decimalStyle(
      ['quantity', 'price', 'amount', 'fee'].flatMap((f) => (columns[f] === undefined ? [] : col(columns[f]))),
    );
  /* a file with decimal points and slashes, counted in dollars, is American */
  if (
    !order.sure &&
    num.decimal === 'en' &&
    (columns.currency === undefined
      ? /\$/.test(JSON.stringify(data.slice(0, 20)))
      : col(columns.currency).every((c) => /usd/i.test(c)))
  )
    order.order = 'mdy';
  const g = {
    signature: signature(at >= 0 ? header : ['?' + width]),
    header,
    first: at + 1,
    rows: data,
    columns,
    decimal: num.decimal,
    dateOrder: order.order,
    currency: null,
    account: '',
    words: {},
    unsure: [],
  };
  if (!num.sure) g.unsure.push('decimal');
  if (!order.sure) g.unsure.push('dateOrder');
  for (const f of ['date', 'quantity']) if (columns[f] === undefined) g.unsure.push(f);
  if (columns.price === undefined && columns.amount === undefined) g.unsure.push('price');
  if (columns.isin === undefined && columns.symbol === undefined && columns.name === undefined) g.unsure.push('share');
  if (columns.currency === undefined && columns.amountCurrency === undefined && !inHeading(header, columns))
    g.unsure.push('currency');
  if (columns.type !== undefined) {
    const strange = [...new Set(col(columns.type))].filter((w) => !kindOf(w));
    g.strange = strange.slice(0, 12);
  } else g.strange = [];
  return preset ? { ...g, ...preset(g) } : g;
}
const inHeading = (header, columns) => {
  for (const f of ['price', 'amount', 'fee']) {
    const m = /\(([^)]+)\)\s*$/.exec(header[columns[f]] ?? '')?.[1],
      c = m && normal(m)[0];
    if (c) return c;
  }
  return null;
};

/* ---- rows to lines ---- */
const SUFFIX = {
  USD: '',
  SEK: '.ST',
  DKK: '.CO',
  NOK: '.OL',
  GBP: '.L',
  CHF: '.SW',
  CAD: '.TO',
  AUD: '.AX',
  PLN: '.WA',
  JPY: '.T',
};
/** A broker's ticker as Yahoo writes it, when the currency tells which exchange it is: "VOLV B" in kronor → VOLV-B.ST. Euro is traded in too many places to guess */
export function yahooSymbol(ticker, currency) {
  let s = String(ticker ?? '')
    .trim()
    .toUpperCase()
    .replace(/\/(USD|EUR|GBP)$/, '');
  if (!s || s.length > 14) return null;
  if (/^[A-Z0-9-]{1,10}\.(CO|ST|OL|HE|DE|F|AS|PA|BR|LS|MI|MC|L|SW|TO|HK|AX|WA|T|VI|IR)$/.test(s)) return s;
  s = s.replace(/[ ./]+/g, '-');
  if (!/^[A-Z0-9][A-Z0-9-]*$/.test(s) || SUFFIX[currency] === undefined) return null;
  return s + SUFFIX[currency];
}
const GROUPS = {
  cash: [
    'Penge sat ind på og hævet fra kontoen. De ændrer ikke antallet af aktier',
    'ind- eller udbetaling',
    'ind- og udbetalinger',
  ],
  fee: ['Gebyrer', 'gebyr', 'gebyrer'],
  tax: ['Skat', 'skattepostering', 'skatteposteringer'],
  interest: ['Renter', 'rentepostering', 'renteposteringer'],
  currency: ['Veksling af valuta', 'valutaveksling', 'valutavekslinger'],
  unread: [
    'Rækker uden dato, antal eller pris, der kan læses',
    'række, der ikke kan læses',
    'rækker, der ikke kan læses',
  ],
};
/** mapping: the guess with the person's corrections. account: the id of the account the trades belong to */
export function build(g, account = 'own') {
  const c = g.columns,
    lines = [],
    other = new Map(),
    dates = [],
    cell = (r, f) => (c[f] === undefined || c[f] === null || c[f] < 0 ? '' : String(r[c[f]] ?? '').trim()),
    num = (r, f) => number(cell(r, f), g.decimal),
    put = (k) => {
      const [reason, en, fl] = GROUPS[k],
        o = other.get(k) || { reason, en, fl, quantity: 0 };
      o.quantity++;
      other.set(k, o);
    };
  const cash = (f) => normal(/\(([^)]+)\)\s*$/.exec(g.header[c[f]] ?? '')?.[1] ?? '')[0],
    kind = (w) => g.words?.[w] || g.kinds?.(w) || kindOf(w),
    signed = c.type === undefined && g.rows.some((r) => (num(r, 'quantity') ?? 0) < 0),
    flow = c.type === undefined && !signed && g.rows.some((r) => (num(r, 'amount') ?? 0) < 0);
  let read = 0,
    trades = 0,
    failed = 0;
  for (const r of g.rows) {
    const word = cell(r, 'type'),
      date = day(cell(r, 'date'), g.dateOrder);
    if (!date) {
      if (r.filter((x) => x !== '').length > 3) {
        put('unread');
        failed++;
      }
      continue;
    }
    read++;
    const q = num(r, 'quantity'),
      amount = num(r, 'amount');
    let k =
      c.type === undefined
        ? signed
          ? q < 0
            ? 'sell'
            : 'buy'
          : flow
            ? amount > 0
              ? 'sell'
              : 'buy'
            : 'buy'
        : kind(word);
    if (k === 'ignore') {
      read--;
      continue;
    }
    const isin = [cell(r, 'isin').toUpperCase()].find(isIsin) || null,
      ticker = cell(r, 'symbol'),
      name = (cell(r, 'name') || ticker || isin || '').replace(/^([A-Z0-9.-]{1,10})\/(USD|EUR|GBP)$/, '$1'),
      holds = !!(isin || ticker || cell(r, 'name'));
    if (['cash', 'currency'].includes(k) && q && (isin || ticker)) k = null;
    /* shares that move without a price are shown, not dropped */ if (
      ['cash', 'fee', 'tax', 'interest', 'currency'].includes(k) ||
      (!k && !q)
    ) {
      put(k || 'cash');
      continue;
    }
    if (!holds) {
      put('unread');
      failed++;
      continue;
    }
    const [own, cents] = normal(cell(r, 'currency')),
      currency = own || cash('price') || g.currency || normal(cell(r, 'amountCurrency'))[0] || cash('amount') || 'USD',
      moneyCurrency =
        normal(cell(r, 'amountCurrency'))[0] || cash('amount') || (c.amountCurrency === undefined ? currency : null);
    const sym = isin ? known(isin)?.sym : known(null, ticker.toUpperCase())?.sym,
      ysym = sym || (isIsin(ticker) ? null : yahooSymbol(ticker, currency)),
      id = isin || (ysym ? shareId(ysym) : shareId(null, name)),
      account_ = cell(r, 'account') && g.accounts ? g.accounts(cell(r, 'account')) : account;
    const L = {
      general: 1,
      m: account_,
      id: cell(r, 'id').slice(0, 60),
      date: date,
      time: /(\d{1,2}:\d{2}(:\d{2})?)/.exec(cell(r, 'date'))?.[1] || undefined,
      isin: id,
      name: name.slice(0, 80),
      ysym: ysym || undefined,
      currency,
      text: word.slice(0, 120),
    };
    /* a dividend that was spent on more shares. The row with the shares is a buy. The one without them, if there is one, is the dividend itself */
    const reinvested = k === 'reinvested';
    if (reinvested) k = q ? 'buy' : 'dividend';
    if (k === 'dividend') {
      if (amount && moneyCurrency) {
        lines.push(tidy({ ...L, kind: 'dividend', money: amount, moneyCurrency }));
        dates.push(date);
      } else put('cash');
      continue;
    }
    if (k === 'split') {
      lines.push(tidy({ ...L, kind: 'split' }));
      dates.push(date);
      continue;
    }
    if (!q || !k) {
      if (q) {
        lines.push(tidy({ ...L, kind: 'unknown', quantity: Math.abs(q) }));
        dates.push(date);
      } else put('unread');
      continue;
    }
    const n = Math.abs(q);
    let p = num(r, 'price');
    p = p === null ? null : Math.abs(p) * cents;
    const fee = Math.abs(num(r, 'fee') ?? 0) || undefined,
      feeCur = normal(cell(r, 'feeCurrency'))[0] || cash('fee') || currency;
    if (p === null && amount) {
      p = Math.abs(amount) / n;
      if (moneyCurrency) L.currency = moneyCurrency;
    }
    if (p === null && reinvested) {
      lines.push(tidy({ ...L, kind: 'unknown', quantity: n }));
      dates.push(date);
      continue;
    }
    if (p === null) {
      put('unread');
      failed++;
      continue;
    }
    const line = {
        ...L,
        kind: { buy: 'buy', sell: 'sell', in: 'in', out: 'out' }[k],
        quantity: n,
        price: +p.toPrecision(10),
        fee,
        feeCur: fee ? feeCur : undefined,
      },
      gross = n * p,
      a = Math.abs(amount ?? 0);
    /* the amount is what left or reached the account, costs included, when it is in another currency or differs a little from quantity × price. When it is the bare product, the fee is added instead */
    if (a && moneyCurrency && (k === 'buy' || k === 'sell')) {
      if (moneyCurrency !== L.currency || (Math.abs(a / gross - 1) > 1e-4 && Math.abs(a / gross - 1) < 0.1)) {
        line.money = (k === 'buy' ? -1 : 1) * a;
        line.moneyCurrency = moneyCurrency;
        if (g.amountWithoutFee && fee) {
          delete line.money;
          delete line.moneyCurrency;
        }
      }
    }
    lines.push(tidy(line));
    dates.push(date);
    trades++;
  }
  dates.sort();
  return {
    broker: account,
    lines,
    others: [...other.values()],
    from: dates[0],
    to: dates.at(-1),
    rows: read,
    trades,
    failed,
    signature: g.signature,
  };
}
const tidy = (o) => {
  for (const k in o) if (o[k] === undefined || o[k] === null || o[k] === '') delete o[k];
  return o;
};
