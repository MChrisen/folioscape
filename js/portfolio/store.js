// Where the portfolio lives. With server.mjs: in the server's data folder. Without: in the browser on this device. Nothing is sent anywhere else.
import { request } from '../request.js';
import { portfolioFault, hasTrades, version } from './validate.js';
import { fingerprint, newSalt, isKeyed } from './fingerprint.js';
import { receive } from '../guest.js';
import { hear, reconnect } from '../server-events.js';
const KEY = 'folioscape-portfolio',
  SALT = 'folioscape-salt';
export const SERVER = document.documentElement.dataset.server !== undefined;
export const EMPTY = {
  version: 1,
  files: [],
  manual: [],
  mappings: {},
  corrections: { split: {}, paid: {}, price: {}, became: {}, seen: {}, found: {} },
  earnings: {},
  hidden: {},
  labels: {},
};
/** A portfolio stored by any earlier version, with the parts it did not have yet left empty */
export const complete = (t) =>
  t?.version === 1 && Array.isArray(t.files)
    ? {
        ...EMPTY,
        ...t,
        corrections: { ...EMPTY.corrections, ...t.corrections },
        earnings: t.earnings || {},
        hidden: t.hidden || {},
        labels: t.labels || {},
      }
    : null;
const local = () => {
  try {
    return complete(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return null;
  }
};
/** state: what has been saved, or null · saved: its version(…), also when this page is too old to read it · prices: the server's fresh prices for the stocks in the portfolio · waiting: the symbols it has none for yet. Throws an error with reason 'locked' when a code is needed */
export async function load() {
  if (!SERVER) {
    const t = local();
    return { state: t && (await keyAccounts(t)), saved: version(t), prices: null, waiting: [] };
  }
  const r = await request('api/portfolio');
  receive(r.guest);
  return { state: complete(r.state), saved: version(r.state), prices: r.prices, waiting: r.waiting || [] };
}
/** symbols: what is owned now, and its currencies · sold: what the history needs too. was: the version(…) of the portfolio the changes were made to. Throws an error with reason 'changed' when another page has saved since, and stores nothing */
export async function save(t, symbols, was, sold = []) {
  t = { ...t, version: 1, saved: new Date().toISOString(), symbols, sold };
  if (SERVER) await request('api/portfolio?was=' + encodeURIComponent(was), { method: 'PUT', body: t, timeout: 20000 });
  else if (version(local()) !== was) throw Object.assign(new Error('changed'), { status: 409, reason: 'changed' });
  else if (hasTrades(t)) localStorage.setItem(KEY, JSON.stringify(t));
  else localStorage.removeItem(KEY);
  return t;
}
/* the server answers for 60 at a time. Half of that is at most half a minute's work for it, when all of them are new */
const GROUP = 30;
/** Prices for symbols: {stocks, missing: not found at Yahoo, old: could not be fetched now}. Only the symbols leave the machine */
export async function prices(symbols) {
  const all = { stocks: {}, missing: [], old: [] };
  if (!SERVER) return all;
  for (let i = 0; i < symbols.length; i += GROUP)
    try {
      const r = await request(
        'api/prices?s=' +
          symbols
            .slice(i, i + GROUP)
            .map(encodeURIComponent)
            .join(','),
        {
          timeout: 60000,
        },
      );
      Object.assign(all.stocks, r.stocks);
      all.missing.push(...r.missing);
      all.old.push(...r.old);
    } catch (e) {
      if (!i || e.reason === 'locked') throw e;
      /* the ones that did come are worth having */
      all.old.push(...symbols.slice(i));
      break;
    }
  return all;
}
/** Calls fn when the portfolio has been saved from another screen. mine(): the version(…) this page has; with it, fn is also called when a save was missed because the connection was down */
export function listen(fn, mine) {
  if (SERVER) {
    const stop = [
      hear('portfolio', fn),
      hear('saved', (m) => {
        const have = mine?.();
        if (have !== undefined && have !== JSON.parse(m.data)) fn();
      }),
    ];
    return () => stop.forEach((f) => f());
  }
  const h = (e) => {
    if (e.key === KEY) fn();
  };
  addEventListener('storage', h);
  return () => removeEventListener('storage', h);
}

/* ---- finding a share, and what it cost on a day ---- */
/** [{sym, name, exchange, type}] from Yahoo for a name, a ticker or an ISIN. Without a server there is nobody to ask */
export async function search(q) {
  q = q.trim();
  if (!q || !SERVER) return [];
  return (await request('api/search?q=' + encodeURIComponent(q.slice(0, 40)), { timeout: 12000 })).results;
}
/** The closing price on a day, as Yahoo has it (adjusted for later splits): {price, currency, date}, or null */
export async function close(sym, date) {
  if (!SERVER) return null;
  try {
    return (await request(`api/close?s=${encodeURIComponent(sym)}&d=${date}`, { timeout: 12000 })).close;
  } catch {
    return null;
  }
}

/* ---- account numbers ---- are never stored, only a keyed fingerprint, so two extracts from the same account can be told to belong together */
export async function keyAccounts(state) {
  const raw = [
    ...new Set(
      state.files.flatMap((f) => f.lines.flatMap((l) => [l.account, l.voucher])).filter((x) => x && !isKeyed(x)),
    ),
  ];
  if (!raw.length) return state;
  let map;
  if (SERVER) map = (await request('api/fingerprint', { method: 'POST', body: { raw }, timeout: 15000 })).keyed;
  else {
    let salt = localStorage.getItem(SALT);
    if (!salt) localStorage.setItem(SALT, (salt = newSalt()));
    map = Object.fromEntries(raw.map((x) => [x, fingerprint(salt, x)]));
  }
  return {
    ...state,
    files: state.files.map((f) => ({
      ...f,
      lines: f.lines.map((l) =>
        l.account || l.voucher
          ? {
              ...l,
              ...(l.account ? { account: map[l.account] || l.account } : {}),
              ...(l.voucher ? { voucher: map[l.voucher] || l.voucher } : {}),
            }
          : l,
      ),
    })),
  };
}

/* ---- the PIN, and starting over ---- */
export const unlock = async (pin) => {
  await request('api/unlock', { method: 'POST', body: { pin } });
  reconnect();
};
export const setPin = (pin) => request('api/pin', { method: 'PUT', body: { pin } });
/** Deletes everything: the portfolio, the copy of the previous one, the settings, the prices and the PIN */
export async function forget() {
  if (SERVER) await request('api/everything', { method: 'DELETE', body: { confirm: true } });
  else for (const k of Object.keys(localStorage)) if (k.startsWith('folioscape-')) localStorage.removeItem(k);
}
