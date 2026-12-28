// Compact archive of recent trading days (DATA/days/YYYY-MM-DD.json) for real 5-day intraday mountain ridges.
// Writes atomically via storage.mjs, avoids SD-card churn by skipping minor updates, and prunes beyond 10 stored days.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { readJson, writeJson } from './storage.mjs';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/,
  FILE_RE = /^(\d{4}-\d{2}-\d{2})\.json$/;

export const MAX_DAYS = 10;

function compact(daySnap) {
  if (!daySnap || !DAY_RE.test(daySnap.day || '') || !daySnap.stocks || typeof daySnap.stocks !== 'object') return null;
  const stocks = {};
  for (const [sym, v] of Object.entries(daySnap.stocks)) {
    if (!v || !Number.isFinite(v.close) || v.close <= 0) continue;
    const p = Array.isArray(v.p)
      ? v.p
          .filter((pt) => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1]))
          .map(([i, x]) => [i, x])
      : [];
    if (!p.length && Number.isFinite(v.price)) p.push([0, v.close], [1, v.price]);
    if (p.length) stocks[sym] = { close: v.close, p };
  }
  return Object.keys(stocks).length ? { day: daySnap.day, stocks } : null;
}

function stats(entry) {
  let points = 0,
    maxSlot = -1;
  const syms = Object.keys(entry.stocks).sort(),
    closes = {};
  for (const s of syms) {
    const v = entry.stocks[s];
    closes[s] = v.close;
    points += v.p.length;
    const lastSlot = v.p.at(-1)?.[0] ?? -1;
    if (lastSlot > maxSlot) maxSlot = lastSlot;
  }
  return { points, maxSlot, syms, closes };
}

function changedSignificantly(prev, next) {
  if (next.syms.length !== prev.syms.length || next.syms.some((s, i) => s !== prev.syms[i])) return true;
  for (const s of next.syms) if (next.closes[s] !== prev.closes[s]) return true;
  if (next.maxSlot - prev.maxSlot >= 6) return true;
  if (Math.abs(next.points - prev.points) >= 10) return true;
  return false;
}

/** Creates an archive backed by `<dir>/days/YYYY-MM-DD.json`. */
export async function createDayHistory({ dir, write = writeJson, maxDays = MAX_DAYS } = {}) {
  const daysDir = path.join(dir, 'days'),
    cache = new Map();

  async function prune() {
    const keys = [...cache.keys()].sort();
    while (keys.length > maxDays) {
      const oldest = keys.shift();
      cache.delete(oldest);
      await fs.rm(path.join(daysDir, `${oldest}.json`), { force: true }).catch(() => {});
    }
  }

  /* load existing stored days and clean any leftover temporary files */
  const entries = await fs.readdir(daysDir, { withFileTypes: true }).catch(() => []);
  for (const f of entries) {
    if (!f.isFile()) continue;
    if (/\.(?:tmp|new)$/.test(f.name)) {
      await fs.rm(path.join(daysDir, f.name), { force: true }).catch(() => {});
      continue;
    }
    const m = FILE_RE.exec(f.name);
    if (!m) continue;
    const parsed = compact(await readJson(path.join(daysDir, f.name)));
    if (parsed && parsed.day === m[1]) {
      cache.set(parsed.day, { entry: parsed, sig: JSON.stringify(parsed), meta: stats(parsed) });
    }
  }
  await prune();

  async function saveDay(daySnap, { force = false } = {}) {
    const entry = compact(daySnap);
    if (!entry) return false;
    const sig = JSON.stringify(entry),
      prev = cache.get(entry.day);
    if (prev && prev.sig === sig) return false;
    const meta = stats(entry);
    if (prev && !force && !changedSignificantly(prev.meta, meta)) return false;
    try {
      await fs.mkdir(daysDir, { recursive: true, mode: 0o700 });
      await write(path.join(daysDir, `${entry.day}.json`), entry);
      cache.set(entry.day, { entry, sig, meta });
      await prune();
      return true;
    } catch {
      /* a full or read-only card must not interrupt live updates */
      return false;
    }
  }

  /** Returns up to `count` most recent stored days strictly `< beforeDay`, ordered oldest to newest. */
  function recent(beforeDay, count = 5) {
    if (count <= 0) return [];
    const keys = [...cache.keys()]
      .filter((d) => !beforeDay || d < beforeDay)
      .sort()
      .slice(-count);
    return keys.map((d) => cache.get(d).entry);
  }

  async function forget() {
    cache.clear();
    await fs.rm(daysDir, { recursive: true, force: true }).catch(() => {});
  }

  return { saveDay, recent, forget };
}
