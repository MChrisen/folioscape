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
  for (const f of await fs.readdir(dir).catch(() => []))
    if (/\.\d+-\d+-\d+\.tmp$/.test(f)) await fs.rm(path.join(dir, f), { force: true });
}
