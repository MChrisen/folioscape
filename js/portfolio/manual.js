// Trades typed in by hand, turned into the same kind of lines as the ones from a broker's file, so that one engine counts everything.
//
// A trade: {id, kind: 'buy'|'sell'|'hold', date, added, isin, sym, name, quantity, price, currency, fee, feeCurrency, rate, rateTo, account}
//   hold      "I own this many, bought at this average". date may be null. quantity and price are today's, after any splits; for buy and sell they are the ones on the note
//   isin      the real one when it is known, otherwise 'SYM:TSLA', or 'NAME:…' for something that has no price anywhere
//   rate      units of rateTo for one unit of currency on the day. Only used while the base currency is rateTo; otherwise the market's rate for the week is
//   price, quantity, fee, rate are numbers; dates are ISO
import { t, shares, date as dateText } from '../i18n.js';
import { known, yahoo } from './stocks.js';
import { days, plusDays } from './read.js';
import { accountName, OWN } from './accounts.js';
const same = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b)),
  real = (isin) => !/^(SYM|NAME):/.test(isin);
const slug = (s) =>
  String(s)
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'x';
/** The id a share gets when only its symbol or name is known */
export const shareId = (sym, name) => (sym ? known(null, sym)?.isin || 'SYM:' + sym : 'NAME:' + slug(name));

/* symbol → the ISIN the files use for it */
function aliases(lines, R) {
  const m = new Map();
  for (const l of lines) {
    if (!l.isin || !real(l.isin)) continue;
    for (const s of [R.price?.[l.isin]?.sym, known(l.isin)?.sym, l.sym && yahoo(l.sym), l.ysym, R.found?.[l.isin]])
      if (s && !m.has(s)) m.set(s, l.isin);
  }
  return m;
}
/** Lines that only know a symbol are given the ISIN another file has for it, so the two become one share */
export function identify(lines, R = {}) {
  if (!lines.some((l) => l.isin?.startsWith('SYM:'))) return lines;
  const m = aliases(lines, R);
  return lines.map((l) =>
    l.isin?.startsWith('SYM:') && m.has(l.isin.slice(4)) ? { ...l, isin: m.get(l.isin.slice(4)) } : l,
  );
}

/** splits between two days, as Yahoo has them: how many shares one share has become */
export const splitFactor = (market, sym, from, to = '9') =>
  (market.series(sym)?.s || [])
    .filter(
      ([d, f]) => d > from && d <= to && [f, 1 / f].some((x) => x > 1 && Math.abs(x * 20 - Math.round(x * 20)) < 1e-3),
    )
    .reduce((p, [, f]) => p * f, 1);

