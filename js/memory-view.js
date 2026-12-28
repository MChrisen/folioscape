// Puts what js/memory.js knows into the landscape: the grove, the cairn, the milestone stone and the lines under the clock.
import * as memory from './memory.js';
import * as groveView from './memory-grove.js';
import { cairn, milestone, stonesOf, widthOf } from './memory-cairn.js';
import { campAt } from './memory-camp.js';
import { ANTICS, work, done } from './memory-antics.js';
import * as sequence from './sequence.js';
import { seedOf, kindOf, heightAt, PINE } from './memory-trees.js';
import { MEMORY } from './data.js';
import { FONT } from './palettes.js';
import { t, num } from './i18n.js';
import { streakLine } from './general-text.js';
import { unit, millions } from './currency.js';
import { isGuest } from './guest.js';

export const CAIRN_X = 486,
  MILESTONE_X = 578;
const RECORDS = memory.records(MEMORY.past.points),
  MILESTONES = memory.milestones(MEMORY.past.points, MEMORY.currency);
const TREES = memory.grove(MEMORY.stocks, MEMORY.today);

/* ---- the demo ---- `years` and `stones` in the address, or the demo's own buttons, show another age than the portfolio's own */
let shown = { years: null, stones: null };
export const show = (o) => {
  shown = { ...shown, ...o };
};
export function readAddress(q) {
  for (const k of ['years', 'stones']) if (q.has(k)) shown[k] = Math.max(0, +q.get(k) || 0);
}
const inventedTrees = (years) => {
  const n = Math.min(memory.PLACES, Math.max(1, Math.round(1.6 + years * 1.15)));
  return Array.from({ length: n }, (_, i) => ({ id: 'demo' + i, months: years * 12 * (1 - (0.9 * i) / n), place: i }));
};

/** What stands in the landscape: {trees, stones}. extra: one more stone while today is a record */
function landscape(live, extra) {
  const trees = live || shown.years === null ? TREES : inventedTrees(shown.years);
  const stones =
    live || (shown.stones === null && shown.years === null)
      ? RECORDS.length
      : (shown.stones ?? Math.round(shown.years * 4.5));
  return { trees, stones: stones + (extra ? 1 : 0) };
}

/* ---- the amount ---- the only two places where it is written. In guest mode the stone is blank and there is no line */
/** What is carved into the stone: '1,2 mio.' or '$150K' */
export function carving(a) {
  if (isGuest()) return '';
  const { before } = unit(),
    sign = before.length === 1 ? before : '';
  if (a >= 1e6) return sign + millions(a, 0, 2);
  return before ? sign + num(a / 1e3, 0, 1) + 'K' : num(a, 0);
}
/** The line under the clock: 'Rundede 1,2 mio. kr.' or 'Passed $150K'. It stays true if the value slips a little below again */
export function milestoneLine(a) {
  if (isGuest()) return '';
  const { before, after } = unit(),
    sign = before && !carving(a).startsWith(before) ? before + '\u00a0' : '';
  return t('memory.milestone', { amount: sign + carving(a) + (after ? '\u00a0' + after : '') });
}

/* ---- what the day itself adds ---- */
const HIGHEST = Math.max(0, ...MEMORY.past.points.map((p) => p.value)),
  LAST = MILESTONES.at(-1);
const demoAmount = (value) => memory.roundBelow(value, MEMORY.currency);
let day = { milestone: 0, year: '', key: '' };
/** Once a second is enough. o: {live, daily numbers {path, k, base, pct}, today, demo: true to show the milestone of the demo} */
export function followDay({ live, path, k, base, pct, today, demo, moment }) {
  const key = [live, moment, k, base, today, demo].join();
  if (key === day.key) return;
  day.key = key;
  if (!live) {
    day.milestone = demo ? demoAmount(base * (1 + pct / 100)) : 0;
    day.year = '';
    return;
  }
  const past = MEMORY.past;
  if (!past.daily) {
    day.milestone = 0;
    return;
  }
  const passed = memory.passedToday({
    path,
    k,
    base,
    highest: HIGHEST,
    currency: MEMORY.currency,
    last: LAST?.date,
    today,
  });
  const yesterday = LAST && LAST.date === past.points.at(-1)?.date && memory.stillStanding(path, k) ? LAST.amount : 0;
  day.milestone = passed?.amount || yesterday;
  day.year = memory.ofTheYear(past, today, pct, day.year);
}
/** The line of the milestone, laid under what is there already. Never more than two lines: is it full, the stone alone tells it */
export function addMilestone(text) {
  const line = day.milestone && milestoneLine(day.milestone);
  if (!line) return text;
  if (!text) return line;
  if (typeof text === 'string') return { firms: '', rows: [text, line] };
  return text.rows.length < 2 ? { ...text, rows: [...text.rows, line] } : text;
}
const LONG = 5;
let running = false;
/** The quiet lines, for a day with nothing else to tell */
export function quietLine(live, pct) {
  if (!live) return '';
  if (day.year) return t(day.year === 'best' ? 'row.yearBest' : 'row.yearWorst');
  const n = memory.streak(MEMORY.past, pct);
  running = n >= LONG && (running || pct > 0.1);
  return running ? streakLine(n) : '';
}

