// The frame: clock, numbers, the day's weather, transition between weekday and weekend, buttons.
import { gl, rng, hex, clamp, mix, smooth, dataTex, canvas } from './gl.js';
import { PALETTES, TIMES, FONT } from './palettes.js';
import {
  HOLD,
  NH,
  SHARE,
  PREV,
  WEEKS,
  FIVE_DAYS,
  PAST_CURVES,
  setPastCurves,
  OWNED,
  earningsOn,
  ownEarning,
  isRecord,
  stocksNow,
  LOCAL,
  FOREIGN,
  OTHERS,
  EXAMPLE,
  WAITING,
  FP,
  at,
  weekDate,
  N,
  tOf,
  day,
  weekUntil,
  sinceClose,
  PRICE_DAY,
  setDay,
  setWholeDay,
  setRealDay,
  releaseDay,
  span as range,
  pctAt,
  dayPct,
  worthAt,
  priceAt,
  F0,
  F1,
  F2,
  S0,
  S1,
  S2,
} from './data.js';
import { who, rows, rowsBefore, weekendRows } from './rules.js';
import { isGuest, onGuest, setGuest } from './guest.js';
import { comingReports, replayDue } from './weekend.js';
import { reportStatus, sinceCloseMatters } from './report-status.js';
import { rowsArea, setLine } from './logo.js';
import { status, localTime, previousDay, nextDay, followed, tradingDay } from './time.js';
import * as feed from './feed.js';
import { weights, festive, tint, weekTint, STRENGTH, SAMPLE_DATES } from './season.js';
import { Odo, measure } from './odo.js';
import * as settings from './settings.js';
import { unit, moneySigned, rollingStep, getBase } from './currency.js';
import { t as tx, has as hasText, percent, date, lang, locale, LANGUAGES } from './i18n.js';
import { translatePage } from './translate-page.js';
import { demoClock, demoYesterday } from './demo-clock.js';
import * as play from './demo-tour.js';
import * as dim from './dim.js';
import { parseTickersText, formatTickerParam, testBrokerFileOffline } from './demo-tickers.js';
import * as sky from './sky.js';
import layers from './layers.js';
import { plus } from './plus.js';
import { minus } from './minus.js';
import { weekendGrey, greyer, muted } from './weekend-loss.js';
import * as man from './man.js';
import { clusters } from './cumulus.js';
import * as special from './special.js';
import * as world from './world.js';
import * as sequence from './sequence.js';
import { THEMES, OWN, matchesTheme, bindPlate, withGeneral, ensureCompiled, prepare } from './themes/index.js';
import * as general from './themes/general.js';
import { demoStocks, DEMO } from './general-demo.js';
import { known } from './sector.js';
import { vn } from './gl.js';
import * as wall from './screen.js';
import * as power from './screen-power.js';
import { qrSvg } from './qr.js';
import * as remembered from './memory-view.js';
import { SERVER } from './portfolio/store.js';
import { hear } from './server-events.js';
const d = layers,
  $ = (i) => document.getElementById(i),
  ui = $('ui'),
  sv = $('sv'),
  stage = $('stage'),
  still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const st = { view: 'weekday', time: 'day', result: 0.7, special: '', season: '', run: !still },
  goal = () => st.result; // result: the day's, in percent · special: the demo's special days, separated by commas · season: the demo's
/* LIVE: the board follows the real clock and the real prices. current: everything about right now, see status() in time.js */
let LIVE = false,
  current = status(feed.clock()),
  DATE = new URLSearchParams(location.search).get('date');
const chosen = () => (st.special ? st.special.split(',') : []);
/* the date decides season and Christmas. The demo's buttons move it */
const boardDate = () =>
  LIVE
    ? localTime(feed.clock()).date
    : st.special === 'december'
      ? '2026-12-10'
      : st.special === 'christmas'
        ? '2026-12-24'
        : st.season
          ? '2026-' + SAMPLE_DATES[st.season]
          : DATE || localTime(feed.clock()).date;
let seasonDate = boardDate(),
  HT = festive(seasonDate),
  SEASON = weights(seasonDate);
const seasonNow = () => {
  const b = boardDate();
  if (b === seasonDate) return;
  seasonDate = b;
  HT = festive(b);
  SEASON = weights(b);
};
/* ---- state ---- */
const EVERY_FRAME = new URLSearchParams(location.search).get('hz') === '60';
let fast = false,
  T = 0,
  tour = null /* what the demo is playing: {clip: its number, t: seconds into it} */,
  played = null /* the hour of the clip. It stays there when the day is over, until something else is chosen */,
  week = WEEKS - 1,
  grow = null,
  cross = 0,
  now = tOf(TIMES.day[0]),
  bell = 0,
  closeBreath = 0,
  snap = true,
  odos = [],
  raf = 0;
/* where the man stands: never halfway out of the picture */ const NX = () => clamp(now, 0.04, 0.955);
/* at night he camps, and the camp needs room: it stops before the cairn while the last of the night goes by. MX: where he stands, in picture widths */
let aside = 0,
  campX = 0; /* where the last camp was: the trees keep clear of it until they are out of sight */
const MX = () => NX() + aside;
const hour = () => (LIVE && current.h !== null ? current.h : (played ?? TIMES[st.time][0])),
  P = {};
// E: any colour or value glides softly towards its target
export const E = (k, v, dt, r = 1.8) => {
  const t = typeof v === 'string' ? hex(v) : [].concat(v);
  if (!P[k] || snap) P[k] = t.slice();
  const f = 1 - Math.exp(-dt * r);
  for (let i = 0; i < t.length; i++) P[k][i] += (t[i] - P[k][i]) * f;
  return P[k];
};
/* colours are mixed in OKLab, so the transitions are clean and not muddy */
const lin = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4),
  gam = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);
const lab = ([r, g, b]) => {
  r = lin(r);
  g = lin(g);
  b = lin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const rgb = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((x) => gam(clamp(x)));
};
const blend = (a, b, f) => {
  if (typeof a === 'number') return a + (b - a) * f;
  if (typeof a === 'string' || (typeof a[0] === 'number' && a.length === 3)) {
    const A = lab(typeof a === 'string' ? hex(a) : a),
      B = lab(typeof b === 'string' ? hex(b) : b);
    return rgb(A.map((x, i) => x + (B[i] - x) * f));
  }
  return a.map((x, i) => blend(x, b[i], f));
};
/* the day's colours: a calm starting point, pulled towards the stops in plus.js or minus.js */
export function mood(base, pct, t) {
  const S = (pct >= 0 ? plus : minus).stops[t],
    x = Math.abs(pct);
  let a = base,
    at = 0;
  for (const [p, o] of S) {
    const b = { ...a, ...o };
    if (x <= p) {
      const f = (x - at) / (p - at),
        r = { ...a };
      for (const k in o) r[k] = blend(a[k], o[k], f);
      return r;
    }
    a = b;
    at = p;
  }
  return a;
}
let pctNow = 0;
const setTex = dataTex(0, N, 6);
const DAY_T = new Float32Array(N * 6),
  CREST = new Float32Array(5),
  CONTRIBUTION = new Float32Array(8);
{
  // the five preceding trading days: initialized from PAST_CURVES (FX + ex-div aware endpoints, upgraded to archived intraday curves when available)
  for (let k = 0; k < 5; k++) {
    const c = PAST_CURVES[k];
    for (let i = 0; i < N; i++) DAY_T[k * N + i] = c[i];
    CREST[k] = clamp(c[N - 1] / 3);
  }
}
let dayVer = 0,
  dayUploaded = false,
  pastKey = '';
function applyPastCurves(saved) {
  const key = saved.map((c) => c?.day).join('|');
  if (key === pastKey) return;
  pastKey = key;
  setPastCurves(saved);
  for (let row = 0; row < 5; row++) {
    const c = PAST_CURVES[row];
    DAY_T.set(c, row * N);
    CREST[row] = clamp(c[N - 1] / 3);
  }
  dayUploaded = false;
  upDay();
}
const upDay = () => {
  const k = Math.round(tOf(hour()) * (N - 1)),
    v = dayPct(hour()),
    L = day.land || day.port;
  let changed = !dayUploaded;
  for (let i = 0; i < N; i++) {
    const nv = i < k ? L[i] : v;
    if (DAY_T[5 * N + i] !== nv) {
      DAY_T[5 * N + i] = nv;
      changed = true;
    }
  }
  if (!changed) return false;
  setTex(DAY_T);
  dayUploaded = true;
  dayVer++;
  return true;
};
/* ---- numbers ---- */
const STEP = rollingStep(Math.max(at(WEEKS - 1).total, at(WEEKS - 1).cost)),
  rnd = (x) => (grow ? Math.round(x / STEP) * STEP : x),
  W = () => at(week),
  wk = () => st.view === 'weekend';
export const GET = {
  total: [() => (wk() ? rnd(W().total) : worthAt(hour())), F0],
  chg: [
    () => (wk() ? rnd(W().total - W().cost) : (PREV * dayPct(hour())) / 100),
    (x) => (unit().before ? moneySigned(x) : S0(x)),
  ],
  pct: [
    () => (wk() ? (grow ? Math.round : (x) => x)((W().total / Math.max(1, W().cost) - 1) * 100) : dayPct(hour())),
    (v) => (wk() ? S1 : S2)(v),
  ],
};
HOLD.forEach((h, i) => {
  GET['p' + i] = [() => priceAt(i, hour()), FP(h.dec)];
  GET['c' + i] = [() => pctAt(i, hour()), (v) => (Math.abs(v) >= 9.995 ? S1 : S2)(v)];
  GET['v' + i] = [() => W().v[i], F0];
  GET['g' + i] = [() => (W().c[i] ? (W().v[i] / W().c[i] - 1) * 100 : 0), S0];
});
/* the week, for the weekend and for guest mode. On a trading day it goes on with the day so far. The demo has its own weekday and Saturday, after the latest prices it has */
/* the Saturday after the prices. If they stop in the middle of a week, it is the one before, so the demo always has a whole week to show */
const SATURDAY = (day) => {
    let d = day,
      whole = true;
    while (new Date((d = nextDate(d))).getUTCDay() !== 6) whole &&= !tradingDay(d);
    return whole ? d : new Date(Date.parse(d) - 6048e5).toISOString().slice(0, 10);
  },
  today = () => (LIVE ? current.day : wk() ? SATURDAY(PRICE_DAY || new Date().toISOString().slice(0, 10)) : PRICE_DAY),
  weekNow = () => (PRICE_DAY ? weekUntil(today()) : null);
