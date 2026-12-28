// From a file someone drops on the page to lines the engine can count. Tries, in order: Saxo and Nordnet (brokers.js, unchanged), the known exports in formats.js,
// a mapping the person has made before for the same header, and otherwise a guess that is shown for approval.
import { FileError, spreadsheet, decode, csv } from './read.js';
import { readBrokerFile } from './brokers.js';
import { analyse, build, signature } from './generic.js';
import { recognise, columnsOf } from './formats.js';
import { accountId, OWN } from './accounts.js';
import { BASES, pair } from '../currency.js';
import { t, lang } from '../i18n.js';
export { FileError };

/** Which sign separates the fields? The one that gives the same number of columns in most rows */
export function splitText(text) {
  text = text.replace(/^\ufeff/, '').replace(/^sep=.\r?\n/i, '');
  const top = text.slice(0, 20000).split(/\r?\n/).slice(0, 60).join('\n');
  let best = [0, ','];
  for (const s of ['\t', ';', ',', '|']) {
    const n = csv(top, s).map((r) => r.length),
      count = new Map();
    for (const x of n) if (x > 1) count.set(x, (count.get(x) || 0) + 1);
    const [width, rows] = [...count].sort((a, b) => b[1] * b[0] - a[1] * a[0])[0] || [1, 0],
      score = (width - 1) * rows;
    if (score > best[0]) best = [score, s];
  }
  return csv(text, best[1]);
}

/* the tables in the file: one for a text file, one per sheet for a spreadsheet */
async function tables(bytes) {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return spreadsheet(bytes);
  return [splitText(decode(bytes))];
}

/** What a remembered mapping keeps: positions, number and date style, currency and the meaning of the type words. Nothing from the rows */
export const remember = (g, account) => ({
  columns: g.columns,
  decimal: g.decimal,
  dateOrder: g.dateOrder,
  currency: g.currency || null,
  words: g.words || {},
  account,
});
export const applyMapping = (g, m) => ({
  ...g,
  columns: { ...m.columns },
  decimal: m.decimal,
  dateOrder: m.dateOrder,
  currency: m.currency,
  words: { ...m.words },
});

/** → {file} when it could be read, or {guess, name} when a person has to look at the columns first. Throws a FileError with a message that can be shown.
    mappings: {signature: mapping}. known: the accounts that exist already. market: for telling which currency a Saxo account is in. rates(pairs): fetches the exchange rates it needs for that into the market */
export async function readFile(name, bytes, { mappings = {}, known = [], market = null, rates = null } = {}) {
  try {
    const f = await readBrokerFile(name, bytes);
    if (f.broker === 'saxo' && market) {
      const own = [...new Set(f.lines.map((l) => l.currency).filter(Boolean))];
      await rates?.(own.map((c) => pair(c, 'DKK')));
      if (!inKroner(f.lines, market)) await rates?.(BASES.map((c) => pair(c, 'DKK')));
      const c = accountCurrency(f.lines, market);
      if (c && c !== 'DKK') for (const l of f.lines) l.moneyCurrency = c;
    }
    return { file: f };
  } catch (e) {
    if (!(e instanceof FileError) || e.kind !== 'contents') throw e;
  }
  const all = await tables(bytes);
  let guess = null;
  for (const rows of all) {
    const r = recognise(rows);
    if (!r) continue;
    const header = r.rows[r.at],
      { format } = r,
      g = analyse(r.rows.slice(r.at));
    if (!g) throw new FileError(t('file.noTrades'), 'empty');
    const G = {
      ...g,
      header,
      rows: r.rows.slice(r.at + 1).filter((x) => x.filter((y) => y).length > 1),
      columns: columnsOf(format, header),
      decimal: format.decimal || g.decimal,
      dateOrder: format.dateOrder || g.dateOrder,
      currency: format.currency || null,
      signature: signature(header),
      accounts: format.columns.account ? (c) => accountId(c, known) : null,
    };
    const f = build(G, format.account ? accountId(format.account, known) : OWN);
    if (!f.lines.length) throw new FileError(t('file.noTrades'), 'empty');
    if (format.id === 'template') {
      const m = [...new Set(f.lines.map((l) => l.m))];
      f.broker = m.length === 1 ? m[0] : OWN;
    }
    return { file: { ...f, name: name, format: format.id } };
  }
  for (const rows of all) {
    const g = analyse(rows);
    if (g && (!guess || g.rows.length * (8 - g.unsure.length) > guess.rows.length * (8 - guess.unsure.length)))
      guess = g;
  }
  const enough =
    guess &&
    !(guess.unsure.includes('share') && guess.unsure.includes('quantity') && guess.unsure.includes('date')) &&
    Object.keys(guess.columns).length > 1;
  if (!enough) throw new FileError(t('file.unknown'), 'contents');
  const m = mappings[guess.signature];
  if (m) {
    const f = build(applyMapping(guess, m), accountId(m.account, known));
    if (f.lines.length && f.failed <= f.trades) return { file: { ...f, name: name, format: 'mapped' } };
  }
  return { guess, name };
}
/** Reads a guess, as corrected by the person */
export function readGuess(guess, account, known = []) {
  const f = build(guess, accountId(account, known));
  if (!f.lines.length) throw new FileError(t('file.noTrades'), 'empty');
  return { ...f, format: 'mapped' };
}

