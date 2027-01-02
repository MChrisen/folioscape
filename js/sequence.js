// The man's own antics. The same antic never comes again until three hours have passed. The pause in between adjusts to how many he can choose from right now,
// so they are spread evenly over the hours and are not used up all at once: typically one every quarter of an hour.
// What he may get up to depends on the weather, the time and the theme: see can() in sequences.js.
import { SEQUENCES } from './sequences.js';
export { SEQUENCES };
const RO = 3 * 3600e3,
  SAVE = 'folioscape-antics';
let used = {},
  now = null,
  t = 0,
  wait = 150,
  invited = false;
try {
  used = JSON.parse(localStorage.getItem(SAVE) || '{}');
} catch {}
/* what a sequence can decide about the man in a single frame. Everything is reset before the sequence is called again */
export const newWishes = (thing) => ({
  x: 0,
  y: 0,
  turn: 0,
  abs: null,
  pose: null,
  k: 4,
  w: {},
  walk: null,
  dir: 1,
  scale: 1,
  sight: 1,
  ground: true,
  before: null,
  after: null,
  thing,
  fly: null,
});
/* the themes' own antics are registered from here, so that they can also be picked in the demo */
let all = SEQUENCES;
export const register = (l) => {
  all = [...SEQUENCES, ...l];
};
export const find = (id) => all.find((q) => q.id === id);
export function play(id, from = 0) {
  const q = find(id);
  if (q) {
    now = q;
    t = from;
    used[id] = Date.now();
    try {
      localStorage.setItem(SAVE, JSON.stringify(used));
    } catch {}
  }
}
export const active = () => now;
/** One of his ideas now, if there is one that suits the weather and the time. Asked for, so the three hours do not count */
export function invite() {
  if (now) return;
  wait = 0;
  invited = true;
}
export function stop() {
  now = null;
  wait = Math.max(wait, 60);
}
/* returns the man's wishes, or null when he is just being himself */
export function step(dt, s, thing, own = [], not = []) {
  if (!now) {
    wait -= dt;
    if (wait > 0) return null;
    const possible = [...SEQUENCES, ...own].filter((q) => q.can(s) && !not.includes(q.id));
    wait =
      Math.min(1800, Math.max(540, (RO / 1000 / Math.max(1, possible.length)) * 1.08)) * (0.7 + 0.6 * Math.random());
    const free = possible.filter((q) => invited || Date.now() - (used[q.id] || 0) > RO);
    invited = false;
    if (!free.length) return null;
    /* preferably one of those he has not done for the longest time */
    free.sort((a, b) => (used[a.id] || 0) - (used[b.id] || 0));
    const q = free[Math.floor(Math.random() * Math.ceil(free.length * 0.6))];
    now = q;
    t = 0;
    used[q.id] = Date.now();
    try {
      localStorage.setItem(SAVE, JSON.stringify(used));
    } catch {}
  }
  t += dt;
  if (t >= now.time) {
    now = null;
    return null;
  }
  const A = newWishes(thing);
  now.step(t, A, s);
  return A;
}
/* for stills */
export const still = (s, thing) => {
  if (!now) return null;
  const A = newWishes(thing);
  now.step(t, A, s);
  return A;
};
