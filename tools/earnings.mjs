// Slow-updating 24-hour earnings calendar cache stored in DATA/earnings.json.
// Absorbs earnings dates that come for free from quote() and fills in missing symbols calmly via calendarEvents at most once every 24 hours.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { readJson, writeAtomic } from './storage.mjs';
import { collectCalendar, Travlt } from './day.mjs';
export const EARNINGS_TTL = 24 * 36e5;
const relevant = (s) => typeof s === 'string' && s.length > 0 && !/=X$|^\^/.test(s),
  fresh = (ts, t) => typeof ts === 'number' && ts > 0 && Math.abs(t - ts) < EARNINGS_TTL,
  sameEntry = (a, b) =>
    a?.date === b?.date &&
    a?.before === b?.before &&
    a?.when === b?.when &&
    a?.estimate === b?.estimate &&
    a?.source === b?.source;

/** Persistent 24-hour earnings cache backed by earnings.json in `dir` */
export async function createEarningsCache({
  dir,
  fetchCalendar,
  now = Date.now,
  write = writeAtomic,
  pause = 0,
} = {}) {
  const file = path.join(dir, 'earnings.json');
  const raw = await readJson(file);
  const updated = {},
    dates = {};
  if (raw && typeof raw === 'object') {
    for (const [s, ts] of Object.entries(raw.updated || {}))
      if (relevant(s) && typeof ts === 'number' && Number.isFinite(ts) && ts > 0) updated[s] = ts;
    for (const [s, info] of Object.entries(raw.dates || {}))
      if (relevant(s) && info && typeof info.date === 'string')
        dates[s] = {
          date: info.date,
          before: !!info.before,
          when: info.when ?? null,
          estimate: !!info.estimate,
          source: info.source || 'quote',
        };
  }
  let round = 0,
    inflight = null;
  const persist = async () => {
    try {
      await write(file, JSON.stringify({ updated, dates }));
    } catch {
      /* a full or read-only SD card must not stop the server */
    }
  };
  /** Absorbs fresh earnings dates from quote() without extra API calls, writing only when changed or stale */
  async function absorb(fromQuote, t = now()) {
    if (!fromQuote || typeof fromQuote !== 'object') return false;
    let dirty = false;
    for (const [sym, info] of Object.entries(fromQuote)) {
      if (!relevant(sym) || !info || typeof info.date !== 'string') continue;
      const next = {
        date: info.date,
        before: !!info.before,
        when: info.when ?? null,
        estimate: !!info.estimate,
        source: 'quote',
      };
      if (sameEntry(dates[sym], next) && fresh(updated[sym], t)) continue;
      dates[sym] = next;
      updated[sym] = t;
      dirty = true;
    }
    if (dirty) await persist();
    return dirty;
  }
  /** Refreshes symbols whose cached timestamp is missing or older than 24h, stopping cleanly on 429/Travlt */
  async function refresh(syms = [], t) {
    if (!fetchCalendar) return { checked: 0, updated: 0, stopped: false };
    if (inflight) return inflight;
    const mine = round,
      at = () => (typeof t === 'number' ? t : now()),
      due = [...new Set(syms)].filter((s) => relevant(s) && !fresh(updated[s], at()));
    if (!due.length) return { checked: 0, updated: 0, stopped: false };
    let done = false,
      job;
    job = (async () => {
      try {
        let checked = 0,
          found = 0,
          changed = false,
          stopped = false;
        for (const sym of due) {
          if (mine !== round) break;
          const cur = at();
          try {
            const answer = await fetchCalendar(sym);
            if (mine !== round) break;
            const parsed = collectCalendar(answer, sym, cur);
            updated[sym] = cur;
            if (parsed) {
              dates[sym] = { ...parsed, source: 'calendar' };
              found++;
            }
            changed = true;
            checked++;
          } catch (e) {
            if (mine !== round) break;
            if (e instanceof Travlt || e?.code === 429) {
              stopped = true;
              break;
            }
            if (e?.code >= 400 && e?.code < 500) {
              updated[sym] = cur;
              changed = true;
              checked++;
            }
          }
          if (pause && mine === round) await new Promise((r) => setTimeout(r, pause));
        }
        if (changed && mine === round) await persist();
        return { checked, updated: found, stopped };
      } finally {
        done = true;
        if (inflight === job) inflight = null;
      }
    })();
    if (!done) inflight = job;
    return job;
  }
  return {
    absorb,
    refresh,
    all: () => ({ ...dates }),
    get lastUpdated() {
      let latest = 0;
      for (const ts of Object.values(updated)) if (ts > latest) latest = ts;
      return latest;
    },
    async forget() {
      round++;
      for (const k of Object.keys(updated)) delete updated[k];
      for (const k of Object.keys(dates)) delete dates[k];
      await fs.rm(file, { force: true }).catch(() => {});
    },
  };
}
