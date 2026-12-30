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
const isPrivateIpv4 = (s) => {
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
    if (!m) return false;
    const p = m.slice(1);
    if (p.some((x) => (x.length > 1 && x.startsWith('0')) || +x > 255)) return false;
    const [a, b] = p.map(Number);
    return (
      a === 127 ||
      a === 10 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  },
  /* names only a home network or Tailscale can answer for: raspberrypi, pi.local, pi.lan, pi.fritz.box, pi.tail1234.ts.net */
  LABEL = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?',
  LOCAL_NAME = new RegExp(
    `^(?=.*[a-z])${LABEL}(?:(?:\\.${LABEL})*\\.(?:local|lan|home|internal|home\\.arpa|fritz\\.box|ts\\.net))?$`,
  ),
  validPort = (p) => p === undefined || (+p >= 1 && +p <= 65535);
/** Only this machine, the home network, Tailscale (100.64-127.*), and names that cannot belong to a page on the internet */
export function isLocalHost(h) {
  if (typeof h !== 'string') return false;
  const raw = h.trim().toLowerCase();
  if (!raw) return false;
  if (raw.startsWith('[')) {
    const m = /^\[([^\]]+)\](?::(\d{1,5}))?$/.exec(raw);
    if (!m || !validPort(m[2])) return false;
    const ip6 = m[1];
    return ip6 === '::1' || (ip6.startsWith('::ffff:') && isPrivateIpv4(ip6.slice(7)));
  }
  if (raw === '::1') return true;
  if (raw.startsWith('::ffff:')) {
    const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)(?::(\d{1,5}))?$/.exec(raw);
    return !!m && validPort(m[2]) && isPrivateIpv4(m[1]);
  }
  const m = /^([^:\s/?#@]+)(?::(\d{1,5}))?$/.exec(raw);
  if (!m || !validPort(m[2])) return false;
  const host = m[1];
  return host === 'localhost' || isPrivateIpv4(host) || LOCAL_NAME.test(host);
}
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
    /** Invalidates all other signed-in devices and issues a fresh cookie so the caller stays signed in */
    clear(r) {
      const job = queue.then(async () => {
        if (!a) return false;
        a.devices = [];
        key(r);
        await save();
        return true;
      });
      queue = job.catch(() => {});
      return job;
    },
    forget() {
      a = null;
      broken = false;
    },
  };
}
export const pinFault = (pin) =>
  pin !== null && (typeof pin !== 'string' || pin.trim() !== pin || pin.length < PIN_MIN || pin.length > PIN_MAX);
