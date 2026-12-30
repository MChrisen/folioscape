// Is this a portfolio? The same check when a backup is read in on the page and when the server is asked to store something.
// It has to accept everything earlier versions have stored, so it looks at types and sizes and leaves unknown extra fields out of it.
import { tradeFaults } from './manual.js';
const DAY = /^\d{4}-\d{2}-\d{2}$/,
  obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x),
  text = (x, n) => typeof x === 'string' && x.length <= n,
  /* an ISIN, SYM:… or NAME:…, see manual.js. Files read in before this check may hold another code from the broker, but never signs that mean something in HTML */
  share = (x) => /^[\w .:^=-]{1,60}$/.test(x),
  money = (x) => /^[A-Za-z]{0,10}$/.test(x);
const LINE_FORM = {
    isin: share,
    currency: money,
    amountCurrency: money,
    moneyCurrency: money,
    feeCur: money,
    rateTo: money,
  },
  LINE_TEXT = {
    m: 60,
    account: 60,
    id: 120,
    kind: 20,
    isin: 60,
    sym: 60,
    ysym: 30,
    name: 300,
    currency: 10,
    amountCurrency: 10,
    moneyCurrency: 10,
    feeCur: 10,
    rateTo: 10,
    text: 1000,
    voucher: 60,
    time: 12,
  },
  LINE_NUMBER = ['quantity', 'price', 'money', 'bankRate', 'amount', 'total', 'ratio', 'fee', 'rate'];
const KINDS = new Set('buy sell in out splitIn splitOut split swap change dividend exchange money unknown'.split(' '));
function line(l) {
  if (!obj(l) || !KINDS.has(l.kind) || !DAY.test(l.date)) return false;
  for (const k in LINE_TEXT) if (l[k] != null && !text(l[k], LINE_TEXT[k])) return false;
  for (const k in LINE_FORM) if (l[k] != null && !LINE_FORM[k](l[k])) return false;
  for (const k of LINE_NUMBER) if (l[k] != null && !(typeof l[k] === 'number' && Number.isFinite(l[k]))) return false;
  return true;
}
const flat = (o, ok, max = 5000) =>
  o == null ||
  (obj(o) &&
    Object.keys(o).length <= max &&
    Object.entries(o).every(([k, v]) => k.length <= 1200 && k !== '__proto__' && ok(v)));
const corrections = (r) =>
  r == null ||
  (obj(r) &&
    flat(r.split, (v) => +v > 0) &&
    flat(r.paid, (v) => typeof v === 'number' && v >= 0) &&
    flat(
      r.price,
      (v) => obj(v) && (v.sym == null || text(v.sym, 30)) && (v.price == null || typeof v.price === 'number'),
    ) &&
    flat(r.became, (v) => text(v, 60)) &&
    flat(r.seen, (v) => typeof v === 'boolean') &&
    flat(r.found, (v) => text(v, 30)));
const mapping = (m) =>
  obj(m) &&
  flat(m.columns, (v) => Number.isInteger(v) && v >= -1 && v < 500, 40) &&
  ['da', 'en'].includes(m.decimal) &&
  ['dmy', 'mdy', 'ymd'].includes(m.dateOrder) &&
  (m.currency == null || /^[A-Z]{3}$/.test(m.currency)) &&
  flat(m.words, (v) => text(v, 20), 60) &&
  text(m.account, 30);
/** null when it is a portfolio, otherwise the name of the part that is not */
export function portfolioFault(t) {
  if (!obj(t) || t.version !== 1) return 'version';
  if (!Array.isArray(t.files) || t.files.length > 200) return 'files';
  let n = 0;
  for (const f of t.files) {
    if (
      !obj(f) ||
      !text(f.broker, 60) ||
      !Array.isArray(f.lines) ||
      (n += f.lines.length) > 200000 ||
      (f.others != null && !Array.isArray(f.others)) ||
      [f.from, f.to].some((d) => d != null && !DAY.test(d))
    )
      return 'files';
    if (!f.lines.every(line)) return 'lines';
  }
  if (
    t.manual != null &&
    (!Array.isArray(t.manual) ||
      t.manual.length > 20000 ||
      t.manual.some((x) => tradeFaults(x).length) ||
      new Set(t.manual.map((x) => x.id)).size !== t.manual.length)
  )
    return 'manual';
  if (!corrections(t.corrections)) return 'corrections';
  if (
    !flat(
      t.earnings,
      (v) =>
        DAY.test(v) ||
        (obj(v) &&
          DAY.test(v.date) &&
          (v.when == null || v.when === '' || v.when === 'before' || v.when === 'after') &&
          Object.keys(v).every((k) => k === 'date' || k === 'when')),
      2000,
    )
  )
    return 'earnings';
  if (!flat(t.hidden, (v) => typeof v === 'boolean', 2000)) return 'hidden';
  if (!flat(t.labels, (v) => text(v, 24), 2000)) return 'labels';
  if (!flat(t.mappings, mapping, 500)) return 'mappings';
  for (const k of ['symbols', 'sold'])
    if (t[k] != null && !(Array.isArray(t[k]) && t[k].every((s) => text(s, 40)))) return k;
  return null;
}
/** Is there anything in it at all? */
export const hasTrades = (t) => !!(t?.files?.length || t?.manual?.length);
/** Which saved portfolio is it? The moment it was saved, or '' when there is none */
export const version = (t) => (hasTrades(t) ? t.saved || '' : '');
