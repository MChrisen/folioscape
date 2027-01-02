// A Folioscape with an invented portfolio and an invented Yahoo, for the tests against a real Home Assistant.
//   node test/home-assistant/seed.mjs <folder>    writes fake.json and the portfolio, and says what to start the server with
// Three stocks: AAA 100 → 106, BBB 50 → 49, CCC 10 → 12. Together 2050 → 2100, which is +2.44 %.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { trade } from '../helpers.mjs';
export const SYMS = {
  AAA: { close: 100, price: 106 },
  BBB: { close: 50, price: 49 },
  CCC: { close: 10, price: 12 },
};
const bought = (sym, quantity) =>
  trade({ isin: 'SYM:' + sym, sym, name: sym + ' Inc', quantity, price: 90, date: '2026-06-01' });
export const portfolio = () => ({
  version: 1,
  files: [],
  manual: [bought('AAA', 10), bought('BBB', 20), bought('CCC', 5)],
  corrections: {},
  earnings: { 'SYM:BBB': { date: '2027-02-04', when: 'after' } },
  hidden: {},
  labels: {},
  symbols: ['AAA', 'BBB', 'CCC', 'USDDKK=X'],
  sold: [],
});
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = path.resolve(process.argv[2]);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'fake.json'), JSON.stringify({ syms: SYMS }));
  await fs.writeFile(path.join(dir, 'fake.json.log'), '');
  await fs.writeFile(path.join(dir, 'portfolio.json'), JSON.stringify(portfolio()));
}