GET.weekResult = [
  () => {
    const w = weekNow();
    return !w ? 0 : wk() || w.kind === 'last' ? w.pct : ((1 + w.pct / 100) * (1 + dayPct(hour()) / 100) - 1) * 100;
  },
  S1,
];
const weekRow = () => {
  const w = weekNow();
  return (
    w && { label: tx('week.' + w.kind), amount: Math.sign(w.amount) === Math.sign(w.pct) ? moneySigned(w.amount) : '' }
  );
};
/* the ninth column: in the demo the rest simply follow the day */
if (OTHERS) {
  GET.co = [() => (LIVE ? OTHERS.pct : dayPct(hour())), (v) => (Math.abs(v) >= 9.995 ? S1 : S2)(v)];
  GET.po = [() => (LIVE ? OTHERS.value : OTHERS.value * (1 + dayPct(hour()) / 100)), F0];
}
/* helpers for the text of the suggestions */
export const O = (k) => `<span data-o="${k}"></span>`,
  TRI = (k) => `<b class="tri" data-s="${k}"></b>`;
/* if the prices are old, it says how old they are; from an earlier calendar day it includes the weekday */
const staleText = () => (NH && WAITING ? tx('prices.wait') : oldText());
const oldText = () => {
  if (
    !NH ||
    !current.trade ||
    feed.age() <= (current.session === 'night' || (followed() && current.session !== 'day') ? 18e5 : 9e5)
  )
    return '';
  const ts = feed.latest()?.fetched ?? feed.latest()?.time;
  if (!ts) return tx('prices.wait');
  const at = localTime(ts),
    nowLocal = localTime(feed.clock());
  if (at.date !== nowLocal.date) {
    const tz = settings.get().timeZone,
      dayName = new Intl.DateTimeFormat(locale(), { weekday: 'long', ...(tz ? { timeZone: tz } : {}) }).format(
        new Date(ts),
      );
    return tx('prices.dayAt', { day: dayName, time: at.clock });
  }
  return tx('prices.at', { time: at.clock });
};
const syncStaleOpacity = () => {
  const e = $('clockX');
  if (e) e.style.opacity = LIVE && staleText() ? '0.72' : '';
};
export const clockText = () =>
  LIVE
    ? { time: current.clock, name: current.name, next: staleText() || current.next }
    : demoClock(st.time, wk(), played === null || wk() ? undefined : Math.round(played * 12) / 12);
/* a written number below zero, and not one that is rounded to it */
const below = (s) => /^[^\d]*−/.test(s) && /[1-9]/.test(s);
const signs = () => {
  for (const e of ui.querySelectorAll('[data-s]')) {
    const g = GET[e.dataset.s],
      s = g[1](g[0]());
    e.classList.toggle('dn', s.startsWith('−'));
    e.classList.toggle('zero', !/[1-9]/.test(s)); /* neither up nor down */
  }
  for (const e of ui.querySelectorAll('[data-since]')) {
    /* the words follow the number above them, also while the history grows */ const g = GET[e.dataset.since],
      text = tx(below(g[1](g[0]())) ? 'loss.since' : 'gain.since');
    if (e.textContent !== text) e.textContent = text;
  }
  for (const e of ui.querySelectorAll('[data-h]')) e.classList.toggle('without', HOLD[e.dataset.h].without);
};
const P1 = (v) => percent(v, 1);
function paint(wait = 0) {
  const t = PALETTES[st.time];
  stage.style.fontFamily = `"${FONT}",system-ui,sans-serif`;
  stage.className = st.run ? '' : 'still';
  stage.style.setProperty('--ink', t.ink);
  stage.style.setProperty('--ink2', t.ink2 || '#fff');
  stage.style.setProperty('--wait', wait + 'ms');
  sv.innerHTML = '';
  ui.innerHTML = wk() ? d.weekendHtml(ctx()) : d.weekdayHtml(ctx());
  syncStaleOpacity();
  measure(FONT);
  odos = [...ui.querySelectorAll('[data-o]')].map((e) => new Odo(e, ...GET[e.dataset.o]));
  signs();
  press();
}
const ENDS = [
  ['worst', -8],
  ['best', 8],
];
function press() {
  $('res').disabled = wk();
  $('res').value = st.result;
  $('resv').textContent = P1(st.result);
  $('playDay').setAttribute('aria-pressed', tour !== null);
  for (const [b, x] of ENDS) $(b).setAttribute('aria-pressed', !LIVE && !wk() && st.result === x);
  $('res').setAttribute('aria-valuetext', P1(st.result));
  for (const b of ['bS', 'bR', 'bG', 'bGR', 'bGG'].flatMap((i) => [...$(i).children]))
    b.setAttribute(
      'aria-pressed',
      !LIVE && !wk() && (b.dataset.v === 'waterspout' ? st.result <= -7 : chosen().includes(b.dataset.v)),
    );
  for (const b of $('bA').children) b.setAttribute('aria-pressed', !LIVE && st.season === b.dataset.v);
  $('live').setAttribute('aria-pressed', LIVE);
  $('guest').setAttribute('aria-pressed', isGuest());
  for (const [b, k] of [
    ['bV', 'view'],
    ['bT', 'time'],
  ])
    for (const e of $(b).children) e.setAttribute('aria-pressed', !LIVE && e.dataset.v === String(st[k]));
}
/* themes and guests. THEME_ON: strength of the theme 0-1, VISITOR_ON: of the guest. A new theme waits until the old one has faded away. There can be several guests at a time */
const THEME_ON = THEMES.map(() => 0),
  VISITOR_ON = THEMES.map(() => 0),
  themeNr = (t) => THEMES.findIndex((q) => matchesTheme(q, t));
/* what a stock without its own theme does: the server knows, a small table helps when there is no server. Its two slots are shared out here */
const kindOf = (t) =>
    DEMO(t) ||
    feed.sectors()[OWNED.find((e) => e.t === t)?.sym] ||
    known(OWNED.find((e) => e.t === t)?.sym || t) ||
    'neutral',
  shareSlots = () =>
    general.assign(
      [todays.theme, ...todays.shown].filter((t) => t && !OWN.some((q) => matchesTheme(q, t))),
      kindOf,
      (n) => {
        const i = THEMES.indexOf(general.SLOTS[n]);
        return i < 0 || snap || THEME_ON[i] + VISITOR_ON[i] < 0.02;
      },
    );
const NONE = { theme: null, good: [], earnings: [], after: [], visitors: [], shown: [] };
let tNow = -1,
  todays = NONE,
  stocks = [];
/* who has the day? The rules are in rules.js. Two earnings on the same day share the landscape: they swap places at 10, 15.30 and 22. If there are more than two guests, they change every quarter of an hour */
const yahoo = () => feed.latest()?.earnings || {},
  demo = () => THEMES.filter((t) => chosen().includes(t.id)).map((t) => t.ticker),
  night = () => st.time === 'night',
  PARTS = ['night', 'morning', 'day', 'evening'];
/* the demo's night guests: a choice at night means that it was yesterday the stock rose */
const nightChoice = (l) =>
  LIVE
    ? l
    : l.map((a) => {
        const q = THEMES.find((t) => matchesTheme(t, a.t));
        return !q || !chosen().includes('visit-' + q.id)
          ? a
          : !night()
            ? { ...a, good: true }
            : { ...a, pct: VISIT_RESULTS['visit-' + q.id], good: true, yesterday: true };
      });
function find() {
  if (wk()) {
    todays = NONE;
    return;
  }
  stocks = nightChoice(stocksNow(hour(), night()));
  if (!LIVE) {
    stocks.push(...demoStocks(chosen(), st.result, night()));
    for (const q of THEMES) {
      if (q.general || stocks.some((a) => matchesTheme(q, a.t))) continue;
      if (chosen().includes(q.id))
        stocks.push({ t: q.ticker, n: q.name, pct: st.result, good: false, yesterday: false });
      else if (chosen().includes('visit-' + q.id))
        stocks.push({
          t: q.ticker,
          n: q.name,
          pct: VISIT_RESULTS['visit-' + q.id] || 6.0,
          good: true,
          yesterday: night(),
        });
      else if (chosen().includes('after-' + q.id))
        stocks.push({ t: q.ticker, n: q.name, pct: st.result, good: false, yesterday: false });
    }
  }
  todays = who({
    before: snap ? null : todays,
    stocks,
    earnings: LIVE
      ? earningsOn(current.day, yahoo()).filter((t) => kindOf(t) !== 'fund')
      : [...demo(), ...chosen().filter((k) => /^sector-/.test(k))],
    after: LIVE
      ? earningsOn(previousDay(current.day), yahoo(), 'after')
      : THEMES.filter((t) => chosen().includes('after-' + t.id))
          .map((t) => t.ticker)
          .concat(
            chosen()
              .filter((k) => /^after-sector-/.test(k))
              .map((k) => k.slice(6)),
          ),
    part: PARTS.indexOf(st.time),
    partOfDay: tOf(hour()),
    turn: Math.floor(LIVE ? feed.clock() / 9e5 : T / 60),
  });
  if (LIVE && !settings.get().visitors) todays = { ...todays, good: [], after: [], visitors: [], shown: [] };
}
function themeStep(dt) {
  if (snap || T - findT > 0.5 || T < findT) {
    findT = T;
    find();
  }
  shareSlots();
  tNow = todays.theme ? themeNr(todays.theme) : -1;
  const g = todays.shown
    .filter((t) => themeNr(t) >= 0)
    .filter((t) => pctOf(t) >= 0 || !THEMES[themeNr(t)].onlyPlus || todays.earnings.includes(t))
    .map(themeNr); /* a rocket does not lift off because the stock fell after the earnings */
  /* nobody comes on before the shaders are ready for them. Until then the day goes on as it was */
  if (ensureCompiled([tNow, ...g]) && gl) snap ? sky.build() : sky.buildSoon();
  const ready = !gl || sky.built();
  for (let i = 0; i < THEMES.length; i++) {
    const may = snap || ready || THEME_ON[i] + VISITOR_ON[i] > 0,
      themeGoal =
        may && i === tNow && (snap || (THEME_ON.every((x, j) => j === i || x < 0.02) && VISITOR_ON[i] < 0.02)) ? 1 : 0,
      visitorGoal = may && g.includes(i) && (snap || THEME_ON[i] < 0.02) ? 1 : 0;
    THEME_ON[i] = snap ? themeGoal : clamp(THEME_ON[i] + clamp(themeGoal - THEME_ON[i], -dt / 2.2, dt / 2.6));
    VISITOR_ON[i] = snap ? visitorGoal : clamp(VISITOR_ON[i] + clamp(visitorGoal - VISITOR_ON[i], -dt / 2.2, dt / 2.6));
  }
  bindPlate(THEME_ON, VISITOR_ON);
}
let findT = -9;
const soften = (x) => smooth(0, 1, x),
  pctOf = (t) => stocks.find((a) => a.t === t)?.pct ?? 0,
  pctOfTheme = (q) => stocks.find((a) => matchesTheme(q, a.t))?.pct ?? 0;
