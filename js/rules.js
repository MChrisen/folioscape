// Who has the day? Pure rules without drawing, so they can be tried out in test/rules.test.mjs.
//   earnings           the company gets the whole landscape on the day. If there are several on the same day, they take turns, and the one waiting is visiting meanwhile
//   the day after      earnings come after the close, so the market only answers the day after: there the stock is always visiting, both up and down
//   big day            the stock is at least 5% up: it comes to visit. The limit is the same for all stocks, so a visit always means the same
//   at night           a new trading day begins at 03. Those that were at least 5% up yesterday stay the night
// Only stocks that are in the portfolio can be considered: the lists here are made from the holdings.
// The rules are the same for every stock: no minimum position, and the only thing that ranks them is the size of the move, never what the position is worth.
// Whether a stock has a world of its own or the general one (themes/general.js) makes no difference here either.
import { CAPTION } from './general-text.js';
export const NEEDS = { up: 5, down: 4.5, min: 6, atOnce: 2 };
/** Is the stock visiting at point k? It comes when it has been at least 5% up for two points in a row, so one odd number does not give a visit.
    It leaves again below 4.5% and at the earliest after half an hour, so it does not hop in and out right at the limit.
    Calculated afresh from the points of the day every time, so the answer is the same after a restart */
export function visit(way, k, start = 1) {
  let since = -1;
  for (let j = start; j <= k; j++) {
    const x = way[j];
    if (since < 0) {
      if (x >= NEEDS.up && way[j - 1] >= NEEDS.up) since = j;
    } else if (x < NEEDS.down && j - since >= NEEDS.min) since = -1;
  }
  return since >= 0;
}
/** stocks: [{t, pct, good}] · earnings, after: tickers today and the day after · part: which part of the day, picks the landscape when several have earnings · turn: counter that changes guests when there are more than two
    partOfDay: how much of the day has passed (0-1). With more than four earnings on one day the turns are shorter, so all of them get the landscape
    before: the previous answer. Who is on show does not change in the middle of a turn just because two prices pass each other */
export function who({ stocks, earnings = [], after: dayAfter = [], part = 0, partOfDay = 0, turn = 0, before = null }) {
  const pct = new Map(stocks.map((a) => [a.t, a.pct || 0])),
    known = (l) => [...new Set(l)].filter((t) => pct.has(t)),
    largest = (a, b) => Math.abs(pct.get(b)) - Math.abs(pct.get(a)) || (a < b ? -1 : 1),
    R = known(earnings).sort(largest),
    E = known(dayAfter)
      .filter((t) => !R.includes(t))
      .sort(largest),
    nr = R.length > 4 ? Math.min(R.length - 1, Math.floor(partOfDay * R.length)) : part,
    had = (before?.had || []).filter((t) => R.includes(t)),
    /* a turn keeps its stock to the end. The next goes to the biggest mover that has not had the landscape yet today */
    theme = !R.length
      ? null
      : before?.theme && before.nr === nr && R.includes(before.theme)
        ? before.theme
        : before?.theme
          ? R.find((t) => !had.includes(t)) || R[((nr % R.length) + R.length) % R.length]
          : R[((nr % R.length) + R.length) % R.length],
    good = stocks
      .filter((a) => a.good)
      .sort((a, b) => b.pct - a.pct)
      .map((a) => a.t),
    visitors = [...new Set([...R, ...E, ...good])].filter((t) => t !== theme),
    n = visitors.length,
    room = theme ? 1 : NEEDS.atOnce;
  /* at most two in the picture at a time. If there are more, they take turns */
  const stays =
    before &&
    before.turn === turn &&
    before.theme === theme &&
    before.shown.length === Math.min(n, room) &&
    before.shown.every((t) => visitors.includes(t));
  return {
    theme,
    nr,
    had: theme ? [...new Set([...(R.every((t) => had.includes(t)) ? [] : had), theme])] : [],
    good,
    earnings: R,
    after: E,
    visitors,
    turn,
    shown: stays
      ? before.shown
      : n <= room
        ? visitors
        : Array.from({ length: room }, (_, i) => visitors[(turn * room + i) % n]),
  };
}
const og = (l) => (l.length < 2 ? l.join('') : CAPTION.and(l.slice(0, -1).join(', '), l.at(-1)));
/* The text under the clock is stacked: first the companies with earnings (the display may show their wordmarks instead), then short rows. No row is longer than this */
export const LENGTH = 26;
const fits = (...l) => l.find((s) => s.length <= LENGTH) ?? l.at(-1);
/* a long name loses its last words first, then its last letters */
const short = (n, max) => {
  while (n.length > max && / /.test(n)) n = n.replace(/ \S+$/, '');
  return n.length > max ? n.slice(0, Math.max(1, max - 1)).trimEnd() + '…' : n;
};
/* the names that fit in one row: all of them, or the first and how many others, or only the number */
const nameRow = (l) => {
  const a = og(l);
  if (a.length <= LENGTH) return a;
  if (l.length === 1) return short(l[0], LENGTH);
  for (let k = l.length - 1; k > 0; k--) {
    const s = CAPTION.and(l.slice(0, k).join(', '), CAPTION.others(l.length - k));
    if (s.length <= LENGTH) return s;
  }
  return CAPTION.companies(l.length);
};
/* a sentence with a name in it: the name gives way when the row is too long */
const fitName = (form, name) => form(short(name, LENGTH - form('').length));
/* two companies that report at different times: a row for each, the news first */
const ORDER = ['out', 'before', 'after', null];
const twoReports = (R, S, name) =>
  R.map((t, i) => [name(t), S[i]])
    .sort((a, b) => ORDER.indexOf(a[1]) - ORDER.indexOf(b[1]))
    .map(([name, s]) =>
      fits(
        CAPTION.firm(name, s),
        fitName((n) => CAPTION.firmShort(n, s), name),
      ),
    );
