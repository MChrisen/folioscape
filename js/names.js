// Names that fit on one line and still tell two holdings apart. Pure functions, tried out in test/names.test.mjs.
import { t, lang } from './i18n.js';
/* the words that say least about a fund, the emptiest first */
const WEAK = [
  /^(kl|w|acc|dist|akk|udl|dkk|eur|usd|hedged|a\/s|plc|inc\.?|corp\.?|ltd\.?)$/i,
  /^(ucits|etf|etn|etc)$/i,
  /^(afdeling|afd\.?|class)$/i,
  /^(indeks|index)$/i,
  /^(invest|fund|fond|funds|trust)$/i,
  /^(aktier|equity|equities|stocks|shares)$/i,
  /^(portefølje|holdings?|international|group)$/i,
];
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
/** The name as it is when it fits. Otherwise the least telling words go first, then the words it shares with the others, and only at last is it cut.
    fits(text): does it fit? · others: the other names on the board */
export function shorten(name, fits, others = []) {
  let w = name.split(/ +/);
  const text = () => w.join(' ');
  if (fits(text())) return text();
  for (const r of WEAK) {
    w = w.filter((x, i) => !i || !r.test(x));
    if (fits(text())) return text();
  }
  const family = others.filter((o) => o !== name && same(o.split(/ +/)[0], w[0])).map((o) => o.split(/ +/)),
    shared = (x) => family.length > 0 && family.some((o) => o.some((y) => same(x, y)));
  w = w.filter((x, i) => !i || !shared(x));
  if (fits(text())) return text();
  /* a family name is worth less than the word that tells this one from the rest of the family */
  if (family.length && w.length > 1) {
    w = w.slice(1);
  }
  while (w.length > 1) {
    w = w.slice(0, -1);
    if (fits(text())) return text();
  }
  let t = w[0];
  while (t.length > 3 && !fits(t + '…')) t = t.slice(0, -1);
  return fits(w[0]) ? w[0] : t + '…';
}
const EXCHANGES = ['CO', 'ST', 'OL', 'HE', 'DE', 'F', 'AS', 'PA', 'BR', 'LS', 'MI', 'MC', 'L', 'SW', 'TO', 'HK'];
/** The same company on two exchanges: the exchange is added with a hard space, so it stays with the name when that is shortened. list: [{name, sym}] */
export const apart = (list) =>
  list.map((x) => {
    const twins = list.filter((y) => y.name === x.name);
    if (twins.length < 2 || !x.sym) return x.name;
    const e = x.sym.match(/\.([A-Z]+)$/)?.[1];
    return `${x.name}\u00a0${!e ? t('exchange.US') : EXCHANGES.includes(e) ? t('exchange.' + e) : e}`;
  });
/** What each holding goes by in the rules: its ticker, which is also what the company worlds go by. When two exchanges have the same ticker (SAN.PA and SAN.MC),
    the one without an ending keeps it and the others are known by their whole symbol, so one company's day never becomes the other's. list: [{name, symbol, sym, isin}] */
export const identities = (list) =>
  list.map((x) => {
    const t = x.symbol || x.name,
      twins = list.filter((y) => (y.symbol || y.name) === t);
    return twins.length < 2 || (x.sym === t && !twins.some((y) => y !== x && y.sym === t)) ? t : x.sym || x.isin;
  });
/** How many decimals a price needs: two, and more for prices below 1 */
export const decimals = (price) =>
  price >= 1 || !(price > 0) ? 2 : Math.min(8, Math.max(2, Math.ceil(-Math.log10(price)) + 1));
/** What stands before and after a price. Danish: $397,33 · 397,33 kr. · 397,33 SEK. English: $397.33 · DKK 397.33 · SEK 397.33 */
export const currency = (code) =>
  lang() === 'da'
    ? { USD: ['$', ''], EUR: ['€', ''], GBP: ['£', ''], JPY: ['¥', ''], DKK: ['', 'kr.'] }[code] || ['', code || '']
    : [{ USD: '$', EUR: '€', GBP: '£', JPY: '¥' }[code] || code || '', ''];
