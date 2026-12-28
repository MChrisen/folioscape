// From the broker's rows to common lines. The file is recognised by its content, never by its name.
import { FileError, spreadsheet, decode, csv, number, numberStyle, date } from './read.js';
import { t } from '../i18n.js';

/* A line: {m: broker, account, id, date, kind, isin, sym, name, quantity, price, currency, money, bankRate, amount, amountCurrency, voucher, total, text}
   kind: buy sell in out splitIn splitOut split swap change dividend exchange money unknown.  money: kroner in (+) or out (−) after commission */
const zero = (s) => {
  s = (s || '').trim();
  return !s || /^unknown$/i.test(s) ? null : s;
};
/* the account number is never saved, only a small fingerprint, so two exports of the same account can be recognised as such */
export const shortHash = (s) => {
  let h = 2166136261;
  for (const c of String(s || '')) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};
const countWords = (n, en, fl) => `${n.toLocaleString('da-DK')} ${n === 1 ? en : fl}`;

/* ---- Saxo ---- */
const SAXO = {
  date: ['handelsdato', 'trade date'],
  type: ['transaktionstype', 'type'],
  name: ['instrument'],
  isin: ['instrumentets isin', 'instrument isin', 'isin'],
  currency: ['instrumentvaluta', 'instrument currency'],
  sym: ['instrumentsymbol', 'instrument symbol', 'symbol'],
  text: ['begivenhed', 'event'],
  money: ['beløb', 'amount'],
  id: ['ordre-id', 'order id', 'handels-id', 'trade id', 'trade-id'],
  bankRate: ['omregningssats', 'conversion rate'],
  account: ['konto-id', 'account id', 'kunde-id', 'client id'],
};
const TRADE =
    /^(Købt|Solgt|Overførsel ind|Overførsel ud|Bought|Sold|Transfer in|Transfer out|Buy|Sell|Koop|Verkoop)\s+([-−]?[\d.,]+)\s+@\s+([-−]?[\d.,]+)(?:\s+([A-Za-z]{3}))?/i,
  VERB = {
    købt: 'buy',
    bought: 'buy',
    solgt: 'sell',
    sold: 'sell',
    buy: 'buy',
    sell: 'sell',
    koop: 'buy',
    verkoop: 'sell',
    'overførsel ind': 'in',
    'transfer in': 'in',
    'overførsel ud': 'out',
    'transfer out': 'out',
  };
