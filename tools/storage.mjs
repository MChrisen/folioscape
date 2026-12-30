// Files in the data folder. A write is either there in full or not at all, also when the power goes: a temporary file is written, flushed to the disk and renamed.
import { promises as fs } from 'node:fs';
import path from 'node:path';
let count = 0;
export async function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}-${Date.now()}-${count++}.tmp`,
    h = await fs.open(tmp, 'wx', 0o600);
  try {
    try {
      await h.writeFile(text);
      await h.sync();
    } finally {
      await h.close();
    }
    await fs.rename(tmp, file);
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => {}); /* on a full card it would only make things worse */
    throw e;
  }
}
export const writeJson = (file, data) => writeAtomic(file, JSON.stringify(data));
const parse = async (file) => {
  try {
    return { data: JSON.parse(await fs.readFile(file, 'utf8')) };
  } catch (e) {
    return { missing: e.code === 'ENOENT' };
  }
};
/** null when there is no such file. A damaged file gives the previous version instead, if there is one */
export async function readJson(file, previous) {
  const a = await parse(file);
  if (a.data !== undefined) return a.data;
  if (a.missing || !previous) return null;
  const b = await parse(previous);
  if (b.data !== undefined) console.error(path.basename(file), 'is damaged; the previous version is used');
  return b.data ?? null;
}
/** Stores data and keeps what was there before as `previous` */
export async function replaceJson(file, previous, data) {
  const old = await fs.readFile(file, 'utf8').catch(() => null);
  if (old !== null) {
    try {
      JSON.parse(old);
      await writeAtomic(previous, old);
    } catch {
      /* a damaged file is not worth keeping */
    }
  }
  if (data === null) await fs.rm(file, { force: true });
  else await writeJson(file, data);
}
/** Removes files left over from a write that was cut short */
export async function tidy(dir) {
  for (const sub of ['', 'prices', 'logos']) {
    const d = sub ? path.join(dir, sub) : dir;
    for (const f of await fs.readdir(d, { withFileTypes: true }).catch(() => []))
      if (f.isFile() && /\.(?:tmp|new)$/.test(f.name)) {
        const at = path.join(d, f.name),
          made = await fs.stat(at).then(
            (s) => s.mtimeMs,
            () => Infinity,
          );
        /* a fresh one may belong to a server that is already running and is about to put it in place */
        if (Date.now() - made > 6e4) await fs.rm(at, { force: true }).catch(() => {});
      }
  }
}
export const DAY_WRITE_INTERVAL = 5 * 60e3;
/** Comparable fingerprint of day.json excluding volatile request timestamps */
export const daySignature = (d) =>
  d ? JSON.stringify({ day: d.day, stocks: d.stocks, earnings: d.earnings, out: d.out }) : '';
/** Throttles day.json writes to at most once per interval when the payload actually changes, with immediate write for a brand-new file and force-flush on shutdown */
export function createDaySaver({
  file,
  write = writeJson,
  now = Date.now,
  interval = DAY_WRITE_INTERVAL,
  initial = null,
  exists = !!initial,
} = {}) {
  let hasFile = exists,
    lastSig = daySignature(initial),
    lastWrite = exists ? initial?.fetched || 0 : 0,
    pending = null;
  const save = async (data, force = false) => {
    if (!data) return false;
    const sig = daySignature(data),
      changed = sig !== lastSig;
    if (!changed) {
      pending = null;
      if (!force && hasFile) return false;
    } else {
      pending = data;
    }
    const t = now();
    if (!force && hasFile && Math.abs(t - lastWrite) < interval) return false;
    const target = pending || data;
    try {
      await write(file, target);
      hasFile = true;
      lastSig = daySignature(target);
      lastWrite = now();
      if (pending === target) pending = null;
      return true;
    } catch {
      /* a full or read-only card must not stop the screens; back off before trying again */
      lastWrite = now();
      return false;
    }
  };
  return {
    save: (data) => save(data, false),
    flush: () => (pending ? save(pending, true) : Promise.resolve(false)),
    get dirty() {
      return pending !== null;
    },
    reset() {
      hasFile = false;
      lastSig = '';
      lastWrite = 0;
      pending = null;
    },
  };
}
