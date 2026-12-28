// Builds js/example-prices.js: made-up weekly prices for the stocks in js/example.js. Nothing is fetched and nothing is copied from a market:
// a few round numbers are chosen by hand, and a fixed random walk is drawn between them. Run: node tools/example-prices.mjs
import { writeFileSync } from 'node:fs';
import { fridayOf, weekNr } from '../js/portfolio/prices.js';
const LAST = '2026-12-28',
  END = weekNr(LAST);
/* [first week, how much it moves in a week, how much in a day, the round numbers it passes, evenly spread] */
const STOCKS = {
  TSLA: ['2020-08-07', 0.05, 3.6, [90, 260, 330, 230, 120, 250, 190, 260, 420, 300, 450, 390]],
  PLTR: ['2020-10-02', 0.055, 3.6, [10, 25, 20, 9, 8, 17, 25, 70, 130, 180, 160, 205]],
  SPCX: ['2026-06-12', 0.04, 3.8, [130, 160, 145, 155]],
  ANT: ['2026-11-20', 0.03, 6.4, [120, 140, 155]],
  AAPL: ['2020-08-07', 0.025, 1.4, [110, 130, 170, 140, 190, 180, 230, 210, 280, 340]],
  NVDA: ['2020-08-07', 0.045, 5.6, [12, 20, 15, 45, 90, 130, 150, 140]],
  DIS: ['2020-08-07', 0.03, 1.5, [130, 180, 150, 95, 90, 100, 115, 135]],
  PYPL: ['2020-08-07', 0.035, 1.8, [200, 270, 190, 85, 70, 65, 80, 57]],
};
const RATES = { EUR: 7.46, USD: 6.8, GBP: 8.8, SEK: 0.67, NOK: 0.66, CHF: 7.8, CAD: 4.9, AUD: 4.5, PLN: 1.7 };
/* the same numbers every time */
const random = (seed) => () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const round = (x) => +x.toPrecision(5);
function walk(name, from, size, points, n) {
  const r = random([...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483647),
    out = [];
  let off = 0;
  for (let i = 0; i < n; i++) {
    const x = (i / Math.max(1, n - 1)) * (points.length - 1),
      a = Math.min(points.length - 2, Math.floor(x)),
      f = (1 - Math.cos((x - a) * Math.PI)) / 2;
    off = off * 0.8 + (r() + r() + r() - 1.5) * size;
    out.push(round(points[a] * (points[a + 1] / points[a]) ** f * Math.exp(i === n - 1 ? 0 : off)));
  }
  return out;
}
/* the last twelve trading days, up to the last price */
const days = [];
for (let t = Date.parse(LAST); days.length < 12; t -= 864e5) {
  const d = new Date(t);
  if (d.getUTCDay() % 6 && d.toISOString().slice(5, 10) !== '12-25') days.unshift(d.toISOString().slice(0, 10));
}
const stocks = {};
function add(sym, currency, first, week, spread, points) {
  const from = weekNr(first),
    k = walk(sym, from, week, points, END - from + 1),
    d = walk(sym + 'd', from, week / 4, [k.at(-1) * (1 - week / 2), k.at(-1)], days.length);
  /* the days and the weeks have to agree where they overlap */
  for (let i = 0; i < days.length; i++) if (days[i] === fridayOf(weekNr(days[i]))) k[weekNr(days[i]) - from] = d[i];
  if (days.includes('2026-12-24')) k[weekNr('2026-12-24') - from] = d[days.indexOf('2026-12-24')];
  stocks[sym] = { v: currency, from, k, s: [], d, days, spread, last: d.at(-1), previous: d.at(-2), date: LAST };
}
for (const s in STOCKS) add(s, 'USD', STOCKS[s][0], STOCKS[s][1], STOCKS[s][2], STOCKS[s][3]);
for (const c in RATES) add(c + 'DKK=X', 'DKK', '2020-08-07', 0.004, 0.3, [RATES[c], RATES[c] * 1.03, RATES[c]]);
add('DKKJPY=X', 'JPY', '2020-08-07', 0.004, 0.3, [21, 22, 22]);
writeFileSync(
  new URL('../js/example-prices.js', import.meta.url),
  `// Built by tools/example-prices.mjs. These prices are invented. They are only for the example and are never used for a real portfolio.\nexport const EXAMPLE_PRICES=${JSON.stringify({ taken: LAST, stocks }).replace(/},"/g, '},\n"')};\n`,
);