/* everything the drawing needs */
const ctx = () => ({
  st,
  palette: wk()
    ? muted(weekTint(PALETTES[st.time], SEASON, st.time, blend), weekendGrey(at(WEEKS - 1)), blend, asRgb)
    : PALETTES[st.time],
  T,
  week,
  now: W(),
  final: at(WEEKS - 1),
  E,
  HOLD,
  SHARE,
  WEEKS,
  at,
  weekDate,
  F0,
  F1,
  S0,
  S1,
  O,
  TRI,
  clock: clockText(),
  weekResult: wk() || isGuest() ? weekRow() : null,
  ui,
  sv,
  stage,
  growing: !!grow,
});
const asRgb = (c) => (typeof c === 'string' ? hex(c) : c);
/* the colours of the hour: by the day's result, and in the weekend by the result since purchase */
const hourColours = (base, time = st.time) => {
  const clear = mood(base, pctNow, time);
  return wk() ? greyer(clear, mood(base, -2, time), weekendGrey(at(WEEKS - 1)), blend) : clear;
};
/* smooth daylight progression in live weekday mode over the final 45-75 minutes before each session change; demo anchors and ?shot remain pure */
function daylightMix() {
  if (!LIVE || !current.trade || wk() || !current.t) return null;
  const h = hour(),
    atH = (ms) => 3 + (ms - current.t.start) / 36e5,
    hPre = atH(current.t.pre),
    hOpen = atH(current.t.open),
    hClose = atH(current.t.close),
    hEnd = atH(current.t.end);
  if (st.time === 'night') {
    const w = Math.min(0.92, Math.max(0.25, (hPre - 3) * 0.35)),
      f = smooth(hPre - w, hPre, h) * 0.72;
    return f > 0.002 ? { to: 'morning', f } : null;
  }
  if (st.time === 'morning') {
    const w = Math.min(0.75, Math.max(0.25, (hOpen - hPre) * 0.45)),
      f = smooth(hOpen - w, hOpen, h) * 0.55;
    return f > 0.002 ? { to: 'day', f } : null;
  }
  if (st.time === 'day') {
    const w = Math.min(1.25, Math.max(0.35, (hClose - hOpen) * 0.35)),
      f = smooth(hClose - w, hClose, h) * 0.88;
    return f > 0.002 ? { to: 'evening', f } : null;
  }
  if (st.time === 'evening') {
    const w = Math.min(1, Math.max(0.3, (hEnd - hClose) * 0.35)),
      f = smooth(hEnd - w, hEnd, h) * 0.55;
    return f > 0.002 ? { to: 'night', f } : null;
  }
  return null;
}
const blendPalette = (a, b, f) => {
  const r = { ...a };
  for (const k of ['sky', 'glow', 'g', 'lit', 'dark', 'star', 'spark', 'land', 'far', 'mist'])
    if (a[k] !== undefined && b[k] !== undefined) r[k] = blend(a[k], b[k], f);
  return r;
};
function uniforms(dt) {
  pctNow = wk() ? 0 : dayPct(hour());
  const b = PALETTES[st.time],
    te = THEMES[tNow],
    dl = daylightMix(),
    tinted = (time) => tint(hourColours(PALETTES[time], time), SEASON, time, blend),
    t0 = () => (dl ? blendPalette(tinted(st.time), tinted(dl.to), dl.f) : tinted(st.time)),
    themePalette = (time) => ({ ...mood(PALETTES[time], pctNow, time), ...te.colours(time, pctNow) }),
    t = te?.colours
      ? dl
        ? blendPalette(themePalette(st.time), themePalette(dl.to), dl.f)
        : themePalette(st.time)
      : te?.tone
        ? te.tone(t0())
        : t0(),
    up = clamp(pctNow / 5),
    dn = clamp(-pctNow / 5),
    U = E('up', up, dt, 1.4)[0],
    V = E('dn', dn, dt, 1.4)[0];
  const u = {
    uSeason: E('season', SEASON, dt, 1),
    uSeasonStrength: E('seasonS', dl ? mix(STRENGTH[st.time], STRENGTH[dl.to], dl.f) : STRENGTH[st.time], dt)[0],
    uTheme: THEME_ON.length ? THEME_ON.map(soften) : [0],
    uVisitor: VISITOR_ON.length ? VISITOR_ON.map(soften) : [0],
    uThemeSum: Math.max(0, ...THEME_ON, ...VISITOR_ON),
    uThemeCovers: Math.max(0, ...THEMES.map((q, i) => (q.covers ? soften(THEME_ON[i]) : 0))),
    uVegetation: E('vegetation', te?.vegetation ?? 1, dt, 1.2)[0],
    uForest: E('tree', te?.trees ?? te?.vegetation ?? 1, dt, 1.2)[0],
    uTop: E('top', t.sky[0], dt),
    uMid: E('mid', t.sky[1], dt),
    uHor: E('hor', t.sky[2], dt),
    uGlowC: E('glow', t.glow, dt),
    uSun: wk() ? E('sun', b.wsun, dt, 1.2) : E('sun', [NX(), HOR - 0.012], dt, 1.2),
    uGlow: E('g', t.g, dt),
    uLit: E('lit', t.lit, dt),
    uDark: E('dark', t.dark, dt),
    uStar: E('star', t.star, dt),
    uSpark: E('spark', t.spark ?? 1, dt),
    uLand: E('land', t.land, dt),
    uFar: E('far', t.far, dt),
    uMistColour: E('light', t.mist, dt),
    uCrest: CREST,
    uContribution: contributions(dt),
    uUp: U,
    uDown: V,
    uChop: 1 + (plus.chop - 1) * U + (minus.chop - 1) * V,
    ...plus.uniforms(T, dt, U, ctx()),
    ...minus.uniforms(T, dt, V, ctx()),
    ...banker(U, V),
    uT: T,
    uDay: 0,
    uSky: 1,
  };
  THEMES.forEach((q, i) => {
    if (THEME_ON[i] + VISITOR_ON[i] > 0.004)
      q.adapt?.(u, {
        a: soften(THEME_ON[i]),
        g: soften(VISITOR_ON[i]),
        T,
        dt,
        d: pctNow,
        pct: pctOfTheme(q),
        t: st.time,
        E,
        to: todays.visitors.length > 1,
        ground,
      });
  });
  return u;
}
/* how much each stock pulls the day up or down, relative to the one that pulls the most */
function contributions(dt) {
  const h = hour(),
    b = HOLD.map((_, i) => pctAt(i, h) * SHARE[i]),
    m = Math.max(0.05, ...b.map(Math.abs));
  return E(
    'contribution',
    Array.from({ length: 8 }, (_, i) => (b[i] ?? 0) / m),
    dt,
  );
}
/* the placement of the cloud banks. V: bad weather lowers them and makes them heavy, U: a big up day lifts them in an arc above the light */
function banker(U, V) {
  const away = 1 - smooth(0, 0.4, cross),
    s = smooth(0.06, 1, V),
    p = smooth(0.45, 0.95, U),
    f = (i) => i / 5,
    A = [],
    B = [],
    H = [];
  for (let i = 0; i < 6; i++) {
    const g = f(i) ** 1.35;
    if (U > V) {
      B.push(mix(0.66, 0.625, p) + g * 0.36);
      A.push((0.018 + 0.06 * f(i)) * (0.6 + 0.6 * p));
      H.push(p);
    } else {
      B.push(mix(0.71, 0.622, s) + g * mix(0.4, 0.34, s));
      A.push((0.016 + 0.074 * f(i)) * mix(0.4, 1.35, s));
      H.push(smooth(0.03, 0.3, V));
    }
  }
  return {
    uBase: B,
    uAmp: A,
    uCover: H.map((h) => h * away),
    uSunX: NX(),
    uArch: U > V ? 0.1 * p : 0.035 * s,
    uSoftness: U > V ? 1.6 : mix(4, 1.1, s),
  };
}
const HOR = 0.407;
/* the shape and light of the clouds. They glow in the colour of the rim light, with the colour of the sky at the top and of the horizon at the bottom */
function clouds(u) {
  const L = (a, b, f) => a.map((x, i) => x + (b[i] - x) * f),
    up = smooth(0.5, 1, u.uUp),
    ts = THEMES.reduce((s, q, i) => s + (q.withoutClouds ? soften(THEME_ON[i]) : 0), 0),
    K = clusters(wk() ? 0 : pctNow, st.time, Math.min(tOf(hour()), 0.955), T, rowsNow, snap),
    g = 0.62 + 0.55 * up;
  K.uPresence *= 1 - ts;
  return {
    ...K,
    uCloudBase: 0.572,
    uPuffScale: mix(6.2, 2.9, up),
    uSunAt: [u.uSun[0], HOR + 0.09],
    uSunColour: u.uGlowC.map((x, i) => x * g * mix(1, [1.12, 0.96, 0.66][i], up)),
    uSkyColour: L(L(u.uMid, u.uHor, 0.45), [0.8, 0.66, 0.78], 0.45 * up),
    uBaseColour: L(L(u.uHor, u.uGlowC, 0.45), [1, 0.7, 0.44], 0.55 * up),
    uShadeColour: L(L(u.uMid, u.uTop, mix(0.25, 0.4, up)), [0.4, 0.36, 0.62], 0.6 * up),
    uDensity: mix(30, 46, up),
  };
}
/* the height of the ground at x, smoothed the same way as in sky.js, so the man always has firm footing */
const lift = (v) => (0.066 * v) / (1 + Math.abs(v) * 0.26),
  cv = (x) => {
    const f = clamp(x) * 276,
      i = Math.floor(f),
      k = 5 * N;
    return mix(DAY_T[k + i], DAY_T[k + Math.min(i + 1, 276)], f - i);
  };
