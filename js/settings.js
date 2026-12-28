// The settings, for every page. One await, then everything is read synchronously:
//
//   import * as settings from './settings.js';
//   await settings.load();            // fetches them once and applies them; calling it again costs nothing
//   settings.get().base               // 'DKK' … and language, locale, timeZone, hour12, hemisphere, name, christmas, visitors, antics, flag, nightDim
//   settings.on(s => …);              // called after every change on this page (and, without a server, from other tabs)
//   await settings.save({base:'EUR'}) // null means automatic
//
// "Applied" means: js/i18n.js speaks the language, js/currency.js counts in the currency, js/time.js shows the time zone, js/season.js turns the seasons.
// ?lang=da or ?lang=en in the address wins over the language in the settings, without being stored, until a language is chosen on the page.
// With server.mjs they are kept in the server's data folder, otherwise in the browser.
import { setLanguage, setHour12, clock, LANGUAGES } from './i18n.js';
import { setBase } from './currency.js';
import { clean, resolve, automatic, ORIGINAL } from './settings-schema.js';
import { setClock } from './time.js';
import { setSeasons } from './season.js';
import { request } from './request.js';
const KEY = 'folioscape-settings',
  PORTFOLIO = 'folioscape-portfolio',
  doc = globalThis.document,
  SERVER = doc?.documentElement.dataset.server !== undefined,
  events = new EventTarget();
let stored = clean({}),
  now = resolve(stored, {}),
  hint = null,
  locked = false,
  loading = null,
  asked = ((l) => (l in LANGUAGES ? l : null))(new URLSearchParams(globalThis.location?.search).get('lang'));
/* the demo on the web looks the same to everybody: in English, in dollars and on New York time, like the pictures of it. Danish is a choice */
const DEMO = { languages: ['en-US'], timeZone: 'America/New_York', hour12: true };
const device = () => {
  if (doc && !SERVER && (asked ?? stored.language ?? 'en') === 'en') return DEMO;
  const o = new Intl.DateTimeFormat(globalThis.navigator?.language, { hour: 'numeric' }).resolvedOptions();
  return { languages: [...(globalThis.navigator?.languages || [])], timeZone: o.timeZone, hour12: !!o.hour12 };
};
function apply() {
  now = resolve(asked ? { ...stored, language: asked } : stored, device(), hint);
  setLanguage(now.language, now.locale);
  setHour12(now.hour12);
  setBase(now.base);
  setClock({ timeZone: now.timeZone, format: clock });
  setSeasons({ south: now.hemisphere === 'south', christmas: now.christmas });
  if (doc) doc.documentElement.lang = now.language;
}
const tell = () => events.dispatchEvent(new CustomEvent('change', { detail: now }));
async function fetchThem() {
  if (SERVER) {
    const r = await request('api/settings');
    stored = clean(r.settings);
    locked = !!r.pin;
  } else {
    let raw = null,
      old = false;
    try {
      raw = JSON.parse(localStorage.getItem(KEY));
      old = !!localStorage.getItem(PORTFOLIO);
    } catch {}
    stored = clean(raw || (old ? { auto: ORIGINAL } : {}));
  }
}
/** Fetches and applies. When the server does not answer, the automatic values are used and the next call tries again */
export function load() {
  return (loading ??= fetchThem()
    .then(
      () => true,
      () => {
        loading = null;
        return false;
      },
    )
    .then((ok) => {
      apply();
      return ok;
    }));
}
/** what applies now */
export const get = () => now;
/** what has been chosen; null is automatic */
export const chosen = () => stored;
/** what automatic means here, for the menus: "Automatic (Danish)" */
export const auto = () => ({ ...automatic(device(), hint), ...stored.auto });
/** is there a PIN for making changes? */
export const hasPin = () => locked,
  setHasPin = (v) => {
    locked = v;
  };
export const on = (fn) => {
  const f = (e) => fn(e.detail);
  events.addEventListener('change', f);
  return () => events.removeEventListener('change', f);
};
/** The currency of the amounts in the imported files. As long as nobody has chosen a currency, the board counts in that one */
export function suggestCurrency(c) {
  if (c === hint) return false;
  hint = c;
  const was = now.base;
  apply();
  if (was === now.base) return false;
  tell();
  return true;
}
/** What the server or the browser should keep once a portfolio is saved here: today's automatic values become fixed */
const settled = () => ({ ...stored, auto: { ...automatic(device(), hint), ...stored.auto } });
async function keep(next) {
  next = clean(next);
  if (SERVER) await request('api/settings', { method: 'PUT', body: next });
  else localStorage.setItem(KEY, JSON.stringify(next));
  stored = next;
  apply();
  tell();
  return now;
}
/** Changes some of the settings. Throws when they could not be saved; nothing is changed then. A language chosen here is newer than the one in the address */
export async function save(patch) {
  const was = asked;
  if ('language' in patch) asked = null;
  try {
    if (SERVER) await fetchThem(); /* another device may have changed something since this page was opened */
    await keep({ ...stored, ...patch });
  } catch (e) {
    asked = was;
    throw e;
  }
  if (was && !asked) {
    const u = new URL(location.href);
    u.searchParams.delete('lang');
    history.replaceState(history.state, '', u);
  }
  return now;
}
/** Replaces all of them, from a backup */
export const replace = (all) => keep(all);
/** Called when a portfolio is saved, so the other screens agree with this one */
export async function settle() {
  if (SERVER) await fetchThem();
  if (!stored.auto) await keep(settled());
}
export function reset() {
  stored = clean({});
  hint = null;
  if (!SERVER) localStorage.removeItem(KEY);
  apply();
  tell();
}
if (!SERVER && globalThis.addEventListener)
  globalThis.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      loading = null;
      load().then(tell);
    }
  });
