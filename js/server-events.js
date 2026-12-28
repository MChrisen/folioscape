// What the server tells the page while it is open: 'portfolio', 'saved', 'day', 'prices' and 'guest'. One connection for the whole page, whoever listens,
// because a browser only opens six to the same server, and the other tabs and the page's own questions need theirs.
let source = null,
  again = 0;
const heard = new Set();
function open() {
  clearTimeout(again);
  const s = (source = new EventSource('api/events'));
  for (const [name, fn] of heard) s.addEventListener(name, fn);
  /* the browser mends a broken connection itself, but it gives up when it is refused, as it is before the PIN is entered */
  s.addEventListener('error', () => {
    if (s !== source || s.readyState !== 2) return;
    source = null;
    again = setTimeout(open, 3e4);
  });
}
/** Calls fn with the event every time the server says `name`; 'open' is when the connection is made, also after a break. Returns a function that stops it */
export function hear(name, fn) {
  const entry = [name, fn];
  heard.add(entry);
  if (source) source.addEventListener(name, fn);
  else if (heard.size === 1) open();
  return () => {
    if (!heard.delete(entry)) return;
    source?.removeEventListener(name, fn);
    if (heard.size) return;
    clearTimeout(again);
    source?.close();
    source = null;
  };
}
/** Try again at once: the PIN has been entered */
export const reconnect = () => {
  if (!source && heard.size) open();
};