export const ground = (x) => {
  let s = 0;
  for (let j = -5; j <= 5; j++) s += cv(x + j * 0.006) * (6 - Math.abs(j));
  return lift(s / 36);
};
/* the edge of the land across the whole width of the picture, calculated exactly as in sky.js: also the hills to the right of right now. x 0-1, the answer is the height above the horizon in picture heights */
export const coast = (x) => {
  const nx = NX(),
    e = x - nx,
    e1 = Math.max(e, 0),
    v = cv(x),
    lv = lift(v),
    soft = ground(x),
    sk = P.sunk?.[0] ?? 0,
    terr = (vn(x * 23, 31) - 0.5) * 0.016 + (vn(x * 57, 37) - 0.5) * 0.007 + (vn(x * 131, 41) - 0.5) * 0.0026,
    grain = (vn(x * 110, 2) - 0.5) * 0.0035,
    kn = 1 - smooth(-0.02, 0.05, e);
  let y = lv + grain * kn + terr * 0.35 * smooth(0.03, 0.14, lv);
  y = mix(y, soft + terr * 0.35, smooth(0.04, 0.13, lv) * 0.8 * Math.exp(-e * e * 900));
  y = mix(y, soft, 0.7 * sk);
  const mx = MX(),
    n = e1 / 0.105,
    nf = (1 + n) * Math.exp(-n),
    hill = (vn(x * 4.7 + 2, 53) - 0.5) * 0.04 + (vn(x * 11.3 + 7, 57) - 0.5) * 0.014,
    m = mix(Math.max(lv, 0) * 0.36 + 0.016 + hill * (0.55 + 2.2 * Math.max(lv, 0)), lv - 0.062 + hill * 0.9, sk);
  y = mix(m + terr * mix(0.5, 1, sk), y, nf);
  return mix(y, ground(mx), Math.exp(-(((x - mx) * 62) ** 2)));
};
/* the ground the man walks on: at his own place the smooth curve he stands on, elsewhere the edge of the land without its smallest bumps */
const underfoot = (x) => {
  const d = Math.abs(x - MX()) * 1920;
  if (d < 0.5) return ground(x);
  let y = 0;
  for (let i = -3; i <= 3; i++) y += (coast(clamp(x + i / 480)) * (4 - Math.abs(i))) / 16;
  return mix(ground(x), y, smooth(0, 30, d));
};
/* the edges of the soil layers: i 0 is the bottom one. The answer is the screen's y in pixels */
const CUT = [0];
SHARE.forEach((s) => CUT.push(CUT.at(-1) + s));
const PROFILE_CUT = CUT.slice();
while (PROFILE_CUT.length < 9) PROFILE_CUT.push(2);
const groundY = (x) => 1080 * (1 - HOR - coast(clamp(x / 1920))),
  layerY = (x, i) => {
    const X = x / 1920,
      hi = CUT[i + 1] + (vn(X * 3.1 + i * 3.7, i) - 0.5) * 0.082 + (vn(X * 11 + i * 5.1, i + 9) - 0.5) * 0.022,
      y = groundY(x);
    return y + (1 - hi) * (1080 * (1 - HOR + 0.236) - y);
  };
/* special days. st.special is the demo's choice: on the real screen record, earnings and month come from data and calendar */
/* guest days in the demo: the stock is lifted on its own */
const VISIT_RESULTS = {
  'visit-spacex': 6.4,
  'visit-tesla': 5.8,
  'visit-palantir': 6.1,
  'visit-anthropic': 7.2,
  'visit-apple': 5.6,
  'visit-nvidia': 6.8,
  'visit-google': 5.9,
  'visit-amazon': 6.2,
};
const FORM = { rainbow: 'turned', fog: 'quiet' },
  room = (id) =>
    HOLD.findIndex((h) =>
      matchesTheme(
        THEMES.find((t) => t.id === id),
        h.t,
      ),
    );
/* the curve of the day: the real one when the board is live, otherwise a simulated one. If the server's numbers are from an earlier day, everything stands still at the latest prices */
const setCurve = () => {
  if (LIVE && current.trade) {
    let D = feed.latest() || { day: current.day, stocks: {} };
    /* no prices yet: level ground, never an invented day */ if (D.day !== current.day)
      D = {
        ...D,
        day: current.day /* otherwise yesterday's trades would count once more */,
        stocks: Object.fromEntries(
          Object.entries(D.stocks).map(([k, a]) => [k, { close: a.price, price: a.price, p: [] }]),
        ),
      };
    return setRealDay(D, hour());
  }
  releaseDay();
  if (played !== null) return setWholeDay(play.typicalDay);
  setDay(
    goal(),
    hour(),
    FORM[st.special],
    night()
      ? []
      : chosen()
          .filter((k) => VISIT_RESULTS[k])
          .map((k) => [room(k.slice(6)), VISIT_RESULTS[k]])
          .filter((x) => x[0] >= 0),
  );
};
let specialNow = '',
  ruleNow = ''; /* ruleNow: the day's own element, also while a theme or a guest has the board */
/* what is worth knowing on a quite ordinary day: the morning after, how yesterday went, and that there are earnings tomorrow */
/* in this order: what is about to happen, how it closed, why the sign is another, a best day or a streak, and at night how yesterday went */
function dominantForeignCurrency() {
  const base = getBase(),
    totals = new Map();
  for (const h of HOLD) {
    if (h.v && h.v !== base && h.value > 0) totals.set(h.v, (totals.get(h.v) || 0) + h.value);
  }
  let best = null,
    bestVal = 0;
  for (const [cur, val] of totals) {
    if (val > bestVal) {
      best = cur;
      bestVal = val;
    }
  }
  const cur = best || (FOREIGN.length === 1 ? FOREIGN[0] : null);
  return cur && hasText('effect.' + cur) ? cur : 'any';
}
function quietRow() {
  const own = () => remembered.quietLine(LIVE, pctNow);
  if (night()) {
    const line = own();
    if (line) return line;
    const i = LIVE ? previousDay(current.day) : '',
      p = P1(LIVE ? FIVE_DAYS[4] : demoYesterday(FIVE_DAYS));
    return !LIVE || nextDate(i) === current.day
      ? tx('row.yesterday', { percent: p })
      : tx('row.lastDay', { day: date(i, 'weekday'), percent: p });
  }
  const m = LIVE ? earningsOn(nextDay(current.day), yahoo()) : [];
  if (m.length) return rowsBefore(m.map(nameOf), nextDate(current.day) === nextDay(current.day));
  if (st.time === 'evening') {
    const c = dayPct(closing());
    if (Math.abs(c - pctNow) >= 0.05)
      /* otherwise it is the big number once more */ return tx('row.closed', { percent: P1(c) });
  }
  if (LIVE && LOCAL !== null) {
    const fxDiff = pctNow - LOCAL,
      flipped = Math.sign(LOCAL) !== Math.sign(pctNow) && Math.min(Math.abs(LOCAL), Math.abs(pctNow)) > 0.1,
      strong = Math.abs(fxDiff) >= 0.75;
    if (flipped || strong)
      return tx('row.currency', {
        currency: tx('effect.' + dominantForeignCurrency()),
        percent: P1(fxDiff),
      });
  }
  return own();
}
function nextDate(d) {
  return new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10);
}
/* under the clock the company is enough: Alphabet, not Alphabet A */
const nameOf = (t) =>
  (
    OWNED.find((e) => e.t === t)?.n ||
    stocks.find((a) => a.t === t)?.n ||
    OWN.find((q) => matchesTheme(q, t))?.name ||
    t
  ).replace(/(?<=\S{3}) [A-C]$/, '');
/* the hour the exchange closes, on the board's day */
const closing = () => (LIVE && current.trade ? 3 + (current.t.close - current.t.start) / 36e5 : 22);
/* how far today's reports are, and what the price has done since the close */
const symOf = (t) => OWNED.find((e) => e.t === t)?.sym,
  cameOut = (t) => (LIVE && feed.latest()?.day === current.day && feed.latest().out?.[symOf(t)]) || null;
const reports = {
  status: (t) =>
    LIVE
      ? reportStatus({
          entry: ownEarning(t, current.day) || yahoo()[symOf(t)],
          out: cameOut(t),
          day: current.day,
          now: feed.clock(),
          open: current.t.open,
        })
      : null,
  since(t) {
    const out = cameOut(t),
      pct = out && sinceClose(t, closing(), hour());
    return out && sinceCloseMatters({ out, close: current.t.close, pct }) ? P1(pct) : '';
  },
};
/* the weekend: who reports in the week to come. The example has one to show */
function coming() {
  const n = comingReports(
    today(),
    LIVE
      ? (d) => earningsOn(d, yahoo())
      : (d) => (EXAMPLE && new Date(d).getUTCDay() === 3 ? OWNED.slice(1, 2).map((e) => e.t) : []),
  );
  return (
    n &&
    weekendRows(
      n.who.map(nameOf),
      n.day === nextDate(LIVE ? localTime(feed.clock()).date : today()) ? '' : date(n.day, 'weekday'),
      n.later,
    )
  );
}
let rowsNow = 0; /* rows under the clock */
function specialDay(dt) {
  const h = hour(),
    [low, high] = range(h),
    open = LIVE && current.trade ? 3 + (current.t.open - current.t.start) / 36e5 : 15.5,
    long = st.special === 'fog' || h >= open + 2,
    [al, ah] = long ? range(h, open) : [0, 9],
    fresh = !LIVE || !staleText();
  const record = LIVE
    ? fresh &&
      (night()
        ? isRecord(0, previousDay(current.day))
        : isRecord(pctNow + (ruleNow === 'record' ? 0.2 : 0), current.day))
    : chosen().some((k) => k === 'record' || k === 'cairn');
  const r =
    wk() && HT.christmas
      ? ['', tx('event.christmas')]
      : wk() || !fresh
        ? ['', '']
        : special.rule(
            {
              d: pctNow,
              low,
              record,
              calm: long && !todays.visitors.length && !HOLD.every((x) => x.without) ? ah - al : 9,
              now: ruleNow,
              night: night(),
              christmas: HT.christmas,
            },
            P1,
          );
  ruleNow = r[0];
  /* a theme wins over everything else. A guest may well be there together with a flag or a rainbow */
  if (tNow >= 0) r[0] = 'theme';
  else if (!r[0] && todays.visitors.length) r[0] = 'guest';
  if (!wk() && (todays.theme || todays.visitors.length))
    r[1] = rows(todays, {
      name: nameOf,
      pct: (t) => P1(pctOf(t)),
      special: ['theme', 'guest', 'christmas'].includes(r[0]) ? '' : r[1],
      yesterday: night() && stocks.some((a) => a.yesterday),
      ...reports,
    });
  if (wk() && !r[1]) r[1] = coming() || '';
  if (!wk() && fresh) {
    remembered.followDay({
      live: LIVE,
      path: day.port,
      k: Math.floor(tOf(h) * (N - 1)),
      base: worthAt(h) / (1 + pctNow / 100) /* what is owned now. Money from a sale does not make a milestone */,
      pct: pctNow,
      today: current.day,
      demo: chosen().includes('milestone'),
      moment: Math.floor(T),
    });
    r[1] = remembered.addMilestone(r[1]);
    if (!r[1]) r[1] = quietRow();
  }
  specialNow = r[0];
  const e = $('special');
  if (e && r[1])
    setLine(
      e,
      typeof r[1] === 'string' ? { firms: '', rows: [r[1]] } : r[1],
      !wk() && todays.theme
        ? todays.earnings.map((t) => ({ sym: OWNED.find((x) => x.t === t)?.sym || t, name: nameOf(t) }))
        : [],
    );
  e?.classList.toggle('shown', !!r[1]);
  const a = (k) => (specialNow === k ? 1 : 0);
  const nx = NX(),
    lin = r[1] && e ? e.childElementCount : 0;
  rowsNow = lin;
  const area = lin ? rowsArea(e) : { left: 1500, bottom: 225 };
  return {
    /* the text under the clock reaches this far down and this far out: the sky behind it is kept dark enough */ uTextArea:
      E('tk', [1 - area.bottom / 1080, lin ? 1 : 0, area.left / 1920], dt, 1.2),
    uSpecial: E(
      'sa',
      [a('rainbow'), a('fog'), a('waterspout'), HT.snow && (THEMES[tNow]?.vegetation ?? 1) > 0 ? 1 : 0],
      dt,
      0.9,
    ),
    uSpecialAt: [
      nx > 0.75 ? 0.6 : nx > 0.55 ? 0.925 : 0.8,
      nx > 0.75 ? 0.56 : nx > 0.55 ? 0.845 : nx > 0.3 ? 0.79 : 0.6,
    ],
    uChristmas: E('christmas', HT.christmas && !wk() && tNow < 0 ? 1 : 0, dt, 0.9)[0],
    rec: E('rec', a('record') && st.time === 'night' ? 1 : 0, dt, 1.2)[0],
    bird: E(
      'bird',
      (!r[0] || (r[0] === 'guest' && todays.shown.length < 2)) && st.time !== 'night' && pctNow >= 4.5 && !wk() ? 1 : 0,
      dt,
      1.2,
    )[0],
  };
}
/* how much of our own landscape there is: an earnings day is another place */
const own = () => 1 - soften(Math.max(0, ...THEME_ON));
let profVer = -1,
  profForest = NaN;
