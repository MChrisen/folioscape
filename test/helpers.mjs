// Shared by the tests: an invented market with flat prices, so everything can be worked out by hand.
import { Market, weekNr } from '../js/portfolio/prices.js';
export const WEEKS = weekNr('2026-12-25') + 1;
export const flat = (v, k, s = [], from = 0) => ({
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
/** 7 kroner to the dollar, 7.5 to the euro. base: the currency to count in */
export const market = (stocks = {}, base = 'DKK') => {
  const m = new Market({
    stocks: {
      'USDDKK=X': flat('DKK', 7),
      'EURDKK=X': flat('DKK', 7.5),
      'GBPDKK=X': flat('DKK', 8.75),
      'SEKDKK=X': flat('DKK', 0.7),
      HILL: flat('USD', 100),
      FOLD: flat('USD', 50),
      ...stocks,
    },
  });
  m.base = base;
  return m;
};
export const bytes = (s) => new TextEncoder().encode(s);
let n = 0;
export const trade = (o) => ({
  id: 't' + ++n,
  kind: 'buy',
  date: '2024-03-04',
  added: '2026-12-20',
  isin: 'SYM:HILL',
  sym: 'HILL',
  name: 'Hilltop',
  quantity: 10,
  price: 80,
  currency: 'USD',
  fee: 0,
  feeCurrency: 'USD',
  rate: null,
  rateTo: null,
  account: 'own',
  ...o,
});
