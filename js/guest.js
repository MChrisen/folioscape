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
  until = null;
export const isGuest = () => always || on;
/** when it ends, in ms, or null when it is off or stays on because of the address */
export const guestUntil = () => (on ? until : null);
export const onGuest = (fn) => {
  heard.add(fn);
  return () => heard.delete(fn);
};

/** change: sets the new state. The listeners only hear about it when what is shown changes */
function change(set) {
  const was = isGuest();
  set();
  if (was !== isGuest()) for (const fn of heard) fn(isGuest());
}
/** The server's word for it: {on, until} */
export const receive = (state) =>
  change(() => {
    on = !!state?.on;
    until = on ? state.until : null;
  });
if (SERVER) hear('guest', (m) => receive(JSON.parse(m.data)));

/* ---- without a server: kept in this browser ---- */
const stored = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY))?.until || 0;
  } catch {
    return 0;
  }
};
function store(end) {
  try {
    end ? localStorage.setItem(KEY, JSON.stringify({ until: end })) : localStorage.removeItem(KEY);
  } catch {
    /* no storage in this browser: it lasts as long as the page */
  }
}
const local = (end) => receive({ on: end > Date.now(), until: end });
if (!SERVER && globalThis.localStorage && globalThis.document) {
  local(stored());
  addEventListener('storage', (e) => {
    if (e.key === KEY) local(stored());
  });
  setInterval(() => {
    if (on && Date.now() >= until) {
      store(0);
      local(0);
    }
  }, 15e3);
}

/** Switches it on or off. Throws like request() when the server could not be told */
export async function setGuest(wanted) {
  if (SERVER) {
    const state = await request('api/guest', { method: 'PUT', body: { on: wanted } });
    change(() => {
      always = false;
      on = state.on;
      until = state.until;
    });
    return;
  }
  const end = wanted ? nextAt(Date.now(), ENDS_AT) : 0;
  store(end);
  change(() => {
    always = false;
    on = wanted;
    until = end || null;
  });
}