function render(dt) {
  themeStep(dt);
  remembered.update({
    live: LIVE,
    record: ruleNow === 'record',
    free: !snap && st.run && tour === null && !wk() && !night() && tNow < 0 && pctNow > -1.3 && settings.get().antics,
    T,
    bare: SEASON[0] > 0.5,
  });
  const w = wk() ? 1 : 0;
  cross = snap ? w : clamp(cross + ((w - cross > 0 ? dt : -dt) / 1.6) * (w === cross ? 0 : 1));
  if (Math.abs(cross - w) < 0.002) cross = w;
  const k = smooth(0, 1, cross),
    u = uniforms(dt),
    sa = specialDay(dt);
  u.uSpecial = sa.uSpecial;
  u.uSpecialAt = sa.uSpecialAt;
  u.uChristmas = sa.uChristmas;
  u.uTextArea = sa.uTextArea;
  u.uMeadow *= smooth(0.5, 1, u.uVegetation); /* no flowers where nothing can grow (Mars) */
  if (grow) {
    grow.t += dt;
    const x = clamp(grow.t / grow.d);
    week = (WEEKS - 1) * (grow.slow ? smooth(0, 1, x) * 0.35 + x * 0.65 : 1 - Math.pow(1 - x, 2.4));
    if (x >= 1) {
      week = WEEKS - 1;
      grow = null;
      d.settled?.(ctx());
    }
  }
  now += (tOf(hour()) - now) * (snap ? 1 : 1 - Math.exp(-dt * 2));
  /* the grove gives way at once to where the camp will be, he walks there himself */
  const at = clamp(tOf(hour()), 0.04, 0.955),
    camping = !wk() && night() && tNow < 0,
    camped = E('camp', camping ? 1 : 0, dt, 1)[0];
  if (camping) campX = remembered.campSpot(at * 1920);
  aside = E('aside', camping ? campX / 1920 - at : 0, dt)[0];
  if (bell > 0) {
    bell += dt / 6;
    if (bell > 1) bell = 0;
  }
  if (closeBreath > 0) {
    closeBreath += dt / 8;
    if (closeBreath > 1) closeBreath = 0;
  }
  E('wind', wk() ? 0.22 : 0.22 + 0.95 * u.uDown * u.uDown + 0.12 * u.uUp, dt);
  const horizon = HOR + ((d.weekendHorizon ?? HOR) - HOR) * k;
  if (gl) {
    gl.disable(gl.BLEND);
    if (k < 1) {
      const forest = u.uForest ?? 1;
      if (profVer !== dayVer || Math.abs(forest - profForest) > 1e-4) {
        sky.drawProfile({ uCut: PROFILE_CUT, uForest: forest });
        profVer = dayVer;
        profForest = forest;
      }
    }
    sky.drawSky({
      ...u,
      uH: horizon,
      uCumulusFade:
        (1 - smooth(0, 0.1, k)) /* the weekend's sky is this one, slightly displaced: a cloud would be seen twice */ *
        (1 -
          THEMES.reduce(
            (s, q, i) => (q.withoutClouds ? Math.max(s, smooth(0, 0.38, THEME_ON[i])) : s),
            0,
          )) /* the cloud plates are recalculated slowly, so they are faded out here before the theme's own landscape emerges */,
      atOnce: snap,
      sync: !st.run,
      tempo: fast || EVERY_FRAME ? 1 : 2,
      cumulus: clouds(u),
    });
    if (k > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      d.weekendDraw(ctx(), { ...u, uH: horizon }, 1, dt);
    }
    if (k < 1) {
      /* the coast is on top and is faded out as one surface, so you never see things through each other */
      gl[k > 0 ? 'enable' : 'disable'](gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      sky.drawCoast({
        ...u,
        uH: horizon,
        uNow: NX(),
        uDrop: k * 0.5,
        uBell: bell,
        uClose: closeBreath,
        uSunk: E('sunk', smooth(0.02, -0.7, pctNow), dt, 2),
        uStrata: d.strata ? 1 : 0,
        uCut: PROFILE_CUT,
        uFade: 1 - k,
        uMan: [MX(), ground(MX())],
        uWind: P.wind[0],
      });
      d.weekdayDraw?.(ctx(), u, 1 - k, { horizon, drop: k * 0.5, now });
      remembered.drawGrove(
        { ...u, uH: horizon },
        (x) => 1080 * (horizon + coast(x / 1920) - k * 0.5),
        (1 - k) * own(),
        {
          x: campX,
          on: camped,
        },
      );
    }
    gl.disable(gl.BLEND);
  }
  /* the man: on weekdays at right now, at the weekend out on the edge of today */
  {
    const we = k >= 0.5,
      nx = MX();
    man.draw({
      x: (we ? d.spot.x : nx) * 1920,
      y: (x) =>
        we ? 1080 * (1 - d.weekendGround(x / 1920, week)) : 1080 * (1 - horizon - underfoot(x / 1920) + k * 0.5),
      now: NX() * 1920,
      settled: Math.abs(tOf(hour()) - now) < 0.03 /* the land has stopped moving */,
      landY: (x) => 1080 * (1 - horizon - coast(clamp(x / 1920)) + k * 0.5),
      d: pctNow,
      t: st.time,
      we,
      T,
      dt,
      wind: P.wind?.[0] ?? 0.3,
      land: P.land,
      edge: we ? P.lnear || P.land : P.land.map((x, i) => mix(x, P.leaf[i] * 1.5, u.uMeadow)),
      bottom: we ? null : P.land.map((x, i) => mix(x, P.leaf[i] * 0.5, u.uMeadow)),
      hor: P.hor,
      top: P.top,
      glow: P.glow,
      glowLevel: P.g[0],
      sunX: (u.uSun?.[0] ?? nx) * 1920,
      light: P.g[0] * (we ? 0.5 : 1),
      fade: Math.abs(2 * k - 1),
      atOnce: snap,
      santa: HT.december,
      snow: HT.snow,
      snowCover: we ? 0 : (P.season?.[0] ?? SEASON[0]) * (1 - smooth(0.35, 0.8, P.up?.[0] ?? 0)),
      summer: SEASON[2],
      christmas: HT.christmas,
      growing: !!grow,
      special: specialNow,
      fast,
      ...extra(we, k, dt),
    });
  }
  special.draw(Math.max(sa.rec, sa.bird) * (1 - k), T, { night: sa.rec > sa.bird, colour: P.land });
}
/* the man's outfit, acts and everything else that moves about in the picture */
let manF = 1,
  outfitNr = -1,
  seqFade = 1;
function extra(we, k, dt) {
  const nx = MX() * 1920,
    land = P.land,
    nr = we ? -1 : THEME_ON.findIndex((x) => x > 0.5);
  if (snap) {
    outfitNr = nr;
    manF = 1;
  } else {
    const goal = outfitNr === nr ? 1 : 0;
    manF = clamp(manF + clamp(goal - manF, -dt * 3, dt * 3));
    if (manF < 0.01 && outfitNr !== nr) outfitNr = nr;
  }
  const te = THEMES[outfitNr],
    s = {
      x: nx,
      d: pctNow,
      t: st.time,
      night: st.time === 'night',
      dry: pctNow > -1.3,
      T,
      wind: P.wind?.[0] ?? 0.3,
      groundY,
      layerY,
      horY: 1080 * (1 - HOR),
      theme: te && !te.general ? te.id : '',
      special: specialNow,
      visitor: THEMES.filter((_, i) => VISITOR_ON[i] > 0.02)
        .map((t) => t.id)
        .join(),
      christmas: HT.christmas || HT.december,
      december: HT.december,
      snow: HT.snow,
      B: 1920,
    };
  const wet = smooth(0.27, 0.5, P.dn?.[0] ?? 0) * (1 - (P.sa?.[3] ?? (HT.snow ? 1 : 0)));
  const K = man.palette(
    { hor: P.hor, top: P.top, land, glow: P.glow, wind: s.wind, santa: HT.december, summer: SEASON[2], wet },
    0,
  );
  world.start({
    T,
    fast,
    groundY,
    K,
    wind: s.wind,
    glow: P.glow,
    strength: clamp(P.g[0] * 0.75, 0.05, 1) * mix(0.22, 1, smooth(0.05, 0.55, P.g[0])),
    atOnce: snap,
    fade: (1 - k) * (k < 0.5 ? 1 : 0),
    lightKey:
      [...land, ...P.hor, ...P.glow, ...P.top].map((x) => Math.round(x * 40)).join('') + '|' + Math.round(wet * 10),
  });
  let act = null;
  remembered.measure(groundY);
  if (!we && !wk()) {
    if (snap) act = sequence.still(s, world.thing);
    else if (
      st.run &&
      (tour === null || sequence.active()) &&
      outfitNr === nr &&
      (settings.get().antics || sequence.active())
    )
      act = sequence.step(dt, s, world.thing, te?.sequences || [], remembered.notNow(nx));
    remembered.drawStones(world.thing, {
      landY: groundY,
      alpha: own(),
      snow: SEASON[0] * (1 - smooth(0.35, 0.8, P.up[0])),
      fog: P.sa?.[1] || 0,
    });
    THEMES.forEach((q, i) => {
      const a = soften(THEME_ON[i]),
        g = soften(VISITOR_ON[i]);
      if (a + g > 0.004)
        q.draw?.({ ...s, a, g, pct: pctOfTheme(q), dt, K, V: man.V, thing: world.thing, act, atOnce: snap });
    });
  }
  world.end(); /* if an act begins or ends abruptly, he cross-fades instead of jumping */
  return {
    act,
    outfit: te?.outfit || null,
    choose: te?.choose || null,
    grass: te?.vegetation === 0 ? 0 : 1,
    fade: Math.abs(2 * k - 1) * manF,
  };
}
/* ---- controls ---- */
/* a button switches the board to test numbers. After ten minutes without a press it is back at right now */
let back = 0,
  weekendPreview = false,
  weekendPreviewTimer = 0;
function clearWeekendPreview() {
  clearTimeout(weekendPreviewTimer);
  weekendPreviewTimer = 0;
  weekendPreview = false;
}
function showWeekendPreview(minutes = 5) {
  const mins = typeof minutes === 'number' && Number.isFinite(minutes) ? minutes : 5;
  clearTimeout(weekendPreviewTimer);
  weekendPreviewTimer = 0;
  if (mins <= 0) {
    if (!weekendPreview) return;
    weekendPreview = false;
    if (LIVE) follow();
    return;
  }
  if (!LIVE || !current.trade || !NH) return;
  const ms = Math.max(1000, Math.min(60, mins) * 60e3);
  weekendPreview = true;
  weekendPreviewTimer = setTimeout(() => {
    clearWeekendPreview();
    if (LIVE) follow();
  }, ms);
  if (st.view !== 'weekend') {
    follow();
    if (st.run) grow = { t: -0.5, d: 8, slow: true };
  } else if (st.run && !grow) {
    grow = { t: 0, d: 12, slow: true };
    paint();
  }
}
const canLive = () => !!feed.latest() || (SERVER && !EXAMPLE);
function go(o) {
  clearWeekendPreview();
  if (LIVE) {
    LIVE = false;
    if (!('time' in o)) o = { time: 'day', ...o };
    if (!('view' in o) && wk()) o = { view: 'weekday', ...o };
    if (!('special' in o)) o = { special: '', ...o };
    DATE ??= null;
  }
  endTour();
  played = null;
  clearTimeout(back);
  if (canLive()) back = setTimeout(live, 6e5);
  const was = { ...st };
  Object.assign(st, o);
  seasonNow();
  if (
    (o.time && o.time !== was.time) ||
    (o.view && o.view !== was.view) ||
    ('special' in o && o.special !== was.special)
  ) {
    sequence.stop();
    closeBreath = 0;
  }
  findT = -9;
  if (o.time && o.time !== was.time && was.time === 'morning' && o.time === 'day' && st.view === 'weekday' && st.run)
    bell = 0.001;
  if (o.time || o.view || 'result' in o || 'special' in o || 'season' in o) {
    invalidateCurve();
    setCurve();
    upDay();
  }
  if (st.view === 'weekend' && was.view !== 'weekend' && st.run) grow = { t: -0.5, d: 5, slow: false };
  if (st.view === 'weekday') {
    grow = null;
    week = WEEKS - 1;
  }
  if (!st.run && wk()) {
    grow = null;
    week = WEEKS - 1;
  }
  if (was.view === st.view && was.time === st.time) {
    /* only the result has changed: the numbers roll, nothing else moves */ for (const o of odos) o.set();
    signs();
    press();
  } else paint(was.view !== st.view ? 700 : 0);
  if (!st.run) one();
}
/* right now: clock, prices, season and special days are the real ones */
function live() {
  if (!canLive()) return;
  clearWeekendPreview();
  clearTimeout(back);
  endTour();
  played = null;
  LIVE = true;
  st.special = '';
  st.season = '';
  follow(true);
  wall.update();
}
function writeClock() {
  const c = clockText();
  for (const [i, k] of [
    ['clockT', 'time'],
    ['clockN', 'name'],
    ['clockX', 'next'],
  ]) {
    const e = $(i);
    if (e && e.textContent !== c[k]) e.textContent = c[k];
  }
  syncStaleOpacity();
}
/* follows the clock and the latest prices. When it becomes a new trading day, the whole board is fetched again, so the history is new too */
let firstDay = '',
  lastClock = 0,
  newPrices = false,
  lastSnap = undefined,
  lastCurveDay = '',
  lastCurveK = -1,
  lastCurveTrade = null,
  lastUpK = -1,
  lastDrift = '';
const invalidateCurve = () => {
  lastSnap = undefined;
  lastCurveTrade = null;
  lastUpK = -1;
};
/* prices the page did not have when it was drawn: the first ones for a stock, or fresher closes. In the weekend and while waiting the page starts over with them */
if (SERVER) {
  hear('prices', () => (newPrices = true));
  hear('weekend', (m) => {
    try {
      const data = JSON.parse(m.data);
      showWeekendPreview(data?.minutes);
    } catch {
      showWeekendPreview(5);
    }
  });
  hear('dim', (m) => {
    try {
      dim.setDimTonight(JSON.parse(m.data));
    } catch {}
  });
  hear('idea', () => sequence.invite());
}
function follow(everything = false) {
  if (!LIVE) return;
  current = status(feed.clock());
  firstDay ||= current.day;
  if (current.day !== firstDay) return void wall.restart();
  if (newPrices && (WAITING || !current.trade) && !document.body.classList.contains('settings-open'))
    wall.restart(true);
  if (document.hidden && !everything) return;
  const v = current.trade && NH && !weekendPreview ? 'weekday' : 'weekend',
    vs = st.view !== v,
    ts = st.time !== current.sky;
  if (ts && st.time === 'morning' && current.sky === 'day' && !everything && st.run) bell = 0.001;
  if (ts && st.time === 'day' && current.sky === 'evening' && !everything && st.run && v === 'weekday')
    closeBreath = 0.001;
  if (vs || ts) sequence.stop();
  st.view = v;
  st.time = current.sky;
  seasonNow();
  const snapNow = feed.latest(),
    h = hour(),
    kFloor = Math.min(N - 1, Math.max(0, Math.floor(tOf(h) * (N - 1)))),
    kRound = Math.round(tOf(h) * (N - 1)),
    curveChanged =
      everything ||
      snapNow !== lastSnap ||
      (snapNow?.fetched ?? 0) !== (lastSnap?.fetched ?? 0) ||
      current.day !== lastCurveDay ||
      current.trade !== lastCurveTrade ||
      (current.trade && kFloor !== lastCurveK);
  if (curveChanged) {
    setCurve();
    lastSnap = snapNow;
    lastCurveDay = current.day;
    lastCurveK = kFloor;
    lastCurveTrade = current.trade;
  }
  if (curveChanged || kRound !== lastUpK) {
    upDay();
    lastUpK = kRound;
  }
  if (vs && st.run) grow = wk() && !(everything && wall.quiet) ? { t: -0.5, d: 5, slow: false } : null;
  const clock = feed.clock(),
    again = lastClock && wk() && NH && st.run && !grow && !vs && replayDue(lastClock, clock);
  lastClock = clock;
  if (again) grow = { t: 0, d: 16, slow: true };
  if (!grow) week = WEEKS - 1;
  if (vs || everything || again) paint(vs ? 700 : 0);
  else {
    writeClock();
    if (curveChanged || ts) {
      for (const o of odos) o.set();
      signs();
    }
  }
  if (everything) press();
  if (!st.run) one();
  const [x, y] = wall.drift(feed.clock()),
    tr = `translate(${x}px,${y}px)`;
  if (tr !== lastDrift) {
    lastDrift = tr;
    ui.style.transform = sv.style.transform = tr;
  }
}
setInterval(() => follow(), 1000);
feed.listen(() => {
  if (LIVE) follow();
}); /* new prices show only in the numbers and in the shape of the land. No light may flash, it looks like thunder */
function one() {
  snap = true;
  render(1);
  snap = false;
  for (const o of odos) o.set(true);
  d.frame?.(ctx());
}
function mk(id, o, k) {
  for (const [v, name] of Array.isArray(o) ? o : Object.entries(o)) {
    const b = document.createElement('button');
    b.dataset.v = v;
    b.textContent = name;
    b.onclick = () => {
      go({
        [k]: k === 'season' && st.season === v ? '' : v,
        ...((k === 'result' && FORM[st.special]) ||
        (k === 'season' && (st.special === 'december' || st.special === 'christmas'))
          ? { special: '' }
          : {}),
        ...(k === 'season' && LIVE ? { result: 0.7 } : {}),
      });
    };
    $(id).append(b);
  }
}
translatePage();
const named = (keys, group) => keys.map((k) => [k, tx(group + '.' + k)]);
mk('bV', { weekday: tx('demo.weekday'), weekend: tx('demo.weekend') }, 'view');
mk('bT', named(Object.keys(TIMES), 'demo'), 'time');
mk('bA', named(Object.keys(SAMPLE_DATES), 'season'), 'season');
/* the demo can be seen in both languages. With a server the language is chosen in the settings, for every screen at once */
if (!SERVER) {
  $('bL').parentNode.hidden = false;
  for (const l in LANGUAGES) {
    const b = document.createElement('button');
    b.textContent = LANGUAGES[l];
    b.lang = l;
    b.setAttribute('aria-pressed', l === lang());
    b.onclick = async () => {
      if (l === lang()) return;
      try {
        await settings.save({ language: l });
        wall.restart();
      } catch {
        /* no storage in this browser: the address remembers it */ const u = new URL(location.href);
        u.searchParams.set('lang', l);
        location.replace(u);
      }
    };
    $('bL').append(b);
  }
  /* static demo: try your own tickers via URL & test broker CSV/XLSX files 100% locally in the browser */
  $('tryRow').hidden = false;
  $('brokerRow').hidden = false;
  const currentTickers = new URLSearchParams(location.search).get('tickers') || '';
  $('tickersIn').value = currentTickers;
  const buildTickerUrl = (raw) => {
    const u = new URL(location.href),
      trimmed = raw.trim();
    if (!trimmed) {
      u.searchParams.delete('tickers');
      return u;
    }
    const items = parseTickersText(trimmed);
    if (!items) return null;
    u.searchParams.set('tickers', formatTickerParam(items));
    return u;
  };
  const applyTickers = () => {
    const u = buildTickerUrl($('tickersIn').value);
    if (!u) {
      $('tickersOut').textContent = tx('demo.tickers.invalid');
      return;
    }
    location.assign(u);
  };
  $('tickersGo').onclick = applyTickers;
  $('tickersIn').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyTickers();
    }
  });
  $('tickersCopy').onclick = async () => {
    const raw = $('tickersIn').value.trim() || currentTickers,
      u = raw ? buildTickerUrl(raw) : new URL(location.href);
    if (!u) {
      $('tickersOut').textContent = tx('demo.tickers.invalid');
      return;
    }
    try {
      await navigator.clipboard?.writeText(u.href);
    } catch {}
    $('tickersOut').textContent = tx('demo.tickers.copied');
  };
  $('brokerPick').onclick = () => $('brokerFile').click();
  $('brokerFile').onchange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await testBrokerFileOffline(file);
    $('brokerOut').textContent =
      res.status === 'recognized'
        ? tx('demo.broker.ok', { broker: res.broker, rows: res.rows, trades: res.trades })
        : res.status === 'needs-mapping'
          ? tx('demo.broker.map', { rows: res.rows })
          : tx('demo.broker.unknown');
  };
}
$('live').onclick = live;
$('res').oninput = (e) => {
  go({ result: +e.target.value, special: FORM[st.special] ? '' : st.special });
};
/* special days: each choice sets the result that triggers the element */
const DAY = { record: 2.4, milestone: 1.2, rainbow: 0.8, fog: 0.02, waterspout: -7.5, december: -2.2, christmas: 0.7 };
for (const k in DAY) {
  const b = document.createElement('button');
  b.dataset.v = k;
  b.textContent = k === 'waterspout' ? P1(DAY[k]) : tx('demo.' + k);
  b.onclick = () => {
    st.special === k && !LIVE
      ? go({ special: '' })
      : go({
          view: 'weekday',
          special: k,
          season: k === 'december' || k === 'christmas' ? '' : st.season,
          result: DAY[k],
          ...(k === 'rainbow' && st.time === 'night' ? { time: 'day' } : {}),
        });
  };
  $('bS').append(b);
}
/* the landscape as it will look after a while */
for (const [k, years] of [
  ['month', 1 / 12],
  ['year', 1],
  ['years', 6],
]) {
  const b = document.createElement('button');
  b.textContent = tx('demo.' + k);
  b.onclick = () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    for (const e of $('bW').children) e.setAttribute('aria-pressed', on && e === b);
    remembered.show({ years: on ? years : null });
    go({ view: 'weekday' });
  };
  b.setAttribute('aria-pressed', false);
  $('bW').append(b);
}
/* Earnings and good days: only for the stocks you own. You can switch several on at once and see how they share the day.
   The result of the guest day: the stock weighs what it takes up, and the rest have an ordinary day */