function saxoColumns(rows) {
  for (let r = 0; r < Math.min(rows.length, 12); r++) {
    const h = rows[r].map((x) => x.trim().toLowerCase()),
      k = {};
    for (const n in SAXO)
      for (const a of SAXO[n]) {
        const i = h.indexOf(a);
        if (i >= 0) {
          k[n] = i;
          break;
        }
      }
    if (k.date >= 0 && k.type >= 0 && k.text >= 0) return { k, r, h };
  }
  return null;
}
function saxo(rows, { k, r }) {
  const out = [],
    others = new Map(),
    field = (x, n) => (k[n] === undefined ? '' : (x[k[n]] ?? '').trim()),
    putAside = (g, en, fl) => {
      const a = others.get(g) || { reason: g, en, fl, quantity: 0 };
      a.quantity++;
      others.set(g, a);
    };
  const data = rows.slice(r + 1),
    style = numberStyle(data.map((x) => field(x, 'text').split('@')[1] || '')),
    tst = numberStyle(data.flatMap((x) => [field(x, 'money'), field(x, 'bankRate')]));
  let dates = [],
    n = 0;
  for (const x of data) {
    const d = date(field(x, 'date')),
      type = field(x, 'type'),
      text = field(x, 'text');
    if (!d || !type) continue;
    n++;
    dates.push(d);
    const money = number(field(x, 'money'), tst),
      bankRate = number(field(x, 'bankRate'), tst),
      rawId = field(x, 'id'),
      L = {
        m: 'saxo',
        account: shortHash('saxo' + field(x, 'account')),
        id: rawId && rawId !== '0' ? rawId : '',
        date: d,
        isin: zero(field(x, 'isin'))?.toUpperCase() || null,
        sym: zero(field(x, 'sym')),
        name: zero(field(x, 'name')),
        currency: zero(field(x, 'currency')),
        money: money ?? 0,
        text,
      };
    if (bankRate && bankRate !== 1) L.bankRate = bankRate;
    const h = TRADE.exec(text);
    if ((h && /handel|trade|transactie/i.test(type)) || (h && L.isin)) {
      L.kind = VERB[h[1].toLowerCase()];
      L.quantity = Math.abs(number(h[2], style) ?? 0);
      L.price = number(h[3], style);
      L.currency = h[4]?.toUpperCase() || L.currency;
      if (!L.isin) {
        putAside(
          'Handel uden ISIN, for eksempel valuta eller optioner. Det er ikke aktier',
          'handel uden ISIN (valuta, optioner)',
          'handler uden ISIN (valuta, optioner)',
        );
        continue;
      }
      if (!(L.quantity > 0)) L.kind = 'unknown';
      out.push(L);
      continue;
    }
    if (/kontantoverførsel|cash transfer/i.test(type)) {
      putAside(
        'Penge sat ind på og hævet fra kontoen. De ændrer ikke antallet af aktier',
        'ind- eller udbetaling',
        'ind- og udbetalinger',
      );
      continue;
    }
    if (/corporate action|selskabsbegivenhed/i.test(type)) {
      L.kind = /split/i.test(text)
        ? 'split'
        : /udbytte|dividend/i.test(text) && (money || !/aktie|stock/i.test(text))
          ? 'dividend'
          : /fusion|merger|overtagelse|takeover|ombytning|exchange|konverter|conver|likvid|liquid|indløs|redempt|afnoter|delist/i.test(
                text,
              )
            ? 'swap'
            : /change|skift|ændring/i.test(text)
              ? 'change'
              : 'unknown';
      const f = text.match(/(\d+(?:[.,]\d+)?)\s*(?::|til|for|to)\s*(\d+(?:[.,]\d+)?)/i);
      if (L.kind === 'split' && f) L.ratio = +f[1].replace(',', '.') / +f[2].replace(',', '.');
      out.push(L);
      continue;
    }
    if (/handel|trade/i.test(type) && L.isin) {
      out.push({ ...L, kind: 'unknown' });
      continue;
    }
    const g = /rente|interest/i.test(text)
      ? ['Renter', 'rentepostering', 'renteposteringer']
      : /udlån|lending/i.test(text)
        ? ['Betaling for udlån af aktier', 'betaling for aktieudlån', 'betalinger for aktieudlån']
        : /skat|tax/i.test(text)
          ? ['Skat', 'skattepostering', 'skatteposteringer']
          : /gebyr|fee/i.test(text)
            ? ['Gebyrer', 'gebyr', 'gebyrer']
            : ['Andre pengebevægelser', 'anden pengebevægelse', 'andre pengebevægelser'];
    putAside(...g);
  }
  return { lines: out, others: [...others.values()], dates, rows: n };
}

