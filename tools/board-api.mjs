// The part of the server that has to do with people: settings, the PIN, the portfolio file, search, and starting over.
// server.mjs calls `handle` first for every /api/ request; true means it has been answered.
//   GET    /api/settings       the settings, and whether there is a PIN and this device has entered it. The only thing that can be read without it
//   PUT    /api/settings                         all of them · PATCH: only the ones that are sent
//   POST   /api/unlock {pin, client?}   PUT /api/pin {pin | null}   POST /api/sessions/clear   POST /api/reload
//   GET    /api/search?q=      GET /api/close?s=&d=
//   POST   /api/fingerprint    account hashes in, keyed fingerprints out
//   PUT    /api/guest {on: true | false, indefinite?: boolean, minutes?: 1..1440}   guest mode for every screen. The state itself comes along with GET /api/portfolio and as the event `guest`
//   POST   /api/show-weekend {minutes?: 1..30}   shows the weekend panorama on connected screens
//   PUT    /api/dim-tonight {on: boolean}        dims screens until 03:00 (in-memory, also returned in GET /api/day)
//   GET    /api/screens                          the screens that show the board, see screens.mjs
//   PUT    /api/screens {id?, on?, brightness?: 5..100, name?}   one screen, or all of them without an id
//   DELETE /api/screens {id}                     forgets a screen that is no longer in use
//   POST   /api/screens/pass {name}              lets a screen that cannot type a PIN in once: put the answer in its address as &pass=
//   POST   /api/idea                             the man gets one of his ideas now instead of later
//   PUT    /api/portfolio?was=   was: the `saved` of the portfolio the page started from, empty when there was none. 409 when it has been changed since
//   DELETE /api/everything {confirm: true}
// Guest mode opens no doors: a device that has not entered the PIN gets 401 for everything with an amount in it, whether the mode is on or off.
import path from 'node:path';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { readJson, writeJson, replaceJson, tidy } from './storage.mjs';
import { createAccess, pinFault } from './access.mjs';
import { createLookup } from './lookup.mjs';
import { createGuest } from './guest.mjs';
import { createScreens, screenId, DIMMEST, NAME_MAX } from './screens.mjs';
import { clean, faults, resolve, ORIGINAL } from '../js/settings-schema.js';
import { portfolioFault, hasTrades, version } from '../js/portfolio/validate.js';
import { keyState, needsKeys, newSalt, fingerprint } from '../js/portfolio/fingerprint.js';
import { pair } from '../js/currency.js';
import { nextAt } from '../js/time.js';
import { ENDS_AT } from '../js/guest.js';
export const ACTIVE_TTL = 6 * 36e5,
  SOLD_TTL = 7 * 864e5;