const MINE = EXAMPLE ? THEMES.filter((q) => !q.general) : THEMES.filter((q) => OWNED.some((e) => matchesTheme(q, e.t)));
const resultOf = (l) => {
  let d = 0,
    w = 0;
  for (const k of l) {
    const i = room(k.slice(6));
    if (!VISIT_RESULTS[k] || i < 0) continue;
    d += VISIT_RESULTS[k] * SHARE[i];
    w += SHARE[i];
  }
  return w ? Math.min(6.5, Math.round((d + 0.7 * (1 - w)) * 10) / 10) : l.length ? 1.2 : st.result;
};
const toggle = (k) => {
  const l = LIVE
      ? []
      : chosen().filter((x) => x !== k && (MINE.some((q) => x === q.id || x === 'visit-' + q.id) || DEMO(x))),
    to = LIVE || !chosen().includes(k);
  if (to) l.push(k);
  const bare = k.replace(/^visit-/, ''),
    L = l.filter((x) => x === k || x.replace(/^visit-/, '') !== bare);
  go({ view: 'weekday', special: L.join(), result: resultOf(L) });
};
for (const q of MINE)
  for (const [id, s, name] of [
    ['bR', q.id, q.name],
    ...(VISIT_RESULTS['visit-' + q.id] && (EXAMPLE || room(q.id) >= 0)
      ? [['bG', 'visit-' + q.id, q.name + ' ' + P1(VISIT_RESULTS['visit-' + q.id])]]
      : []),
  ]) {
    const b = document.createElement('button');
    b.dataset.v = s;
    b.textContent = name;
    b.onclick = () => toggle(s);
    $(id).append(b);
  }
