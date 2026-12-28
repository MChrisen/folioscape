// Looks up what a company does, once per share, at Yahoo's open search. Only the symbol is sent. The answer is kept in the data folder and refreshed every half year.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { kindOf } from '../js/sector.js';
const DAY = 864e5,
  KEEP = 180 * DAY,
  RETRY = DAY,
  PAUSE = 1500; /* one at a time, slowly */
export async function lookup(sym, get = fetch) {
  const r = await get(
    `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(sym)}&quotesCount=8&newsCount=0`,
    { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10000) },
  );
  if (!r.ok) throw new Error('Yahoo ' + r.status);
  const q = (await r.json())?.quotes?.find((x) => x.symbol === sym);
  /* only an exact match: a guess would show the wrong company */ return q
    ? { type: q.quoteType || '', sector: q.sector || '', industry: q.industry || '' }
    : null;
}
/** folder: where sectors.json is kept. get: fetch, replaced in tests */
export async function sectors(folder, { get = fetch, now = Date.now, pause = PAUSE } = {}) {
  const file = path.join(folder, 'sectors.json');
  let known = {},
    busy = null,
    round = 0; /* goes up when everything is deleted: what was being looked up is not kept then */
  try {
    known = JSON.parse(await fs.readFile(file, 'utf8')) || {};
  } catch {}
  const due = (s) => {
      const k = known[s];
      return !k || now() - k.at > (k.raw ? KEEP : RETRY);
    },
    relevant = (s) => !/=X$|^\^/.test(s);
  const run = async (syms) => {
    const mine = round;
    for (const s of syms.filter((s) => relevant(s) && due(s))) {
      try {
        const raw = await lookup(s, get);
        if (mine !== round) return;
        known[s] = { at: now(), raw: raw || known[s]?.raw || null };
      } catch {
        if (mine !== round) return;
        known[s] = { at: now() - (known[s]?.raw ? KEEP : RETRY) + 36e5, raw: known[s]?.raw || null };
        continue;
      } /* no answer: again in an hour */ finally {
        if (pause) await new Promise((r) => setTimeout(r, pause));
      }
      if (mine !== round) return;
      const t = file + '.' + process.pid + '.new';
      await fs.writeFile(t, JSON.stringify(known), { mode: 0o600 });
      await fs.rename(t, file);
    }
  };
  return {
    /** starts looking up what is missing, without waiting for it */ ask(syms) {
      if (busy) return busy;
      const job = run(syms)
        .catch(() => {})
        .finally(() => {
          if (busy === job) busy = null;
        });
      return (busy = job);
    },
    /** when everything is deleted */ async forget() {
      round++;
      known = {};
      busy = null;
      await fs.rm(file, { force: true });
    },
    /** {symbol: kind}. Shares that have not been looked up are left out */ of: (syms) =>
      Object.fromEntries(syms.filter((s) => relevant(s) && known[s]?.raw).map((s) => [s, kindOf(s, known[s].raw)])),
  };
}