/** The text under the clock as rows. firms: the companies with earnings today, or '' · rows: at most two facts, the most important first.
    status(t): how far its report is, see report-status.js · since(t): its movement since the close as text, '' when it does not matter
    name(t), pct(t): texts · special: the text of the day's special event · yesterday: the numbers are yesterday's */
export function rows(
  { earnings: R = [], after: dayAfter = [], good = [] },
  { name, pct, special = '', yesterday = false, status = () => null, since = () => '' },
) {
  const S = R.map(status),
    same = S.every((s) => s === S[0]),
    out = S.filter((s) => s === 'out').length;
  if (R.length === 2 && !same) return { firms: '', rows: [CAPTION.today, ...twoReports(R, S, name)] };
  const moved = R.find(since),
    sinceClose = !moved
      ? ''
      : R.length === 1
        ? CAPTION.sinceClose(since(moved))
        : fitName((n) => CAPTION.firmSinceClose(n, since(moved)), name(moved));
  const headline = same ? CAPTION.status(S[0], R.length) : out ? CAPTION.someOut(out, R.length) : CAPTION.today;
  const E = dayAfter.filter((t) => !R.includes(t)),
    G = good.filter((t) => !R.includes(t) && !E.includes(t)),
    one = (form, t) => form(short(name(t), LENGTH - form('').length)),
    after = (t) => fits(CAPTION.after(name(t), pct(t)), one(CAPTION.afterShort, t)),
    up = (t) => one((n) => CAPTION.one(n, pct(t), yesterday), t);
  const room = 2 - (R.length ? 1 : 0) - (special ? 1 : 0) - (sinceClose ? 1 : 0),
    e = E.length,
    g = G.length,
    alone = e + g <= room; /* room for one row each, or one row for each kind */
  if (room === 2 && e === 1 && !g && CAPTION.after(name(E[0]), pct(E[0])).length > LENGTH)
    return { firms: '', rows: [one((n) => CAPTION.one(n, pct(E[0])), E[0]), CAPTION.afterAlone] };
  const facts = [
    ...(sinceClose ? [sinceClose] : []),
    ...(special ? [special] : []),
    ...(alone || e === 1 ? E.map(after) : e ? [CAPTION.manyAfter(e, R.length > 0)] : []),
    ...(alone || g === 1
      ? G.map(up)
      : g
        ? [fits(CAPTION.rising(og(G.map(name)), yesterday), CAPTION.manyUp(g, yesterday, R.length + e > 0))]
        : []),
  ];
  return { firms: R.length ? nameRow(R.map(name)) : '', rows: [...(R.length ? [headline] : []), ...facts].slice(0, 2) };
}
/** The quiet rows the day before. next: tomorrow is a trading day */
export const rowsBefore = (names, next) => ({ firms: nameRow(names), rows: [next ? CAPTION.tomorrow : CAPTION.next] });
/** At the weekend: the nearest day with earnings. day: its name, or '' for tomorrow · later: how many report on the days after it */
export const weekendRows = (names, day, later = 0) => ({
  firms: nameRow(names),
  rows: [day ? CAPTION.day(day) : CAPTION.tomorrow, ...(later ? [CAPTION.later(later)] : [])],
});
/** The rows as one text: "A og B: regnskab i dag · C +6,1 %" */
export const text = ({ firms, rows }) =>
  (firms ? [firms + ': ' + rows[0].charAt(0).toLowerCase() + rows[0].slice(1), ...rows.slice(1)] : rows).join(' · ');
export const line = (todays, o) => text(rows(todays, o)),
  lineBefore = (names, next) => text(rowsBefore(names, next));