for (const id of ['bR', 'bG']) $(id).parentNode.hidden = !$(id).children.length;
/* the general day, one button per kind of company. The shaders get their general part the first time it is asked for */
for (const [id, prefix] of [
  ['bGR', ''],
  ['bGG', 'visit-'],
])
  for (const k of general.KINDS) {
    const b = document.createElement('button');
    b.dataset.v = prefix + 'sector-' + k;
    b.textContent = tx('sector.' + k);
    b.onclick = () => {
      if (withGeneral()) {
        while (THEME_ON.length < THEMES.length) {
          THEME_ON.push(0);
          VISITOR_ON.push(0);
        }
        if (gl) sky.build();
      }
      toggle(b.dataset.v);
    };
    $(id).append(b);
  }
const ANTICS = MINE.flatMap((t) =>
  (t.sequences || []).map((q) => ({ demo: { special: t.id, result: 1.2, time: 'day' }, ...q })),
);
ANTICS.push(...remembered.ANTICS);
sequence.register(ANTICS);
for (const q of [...sequence.SEQUENCES, ...ANTICS]) {
  const b = document.createElement('button');
  b.dataset.v = q.id;
  b.textContent = tx('antic.' + q.id);
  b.onclick = () => {
    if (!st.run) $('pause').click();
    const o = { view: 'weekday', ...(q.demo || {}) };
    if (!('special' in o)) o.special = '';
    if (
      !('result' in o) &&
      !q.can({
        d: st.result,
        t: st.time,
        night: st.time === 'night',
        dry: st.result > -1.3,
        theme: '',
        special: '',
        christmas: false,
        x: 960,
        wind: 0.3,
        B: 1920,
      })
    )
      Object.assign(o, { result: 0.7, time: st.time === 'night' ? 'day' : st.time });
    go(o);
    sequence.play(q.id);
  };
  $('bP').append(b);
}
/* the demo plays an ordinary day as clips, each from another hour. The picture is dark for a moment between two of them */
const DARK = 0.45;
function endTour() {
  tour = null;
  $('frame').classList.remove('cut');
}
/* the board as it is in a clip, at once */
function clip(n) {
  const c = play.CLIPS[n];
  sequence.stop();
  played = c.h;
  st.time = play.partOf(c.h);
  st.result = Math.round(play.typicalDay(c.h) * 10) / 10;
  invalidateCurve();
  setCurve();
  upDay();
  paint();
  if (c.antic) sequence.play(c.antic, c.from);
  /* drawn twice: the clouds make room for the text under the clock, and that is only known after the first time */
  one();
  snap = true;
}
function playDay() {
  if (!st.run) $('pause').click();
  if (tour) {
    endTour();
    return press();
  }
  go({ view: 'weekday', special: '' });
  tour = { clip: 0, t: 0 };
  clip(0);
}
$('playDay').onclick = playDay;
function step(dt) {
  tour.t += dt;
  const { s } = play.CLIPS[tour.clip];
  /* the last one goes on: he dances for as long as he likes */
  if (tour.clip === play.CLIPS.length - 1) {
    if (tour.t < s) return;
    endTour();
    return press();
  }
  $('frame').classList.toggle('cut', tour.t > s - DARK);
  if (tour.t < s) return;
  tour = { clip: tour.clip + 1, t: 0 };
  $('frame').classList.remove('cut');
  clip(tour.clip);
}
/* the two ends of the scale */
for (const [b, x] of ENDS) {
  $(b).textContent = percent(x, 0);
  $(b).onclick = () => {
    sequence.stop();
    go({ view: 'weekday', special: '', result: x, ...(night() ? { time: 'day' } : {}) });
  };
}
$('grow').onclick = () => {
  if (!st.run) $('pause').click();
  if (!wk()) go({ view: 'weekend' });
  grow = { t: 0, d: 16, slow: true };
  paint();
};
$('pause').onclick = (e) => {
  st.run = !st.run;
  if (!st.run && grow) {
    grow = null;
    week = WEEKS - 1;
    one();
  }
  $('pause').setAttribute('aria-pressed', !st.run);
  stage.classList.toggle('still', !st.run);
};
$('pause').setAttribute('aria-pressed', !st.run);
$('guest').onclick = () =>
  setGuest(!isGuest()).catch(() => {
    /* the server is away; the button stays as it was */
  });
onGuest(() => {
  paint();
  if (!st.run) one();
});
$('full').onclick = wall.full;
$('frame').addEventListener('click', wall.leave);
/* TV mode: calm QR setup/settings corner card, loaded lazily and hidden on normal boards */
let tvCard = null,
  tvWant = false,
  tvHide = 0,
  tvLan = undefined,
  tvLanReq = null;
const tvConfigUrl = () =>
  tvLan ? `${tvLan.replace(/\/+$/, '')}/config` : new URL(SERVER ? 'config' : 'config.html', location.href).href;
