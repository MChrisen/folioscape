// Who may read and change the portfolio. The machine itself always may. Others on the home network may too, until someone chooses a PIN;
// after that they have to enter it once per device. The PIN is stored as a scrypt hash with its own salt, and a device's key only as a SHA-256.
import { scrypt, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { readJson, writeJson } from './storage.mjs';
export const PIN_MIN = 4,
  PIN_MAX = 64;
const COOKIE = 'board_key',
  YEAR = 365 * 86400,
  COST = { N: 16384, r: 8, p: 1 },
  derive = (pin, salt) =>
    new Promise((ok, no) =>
      scrypt(pin.normalize('NFC'), Buffer.from(salt, 'hex'), 32, COST, (e, k) => (e ? no(e) : ok(k))),
    ),
  digest = (s) => createHash('sha256').update(s).digest('hex');
/** Is it the machine itself that is asking? A proxy on the machine speaks for someone else, so it does not count */
export const isLocal = (q) =>
  /^(127\.\d+\.\d+\.\d+|::1|::ffff:127\.\d+\.\d+\.\d+)$/.test(q.socket.remoteAddress || '') &&
  !q.headers['x-forwarded-for'] &&
  !q.headers.forwarded &&
  !q.headers['x-real-ip'] &&
  /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?$/i.test(q.headers.host || '');
export async function createAccess(dir, { now = Date.now } = {}) {
  const file = path.join(dir, 'access.json');
  let a = await readJson(file);
  if (!a?.hash) a = null;
  let misses = 0,
    until = 0,
    queue = Promise.resolve();
  /* a file that is there but cannot be read must not open the door */
  let broken =
    !a &&
    (await fs.access(file).then(
      () => true,
      () => false,
    ));
  if (broken)
    console.error(
      'access.json is damaged. Delete it in the data folder to remove the PIN; until then only this machine can see the portfolio.',
    );
  const token = (q) => /(?:^|;\s*)board_key=([\w-]{20,80})/.exec(q.headers.cookie || '')?.[1],
    save = () => writeJson(file, a),
    key = (r) => {
      const k = randomBytes(32).toString('base64url');
      a.devices = [...(a.devices || []), digest(k)].slice(-30);
      r.setHeader('Set-Cookie', `${COOKIE}=${k}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${YEAR}`);
    };
  return {
    get on() {
      return !!a || broken;
    },
    allowed: (q) =>
      (!a && !broken) || isLocal(q) || (!!a && !!token(q) && (a.devices || []).includes(digest(token(q)))),
    /** seconds until the next guess may be made, 0 when it may be made now */
    wait: () => Math.max(0, Math.ceil((until - now()) / 1000)),
    /** Guesses are taken one at a time. After five wrong ones there is a pause of half a minute, doubled for each wrong guess after that, up to an hour. It is the same count for all devices, for an address is easily changed */
    unlock(pin, r) {
      const job = queue.then(async () => {
        if (!a || now() < until || typeof pin !== 'string' || pin.length > PIN_MAX) return false;
        const ok = timingSafeEqual(await derive(pin, a.salt), Buffer.from(a.hash, 'hex'));
        if (!ok) {
          misses++;
          if (misses >= 5) until = now() + Math.min(3600e3, 30e3 * 2 ** (misses - 5));
          return false;
        }
        misses = 0;
        until = 0;
        key(r);
        await save();
        return true;
      });
      queue = job.catch(() => {});
      return job;
    },
    /** Sets, changes or (with null) removes the PIN. The device that does it stays in; all others have to enter the new one */
    async set(pin, r) {
      if (pin === null) {
        a = null;
        await fs.rm(file, { force: true });
        broken = false;
        return;
      }
      const salt = randomBytes(16).toString('hex');
      a = { salt, hash: (await derive(pin, salt)).toString('hex'), devices: [] };
      misses = 0;
      until = 0;
      key(r);
      await save();
      broken = false;
    },
    forget() {
      a = null;
      broken = false;
    },
  };
}
export const pinFault = (pin) =>
  pin !== null && (typeof pin !== 'string' || pin.trim() !== pin || pin.length < PIN_MIN || pin.length > PIN_MAX);
