// Who may read and change the portfolio. The machine itself always may. Others on the home network may too, until someone chooses a PIN;
// after that they have to enter it once per device. A program, such as Home Assistant, sends its key in the Authorization header, and a screen
// that cannot type a PIN gets a pass in its address that works once. The PIN is stored as a scrypt hash with its own salt, and a device's key only as a SHA-256.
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
/* appKey: known only to the server and the program that started it (the Home Assistant app), so the two never need the PIN */
export async function createAccess(dir, { now = Date.now, appKey = '' } = {}) {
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
  const cookie = (q) => /(?:^|;\s*)board_key=([\w-]{20,80})/.exec(q.headers.cookie || '')?.[1],
    bearer = (q) => /^Bearer ([\w-]{20,80})$/.exec(q.headers.authorization || '')?.[1],
    known = (k) =>
      !!k &&
      ((!!appKey && digest(k) === digest(appKey)) ||
        (!!a && ((a.devices || []).includes(digest(k)) || Object.values(a.slots || {}).includes(digest(k))))),
    passes = new Map() /* a pass → {slot, until} */,
    save = () => writeJson(file, a),
    /* inside Home Assistant the address is shared with everything else that runs there, so the cookie stays under our own part of it */
    under = (q) => {
      const p = q?.fromHomeAssistant && q.headers['x-ingress-path'];
      return typeof p === 'string' && /^\/api\/hassio_ingress\/[\w-]+$/.test(p) ? p + '/' : '/';
    },
    give = (r, k) =>
      r.setHeader('Set-Cookie', `${COOKIE}=${k}; Path=${under(r.req)}; HttpOnly; SameSite=Strict; Max-Age=${YEAR}`),
    key = (r) => {
      const k = randomBytes(32).toString('base64url');
      a.devices = [...(a.devices || []), digest(k)].slice(-30);
      give(r, k);
    },
    /* programs and screens have a place of their own each, so a new key replaces the old one and never pushes a phone out */
    slot = (name) => {
      const k = randomBytes(32).toString('base64url'),
        all = [...Object.entries(a.slots || {}).filter(([n]) => n !== name), [name, digest(k)]];
      /* when there are too many, an old television goes before a program does */
      while (all.length > 30)
        all.splice(
          Math.max(
            0,
            all.findIndex(([n]) => n.startsWith('screen:')),
          ),
          1,
        );
      a.slots = Object.fromEntries(all);
      return k;
    };
  return {
    get on() {
      return !!a || broken;
    },
    allowed: (q) => (!a && !broken) || isLocal(q) || known(cookie(q)) || known(bearer(q)),
    /** Other websites cannot send this header without asking the server first, so a request with a key in it cannot have been planted */
    byKey: (q) => known(bearer(q)),
    /** A pass for a screen that cannot type: used once, within five minutes. null when there is no PIN */
    pass(name) {
      if (!a) return null;
      for (const [p, x] of passes) if (x.until < now()) passes.delete(p);
      const p = randomBytes(24).toString('base64url');
      passes.set(p, { name, until: now() + 3e5 });
      return p;
    },
    /** Trades a pass for a cookie. false when it is unknown, used or too old */
    redeem(p, r) {
      const x = passes.get(p);
      passes.delete(p);
      if (!a || !x || x.until < now()) return Promise.resolve(false);
      const job = queue.then(async () => {
        if (!a) return false;
        give(r, slot(x.name));
        await save();
        return true;
      });
      queue = job.catch(() => {});
      return job;
    },
    /** seconds until the next guess may be made, 0 when it may be made now */
    wait: () => Math.max(0, Math.ceil((until - now()) / 1000)),
    /** Guesses are taken one at a time. After five wrong ones there is a pause of half a minute, doubled for each wrong guess after that, up to an hour. It is the same count for all devices, for an address is easily changed */
    /** client: the name of a program. It gets its key in the answer instead of in a cookie */
    unlock(pin, r, client = '') {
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
        const mine = client ? slot('app:' + client) : key(r);
        await save();
        return mine || true;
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
      passes.clear();
      key(r);
      await save();
      broken = false;
    },
    /** Invalidates all other signed-in devices and issues a fresh cookie so the caller stays signed in */
    clear(r) {
      const job = queue.then(async () => {
        if (!a) return false;
        a.devices = [];
        a.slots = {};
        passes.clear();
        key(r);
        await save();
        return true;
      });
      queue = job.catch(() => {});
      return job;
    },
    forget() {
      passes.clear();
      a = null;
      broken = false;
    },
  };
}
export const pinFault = (pin) =>
  pin !== null && (typeof pin !== 'string' || pin.trim() !== pin || pin.length < PIN_MIN || pin.length > PIN_MAX);
