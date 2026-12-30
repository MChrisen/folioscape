// The numbers behind the board: the saved portfolio, calculated from the brokers' files, or a made-up example until there is one.
// The curve of the day comes from the server (setRealDay). Without a server, and when trying the buttons, it is simulated (setDay).
import { EXAMPLE_PRICES } from './example-prices.js';
import { rng, clamp } from './gl.js';
import { Market, fridayOf, weekNr, divOn } from './portfolio/prices.js';
import { apart, decimals, identities } from './names.js';
import { reportsOn } from './reports.js';
import { weekResult } from './week.js';
import { calculate, overTime, collect as collectFiles } from './portfolio/engine.js';
import { identify, manualLines } from './portfolio/manual.js';
import { load, listen, SERVER } from './portfolio/store.js';
import { example } from './example.js';
import { visit, NEEDS } from './rules.js';
import * as settings from './settings.js';
import { getBase, dayRate } from './currency.js';
import { locale, t as tx } from './i18n.js';
import { firstLoad } from './portfolio/first-load.js';
import { hasTrades } from './portfolio/validate.js';
import { tradeDate, previousDay, useMarket } from './time.js';
import { resolveMarket, marketOfSymbol } from './markets.js';
import { plusDays } from './memory-days.js';
import * as memory from './memory.js';
import * as wall from './screen.js';
const market = new Market(),
  address = new URLSearchParams(location.search);
/* without the settings a board would come up in another language and currency, and stay there */
for (let n = 0; !(await settings.load()) && SERVER; n++)
  await new Promise((r) => setTimeout(r, Math.min(3e4, 1e3 * 2 ** n)));
market.base = getBase();
let loaded; /* the version of the portfolio the page was drawn from; not known when the example was asked for */
async function start() {
  const real =
    !address.has('example') &&
    (await firstLoad({
      load,
      server: SERVER,
      use({ state, saved, prices, waiting }) {
        loaded = saved;
        if (prices) market.lay({ stocks: prices });
        const r = hasTrades(state) && calculate({ ...state, market });
        return r && (r.now.length || r.earlier.length)
          ? [r, state, false, waiting.some((s) => !market.series(s))]
          : null;
      },
      locked() {
        location.replace(SERVER ? 'config?board' : 'config.html?board');
        return new Promise(() => {});
      },
      async wait(n, e) {
        if (n === 1) console.warn('The portfolio cannot be fetched yet:', e.message);
        /* the picture is not there yet, but the wall must not look switched off */
        if (n === 2) {
          const text = document.createElement('p');
          text.textContent = tx('prices.wait');
          text.style.cssText = 'left:72px;top:50px;margin:0;font-size:34px;line-height:48px;color:#fff';
          document.getElementById('ui')?.replaceChildren(text);
        }
        await new Promise((r) => setTimeout(r, 1200));
      },
    }));
  if (real) return real;
  market.lay(EXAMPLE_PRICES); /* invented, so they must never meet a real portfolio */
  const t = example(market);
  return [calculate({ ...t, market }), t, true, false];
}
const [RES, STATE, IS_EXAMPLE, IS_WAITING] = await start();
useMarket(
  IS_EXAMPLE ? null : resolveMarket(settings.get().market, RES.now.map((x) => [x.sym, x.value])),
); /* before anything asks what day it is */
/* the history needs two points to draw a line. A portfolio bought this week gets the same week twice and stands as level ground */
const WEEK_DATES = ((u) =>
    u.length > 1 ? u : ((d) => [d, d])(u[0] || fridayOf(weekNr(RES.first || new Date().toISOString().slice(0, 10)))))(
    market.weeks(RES.first),
  ),
  TIMELINE = overTime(RES, market, WEEK_DATES);
export const EXAMPLE = IS_EXAMPLE; /* the board says it out loud when the numbers are not your own */
/** some of the prices have not been fetched yet. The server says so when they come, and until then those stocks count at the price they were bought at */
export const WAITING = IS_WAITING;
/* up to eight non-hidden positions each get their own column and layer, oldest at the bottom. Hidden positions and any overflow still count in the total and share the rest layer with sold stocks */
const isHidden = (x) => !!STATE.hidden?.[x.isin],
  VISIBLE = RES.now.filter((x) => !isHidden(x)),
  BIG = VISIBLE.filter((_, i) => i < 8).sort((a, b) => (a.first < b.first ? -1 : 1)),
  OVERFLOW = VISIBLE.filter((x) => !BIG.includes(x)),
  SMALL = RES.now.filter((x) => !BIG.includes(x));
