// The connection to the server's prices for the day. Without a server there is no real day, and then the board shows the example.
import { SERVER } from './portfolio/store.js';
import { hear } from './server-events.js';
let snap = null,
  sector = {},
  dimTonightState = null,
  pastCurvesList = [],
  skew = 0,
  speed = 1,
  measured = 0;
const listeners = new Set();
/** the time right now. The server's clock applies, so a screen with a wrong clock still shows the right thing */
export const clock = () => (measured ? measured + (performance.now() - skew) * speed : Date.now());
export const latest = () => snap;
/** {symbol: kind of company}, see sector.js */ export const sectors = () => sector;
export const dimTonight = () => dimTonightState;
export const pastCurves = () => pastCurvesList;
export const listen = (f) => listeners.add(f);
/** age of the prices in ms */
export const age = () => (snap ? clock() - snap.fetched : Infinity);
const receive = (d) => {
  if (!d?.stocks) return;
  snap = d;
  for (const f of listeners) f(d);
};
async function load() {
  const r = await fetch('api/day', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('answer ' + r.status);
  const o = await r.json();
  measured = o.clock;
  skew = performance.now();
  speed = o.speed || 1;
  if (o.sector) sector = o.sector;
  if (o.dimTonight) dimTonightState = o.dimTonight;
  if (Array.isArray(o.pastCurves)) pastCurvesList = o.pastCurves;
  receive(o.day);
  return o;
}
/** connects. Returns false when there is no server */
export async function start() {
  if (!SERVER) return false;
  try {
    await load();
  } catch {}
  hear('day', (m) => {
    const d = JSON.parse(m.data);
    if (measured && Math.abs(d.now - clock()) > 3e4 * speed) {
      measured = d.now;
      skew = performance.now();
    }
    /* the server's clock was corrected */ receive(d);
  });
  hear('open', () => load().catch(() => {}));
  setInterval(() => load().catch(() => {}), 6e5);
  /* the clock is set again every ten minutes */ return true;
}