function renderTvCard() {
  if (!tvCard) {
    tvCard = document.createElement('aside');
    tvCard.id = 'tvCard';
    tvCard.setAttribute('role', 'status');
    tvCard.setAttribute('aria-live', 'polite');
    for (const cls of ['tv-title', 'tv-qr', 'tv-url', 'tv-hint']) {
      const el = document.createElement('div');
      el.className = cls;
      tvCard.append(el);
    }
    stage.append(tvCard);
  }
  const url = tvConfigUrl(),
    [titleEl, qrEl, urlEl, hintEl] = tvCard.children;
  titleEl.textContent = tx('tv.phone');
  urlEl.textContent = url.replace(/^https?:\/\//, '');
  hintEl.textContent = tx('tv.keys');
  try {
    qrEl.innerHTML = qrSvg(url, { size: 152 });
    qrEl.hidden = false;
  } catch {
    qrEl.innerHTML = '';
    qrEl.hidden = true;
  }
}
function loadTvLan() {
  if (!SERVER || tvLan !== undefined || tvLanReq) return;
  tvLanReq = fetch('api/health', { cache: 'no-store', signal: AbortSignal.timeout(4000) })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!d) return;
      tvLan = typeof d.lanUrl === 'string' && /^https?:\/\//.test(d.lanUrl) ? d.lanUrl : null;
      if (tvCard) renderTvCard();
    })
    .catch(() => {})
    .finally(() => {
      tvLanReq = null;
    });
}
const tvCardOpen = () => tvWant;
function hideTvCard() {
  tvWant = false;
  clearTimeout(tvHide);
  tvHide = 0;
  tvCard?.classList.remove('shown');
}
function showTvCard(ms = 15e3) {
  tvWant = true;
  renderTvCard();
  loadTvLan();
  requestAnimationFrame(() => {
    if (tvWant) tvCard?.classList.add('shown');
  });
  clearTimeout(tvHide);
  tvHide = setTimeout(hideTvCard, ms);
}
const toggleTvCard = () => (tvCardOpen() ? hideTvCard() : showTvCard());
/* the settings are a layer on top of the board and are only fetched when they are opened */
const openSettings = () => {
  hideTvCard();
  return import('./settings-page.js').then((m) =>
    m.openSettings((events) => {
      if (events || window.newPortfolio) wall.restart();
      else scaler?.reset();
    }),
  );
};
$('settings').onclick = openSettings;
addEventListener('keydown', (e) => {
  if (document.body.classList.contains('settings-open')) return;
  const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '');
  if (wall.TV && !e.metaKey && !e.ctrlKey && !e.altKey && !inField) {
    const k = e.key;
    if (k === 'Enter' || k === 'f' || k === 'F') {
      e.preventDefault();
      return wall.toggleFull();
    }
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'g' || k === 'G') {
      e.preventDefault();
      setGuest(!isGuest()).catch((err) => {
        if (err?.status === 401 || err?.reason === 'locked') showTvCard();
      });
      return;
    }
    if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'Info' || k === 'ContextMenu' || k === 'i' || k === 'I') {
      e.preventDefault();
      return toggleTvCard();
    }
    if (k === 'Escape' || k === 'Backspace') {
      if (tvCardOpen()) {
        e.preventDefault();
        hideTvCard();
      }
      return;
    }
  }
  if ((e.key === 'i' || e.key === 'I' || e.key === ',') && !e.metaKey && !e.ctrlKey && !e.altKey && !inField) {
    e.preventDefault();
    return openSettings();
  }
  if ((e.key === 'f' || e.key === 'F') && !e.metaKey && !e.ctrlKey && !e.altKey && !inField) {
    e.preventDefault();
    return wall.toggleFull();
  }
  if ((e.key === 'g' || e.key === 'G') && !e.metaKey && !e.ctrlKey && !e.altKey && !inField) {
    e.preventDefault();
    return setGuest(!isGuest()).catch(() => {});
  }
  if (e.key === 'Escape') {
    wall.leave();
  }
});
/* the demo shows a few choices. The rest wait behind one button, a group at a time */
$('more').onclick = () => {
  const open = $('extra').hidden;
  $('extra').hidden = !open;
  $('more').setAttribute('aria-expanded', open);
  if (open && !$('tabs').querySelector('[aria-expanded=true]')) $('tabs').firstElementChild.click();
};
for (const b of $('tabs').children) {
  const panel = $(b.getAttribute('aria-controls'));
  b.onclick = () => {
    for (const e of $('tabs').children) {
      const on = e === b;
      e.setAttribute('aria-expanded', on);
      $(e.getAttribute('aria-controls')).hidden = !on;
    }
  };
  panel.hidden = true;
}
$('settings').hidden = !SERVER;
if (SERVER) document.querySelector('main')?.setAttribute('hidden', '');
function fit() {
  const f = document.fullscreenElement || document.body.classList.contains('fill'),
    w = f ? innerWidth : document.documentElement.clientWidth,
    h = f ? innerHeight : Math.max(200, innerHeight - (innerWidth > 900 ? 130 : 0)),
    s = Math.min(w / 1920, h / 1080);
  $('frame').style.width = 1920 * s + 'px';
  $('frame').style.height = 1080 * s + 'px';
  stage.style.transform = `scale(${s})`;
}
fit();
wall.setup({ live: () => LIVE, real: () => SERVER && !EXAMPLE, fit, canvas });
/* prices that tick */
function tick() {
  if (LIVE || !st.run || wk() || document.hidden) return;
  const f = { night: 0.02, morning: 0.035, day: 0.06, evening: 0.035 }[st.time];
  for (let n = (1 + Math.random() * 2) | 0; n--;) {
    const i = (Math.random() * NH) | 0;
    day.jit[i] = day.jit[i] * 0.8 + (Math.random() - 0.5) * 2 * f;
  }
  upDay();
  for (const o of odos) o.set();
  signs();
}
(function beat() {
  tick();
  setTimeout(beat, { night: 3400, morning: 2400, day: 1700, evening: 2400 }[st.time]);
})();
/* address for still images and modes: ?view=weekend&time=evening&result=-5&week=120&clock=40&shot · ?bench · ?screen · ?tv · ?res=720 */
const q = new URLSearchParams(location.search),
  BENCH = q.has('bench'),
  RES_CAP = wall.RES_SCALE,
  ADAPTIVE = (q.has('screen') || wall.TV) && !BENCH && !q.has('shot'),
  scaleSteps = RES_CAP ? [RES_CAP, ...wall.SCALE_STEPS.filter((s) => s < RES_CAP - 0.01)] : wall.SCALE_STEPS,
  scaler = BENCH || ADAPTIVE ? wall.createScaler({ steps: scaleSteps }) : null;
let renderScale = 1,
  benchHud = null,
  benchFrames = 0;
function applyRenderScale(scale) {
  if (!canvas || scale === renderScale) return;
  renderScale = scale;
  const w = Math.round(1920 * scale),
    h = Math.round(1080 * scale);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    if (gl) gl.viewport(0, 0, gl.drawingBufferWidth || w, gl.drawingBufferHeight || h);
  }
}
if (RES_CAP) applyRenderScale(RES_CAP);
if (BENCH) {
  benchHud = document.createElement('div');
  benchHud.id = 'bench';
  benchHud.setAttribute('aria-hidden', 'true');
  benchHud.style.cssText =
    'position:absolute;right:10px;bottom:8px;z-index:20;pointer-events:none;font:500 13px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;padding:4px 8px;border-radius:4px;background:rgba(0,0,0,.58);color:#e8efe8;white-space:pre';
  $('frame').append(benchHud);
  window.__folioscapeBench = {
    frames: 0,
    p50: 0,
    p95: 0,
    avg: 0,
    fps: 0,
    scale: renderScale,
    width: canvas?.width || 1920,
    height: canvas?.height || 1080,
  };
}
/* the landscape is drawn every other frame, the numbers in all of them. When something changes quickly, both are drawn every time. ?hz=60 turns it off */
let saved = 0,
  even = 0;
let last = 0,
  lastSet = 0;
/* switched off from Home Assistant or the phone: nothing is drawn until it is switched on again */
let asleep = false;
function frame(t) {
  if (document.hidden || asleep) {
    raf = 0;
    return;
  }
  raf = requestAnimationFrame(frame);
  const rawMs = last ? t - last : 0,
    dt = last ? clamp(rawMs / 1000, 0, 0.05) : 1 / 60;
  last = t;
  if (!st.run || document.body.classList.contains('settings-open')) return;
  if (scaler && rawMs > 0) {
    benchFrames++;
    const res = scaler.push(rawMs, t, ADAPTIVE);
    /* a new size empties the canvas, so the landscape is drawn in this very frame */
    if (res.scaleChanged) {
      applyRenderScale(RES_CAP ? Math.min(res.scale, RES_CAP) : res.scale);
      even = 0;
    }
    if (BENCH && res.evaluated) {
      const s = res.stats;
      window.__folioscapeBench = {
        frames: benchFrames,
        p50: s.p50,
        p95: s.p95,
        avg: s.avg,
        fps: s.fps,
        scale: renderScale,
        width: canvas?.width || 1920,
        height: canvas?.height || 1080,
      };
      benchHud.textContent = `p50 ${s.p50.toFixed(1)}ms · p95 ${s.p95.toFixed(1)}ms · ${s.fps.toFixed(1)}fps · ${canvas?.width || 1920}x${canvas?.height || 1080}`;
    }
  }
  T += dt;
  const grew = !!grow;
  if (tour !== null) step(dt);
  saved += dt;
  fast = !!grow || snap || Math.abs(cross - (wk() ? 1 : 0)) > 0.001;
  if (EVERY_FRAME || fast || (even ^= 1)) {
    render(saved);
    saved = 0;
  }
  if (snap) snap = false;
  /* and once more when it has grown to the end, with the exact numbers */
  if (grow ? T - lastSet > 0.2 : grew) {
    lastSet = T;
    for (const o of odos) o.set();
    signs();
    press();
  }
  for (const o of odos) o.step(dt, !!grow);
  d.frame?.(ctx());
}
function startLoop() {
  if (raf || document.hidden || asleep) return;
  last = 0;
  saved = 0;
  scaler?.reset();
  raf = requestAnimationFrame(frame);
}
function stopLoop() {
  if (!raf) return;
  cancelAnimationFrame(raf);
  raf = 0;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLoop();
  else resume();
});
function resume() {
  for (const o of odos) if (o.settling?.()) o.set(true);
  if (LIVE) follow();
  startLoop();
}
if (SERVER && !q.has('shot'))
  power.setup({
    onSleep() {
      asleep = true;
      stopLoop();
      wall.rest(true);
    },
    onWake() {
      if (!asleep) return;
      asleep = false;
      wall.rest(false);
      resume();
    },
  });
if (gl) {
  sky.init();
  d.init?.(ctx());
}
man.init(stage, sv);
special.init(stage, sv);
world.init(stage, sv);
if (q.get('view') === 'weekend') st.view = 'weekend';
if (TIMES[q.get('time')]) st.time = q.get('time');
if (q.has('result')) st.result = +q.get('result');
if (q.has('clock')) T = +q.get('clock');
if (q.has('special')) st.special = q.get('special');
const plain = !['view', 'time', 'result', 'special', 'season', 'shot', 'sequence', 'week', 'clock'].some((k) =>
  q.has(k),
);
if (SAMPLE_DATES[q.get('season')]) st.season = q.get('season');
else if (!SERVER && plain) st.season = 'summer';
if (q.has('week')) week = +q.get('week');
remembered.readAddress(q);
if (q.has('shot')) {
  st.run = false;
  stage.classList.add('still');
  document.body.classList.add('fill');
  fit();
}
if (SERVER) prepare();
if (q.has('sequence')) sequence.play(q.get('sequence'), +q.get('start') || 0);
seasonNow();
/* if there is a server with real prices, the board starts at right now. An address with choices in it starts in the demo */
const syncFeedExtras = () => {
  const dt = feed.dimTonight?.() ?? feed.latest()?.dimTonight;
  if (dt) dim.setDimTonight(dt);
  const pc = feed.pastCurves?.() ?? feed.latest()?.pastCurves;
  if (pc?.length) applyPastCurves(pc);
};
if (
  !['view', 'time', 'result', 'special', 'season', 'shot', 'sequence', 'example'].some((k) => q.has(k)) &&
  (await feed.start())
) {
  syncFeedExtras();
  if (canLive()) live();
  else {
    const f = () => {
      if (!LIVE && canLive()) {
        live();
      }
    };
    feed.listen(f);
  }
}
const haveLive = () => {
  $('live').hidden = !canLive();
};
haveLive();
feed.listen(() => {
  haveLive();
  syncFeedExtras();
});
now = tOf(hour());
setCurve();
upDay();
paint();
document.fonts?.ready.then(() => paint());
{
  /* the font may come late, and the board does not wait for it */ let t;
  document.fonts?.addEventListener('loadingdone', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      paint();
      if (!st.run) one();
    }, 150);
  });
}
if (!st.run) {
  one();
  document.fonts?.ready.then(one);
}
/* the demo on the web begins by itself with an ordinary day */
if (!SERVER && plain && st.run) playDay();
if (wall.TV && SERVER && EXAMPLE && !q.has('shot')) showTvCard(20e3);
startLoop();
// for testing: demo.go({view:'weekend',time:'evening'}), demo.go({result:-5}), demo.skip() jumps to the end of the growth
window.demo = {
  go,
  live,
  st,
  todays: () => todays,
  isLive: () => LIVE,
  now: () => current,
  sequence,
  clip,
  themes: { on: THEME_ON, visiting: VISITOR_ON },
  skip() {
    grow = null;
    week = WEEKS - 1;
    snap = true;
    for (const o of odos) o.set(true);
  },
  week(w) {
    grow = null;
    week = w;
    for (const o of odos) o.set(true);
  },
  draw() {
    render(1 / 60);
    gl?.finish();
  },
};