/* ---- what he does himself ---- once a day, and only if he is free. If not, the stone or the tree is simply there */
const KEY = 'folioscape-remembered',
  CALM = 4;
let played = {};
try {
  played = JSON.parse(localStorage.getItem(KEY) || '{}');
} catch {
  /* no storage: it may be seen again */
}
const wasPlayed = (id) => played.day === MEMORY.today && played.ids?.includes(id);
function remember(id) {
  played = { day: MEMORY.today, ids: [...(played.day === MEMORY.today ? played.ids || [] : []), id] };
  try {
    localStorage.setItem(KEY, JSON.stringify(played));
  } catch {
    /* the same */
  }
}
let queue = [],
  hadRecord = false,
  looked = false;
function wish(id, T) {
  if (!wasPlayed(id) && !queue.some((q) => q.id === id)) queue.push({ id, at: T + CALM });
}
function direct({ live, record, free, T }) {
  if (live && !looked) {
    looked = true;
    if (TREES.some((q) => q.planted === MEMORY.today)) wish('planttree', T);
  }
  if (live && record && !hadRecord) wish('laystone', T);
  hadRecord = record;
  if (!record) queue = queue.filter((q) => q.id !== 'laystone');
  if (!queue.length || T < queue[0].at || sequence.active()) return;
  const { id } = queue.shift();
  remember(id);
  if (free) sequence.play(id);
  if (queue.length) queue[0].at = T + CALM;
}

/* ---- drawing ---- */
let now = { trees: [], stones: 0 },
  youngest = null;
const doing = (id) => sequence.active()?.id === id,
  held = (id) => queue.some((q) => q.id === id) || (doing(id) && !done[id === 'laystone' ? 'stone' : 'tree']);
/** Once per frame, before anything is drawn. o: {live, record, free: he has nothing else to do and it is dry daylight, T, bare: no leaves} */
export function update({ live, record, free, T, bare }) {
  now = landscape(live, record);
  direct({ live, record, free, T });
  const list = now.trees.map((q) => {
    const seed = seedOf(q.id);
    return {
      id: q.id,
      place: q.place,
      seed,
      kind: kindOf(seed, q.place),
      height: heightAt(q.months, seed, groveView.sizeAt(q.place)),
    };
  });
  groveView.plant(list);
  const i = now.trees.reduce((b, q, n) => (b < 0 || q.months < now.trees[b].months ? n : b), -1);
  youngest = list[i] || null;
  work.tree = youngest && {
    x: groveView.spotX(youngest.place),
    height: Math.min(26, youngest.height),
    evergreen: youngest.kind === PINE,
    bare,
  };
}
const grown = (id) => (youngest?.id === id && held('planttree') ? 0 : 1);
export const drawGrove = (u, landY, fade, camp) => groveView.drawGrove(u, landY, fade, grown, camp);
/** Where he camps at night, so neither fire nor sleeping bag lies among the stones. x: where the day has come to, in pixels */
export const campSpot = (x) =>
  campAt(x, [
    ...(now.stones ? [{ from: CAIRN_X - widthOf(now.stones), to: CAIRN_X + widthOf(now.stones) }] : []),
    ...(day.milestone ? [{ from: MILESTONE_X - 54, to: MILESTONE_X + 54 }] : []),
  ]);
/* heavy things do not follow every bump: the lowest ground under them carries them. y is counted from the top */
const footing = (landY, x, half) => Math.max(landY(x - half), landY(x), landY(x + half)) * 0.5 + landY(x) * 0.5;
/** Before he moves: where the newest stone belongs */
export function measure(landY) {
  const y = footing(landY, CAIRN_X, 34) + 2,
    all = stonesOf(now.stones),
    s = all.at(-1);
  work.stone = s ? { x: CAIRN_X + s.x, y: y - s.y, size: s, n: all.length - 1 } : null;
}
/** The things of stone. alpha: 0 on earnings days, which are in another place */
export function drawStones(thing, { alpha, snow, fog, landY }) {
  if (alpha < 0.01) return;
  cairn(thing, {
    count: now.stones - (held('laystone') ? 1 : 0),
    x: CAIRN_X,
    y: footing(landY, CAIRN_X, 34) + 2,
    alpha,
    snow,
    fog,
  });
  if (day.milestone)
    milestone(thing, {
      text: carving(day.milestone),
      x: MILESTONE_X,
      y: footing(landY, MILESTONE_X, 46) + 4,
      alpha,
      snow,
      fog,
      fontFamily: `"${FONT}",system-ui,sans-serif`,
    });
}
/** What he should not think of himself: a second cairn that falls over, a second grove, or something that would stand among the stones */
export function notNow(x) {
  const last = day.milestone ? MILESTONE_X + 54 : now.stones ? CAIRN_X + widthOf(now.stones) : 0;
  return [
    ...(now.stones ? ['cairn'] : []),
    ...(x < 720 && now.trees.length ? ['swing'] : []),
    ...(x - 108 < last ? ['christmasTree'] : []) /* it is put up to the left of him, and there the stones are */,
    ...(now.stones && x + 122 > CAIRN_X - widthOf(now.stones) && x < last
      ? ['stargazing']
      : []) /* and the telescope to the right */,
  ];
}
export { ANTICS };
