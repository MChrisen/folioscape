// What the server tells the page while it is open: 'portfolio', 'saved', 'day', 'prices', 'guest', 'weekend', 'dim', 'screen', 'idea', 'ping' and 'reload'. One connection for the whole page, whoever listens,
// because a browser only opens six to the same server, and the other tabs and the page's own questions need theirs.
import { restart } from './screen.js';
export const SILENT_MS = 75e3;
const CHECK_MS = 15e3;
let source = null,
  again = 0,
  watch = 0,
  lastSeen = 0;
const heard = new Set();
const touch = () => {
  lastSeen = Date.now();
};
/* a board says so, and which one it is (?screen=Kitchen), so it can be switched on and off by name. See tools/screens.mjs */
const who = () => {
  if (!isBoard()) return '';
  const name = new URLSearchParams(globalThis.location?.search).get('screen');
  if (!name) return '?board';
  /* proves that it is our own page, for only that may add a screen */
  const page = globalThis.document?.documentElement?.dataset?.server;
  return '?board&screen=' + encodeURIComponent(name) + (page ? '&page=' + encodeURIComponent(page) : '');
};
const isBoard = () => !/\/config(\.html)?\/?$/i.test(globalThis.location?.pathname || '');
function stopWatch() {
  if (!watch) return;
  clearInterval(watch);
  watch = 0;
}
function open() {
  clearTimeout(again);
  stopWatch();
  touch();
  const s = (source = new EventSource('api/events' + who()));
  s.addEventListener('open', touch);
  s.addEventListener('ping', touch);
  s.addEventListener('message', touch);
  s.addEventListener('reload', () => {
    touch();
    if (isBoard()) restart();
  });
  for (const [name, , wrap] of heard) s.addEventListener(name, wrap);
  /* the browser mends a broken connection itself, but it gives up when it is refused, as it is before the PIN is entered */
  s.addEventListener('error', () => {
    if (s !== source || s.readyState !== 2) return;
    stopWatch();
    source = null;
    again = setTimeout(open, 3e4);
    again.unref?.();
  });
  /* detect silent half-open sockets: the server sends event: ping every 30s; if silent for > 75s, close and reconnect */
  watch = setInterval(() => {
    if (s !== source) return stopWatch();
    if (Date.now() - lastSeen <= SILENT_MS) return;
    stopWatch();
    source = null;
    s.close();
    if (heard.size) open();
  }, CHECK_MS);
  watch.unref?.();
}
/** Calls fn with the event every time the server says `name`; 'open' is when the connection is made, also after a break. Returns a function that stops it */
export function hear(name, fn) {
  const wrap = (e) => {
      touch();
      fn(e);
    },
    entry = [name, fn, wrap];
  heard.add(entry);
  if (source) source.addEventListener(name, wrap);
  else if (heard.size === 1) open();
  return () => {
    if (!heard.delete(entry)) return;
    source?.removeEventListener(name, wrap);
    if (heard.size) return;
    clearTimeout(again);
    stopWatch();
    source?.close();
    source = null;
  };
}
/** Try again at once: the PIN has been entered */
export const reconnect = () => {
  if (!source && heard.size) open();
};