const IDS = new Map(
  identities(RES.now).map((t, i) => [RES.now[i], t]),
); /* what each stock goes by everywhere below and in main.js: t */
const customLabel = (x) =>
  String(STATE.labels?.[x.isin] || '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, 24);
const LABELS = apart(RES.now.map((x) => ({ name: customLabel(x) || x.symbol || x.name, sym: x.sym }))),
  NAMES = apart(
    RES.now.map((x) => ({ name: customLabel(x) || x.name, sym: x.sym })),
  ); /* the names on the board. label and long are what is written */
export const HOLD = BIG.map((x, i) => ({
  label: LABELS[RES.now.indexOf(x)],
  long: NAMES[RES.now.indexOf(x)],
  dec: decimals(x.price),
  without: false,
  t: IDS.get(x),
  n: x.name,
  q: x.quantity,
  i,
  prev: x.price,
  v: x.currency,
  value: x.value,
  sym: x.sym,
  spread: market.series(x.sym)?.spread || 3,
})); /* spread: how much the stock usually swings in a day, in percent (the standard deviation over the last 60 days) */
export const SMALL_REST = OVERFLOW.length
  ? { n: OVERFLOW.length > 1 ? tx('board.rest') : OVERFLOW[0].name, value: OVERFLOW.reduce((s, x) => s + x.value, 0) }
  : null; /* non-hidden overflow stocks share one line */
/* more than eight visible stocks: the rest share a ninth column. kr and pct are in base currency and follow the day */
export const OTHERS = OVERFLOW.length
  ? {
      label: OVERFLOW.length > 1 ? tx('board.restCount', { n: OVERFLOW.length }) : NAMES[RES.now.indexOf(OVERFLOW[0])],
      value: SMALL_REST.value,
      share: SMALL_REST.value / (RES.value || 1) /* of the portfolio right now */,
      pct: 0,
    }
  : null;
export const OLD = TIMELINE.earlier.length > 0; /* has anything been sold off completely? */
export const NH = HOLD.length,
  WEEKS = TIMELINE.weeks.length;
export let PREV = RES.value; /* the value at the last close: what the day is measured from */
export const SHARE = ((s) => HOLD.map((h) => h.value / s))(HOLD.reduce((s, h) => s + h.value, 0) || 1);
/* --- long term: v and c are value and purchase price per large position, rv and rc the same for the rest --- */
const series = new Map([...TIMELINE.now, ...TIMELINE.earlier].map((s) => [s.isin, s])),
  store = BIG.map((x) => series.get(x.isin)),
  rest = [...series.values()].filter((s) => !store.includes(s)),
  collect = (a, f, w) => a.reduce((s, x) => s + x[f][w], 0);
export const CURVE = TIMELINE.weeks.map((_, w) => {
  const v = store.map((s) => s.v[w]),
    c = store.map((s) => s.c[w]),
    rv = collect(rest, 'v', w),
    rc = collect(rest, 'c', w);
  return { v, c, rv, rc, total: v.reduce((a, b) => a + b, rv), cost: c.reduce((a, b) => a + b, rc) };
});
/* ?gain=-10 shows the example portfolio with that result since purchase. Never touches a real one */
if (EXAMPLE && address.has('gain')) {
  const last = CURVE.at(-1),
    k = last.total / (1 + address.get('gain') / 100) / last.cost;
  for (const w of CURVE) {
    w.c = w.c.map((x) => x * k);
    w.rc *= k;
    w.cost *= k;
  }
}
export function at(w) {
  const i = clamp(Math.floor(w), 0, WEEKS - 1),
    j = Math.min(i + 1, WEEKS - 1),
    f = clamp(w - i),
    A = CURVE[i],
    B = CURVE[j],
    m = (a, b) => a + (b - a) * f;
  return {
    v: A.v.map((x, k) => m(x, B.v[k])),
    c: A.c.map((x, k) => m(x, B.c[k])),
    rv: m(A.rv, B.rv),
    rc: m(A.rc, B.rc),
    total: m(A.total, B.total),
    cost: m(A.cost, B.cost),
  };
}
export const NOW = CURVE[WEEKS - 1],
  weekDate = (w) => {
    const d = new Date(TIMELINE.weeks[0] + 'T00:00Z');
    d.setUTCDate(d.getUTCDate() + Math.round(w) * 7);
    return d;
  };
/* the portfolio's result in percent for the last five trading days, oldest first */
const TODAY = tradeDate(Date.now()),
  closed = (sym) => {
    const m = market.series(sym);
    return m?.d?.slice(0, !IS_EXAMPLE && m.date === TODAY ? -1 : undefined) || [];
  }; /* closing prices, without today */
/* the real history, worked out from the trades and the prices of each day: js/memory.js. The rough index is for as long as there are no daily prices */
const EVERY = [...RES.now, ...RES.earlier],
  PAST = memory.history({ stocks: EVERY, weeks: TIMELINE.weeks, market: market, today: TODAY }),
  ALL_LINES = (() => {
    const R = STATE.corrections || {},
      fromFiles = identify(collectFiles(STATE.files || []), R),
      hand = manualLines(STATE.manual || [], fromFiles, market, R);
    return [...fromFiles, ...hand.lines];
  })();
/* derived from PAST.points when daily prices (with FX, ex-div, small & hidden stocks) are present; falls back to close-only otherwise */
export const FIVE_DAYS =
  PAST.daily && PAST.points.length
    ? [...Array(Math.max(0, 5 - PAST.points.length)).fill(0), ...PAST.points.slice(-5).map((p) => p.pct)]
    : [5, 4, 3, 2, 1].map((k) => {
        let a = 0,
          b = 0;
        for (const h of RES.now) {
          const d = closed(h.sym),
            n = d.length;
          if (n <= k) continue;
          const w = h.value / d[n - 1];
          a += w * d[n - 1 - k];
          b += w * d[n - k];
        }
        return a ? (b / a - 1) * 100 : 0;
      });
/* all stocks in the portfolio, including the tiny ones: they can only give an earnings day or a visit */
export const OWNED = RES.now.map((x) => ({ t: IDS.get(x), n: customLabel(x) || x.name, sym: x.sym }));
/* who reports earnings on the trading day? A date you have set yourself always applies. Otherwise Yahoo's, when it is confirmed and not an estimate */
export const earningsOn = (day, yahoo = {}, kind = '') =>
  IS_EXAMPLE
    ? []
    : RES.now
        .filter((x) =>
          reportsOn(day, {
            own: STATE.earnings?.[x.isin],
            yahoo: yahoo[x.sym],
            after: kind === 'after',
            market: x.sym ? marketOfSymbol(x.sym) : undefined,
          }),
        )
        .map((x) => IDS.get(x));
/** Returns a manual earnings entry with an explicit before/after timing for stock id `t` on `day`, or null */
export const ownEarning = (t, day) => {
  const x = RES.now.find((e) => IDS.get(e) === t),
    v = x && STATE.earnings?.[x.isin];
  if (!v || typeof v !== 'object' || (v.when !== 'before' && v.when !== 'after')) return null;
  return v.date === day ? { date: day, when: v.when } : null;
};
/** How the week has gone, seen from a trading date: {kind, pct, amount} or null, see week.js */
export const weekUntil = (today) => weekResult(RES, market, today);
/** the day of the latest prices the page was loaded with */
export const PRICE_DAY = market.date(RES.now.map((h) => h.sym).filter(Boolean));
/* record: the portfolio has passed its highest point ever, and that point is at least four weeks old, so a good month does not give ten records.
   It is calculated on an index where buys and sales do not count: week by week from the first buy and day by day for the last half year. 1 is the last close */
/** what js/memory-view.js needs to know: the stocks that are and were owned, the history up to the last close, and the day it all belongs to */
export const MEMORY = { stocks: EVERY, past: PAST, today: TODAY, currency: getBase() };
const INDEX =
  PAST.daily && PAST.points.length
    ? memory.asIndex(PAST.points)
    : (() => {
        const U = TIMELINE.weeks,
          last = TODAY === tradeDate(Date.now()) ? previousDay(TODAY) : TODAY,
          all = [...TIMELINE.now, ...TIMELINE.earlier].filter((x) => x.sym),
          p = (x, w) => {
            const m = market.series(x.sym);
            if (!m) return 0;
            return w === WEEKS - 1
              ? (closed(x.sym).at(-1) ?? m.last) * market.currency(m.v)
              : (market.price(x.sym, U[w]) || 0) * (market.currency(m.v, U[w]) || 0);
          },
          I = [1];
        for (let w = 1; w < WEEKS; w++) {
          let a = 0,
            b = 0;
          for (const x of all) {
            const v = x.v[w - 1],
              g = v > 0 ? p(x, w - 1) : 0,
              n = g ? p(x, w) : 0;
            if (!g || !n) continue;
            a += v;
            b += (v * n) / g;
          }
          I.push(I[w - 1] * (a ? b / a : 1));
        }
        const out = [];
        for (let w = 0; w < WEEKS - 1; w++) out.push([U[w], I[w] / I[WEEKS - 1]]);
        const D = RES.now.map((x) => ({ v: x.value, d: closed(x.sym) })).filter((x) => x.d.length > 1),
          n = Math.max(0, ...D.map((x) => x.d.length)),
          s = D.reduce((q, x) => q + x.v, 0);
        let date = last;
        for (let k = 1; k <= n; k++) {
          let q = 0;
          for (const x of D) q += (x.v * (x.d.at(-k) ?? x.d[0])) / x.d.at(-1);
          out.push([date, q / s]);
          date = previousDay(date);
        }
        return out;
      })();
/** pct: above or below the last close, on the trading day `day`. With pct 0 and the day before: was the latest day a record? */
export function isRecord(pct, day) {
  let m = 0,
    d = '';
  for (const [t, x] of INDEX)
    if (t < day && x > m) {
      m = x;
      d = t;
    }
  return WEEKS > 12 && 1 + pct / 100 > m && (Date.parse(day) - Date.parse(d)) / 864e5 >= 28;
}
/** each stock's result on the last full trading day */
const YESTERDAY = new Map(
  RES.now.map((x) => {
    const d = closed(x.sym);
    return [x, d.length > 1 ? (d.at(-1) / d.at(-2) - 1) * 100 : 0];
  }),
);
/* new portfolio saved from the phone or the settings: the board is redrawn from scratch. The same on a new day, so that weekday and earnings days fit */
if (!address.has('shot')) {
  listen(
    () => {
      if (document.body.classList.contains('settings-open')) window.newPortfolio = true;
      else wall.restart();
    },
    () => loaded,
  );
}
/* --- one trading day: 03.00 to 02.00, a point every 5 minutes --- */
export const N = 277,
  tOf = (h) => clamp((h - 3) / 23),
  hOf = (i) => 3 + (i / (N - 1)) * 23;
const vol = (i) => {
  const h = hOf(i);
  return h >= 15.5 && h < 16.4 ? 1.9 : h > 15.5 && h < 22 ? 1 : h >= 21.9 && h < 22.6 ? 0.8 : 0.36;
};
const CS = [0];
for (let i = 1; i < N; i++) CS.push(CS[i - 1] + vol(i));
const BETA = HOLD.map((h) => Math.max(0.4, h.spread / 4)),
  bs = BETA.reduce((s, b, i) => s + b * SHARE[i], 0) || 1,
  B = BETA.map((b) => b / bs);
const base = HOLD.map((h, i) => {
  const r = rng(900 + i * 37),
    a = [0];
  let v = 0;
  for (let k = 1; k < N; k++) {
    v += (r() + r() + r() - 1.5) * vol(k) * 0.17 * Math.sqrt(BETA[i]);
    a.push(v);
  }
  const e = a[N - 1],
    end = [1.1, -0.7, 1.6, 0.8, 0.3, -0.4, 0.9, -0.2][i];
  return a.map((x, k) => x + ((end - e) * CS[k]) / CS[N - 1]);
});
export const day = { path: base.map((a) => a.slice()), jit: Array(NH).fill(0), port: new Float32Array(N) };
const sum = () => {
  for (let k = 0; k < N; k++) {
    let s = 0;
    for (let i = 0; i < NH; i++) s += day.path[i][k] * SHARE[i];
    day.port[k] = s;
  }
};
sum();
const samp = (a, x) => {
  const i = Math.min(N - 2, Math.floor(x));
  return a[i] + (a[i + 1] - a[i]) * (x - i);
};
// Set the day's development right now to D percent, and let the curve lead there. form: 'turned' is a day that first drops deep, 'quiet' has almost no swings
export function setDay(D, h, form = '', stars = []) {
  const x = tOf(h) * (N - 1),
    k = Math.max(1, x),
    now = HOLD.map((_, i) => samp(base[i], x)),
    p = now.reduce((s, v, i) => s + v * SHARE[i], 0),
    steam = form === 'quiet' ? 0.05 : form === 'turned' ? 0.4 : Math.abs(D) > 2.5 ? 0.35 : 1,
    dive = form === 'turned' ? 2.1 + 0.5 * Math.max(0, D) : 0;
  for (let i = 0; i < NH; i++) {
    const goal = steam === 1 ? now[i] + (D - p) * B[i] : D * B[i] + (now[i] - p) * steam,
      e = samp(base[i], x) * steam,
      cs = samp(CS, k);
    for (let j = 0; j < N; j++)
      day.path[i][j] =
        base[i][j] * steam + (goal - e) * Math.min(1, CS[j] / cs) - (dive ? dive * B[i] * valley(j / k) : 0);
  }
  day.jit.fill(0);
  /* stars: [[no, percent], …] have a day entirely of their own. They are lifted, and the others make room, so the portfolio still ends at D */
  if (stars.length) {
    const upBy = Array(NH).fill(null);
    let sum = 0,
      w = 0;
    for (const [i, S] of stars) {
      upBy[i] = S - samp(day.path[i], x);
      sum += upBy[i] * SHARE[i];
      w += SHARE[i];
    }
    const down = w < 0.97 ? sum / (1 - w) : 0;
    for (let j = 0; j < N; j++) {
      const u = Math.min(1, CS[j] / samp(CS, k));
      for (let i = 0; i < NH; i++) day.path[i][j] += (upBy[i] ?? -down) * u;
    }
  }
  sum();
}
/** A whole day decided beforehand. way(h): the portfolio's percent at each hour. The stocks share it as they usually do, with small swings of their own */
export function setWholeDay(way) {
  for (let j = 0; j < N; j++) {
    const p = base.reduce((s, b, i) => s + b[j] * SHARE[i], 0),
      D = way(hOf(j));
    for (let i = 0; i < NH; i++) day.path[i][j] = D * B[i] + (base[i][j] - p) * 0.35;
  }
  day.jit.fill(0);
  sum();
}
const valley = (u) => {
  const s = (a, b, x) => {
    x = clamp((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
  return s(0.08, 0.44, u) * (1 - s(0.56, 0.93, u));
};
/* the day's extremes so far */
export const span = (h, from = 3) => {
  const k = Math.floor(tOf(h) * (N - 1)),
    j = Math.floor(tOf(from) * (N - 1));
  if (from > 3) {
    let a = 1e9,
      b = -1e9;
    for (let i = j; i <= k; i++) {
      a = Math.min(a, day.port[i]);
      b = Math.max(b, day.port[i]);
    }
    return [a, b];
  }
  let a = 0,
    b = 0;
  for (let i = 0; i <= k; i++) {
    a = Math.min(a, day.port[i]);
    b = Math.max(b, day.port[i]);
  }
  return [a, b];
};
export const pctAt = (i, h) => samp(day.path[i], tOf(h) * (N - 1)) + day.jit[i];
export const dayPct = (h) =>
  real ? samp(day.port, tOf(h) * (N - 1)) : HOLD.reduce((s, _, i) => s + pctAt(i, h) * SHARE[i], 0);
/* --- the real day ---
   snap: the server's day, {stocks:{symbol:{close,p:[[slot,price],…],price}}}, see tools/day.mjs. h: hours of the day, 3-26.
   The percentages of the stocks are in their own currency. The portfolio's is in kroner and includes the movement of the dollar, so amount and percentage always point the same way */
/* LOCAL: the portfolio's result without the currency's movement */
export let LOCAL = null;
/* the currencies, other than the base, that shares are held in. With exactly one of them the board can say its name */
export const FOREIGN = [...new Set(RES.now.map((x) => x.currency).filter((v) => v && v !== getBase()))];
let real = false;
const smallWay = new Map(),
  saved = { prev: HOLD.map((h) => h.prev), PREV };
const course = (s, k, hole = 3) => {
  const r = new Float32Array(N).fill(s.close);
  let a = null;
  for (const p of s.p) {
    if (p[0] > k) break;
    if (a) {
      const n = p[0] - a[0];
      for (let j = a[0]; j < p[0]; j++) r[j] = n <= hole ? a[1] + ((p[1] - a[1]) * (j - a[0])) / n : a[1];
    } else r.fill(p[1], 0, p[0]);
    a = p;
  }
  for (let j = a?.[0] ?? 0; j < N; j++) r[j] = a ? a[1] : s.close;
  for (let j = k; j < N; j++) r[j] = s.price;
  return r;
};
/* Ex-dividend protection: add the dividend per share back once the stock trades ex-div, so an ex-dividend drop never looks like a crash */
const applyExDiv = (s, exDiv, k) => {
  if (!(exDiv > 0)) return s;
  const divFrom = !s.p?.length
    ? s.price !== s.close
      ? k
      : N
    : s.p[0][0] === 0 && s.p[0][1] === s.close
      ? s.p.length > 1
        ? s.p[1][0]
        : s.price !== s.close
          ? k
          : N
      : 0;
  if (divFrom >= N) return s;
  return {
    ...s,
    price: s.price + exDiv,
    p: s.p.map(([slot, px]) => [slot, slot >= divFrom ? px + exDiv : px]),
  };
};
/* Closest slot in 0..k to a trade's execution price, so intraday trades transition smoothly without fake slot-0 cliffs */
const closestSlot = (K, target, k) => {
  let best = 0,
    err = Math.abs(K[0] - target);
  for (let j = 1; j <= k; j++) {
    const e = Math.abs(K[j] - target);
    if (e < err) {
      err = e;
      best = j;
    }
  }
  return best;
};
/* Weighted average [basePrice, stockPrice, fxRate] across a set of intraday trades; falls back cleanly to s.close when price is missing */
const avgTradePrice = (trades, stockCur, A, v, fallbackClose, dayDate) => {
  let qSum = 0,
    baseSum = 0,
    stockSum = 0,
    fxSum = 0;
  for (const l of trades) {
    const q = l.quantity || 0;
    if (!(q > 0)) continue;
    let basePx, stockPx, fx;
    if (!(l.price > 0)) {
      basePx = fallbackClose * v.close;
      stockPx = fallbackClose;
      fx = v.close;
    } else if (l.rate && l.rateTo === market.base) {
      fx = l.rate;
      basePx = l.price * fx;
      stockPx = l.price;
    } else {
      const cur = l.currency || stockCur;
      fx =
        cur === stockCur
          ? v.price || v.close
          : dayRate(A, cur)?.price || market.currency(cur, dayDate) || v.price || v.close;
      basePx = l.price * fx;
      stockPx = cur === stockCur ? l.price : basePx / (v.price || v.close || 1);
    }
    qSum += q;
    baseSum += q * basePx;
    stockSum += q * stockPx;
    fxSum += q * fx;
  }
  return qSum > 0 ? [baseSum / qSum, stockSum / qSum, fxSum / qSum] : [fallbackClose * v.close, fallbackClose, v.close];
};
/* Smooth random-with-endpoint fallback curve for each of the five preceding trading days (oldest first) */
const fallbackCurve = (k, end) => {
  const q = rng(k * 97 + 13),
    w = [0],
    out = new Float32Array(N);
  for (let i = 1; i < N; i++) w.push(w[i - 1] + (q() + q() - 1) * 0.27);
  for (let i = 0; i < N; i++) out[i] = w[i] + ((end - w[N - 1]) * i) / (N - 1);
  return out;
};
export const PAST_CURVES = FIVE_DAYS.map((end, k) => fallbackCurve(k, end));
day.past = PAST_CURVES;
/* Portfolio's real normalized 5-minute curve for one archived day snapshot, or null when insufficient data */
function buildPastCurve(snap) {
  const rawMap = snap?.stocks || (snap && typeof snap === 'object' && !Array.isArray(snap) ? snap : null);
  if (!rawMap || !Object.keys(rawMap).length) return null;
  const A = {};
  for (const [sym, s] of Object.entries(rawMap)) {
    if (!s || !Number.isFinite(s.close) || !(s.close > 0)) continue;
    const p = Array.isArray(s.p) ? s.p : [],
      price = Number.isFinite(s.price) ? s.price : (p.at(-1)?.[1] ?? s.close);
    A[sym] = { ...s, p, price };
  }
  if (!Object.keys(A).length) return null;
  const dayDate = snap?.day || null;
  let qtyOf = (x) => (dayDate ? memory.owned(x, plusDays(dayDate, -1)) : x.quantity);
  if (dayDate && !EVERY.some((x) => qtyOf(x) > 0)) qtyOf = (x) => memory.owned(x, dayDate);
  let bottom = 0;
  const top = new Float64Array(N);
  for (const x of EVERY) {
    const q = qtyOf(x);
    if (!(q > 0)) continue;
    const raw = x.sym && A[x.sym],
      v = dayRate(A, x.currency);
    if (!raw || !v || !(raw.close > 0) || !(v.close > 0)) {
      const px = dayDate ? (x.sym && market.daily(x.sym, dayDate)) || x.price || 0 : x.price || 0,
        fx = dayDate
          ? market.dailyRate(x.currency, dayDate) || market.currency(x.currency) || 0
          : market.currency(x.currency) || 0,
        val = q * px * fx;
      if (val > 0) {
        bottom += val;
        for (let j = 0; j < N; j++) top[j] += val;
      }
      continue;
    }
    const exDiv = dayDate && x.sym ? divOn(market.series(x.sym), dayDate) : 0,
      adj = applyExDiv(raw, exDiv, N - 1),
      K = course(adj, N - 1, N),
      V = course(v, N - 1, N);
    bottom += q * adj.close * v.close;
    for (let j = 0; j < N; j++) top[j] += q * K[j] * V[j];
  }
  if (!(bottom > 0)) return null;
  const pct = new Float32Array(N);
  for (let j = 0; j < N; j++) pct[j] = (top[j] / bottom - 1) * 100;
  return hills(pct, N - 1);
}
/** Supplies archived daily snapshots for the 5 background ridges (oldest first). Missing days keep the smooth fallback ridge */
export function setPastCurves(curves) {
  for (let k = 0; k < 5; k++) PAST_CURVES[k] = fallbackCurve(k, FIVE_DAYS[k]);
  if (!curves) return PAST_CURVES;
  const slots = Array(5).fill(null);
  if (Array.isArray(curves)) {
    const list = curves.length > 5 ? curves.slice(-5) : curves,
      offset = 5 - list.length;
    for (let i = 0; i < list.length; i++) slots[offset + i] = list[i];
  } else if (typeof curves === 'object') {
    const pastDates = PAST.daily && PAST.points.length ? PAST.points.slice(-5).map((p) => p.date) : [];
    if (pastDates.length && pastDates.some((d) => curves[d])) {
      const offset = 5 - pastDates.length;
      for (let i = 0; i < pastDates.length; i++)
        if (curves[pastDates[i]]) slots[offset + i] = { day: pastDates[i], ...curves[pastDates[i]] };
    } else {
      const keys = Object.keys(curves).sort().slice(-5),
        offset = 5 - keys.length;
      for (let i = 0; i < keys.length; i++) slots[offset + i] = { day: keys[i], ...curves[keys[i]] };
    }
  }
  for (let k = 0; k < 5; k++) {
    const c = slots[k] ? buildPastCurve(slots[k]) : null;
    if (c) PAST_CURVES[k] = c;
  }
  return PAST_CURVES;
}
export function setRealDay(snap, h) {
  if (snap?.pastCurves) setPastCurves(snap.pastCurves);
  const k = Math.min(N - 1, Math.max(0, Math.floor(tOf(h) * (N - 1)))),
    A = snap.stocks,
    dayDate = snap.day || TODAY,
    tradesToday = ALL_LINES.filter((l) => l.date === dayDate && (l.kind === 'buy' || l.kind === 'sell') && l.quantity > 0);
  let bottom = 0,
    local = 0,
    oB = 0,
    oN = 0;
  const none = Object.keys(A).length > 0,
    top = new Float64Array(N),
    land = new Float64Array(N);
  real = true;
  day.jit.fill(0);
  const tradesFor = (x) => tradesToday.filter((l) => l.isin === x.isin || (x.sym && l.ysym === x.sym)),
    active = [...RES.now, ...RES.earlier.filter((x) => tradesFor(x).length > 0)];
  for (const x of active) {
    const raw = x.sym && A[x.sym],
      v = dayRate(A, x.currency),
      i = BIG.indexOf(x),
      mine = tradesFor(x);
    if (!raw || !v) {
      if (x.quantity > 0) {
        bottom += x.value;
        for (let j = 0; j < N; j++) {
          top[j] += x.value;
          land[j] += x.value;
        }
        if (i >= 0) {
          day.path[i].fill(0);
          HOLD[i].without = none || !x.sym;
        } else if (!isHidden(x)) {
          oB += x.value;
          oN += x.value;
        }
      } else if (mine.length) {
        /* stock sold off completely today and already absent from live snapshot: preserve realized intraday gain */
        const sells = mine.filter((l) => l.kind === 'sell'),
          qStart = memory.owned(x, plusDays(dayDate, -1)),
          qSell = sells.reduce((s, l) => s + l.quantity, 0),
          qSold = Math.min(qStart, qSell),
          ser = x.sym && market.series(x.sym),
          fbClose = ser ? (ser.date === dayDate ? ser.previous : ser.last) : 0,
          fbFx = dayRate(A, x.currency)?.close || market.currency(x.currency, dayDate) || 0;
        if (qSold > 0 && fbClose > 0 && fbFx > 0) {
          const [avgSellBase] = avgTradePrice(sells, x.currency, A, { close: fbFx, price: fbFx, p: [] }, fbClose, dayDate),
            bSold = qSold * fbClose * fbFx,
            vSold = qSold * avgSellBase;
          bottom += bSold;
          local += vSold - bSold;
          for (let j = 0; j < N; j++) {
            top[j] += vSold;
            land[j] += vSold;
          }
        }
      }
      continue;
    }
    if (i >= 0) HOLD[i].without = false;
    const exDiv = x.sym ? divOn(market.series(x.sym), dayDate) : 0,
      s = applyExDiv(raw, exDiv, k),
      K = course(s, k),
      V = course(v, k),
      KL = course(s, k, N),
      VL = course(v, k, N);
    if (!mine.length) {
      const b = x.quantity * s.close * v.close;
      if (i < 0) {
        smallWay.set(
          x,
          Array.from(K, (q) => (q / s.close - 1) * 100),
        );
        if (!isHidden(x)) {
          oB += b;
          oN += x.quantity * K[k] * V[k];
        }
      }
      local += x.quantity * (s.price - s.close) * v.close;
      bottom += b;
      for (let j = 0; j < N; j++) {
        top[j] += x.quantity * K[j] * V[j];
        land[j] += x.quantity * KL[j] * VL[j];
      }
    } else {
      const buys = mine.filter((l) => l.kind === 'buy'),
        sells = mine.filter((l) => l.kind === 'sell'),
        qStart = memory.owned(x, plusDays(dayDate, -1)),
        qBuy = buys.reduce((acc, l) => acc + l.quantity, 0),
        qSell = sells.reduce((acc, l) => acc + l.quantity, 0),
        qSoldFromStart = Math.min(qStart, qSell),
        qKept = Math.min(x.quantity, Math.max(0, qStart - qSoldFromStart)),
        qNewHeld = Math.min(qBuy, Math.max(0, x.quantity - qKept)),
        qHeldOld = qKept + Math.max(0, x.quantity - qKept - qNewHeld),
        qSoldFromBuys = Math.min(Math.max(0, qBuy - qNewHeld), Math.max(0, qSell - qSoldFromStart)),
        [avgBuyBase, avgBuyStock, avgBuyFx] = avgTradePrice(buys, x.currency, A, v, s.close, dayDate),
        [avgSellBase, avgSellStock] = avgTradePrice(sells, x.currency, A, v, s.close, dayDate);
      const bOld = qHeldOld * s.close * v.close,
        bNew = qNewHeld * avgBuyBase,
        bSoldStart = qSoldFromStart * s.close * v.close,
        vSoldStart = qSoldFromStart * avgSellBase,
        bSoldBuy = qSoldFromBuys * avgBuyBase,
        vSoldBuy = qSoldFromBuys * avgSellBase;
      bottom += bOld + bNew + bSoldStart + bSoldBuy;
      local +=
        qHeldOld * (s.price - s.close) * v.close +
        qNewHeld * (s.price - avgBuyStock) * avgBuyFx +
        qSoldFromStart * (avgSellStock - s.close) * v.close +
        qSoldFromBuys * (avgSellStock - avgBuyStock) * avgBuyFx;
      const bSlot = qNewHeld > 0 ? closestSlot(K, avgBuyStock, k) : 0,
        sSlot = qSoldFromStart > 0 || qSoldFromBuys > 0 ? closestSlot(K, avgSellStock, k) : 0;
      for (let j = 0; j < N; j++) {
        top[j] +=
          qHeldOld * K[j] * V[j] +
          (qNewHeld > 0 ? (j < bSlot ? bNew : qNewHeld * K[j] * V[j]) : 0) +
          (qSoldFromStart > 0 ? (j < sSlot ? qSoldFromStart * K[j] * V[j] : vSoldStart) : 0) +
          (qSoldFromBuys > 0 ? (j < sSlot ? bSoldBuy : vSoldBuy) : 0);
        land[j] +=
          qHeldOld * KL[j] * VL[j] +
          (qNewHeld > 0 ? (j < bSlot ? bNew : qNewHeld * KL[j] * VL[j]) : 0) +
          (qSoldFromStart > 0 ? (j < sSlot ? qSoldFromStart * KL[j] * VL[j] : vSoldStart) : 0) +
          (qSoldFromBuys > 0 ? (j < sSlot ? bSoldBuy : vSoldBuy) : 0);
      }
      if (i < 0 && x.quantity > 0) {
        smallWay.set(
          x,
          Array.from(K, (q) => (q / s.close - 1) * 100),
        );
        if (!isHidden(x)) {
          oB += bOld + bNew;
          oN += x.quantity * K[k] * V[k];
        }
      }
    }
    if (i >= 0) {
      HOLD[i].prev = s.close;
      for (let j = 0; j < N; j++) day.path[i][j] = (K[j] / s.close - 1) * 100;
    }
  }
  if (OTHERS) {
    OTHERS.value = oN;
    OTHERS.share = oN / (top[k] || 1);
    OTHERS.pct = oB > 0 ? (oN / oB - 1) * 100 : 0;
  }
  if (bottom > 0) {
    PREV = bottom;
    LOCAL = (local / bottom) * 100;
    for (let j = 0; j < N; j++) day.port[j] = (top[j] / bottom - 1) * 100;
    day.land = hills(
      land.map((x) => (x / bottom - 1) * 100),
      k,
    );
  }
}
/* the land as you see it: gaps in trading become an even slope, and jumps become hills instead of cliffs. The end at right now is untouched */
function hills(a, k) {
  const r = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const B = Math.min(9, Math.max(0, k - i));
    let s = 0,
      w = 0;
    for (let j = -B; j <= B; j++) {
      const q = Math.exp((-j * j) / (0.12 * B * B + 1));
      s += q * a[Math.max(0, i + j)];
      w += q;
    }
    r[i] = s / w;
  }
  return r;
}
/* back to the simulated numbers when trying the buttons */
/* all stocks with the day's percentage, and whether they are visiting, for the rules in rules.js. Also the tiny ones, but only the real day knows them.
   night: it is yesterday's good days that apply, because the new trading day has only just begun */
export function stocksNow(h, night = false) {
  const k = Math.floor(tOf(h) * (N - 1));
  return RES.now.map((x) => {
    const i = BIG.indexOf(x),
      way = i >= 0 ? day.path[i] : real ? smallWay.get(x) : null,
      g = YESTERDAY.get(x) || 0,
      now = i >= 0 ? pctAt(i, h) : (way?.[k] ?? 0);
    const good = !!way && visit(way, k),
      yesterday = night && !good && g >= NEEDS.up,
      pct = yesterday ? g : now;
    return { t: IDS.get(x), n: x.name, pct, good: good || yesterday, yesterday };
  });
}
/** The movement in percent of one share since the close. close, h: hours on the board's day */
export function sinceClose(t, close, h) {
  const x = RES.now.find((x) => IDS.get(x) === t),
    i = BIG.indexOf(x),
    path = i >= 0 ? day.path[i] : real ? smallWay.get(x) : null;
  if (!path) return null;
  const at = (x) => 1 + path[Math.floor(tOf(x) * (N - 1))] / 100;
  return (at(h) / at(close) - 1) * 100;
}
export function releaseDay() {
  if (!real) return;
  real = false;
  LOCAL = null;
  day.land = null;
  HOLD.forEach((h, i) => {
    h.prev = saved.prev[i];
    h.without = false;
  });
  PREV = saved.PREV;
}
/* --- number format --- */
const nf = (d, sg) => {
  const f = new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d });
  return (v) =>
    (sg ? (Math.round(v * 10 ** d) < 0 ? '−' : Math.round(v * 10 ** d) > 0 ? '+' : '') : '') + f.format(Math.abs(v));
};
export const FP = (d) => nf(d),
  F0 = nf(0),
  F1 = nf(1),
  F2 = nf(2),
  S0 = nf(0, 1),
  S1 = nf(1, 1),
  S2 = nf(2, 1);
