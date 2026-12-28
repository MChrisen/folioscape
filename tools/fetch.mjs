// Fetches one stock or currency from Yahoo. Only the symbol is sent. One call at a time and a short pause in between.
import { parse, EARLIEST } from '../js/portfolio/prices.js';
const OUT = 'https://query1.finance.yahoo.com/v8/finance/chart/',
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
let queue = Promise.resolve();
async function call(sym, q) {
  for (let n = 0; n < 3; n++) {
    const r = await fetch(OUT + encodeURIComponent(sym) + '?' + q, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(12000),
    });
    if (r.status === 429 || r.status >= 500) {
      await wait(1500 * (n + 1) ** 2);
      continue;
    }
    const j = await r.json().catch(() => null);
    if (j?.chart?.result?.[0] || j?.chart?.error?.code === 'Not Found') return j;
    throw new Error(
      'Yahoo answered ' + r.status + ' without prices',
    ); /* only Yahoo's own "Not Found" means that the symbol does not exist: a block page or a new format must never look like that */
  }
  throw new Error('Yahoo does not answer');
}
/** null: the symbol does not exist. Throws when there is no connection. */
export function load(sym) {
  const job = queue.then(async () => {
    const u = await call(sym, `interval=1wk&period1=${EARLIEST}&period2=${Math.floor(Date.now() / 1000)}&events=split`);
    await wait(250);
    if (!u?.chart?.result) return null;
    const d = await call(sym, `interval=1d&period1=${EARLIEST}&period2=${Math.floor(Date.now() / 1000)}`);
    await wait(250);
    return parse(u, d);
  });
  queue = job.catch(() => {});
  return job;
}
