// Currencies: which ones the board can count in, how money is written, and which exchange rates have to be fetched.
// The board shows everything it adds up in one currency, the base. A share price always stays in the share's own currency.
import { num, signed, lang, t } from './i18n.js';
export const BASES = ['DKK', 'EUR', 'USD', 'GBP', 'SEK', 'NOK', 'CHF', 'CAD', 'AUD', 'PLN', 'JPY'];
let base = 'DKK';
export const setBase = (c) => {
  if (BASES.includes(c)) base = c;
};
export const getBase = () => base;

/* exchanges that quote in hundredths, and what brokers call them */
const HUNDREDTHS = { GBp: 'GBP', GBX: 'GBP', GBx: 'GBP', ZAc: 'ZAR', ZAC: 'ZAR', ILA: 'ILS', ILa: 'ILS' };
/** 'GBp' → ['GBP', .01], 'usd' → ['USD', 1], anything that is not a currency → [null, 1] */
export function normal(code) {
  const c = String(code ?? '').trim();
  if (HUNDREDTHS[c]) return [HUNDREDTHS[c], 0.01];
  const s =
    { $: 'USD', US$: 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', KR: '', 'KR.': '' }[c.toUpperCase()] ?? c.toUpperCase();
  return /^[A-Z]{3}$/.test(s) ? [s, 1] : [null, 1];
}

/* what shares on an exchange are quoted in, by the ending of the Yahoo symbol; no ending is the United States */
const EXCHANGES = {
  CO: 'DKK',
  ST: 'SEK',
  OL: 'NOK',
  L: 'GBP',
  SW: 'CHF',
  TO: 'CAD',
  V: 'CAD',
  AX: 'AUD',
  WA: 'PLN',
  T: 'JPY',
  HK: 'HKD',
};
for (const e of 'DE F AS PA HE MI MC BR LS VI IR'.split(' ')) EXCHANGES[e] = 'EUR';
export const homeCurrency = (sym) => (!sym ? null : /[.]/.test(sym) ? EXCHANGES[sym.split('.').at(-1)] || null : 'USD');

/* ---- exchange rates ---- Yahoo has a pair for any two of them, but only with four decimals, so the pair that gives the larger number is asked for */
const STRONG = [
    'GBP',
    'EUR',
    'CHF',
    'USD',
    'CAD',
    'AUD',
    'SGD',
    'NZD',
    'PLN',
    'ILS',
    'DKK',
    'CNY',
    'HKD',
    'SEK',
    'NOK',
    'ZAR',
    'MXN',
    'THB',
    'CZK',
    'TWD',
    'INR',
    'PHP',
    'ISK',
    'JPY',
    'HUF',
    'KRW',
    'IDR',
  ],
  rank = (c) => {
    const i = STRONG.indexOf(c);
    return i < 0 ? STRONG.length : i;
  };
/** the symbol for the rate between two currencies, null when they are the same. Against Danish kroner it has always been …DKK=X */
export function pair(a, b) {
  if (!a || !b || a === b) return null;
  if (b === 'DKK' && rank(a) < STRONG.indexOf('THB')) return a + 'DKK=X';
  if (a === 'DKK' && rank(b) < STRONG.indexOf('THB')) return b + 'DKK=X';
  return (rank(a) <= rank(b) ? a + b : b + a) + '=X';
}
/** Today's movement of a currency against the base, from the server's day: {close, price, p} like a share. null when the rate is missing */
export function dayRate(stocks, currency, to = base) {
  if (!currency || currency === to) return { close: 1, price: 1, p: [] };
  const straight = stocks[currency + to + '=X'];
  if (straight) return straight;
  const r = stocks[to + currency + '=X'];
  return r ? { ...r, close: 1 / r.close, price: 1 / r.price, p: r.p.map(([i, x]) => [i, 1 / x]) } : null;
}

/** The name of a currency in the middle of a sentence: 'danske kroner', 'US dollars', 'euros' */
export function nameInText(cur = base) {
  const name = t('currency.' + cur);
  return lang() === 'da' || cur === 'EUR' ? name[0].toLowerCase() + name.slice(1) : name;
}

/* ---- money as text ---- Danish: 1.234 kr. · 1.234 $. English: $1,234 · DKK 1,234 */
const SIGN = { USD: '$', EUR: '€', GBP: '£', JPY: '¥' };
export const symbol = (cur = base) => SIGN[cur] || (cur === 'DKK' && lang() === 'da' ? 'kr.' : cur);
/** What stands before and after the number, for big figures where the unit is set in smaller type: {before:'$', after:''} or {before:'', after:'kr.'} */
export const unit = (cur = base) =>
  lang() === 'da' ? { before: '', after: symbol(cur) } : { before: symbol(cur), after: '' };
const around = (cur, text) => {
  const u = unit(cur),
    m = /^[−+]/.exec(text)?.[0] || '';
  return u.after ? `${text}\u00a0${u.after}` : m + u.before + (SIGN[cur] ? '' : '\u00a0') + text.slice(m.length);
};
export const money = (x, { cur = base, digits = 0, most = digits } = {}) =>
  around(cur, num(Math.abs(x) < 0.5 * 10 ** -most ? 0 : x, digits, most));
export const moneySigned = (x, { cur = base, digits = 0 } = {}) => around(cur, signed(x, digits));
/** A number of millions with its word: '2,07 mio.' or '2.07M' */
export const millions = (x, digits = 0, most = digits) => num(x / 1e6, digits, most) + t('memory.million');
/** What a holding is worth, as short as it can be said: 45 kr. · 4.500 kr. · 917.000 kr. · 2,07 mio. kr. · 13,4 mio. kr. From one million on there are three figures.
    code: false leaves out a currency that has no sign of its own. With it, English needs the room and writes DKK 917K */
export function short(x, { cur = base, code = true } = {}) {
  const step = [1, 100, 1000][x < 1e3 ? 0 : x < 1e4 ? 1 : 2],
    v = Math.round(x / step) * step,
    hasCode = /^[A-Z]{3}$/.test(symbol(cur)),
    text =
      v >= 1e6
        ? millions(v, v < 9.995e6 ? 2 : v < 99.95e6 ? 1 : 0)
        : hasCode && code && unit(cur).before && v >= 1e4
          ? num(v / 1e3) + 'K'
          : num(v);
  return code || !hasCode ? around(cur, text) : text;
}
/** While the history grows, only the first three figures of a number roll. total: what the portfolio ends at, which decides the step for all of them */
export const rollingStep = (total) => Math.max(1, 10 ** (Math.floor(Math.log10(Math.max(1, total))) - 2));
/** the price of one share: two decimals, more below 1. A currency with a sign of its own has it in front in every language, as on the board: $397,33 */
export const price = (x, cur) => {
  const most = Math.abs(x) < 1 ? 4 : 2;
  return SIGN[cur] ? SIGN[cur] + num(x, 2, most) : money(x, { cur, digits: 2, most });
};
