// Guest mode: the board shows percentages only, no totals and no amounts. Share prices are public and stay.
//
//   import{isGuest,onGuest}from'./guest.js';
//   isGuest()              // is it on right now?
//   onGuest(on=>…)         // called when it is switched on or off, also from another device; returns a function that stops it
//   await setGuest(true)   // for every screen when there is a server, otherwise for this browser
//
// It switches itself off at 03.00. The server decides when there is one, and it sends the state along with the portfolio,
// so the amounts never arrive without the word on whether to show them. ?guest in the address keeps one screen in guest mode for good.
import { request } from './request.js';
import { hear } from './server-events.js';
import { nextAt } from './time.js';
const KEY = 'folioscape-guest',
  SERVER = globalThis.document?.documentElement.dataset.server !== undefined,
  heard = new Set();
export const ENDS_AT = 3;
let always = new URLSearchParams(globalThis.location?.search).has('guest'),
  on = false,
  until = null,
  indefinite = false;
export const isGuest = () => always || on;
/** when it ends, in ms, or null when it is off, indefinite, or stays on because of the address */
export const guestUntil = () => (on && !indefinite ? until : null);
/** true when guest mode stays on without a scheduled 03:00 auto-off */
export const isIndefinite = () => always || (on && indefinite);
export const onGuest = (fn) => {
  heard.add(fn);
  return () => heard.delete(fn);
};

/** change: sets the new state. The listeners only hear about it when what is shown changes */
function change(set) {
  const was = isGuest(),
    wasIndef = isIndefinite();
  set();
  if (was !== isGuest() || wasIndef !== isIndefinite()) for (const fn of heard) fn(isGuest());
}
/** The server's word for it: {on, until, indefinite?} */
export const receive = (state) =>
  change(() => {
    on = !!state?.on;
    indefinite = on && (!!state?.indefinite || state?.until == null);
    until = on && !indefinite ? state.until : null;
  });
if (SERVER) hear('guest', (m) => receive(JSON.parse(m.data)));

/* ---- without a server: kept in this browser ---- */
const stored = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (!raw || typeof raw !== 'object') return { on: false, until: null, indefinite: false };
    if (raw.indefinite) return { on: true, until: null, indefinite: true };
    const u = Number(raw.until) || 0;
    return u > Date.now() ? { on: true, until: u, indefinite: false } : { on: false, until: null, indefinite: false };
  } catch {
    return { on: false, until: null, indefinite: false };
  }
};
function store(state) {
  try {
    if (state?.on && state.indefinite) localStorage.setItem(KEY, JSON.stringify({ indefinite: true }));
    else if (state?.on && state.until) localStorage.setItem(KEY, JSON.stringify({ until: state.until }));
    else localStorage.removeItem(KEY);
  } catch {
    /* no storage in this browser: it lasts as long as the page */
  }
}
if (!SERVER && globalThis.localStorage && globalThis.document) {
  receive(stored());
  addEventListener('storage', (e) => {
    if (e.key === KEY) receive(stored());
  });
  const timer = setInterval(() => {
    if (on && !indefinite && until != null && Date.now() >= until) {
      store(null);
      receive({ on: false, until: null, indefinite: false });
    }
  }, 15e3);
  timer.unref?.();
}

/** Switches it on or off. Throws like request() when the server could not be told */
export async function setGuest(wanted, opts) {
  const indef = !!(wanted && opts?.indefinite);
  if (SERVER) {
    const state = await request('api/guest', {
      method: 'PUT',
      body: { on: !!wanted, ...(indef ? { indefinite: true } : {}) },
    });
    change(() => {
      always = false;
      on = !!state.on;
      indefinite = on && (!!state.indefinite || state.until == null);
      until = on && !indefinite ? state.until : null;
    });
    return;
  }
  const end = wanted && !indef ? nextAt(Date.now(), ENDS_AT) : null;
  store({ on: !!wanted, until: end, indefinite: indef });
  change(() => {
    always = false;
    on = !!wanted;
    indefinite = indef;
    until = end;
  });
}