/** The currency the money in a Saxo file is in. The file does not say; the amounts and the prices tell it together with the market. Danish kroner when that fits */
export function accountCurrency(lines, market) {
  const r = priced(lines);
  if (!r.length) return null;
  if (inKroner(lines, market)) return 'DKK';
  const best = BASES.map((c) => [off(r, market, c), c]).sort((a, b) => a[0] - b[0])[0];
  return best[0] < FITS ? best[1] : 'DKK';
}
const FITS = 0.08,
  priced = (lines) =>
    lines.filter((l) => l.money && l.price > 0 && l.quantity > 0 && (l.kind === 'buy' || l.kind === 'sell')).slice(-60),
  off = (r, market, c) => {
    const a = r
      .map((l) => {
        const m = market.rate(l.currency, c, l.date);
        return m ? Math.abs(Math.log(Math.abs(l.money) / (l.quantity * l.price * m))) : 9;
      })
      .sort((x, y) => x - y);
    return a[a.length >> 1];
  },
  inKroner = (lines, market) => {
    const r = priced(lines);
    return !r.length || off(r, market, 'DKK') < FITS;
  };
/** The one currency all imported amounts are in, or null */
export function fileCurrency(files) {
  const c = new Set();
  for (const f of files)
    for (const l of f.lines)
      if (l.money || l.amount) c.add(l.general ? l.moneyCurrency || l.currency : l.moneyCurrency || 'DKK');
  return c.size === 1 ? [...c][0] : null;
}

/** Are the trades of one file already there, under whatever name? At least three of them must be, so two accounts may well buy the same share the same day */
export function alreadyIn(file, files) {
  const key = (l) => `${l.isin}|${l.date}|${l.kind}|${l.quantity}|${l.price}`,
    mine = file.lines.filter((l) => l.kind === 'buy' || l.kind === 'sell').map(key);
  if (mine.length < 3) return null;
  for (const f of files) {
    if (f.broker === file.broker) continue;
    const have = new Set(f.lines.map(key));
    if (mine.every((k) => have.has(k))) return f;
  }
  return null;
}

/** An empty file to fill in, written the way this language's spreadsheet expects. The two rows in it are marked as examples and are skipped when it is read */
export function template() {
  const da = lang() === 'da',
    s = da ? ';' : ',',
    q = (r) => r.map((x) => (/["\n]/.test(x) || x.includes(s) ? `"${x.replace(/"/g, '""')}"` : x)).join(s);
  return (
    '\ufeff' +
    [
      da
        ? ['Dato', 'Type', 'Ticker', 'ISIN', 'Navn', 'Antal', 'Kurs', 'Valuta', 'Gebyr', 'Gebyrvaluta', 'Konto']
        : ['Date', 'Type', 'Ticker', 'ISIN', 'Name', 'Quantity', 'Price', 'Currency', 'Fee', 'Fee currency', 'Account'],
      da
        ? [
            '2026-01-15',
            'Eksempel: Køb',
            'AAPL',
            'US0378331005',
            'Apple',
            '10',
            '212,50',
            'USD',
            '2',
            'USD',
            'Min mægler',
          ]
        : [
            '2026-01-15',
            'Example: Buy',
            'AAPL',
            'US0378331005',
            'Apple',
            '10',
            '212.50',
            'USD',
            '2',
            'USD',
            'My broker',
          ],
      da
        ? [
            '2026-06-02',
            'Eksempel: Salg',
            'AAPL',
            'US0378331005',
            'Apple',
            '4',
            '230,00',
            'USD',
            '2',
            'USD',
            'Min mægler',
          ]
        : [
            '2026-06-02',
            'Example: Sell',
            'AAPL',
            'US0378331005',
            'Apple',
            '4',
            '230.00',
            'USD',
            '2',
            'USD',
            'My broker',
          ],
    ]
      .map(q)
      .join('\r\n') +
    '\r\n'
  );
}