/** Returns a symbol -> TTL lookup: active holdings & FX pairs use ACTIVE_TTL (6h); sold-only symbols use SOLD_TTL (7d) */
export function ttlFor(groups) {
  const soldOnly = new Set(groups?.sold || []);
  for (const s of groups?.active || []) soldOnly.delete(s);
  return (sym) => (soldOnly.has(sym) ? SOLD_TTL : ACTIVE_TTL);
}
/** True when a cached price entry is still fresh under ttl (clock rollbacks invalidate stale timestamps) */
export const isFresh = (cached, now, ttl) => !!cached && Math.abs(now - cached.fetched) < ttl;
const refuse = (reason, status, more) => Object.assign(new Error(reason), { reason, status, more });
export async function createBoard({
  dir,
  readBody,
  json,
  send,
  sendTo = () => {},
  appKey = '',
  now = Date.now,
  changed = () => {},
  shutOut = () => {},
  onForget = () => {},
}) {
  const at = (n) => path.join(dir, n),
    PORTFOLIO = at('portfolio.json'),
    PREVIOUS = at('portfolio.previous.json'),
    SETTINGS = at('settings.json'),
    SETTINGS_OLD = at('settings.previous.json'),
    SALT = at('salt');
  await tidy(dir);
  const access = await createAccess(dir, { appKey }),
    lookup = createLookup();
  let salt = (await fs.readFile(SALT, 'utf8').catch(() => '')).trim();
  if (!/^[0-9a-f]{64}$/.test(salt)) {
    salt = newSalt();
    await fs.writeFile(SALT, salt + '\n', { mode: 0o600 });
  }
  /* tells one Folioscape from another, for the programs that follow it. Random, so it says nothing about who owns it */
  let id = (await fs.readFile(at('home-id'), 'utf8').catch(() => '')).trim();
  if (!/^[0-9a-f]{16}$/.test(id)) {
    id = newSalt().slice(0, 16);
    await fs.writeFile(at('home-id'), id + '\n', { mode: 0o600 });
  }
  /* one change at a time, so two devices saving at once cannot mix their files */
  let queue = Promise.resolve();
  const inTurn = (job) => {
    const p = queue.then(job);
    queue = p.catch(() => {});
    return p;
  };
  const portfolio = () => readJson(PORTFOLIO, PREVIOUS);
  /* from versions before this one: account hashes get their key, also in the copy of the previous portfolio, and the board keeps speaking Danish and counting in kroner */
  for (const f of [PORTFOLIO, PREVIOUS]) {
    const t = await readJson(f);
    if (t?.version === 1 && Array.isArray(t.files) && needsKeys(t)) await writeJson(f, keyState(t, salt));
  }
  let settings = await readJson(SETTINGS, SETTINGS_OLD);
  if (!settings && hasTrades(await portfolio())) {
    settings = clean({ auto: ORIGINAL });
    await writeJson(SETTINGS, settings);
  }
  settings = clean(settings);
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone,
    zone = () => resolve(settings, { timeZone: here }).timeZone,
    guest = await createGuest({
      file: at('guest.json'),
      zone,
      now,
      tell: (s) => send('guest', s),
    });
  const screens = await createScreens({
    file: at('screens.json'),
    now,
    tell: (l, s) => sendTo(l, 'screen', s),
    changed: () => send('screens', 1),
  });
  let dimUntil = 0;
  const dimTonight = () => {
    const on = dimUntil > now();
    if (!on) dimUntil = 0;
    return { on, until: on ? dimUntil : null };
  };
  const base = () => resolve(settings, {}).base;
  /** The symbols whose prices are needed. live: the shares and today's exchange rates. all: also what has been sold, for the history, and the currencies the money in the files is in. currencyOf(symbol) knows what a share is priced in, when it has been fetched before */
  async function symbols(state, valid, currencyOf) {
    const s = (Array.isArray(state?.symbols) ? state.symbols : []).filter((x) => valid.test(x)),
      shares = s.filter((x) => !x.endsWith('=X')).slice(0, 100),
      sold = (Array.isArray(state?.sold) ? state.sold : [])
        .filter((x) => valid.test(x) && !x.endsWith('=X'))
        .slice(0, 200),
      B = base(),
      money = new Set(s.filter((x) => /^[A-Z]{6}=X$/.test(x)).flatMap((x) => [x.slice(0, 3), x.slice(3, 6)])),
      amounts = new Set();
    for (const x of shares) {
      const c = await currencyOf(x);
      if (c) money.add(c);
    }
    for (const f of state?.files || [])
      for (const l of f.lines || []) {
        if (l.currency) amounts.add(l.currency);
        if (l.money) amounts.add(l.moneyCurrency || 'DKK');
        if (l.amountCurrency) amounts.add(l.amountCurrency);
      }
    for (const m of state?.manual || []) {
      money.add(m.currency);
      if (m.feeCurrency) amounts.add(m.feeCurrency);
    }
    const pairs = (set) => [...set].map((c) => pair(c, B)).filter((p) => p && valid.test(p)),
      live = [...new Set([...pairs(money), ...shares])],
      active = [...new Set([...live, ...pairs(amounts)])],
      activeSet = new Set(active),
      soldOnly = [...new Set(sold)].filter((x) => !activeSet.has(x));
    return { live, active, sold: soldOnly, all: [...active, ...soldOnly] };
  }
  const sameOrigin = (q) => {
    if (q.fromHomeAssistant || access.byKey(q)) return;
    let from;
    try {
      from = new URL(q.headers.origin).host;
    } catch {}
    if (!from || from !== q.headers.host) throw refuse('origin', 403);
  };
  async function body(q) {
    if (!/^application\/json\b/.test(q.headers['content-type'] || '')) throw refuse('origin', 403);
    let b;
    try {
      b = JSON.parse(await readBody(q));
    } catch (e) {
      throw refuse('unreadable', e.code || 400);
    }
    if (!b || typeof b !== 'object') throw refuse('invalid', 400);
    return b;
  }
  const shown = (q) => ({ settings, pin: access.on, open: access.allowed(q) });
  const routes = {
    'GET /api/settings': (q) => shown(q),
    'PUT /api/settings': async (q) => {
      const b = await body(q),
        bad = faults(b);
      if (bad.length) throw refuse('invalid', 400, { fields: bad });
      await inTurn(async () => {
        const next = clean(b);
        await replaceJson(SETTINGS, SETTINGS_OLD, next);
        settings = next;
      });
      send('portfolio', 1);
      changed();
      return { ok: true };
    },
    'PATCH /api/settings': async (q) => {
      const b = await body(q),
        bad = faults(b);
      if (bad.length || !Object.keys(b).length) throw refuse('invalid', 400, { fields: bad });
      await inTurn(async () => {
        const next = clean({
          ...settings,
          ...b,
          ...(b.dim ? { dim: { ...settings.dim, ...b.dim } } : {}),
        });
        await replaceJson(SETTINGS, SETTINGS_OLD, next);
        settings = next;
      });
      send('portfolio', 1);
      changed();
      return { ok: true, settings };
    },
    'POST /api/unlock': async (q, r) => {
      const b = await body(q),
        client = b.client === undefined ? '' : screenId(b.client);
      if (b.client !== undefined && !client) throw refuse('invalid', 400);
      if (!access.on) return { ok: true };
      if (access.wait()) throw refuse('wait', 429, { seconds: access.wait() });
      const key = await access.unlock(b.pin, r, client);
      /* tried: this guess was looked at and was wrong, so a program must not make it again */
      if (!key)
        throw refuse(access.wait() ? 'wait' : 'wrong', access.wait() ? 429 : 403, {
          seconds: access.wait(),
          tried: true,
        });
      return client ? { ok: true, key } : { ok: true };
    },
    'PUT /api/pin': async (q, r) => {
      const b = await body(q);
      if (!('pin' in b) || pinFault(b.pin)) throw refuse('invalid', 400);
      await access.set(b.pin, r);
      send('portfolio', 1);
      if (b.pin !== null) shutOut();
      return { ok: true, pin: access.on };
    },
    'POST /api/sessions/clear': async (q, r) => {
      q.resume?.();
      if (access.on) {
        await access.clear(r);
        shutOut();
      }
      return { ok: true };
    },
    'POST /api/reload': (q) => {
      q.resume?.();
      send('reload', 1);
      return { ok: true };
    },
    'PUT /api/guest': async (q) => {
      const { on, indefinite, minutes } = await body(q);
      if (typeof on !== 'boolean') throw refuse('invalid', 400);
      if (minutes != null && !(typeof minutes === 'number' && minutes >= 1 && minutes <= 1440))
        throw refuse('invalid', 400);
      return inTurn(() => guest.set(on, { indefinite: Boolean(indefinite), minutes: minutes || 0 }));
    },
    'POST /api/show-weekend': async (q) => {
      let raw = 5;
      if (/^application\/json\b/.test(q.headers['content-type'] || '')) {
        const text = await readBody(q);
        if (text.trim()) {
          let b;
          try {
            b = JSON.parse(text);
          } catch (e) {
            throw refuse('unreadable', e.code || 400);
          }
          if (!b || typeof b !== 'object') throw refuse('invalid', 400);
          if (b.minutes != null && b.minutes !== '') raw = Number(b.minutes);
        }
      } else {
        q.resume?.();
      }
      const minutes = Number.isFinite(raw) ? Math.min(30, Math.max(1, Math.round(raw))) : 5;
      send('weekend', { minutes });
      return { ok: true, minutes };
    },
    'PUT /api/dim-tonight': async (q) => {
      const { on } = await body(q);
      if (typeof on !== 'boolean') throw refuse('invalid', 400);
      dimUntil = on ? nextAt(now(), ENDS_AT, zone()) : 0;
      const next = dimTonight();
      send('dim', next);
      return next;
    },
    'GET /api/screens': () => screens.state(),
    'PUT /api/screens': async (q) => {
      const { id, on, brightness, name } = await body(q);
      if (
        (id !== undefined && (typeof id !== 'string' || !id)) ||
        (on !== undefined && typeof on !== 'boolean') ||
        (brightness !== undefined && !(typeof brightness === 'number' && brightness >= DIMMEST && brightness <= 100)) ||
        (name !== undefined && (typeof name !== 'string' || !name.trim() || name.length > NAME_MAX))
      )
        throw refuse('invalid', 400);
      if (!(await inTurn(() => screens.set({ id, on, brightness, name })))) throw refuse('missing', 404);
      return screens.state();
    },
    'DELETE /api/screens': async (q) => {
      const { id } = await body(q);
      if (!(await inTurn(() => screens.remove(id)))) throw refuse('missing', 404);
      return screens.state();
    },
    'POST /api/screens/pass': async (q) => {
      /* device: two televisions can show the same screen, and each needs a key of its own */
      const { name, device } = await body(q),
        id = screenId(name);
      if (!id || (device !== undefined && (typeof device !== 'string' || device.length > 255)))
        throw refuse('invalid', 400);
      return { pass: access.pass('screen:' + id + (device ? ':' + device : '')) };
    },
    'POST /api/idea': (q) => {
      q.resume?.();
      send('idea', 1);
      return { ok: true };
    },
    'GET /api/search': async (q, r, u) => ({ results: await lookup.search(u.searchParams.get('q')) }),
    'GET /api/close': async (q, r, u) => ({
      close: await lookup.close(u.searchParams.get('s'), u.searchParams.get('d')),
    }),
    'POST /api/fingerprint': async (q) => {
      const b = await body(q);
      if (!Array.isArray(b.raw) || b.raw.length > 50000 || b.raw.some((x) => typeof x !== 'string' || x.length > 40))
        throw refuse('invalid', 400);
      return { keyed: Object.fromEntries(b.raw.map((x) => [x, fingerprint(salt, x)])) };
    },
    'PUT /api/portfolio': async (q, r, u) => {
      const b = await body(q),
        was = u.searchParams.get('was'),
        bad = portfolioFault(b);
      if (bad) throw refuse('invalid', 400, { part: bad });
      await inTurn(async () => {
        if (was !== null && was !== version(await portfolio())) throw refuse('changed', 409);
        await replaceJson(PORTFOLIO, PREVIOUS, hasTrades(b) ? keyState(b, salt) : null);
      });
      send('portfolio', 1);
      changed();
      return { ok: true };
    },
    'DELETE /api/everything': async (q) => {
      if ((await body(q)).confirm !== true) throw refuse('invalid', 400);
      await inTurn(async () => {
        for (const f of [
          'portfolio.json',
          'portfolio.previous.json',
          'settings.json',
          'settings.previous.json',
          'day.json',
          'screens.json',
          'access.json',
          'salt',
        ])
          await fs.rm(at(f), { force: true });
        await fs.rm(at('prices'), { recursive: true, force: true });
        await fs.mkdir(at('prices'), { recursive: true, mode: 0o700 });
        settings = clean({});
        access.forget();
        await screens.forget();
        await guest.set(false);
        if (dimUntil) {
          dimUntil = 0;
          send('dim', { on: false, until: null });
        }
        salt = newSalt();
        await fs.writeFile(SALT, salt + '\n', { mode: 0o600 });
        await onForget();
      });
      send('portfolio', 1);
      changed();
      return { ok: true };
    },
  };
  async function handle(q, r, u) {
    const name = q.method + ' ' + u.pathname,
      route = Object.hasOwn(routes, name) ? routes[name] : null;
    try {
      if (q.method !== 'GET' && route) sameOrigin(q);
      if (!access.allowed(q) && name !== 'GET /api/settings' && name !== 'POST /api/unlock')
        throw refuse('locked', 401);
      if (!route) return false;
      json(r, await route(q, r, u));
      return true;
    } catch (e) {
      if (!e.reason) throw e;
      json(r, { error: e.reason, ...e.more }, e.status);
      return true;
    }
  }
  return {
    id,
    /** Is in our own page and nowhere else, so a request with it comes from one of ours */
    get pageKey() {
      return createHash('sha256')
        .update('page ' + salt)
        .digest('base64url');
    },
    handle,
    portfolio,
    symbols,
    base,
    market: () => settings.market || null,
    settings: () => settings,
    zone,
    screens,
    access,
    guest: guest.state,
    dimTonight,
  };
}