/* ---- Nordnet (DA / SE / NO / FI) ---- */
function nordnetColumns(rows) {
  const h = (rows[0] || []).map((x) => x.trim().toLowerCase()),
    first = (...names) => {
      for (const n of names) {
        const idx = h.indexOf(n);
        if (idx >= 0) return idx;
      }
      return -1;
    },
    has = (...names) => names.some((n) => h.includes(n)),
    isCur = (x) => x === 'valuta' || x === 'valuutta',
    type = first('transaktionstype', 'transaktionstyp', 'transaksjonstype', 'tapahtumatyyppi'),
    isin = first('isin'),
    quantity = first('antal', 'antall', 'määrä'),
    amount = first('beløb', 'belopp', 'beløp', 'summa');
  if (type < 0 || isin < 0 || (quantity < 0 && amount < 0) || has('begivenhed', 'event')) return null;
  /* the column Valuta/Valuutta repeats; it always belongs to the field just before it */
  const curCols = h.reduce((a, x, idx) => (isCur(x) ? [...a, idx] : a), []),
    after = (...names) => {
      const idx = first(...names);
      return idx >= 0 && isCur(h[idx + 1]) ? idx + 1 : -1;
    },
    amountCurrency = after('beløb', 'belopp', 'beløp', 'summa'),
    home = has('belopp', 'affärsdag', 'värdepapper', 'transaktionstyp', 'bokföringsdag', 'växlingskurs')
      ? 'SEK'
      : has('beløp', 'verdipapir', 'verdipapirer', 'transaksjonstype', 'handelsdato', 'antall')
        ? 'NOK'
        : has('summa', 'kauppapäivä', 'arvopaperi', 'tapahtumatyyppi', 'määrä', 'kurssi', 'valuutta')
          ? 'EUR'
          : 'DKK';
  return {
    id: first('id'),
    date: first(
      'handelsdag',
      'affärsdag',
      'handelsdato',
      'kauppapäivä',
      'bogføringsdag',
      'bokföringsdag',
      'bokføringsdag',
      'bokføringsdato',
      'kirjauspäivä',
    ),
    account: first('depot', 'portfölj', 'depå', 'portefølje', 'salkku', 'konto', 'tili'),
    type,
    name: first('værdipapirer', 'värdepapper', 'verdipapir', 'verdipapirer', 'arvopaperi'),
    isin,
    quantity,
    price: first('kurs', 'kurssi'),
    amount,
    amountCurrency: amountCurrency >= 0 ? amountCurrency : curCols.length === 1 ? curCols[0] : -1,
    costCurrency: after(
      'indkøbsværdi',
      'inköpsvärde',
      'anskaffningsvärde',
      'kjøpsverdi',
      'anskaffelsesverdi',
      'hankinta-arvo',
      'hankintahinta',
    ),
    resultCurrency: after('resultat', 'tulos'),
    total: first('totalt antal', 'totalt antall', 'kokonaismäärä'),
    exchangeRate: first('vekslingskurs', 'växlingskurs', 'valutakurs', 'vaihtokurssi', 'valuuttakurssi'),
    text: first('transaktionstekst', 'transaktionstext', 'transaksjonstekst', 'tapahtumateksti'),
    voided: first('makuleringsdato', 'makuleringsdatum', 'mitätöintipäivä', 'peruutuspäivä'),
    voucher: first('verifikationsnummer', 'verifikasjonsnummer', 'tositenumero'),
    middleRate: first('middelkurs', 'medelkurs', 'keskikurssi'),
    home,
  };
}
function nordnet(rows, k) {
  const out = [],
    others = new Map(),
    field = (x, n) => (k[n] < 0 || k[n] === undefined ? '' : (x[k[n]] ?? '').trim()),
    putAside = (g, en, fl) => {
      const a = others.get(g) || { reason: g, en, fl, quantity: 0 };
      a.quantity++;
      others.set(g, a);
    };
  const data = rows.slice(1),
    style = numberStyle(
      data.flatMap((x) => [field(x, 'price'), field(x, 'amount'), field(x, 'middleRate')]),
      'da',
    ),
    t = (x, n) => number(field(x, n), style);
  const curCounts = new Map();
  for (const x of data) {
    const c = field(x, 'amountCurrency').toUpperCase();
    if (c) curCounts.set(c, (curCounts.get(c) || 0) + 1);
  }
  const home = curCounts.get(k.home)
    ? k.home
    : ['DKK', 'SEK', 'NOK', 'EUR']
        .filter((c) => curCounts.get(c))
        .sort((a, b) => curCounts.get(b) - curCounts.get(a))[0] || k.home;
  let dates = [],
    n = 0;
  for (const x of data) {
    const d = date(field(x, 'date')),
      type = field(x, 'type').toUpperCase();
    if (!d || !type) continue;
    n++;
    dates.push(d);
    if (field(x, 'voided')) {
      putAside('Makuleret af Nordnet', 'makuleret række', 'makulerede rækker');
      continue;
    }
    const isin = zero(field(x, 'isin'))?.toUpperCase() || null,
      amount = t(x, 'amount') ?? 0,
      amountCurrency = field(x, 'amountCurrency').toUpperCase() || home,
      text = field(x, 'text'),
      L = {
        m: 'nordnet',
        account: shortHash('nordnet' + field(x, 'account')),
        id: field(x, 'id'),
        date: d,
        isin,
        name: zero(field(x, 'name')),
        quantity: Math.abs(t(x, 'quantity') ?? 0),
        price: t(x, 'price'),
        currency: (field(x, 'costCurrency') || field(x, 'resultCurrency') || amountCurrency).toUpperCase(),
        amount,
        amountCurrency,
        text: type,
      };
    if (home !== 'DKK') L.moneyCurrency = home;
    if (amountCurrency === home) L.money = amount;
    const mid = t(x, 'middleRate');
    if (mid) L.bankRate = mid;
    const total = t(x, 'total');
    if (total !== null && isin) L.total = total;
    const sym = text.match(/^(?:UDBYTTE|UTDELNING|UTBYTTE|OSINKO)\s+([A-Z0-9.-]+)\s+[\d.,]+\s+[A-Z]{3}\//)?.[1];
    if (sym) L.ysym = sym; /* the dividend text mentions the symbol: UDBYTTE IUSA.DE 0.1172 USD/AKSJE */
    if (/VALUTA|VALUUT/.test(type)) {
      const s = t(x, 'exchangeRate');
      if (amountCurrency !== home)
        out.push({ ...L, kind: 'exchange', bankRate: s || L.bankRate, voucher: shortHash('b' + field(x, 'voucher')) });
      else out.push({ ...L, kind: 'exchange', voucher: shortHash('b' + field(x, 'voucher')) });
      putAside(
        'Veksling af valuta. Kursen er brugt til at finde din købspris i kroner',
        'valutaveksling',
        'valutavekslinger',
      );
      continue;
    }
    if (
      /STEMMERET|RÖSTRÄTT|ÄÄNIOIKEUS|VOTING RIGHT/i.test(L.name + ' ' + text) ||
      (!isin && /FISSION|FISJON|RENSNING/.test(type))
    ) {
      putAside('Stemmerettigheder. De er ikke aktier', 'række om stemmerettigheder', 'rækker om stemmerettigheder');
      continue;
    }
    if (/UDBYTTE|UTDELNING|UTBYTTE|OSINKO/.test(type)) {
      out.push({ ...L, kind: 'dividend' });
      continue;
    }
    const isIn = /INDL|INDTAG|INLÄGG|INNLEGG|INNTAK|LISÄYS|SISÄÄN/.test(type),
      isOut = /UDTAG|UTTAG|UTTAK|POISTO|ULOS/.test(type);
    if (isin && L.quantity > 0) {
      const a = /K[ØOÖ]B|K[ØOÖ]P|KJ[ØO]P|\bOSTO\b|OSTETTU/.test(type)
        ? 'buy'
        : /SOLGT|SALG|SÅL[DT]|SÄLJ|MYYNTI|MYYTY/.test(type)
          ? 'sell'
          : /SPLIT|OMBYT|BYTE|BYTTE|FUSION|FUSJON|FUUSIO|SULAUTUM|VAIHTO/.test(type)
            ? isIn
              ? 'splitIn'
              : isOut
                ? 'splitOut'
                : 'split'
            : isIn
              ? 'in'
              : isOut
                ? 'out'
                : null;
      if (a) {
        out.push({ ...L, kind: a });
        continue;
      }
      out.push({ ...L, kind: 'unknown' });
      continue;
    }
    if (amountCurrency !== home && amount)
      out.push({ ...L, kind: 'money' }); /* moves the currency holdings and thereby which exchange paid for what */
    if (
      /INDBETALING|HÆVNING|UDBETALING|INSÄTTNING|UTTAG|UTBETALNING|INNSKUDD|INNBETALING|UTTAK|UTBETALING|TALLETUS|NOSTO|TILISIIRTO/.test(
        type,
      )
    )
      putAside(
        'Penge sat ind på og hævet fra kontoen. De ændrer ikke antallet af aktier',
        'ind- eller udbetaling',
        'ind- og udbetalinger',
      );
    else if (/RENTE|RÄNT|KORKO/.test(type)) putAside('Renter', 'rentepostering', 'renteposteringer');
    else if (/SKAT|VERO|PIDÄTYS/.test(type)) putAside('Skat', 'skattepostering', 'skatteposteringer');
    else if (isin || L.name) out.push({ ...L, kind: 'unknown' });
    else putAside('Andre pengebevægelser', 'anden pengebevægelse', 'andre pengebevægelser');
  }
  return { lines: out, others: [...others.values()], dates, rows: n };
}

/** Reads one file. Returns {broker,name,lines,others,from,to,rows} or throws a FileError that can be shown. */
export async function readBrokerFile(name, bytes) {
  if (!bytes.length) throw new FileError(t('file.empty'), 'empty');
  let raw, broker;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const sheet = await spreadsheet(bytes);
    let f;
    for (const a of sheet)
      if ((f = saxoColumns(a))) {
        broker = 'saxo';
        raw = saxo(a, f);
        break;
      }
    if (!f) {
      for (const a of sheet) {
        const k = nordnetColumns(a);
        if (k) {
          broker = 'nordnet';
          raw = nordnet(a, k);
          break;
        }
      }
    }
    if (!raw) throw new FileError(t('file.sheetUnknown'), 'contents');
  } else if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new FileError(t('file.oldSheet'), 'type');
  else if (bytes[0] === 0x25 && bytes[1] === 0x50) throw new FileError(t('file.pdf'), 'type');
  else {
    const tx = decode(bytes);
    if (/[\0-\x08\x0e-\x1f]/.test(tx.slice(0, 2000))) throw new FileError(t('file.binary'), 'type');
    const a = csv(tx),
      k = nordnetColumns(a);
    if (k) {
      broker = 'nordnet';
      raw = nordnet(a, k);
    } else {
      const f = saxoColumns(a);
      if (f) {
        broker = 'saxo';
        raw = saxo(a, f);
      }
    }
    if (!raw) throw new FileError(t('file.textUnknown'), 'contents');
  }
  if (!raw.rows) throw new FileError(t('file.noRows'), 'empty');
  raw.dates.sort();
  return {
    broker,
    name,
    lines: raw.lines.map(clean),
    others: raw.others,
    from: raw.dates[0],
    to: raw.dates.at(-1),
    rows: raw.rows,
  };
}
const clean = (l) => {
  const o = {};
  for (const k in l) if (l[k] !== null && l[k] !== undefined && l[k] !== '') o[k] = l[k];
  return o;
};
export { countWords };