/** → {lines, notes, look}. Nothing is counted twice: a trade that is also in a file counts once, and what a file says about a share wins over "I own this many" */
export function manualLines(trades, fromFiles, market, R = {}) {
  const lines = [],
    notes = [],
    look = [];
  if (!trades?.length) return { lines, notes, look };
  const names = aliases(fromFiles, R),
    used = new Set(),
    flows = fromFiles.filter((l) => l.kind === 'buy' || l.kind === 'sell' || l.kind === 'in'),
    mine = trades.map((x) => ({ ...x, isin: (x.sym && names.get(x.sym)) || x.isin }));
  const near = (x, l) =>
    x.account === OWN || l.m === x.account; /* no account named: any file may be the one that has it */
  for (const x of mine) {
    const kind = { buy: 'buy', sell: 'sell' }[x.kind],
      base = {
        general: 1,
        hand: 1,
        m: x.account || OWN,
        id: x.id,
        isin: x.isin,
        name: x.name,
        ysym: x.sym || undefined,
        currency: x.currency,
        fee: x.fee || 0,
        feeCur: x.feeCurrency || x.currency,
        rate: x.rate || undefined,
        rateTo: x.rateTo || undefined,
        text: '',
      };
    if (kind) {
      const hits = flows.filter((l) => l.isin === x.isin && l.kind === kind && !used.has(l)),
        alike = hits
          .filter((l) => same(l.quantity, x.quantity) && days(l.date, x.date) <= 4)
          .sort((a, b) => days(a.date, x.date) - days(b.date, x.date));
      let twin = alike.filter((l) => near(x, l)).slice(0, 1);
      if (!twin.length) {
        const day = hits.filter((l) => near(x, l) && l.date === x.date);
        if (
          day.length > 1 &&
          same(
            day.reduce((s, l) => s + l.quantity, 0),
            x.quantity,
          )
        )
          twin = day;
      } /* one order, filled in several goes */
      if (twin.length) {
        twin.forEach((l) => used.add(l));
        notes.push({
          kind: 'twice',
          isin: x.isin,
          date: x.date,
          rows: 1,
          manual: x.id,
          text: t('note.twice', { count: shares(x.quantity), name: x.name, account: accountName(twin[0].m) }),
        });
        continue;
      }
      const other = alike.find((l) => days(l.date, x.date) <= 1);
      if (other)
        look.push({
          kind: 'twice',
          severity: 'check',
          id: `twice|${x.id}`,
          isin: x.isin,
          manual: x.id,
          heading: t('look.twice', { name: x.name }),
          text: t(x.kind === 'buy' ? 'look.twice.buy' : 'look.twice.sell', {
            count: shares(x.quantity),
            date: dateText(x.date),
            a: accountName(x.account),
            b: accountName(other.m),
          }),
        });
      lines.push({ ...base, kind: kind, date: x.date, quantity: x.quantity, price: x.price });
      continue;
    }
    /* I own this many. If a file knows the share, only what lies before the file's first line can be something the file does not have */
    const known = fromFiles
      .filter(
        (l) => l.isin === x.isin && near(x, l) && ['buy', 'sell', 'in', 'out', 'splitIn', 'splitOut'].includes(l.kind),
      )
      .map((l) => l.date)
      .sort()[0];
    if (known && !(x.date && x.date < known)) {
      look.push({
        kind: 'twice',
        severity: 'check',
        id: `held|${x.id}`,
        isin: x.isin,
        manual: x.id,
        heading: t('look.held', { name: x.name }),
        text: t('look.held.text', { count: shares(x.quantity) }),
      });
      continue;
    }
    /* without a date they are counted from a year ago, or from before the first other trade typed in, but never from before the share was listed */
    const added = x.added || new Date().toISOString().slice(0, 10),
      others = mine
        .filter((o) => o !== x && o.date && o.isin === x.isin && o.account === x.account)
        .map((o) => plusDays(o.date, -1)),
      listed = market.series(x.sym)?.from,
      from =
        x.date ||
        [[plusDays(added, -365), ...others].sort()[0], listed > 0 ? plusDays('2020-08-07', 7 * listed) : '']
          .sort()
          .at(-1),
      f = splitFactor(market, x.sym, from, added);
    /* the average price is turned into the base currency at the rate of the day it was typed in, for nobody knows the rates it was bought at */
    const r = x.rate && x.rateTo === market.base ? x.rate : market.currency(x.currency, x.date || added);
    lines.push({
      ...base,
      kind: 'buy',
      date: from,
      quantity: x.quantity / f,
      price: x.price * f,
      rate: r || undefined,
      rateTo: r ? market.base : undefined,
      ...(x.date ? {} : { undated: 1 }),
    });
  }
  return { lines, notes, look };
}

/* ---- checking what is typed ---- */
const DAY = /^\d{4}-\d{2}-\d{2}$/,
  isDay = (d) =>
    typeof d === 'string' &&
    DAY.test(d) &&
    !Number.isNaN(Date.parse(d)) &&
    new Date(d + 'T00:00Z').toISOString().slice(0, 10) === d,
  number = (x, min, max) => typeof x === 'number' && Number.isFinite(x) && x > min && x <= max;
/** The names of the fields that are wrong, for the form and for the server. today: the latest day a trade can have */
export function tradeFaults(x, today = '9999-12-31') {
  const bad = [];
  if (!x || typeof x !== 'object') return ['trade'];
  if (typeof x.id !== 'string' || !/^[\w-]{1,40}$/.test(x.id)) bad.push('id');
  if (!['buy', 'sell', 'hold'].includes(x.kind)) bad.push('kind');
  if (
    typeof x.isin !== 'string' ||
    !/^([A-Z]{2}[A-Z0-9]{9}\d|SYM:[A-Z0-9][A-Z0-9.^=-]{0,14}|NAME:[a-z0-9-]{1,40})$/.test(x.isin)
  )
    bad.push('share');
  if (x.sym != null && !/^[A-Z0-9][A-Z0-9.^=-]{0,14}$/.test(x.sym)) bad.push('share');
  if (typeof x.name !== 'string' || !x.name.trim() || x.name.length > 80) bad.push('share');
  if (x.date == null ? x.kind !== 'hold' : !isDay(x.date) || x.date > today || x.date < '1950-01-01') bad.push('date');
  if (x.added != null && !isDay(x.added)) bad.push('added');
  if (!number(x.quantity, 0, 1e12)) bad.push('quantity');
  if (!(typeof x.price === 'number' && x.price >= 0 && x.price < 1e9)) bad.push('price');
  if (!/^[A-Z]{3}$/.test(x.currency || '')) bad.push('currency');
  if (x.fee != null && !(typeof x.fee === 'number' && x.fee >= 0 && x.fee < 1e9)) bad.push('fee');
  if (x.feeCurrency != null && !/^[A-Z]{3}$/.test(x.feeCurrency)) bad.push('fee');
  if (x.rate != null && !number(x.rate, 0, 1e7)) bad.push('rate');
  if (x.rateTo != null && !/^[A-Z]{3}$/.test(x.rateTo)) bad.push('rate');
  if (typeof x.account !== 'string' || !x.account || x.account.length > 30 || /[\u0000-\u001f<>|]/.test(x.account))
    bad.push('account');
  return [...new Set(bad)];
}
