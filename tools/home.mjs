// What Home Assistant gets to know: the day in numbers, the market, the screens and the settings, in one answer.
// The numbers come from the same arithmetic as the wall and the phone (js/live-summary.js). Hidden stocks are left out, just like on the board.
// Amounts are only in the answer when they are asked for, so a home that only wants percentages never stores anything else.
import { calculate, linesOf } from '../js/portfolio/engine.js';
import { hasTrades } from '../js/portfolio/validate.js';
import { Market } from '../js/portfolio/prices.js';
import { computeLiveSummary, parseEarning } from '../js/live-summary.js';
import * as memory from '../js/memory.js';
import { reportsOn } from '../js/reports.js';
import { times, tradeDate, tradingDay, nextDay } from '../js/time.js';
import { marketOfSymbol } from '../js/markets.js';
const PATIENCE = 3 * 60e3;
export const WEATHER = ['waterspout', 'thunder', 'rain', 'grey', 'mist', 'bright', 'green', 'bloom'];
/** The weather in one word, by the same fixed scale as on the board, see docs/guide.md */
export const weatherOf = (pct) =>
  pct <= -7
    ? 'waterspout'
    : pct <= -3.5
      ? 'thunder'
      : pct <= -2
        ? 'rain'
        : pct <= -0.5
          ? 'grey'
          : pct < 0.3
            ? 'mist'
            : pct < 2.5
              ? 'bright'
              : pct < 5
                ? 'green'
                : 'bloom';
/** Where the market is right now: {state: 'overnight'|'pre'|'open'|'after'|'closed', opens, closes, day}. opens and closes: the next ones, in ms */
export function marketAt(ms, home = null) {
  const day = tradeDate(ms),
    on = tradingDay(day),
    t = times(day),
    later = times(nextDay(day));
  return {
    day,
    exchange: home || 'US',
    state: !on
      ? 'closed'
      : ms >= t.open && ms < t.close
        ? 'open'
        : home
          ? 'closed'
          : ms < t.pre
            ? 'overnight'
            : ms < t.open
              ? 'pre'
              : ms < t.post
                ? 'after'
                : 'closed',
    opens: on && ms < t.open ? t.open : later.open,
    closes: on && ms < t.close ? t.close : later.close,
  };
}
const round = (x, n = 2) => (Number.isFinite(x) ? Math.round(x * 10 ** n) / 10 ** n : null);
/** sources: portfolio(), stocks(state) → the price files that are here, day() → today's prices, earnings() → {symbol: {date, when, estimate}}, base(), zone(), clock(), exchange() */
export function createHome({ portfolio, stocks, day, earnings, base, zone, clock, exchange }) {
  /* the trades and the long history only change when someone saves or a new close comes, so the heavy part is kept */
  let kept = null,
    waiting = 0;
  async function calculated(state, today) {
    const prices = await stocks(state),
      key = JSON.stringify([
        state.saved,
        base(),
        today,
        Object.entries(prices).map(([s, a]) => [s, a.date, a.last, a.from, a.div?.length]),
      ]);
    if (kept?.key === key) return kept;
    const market = Object.assign(new Market({ stocks: prices }), { base: base() }),
      R = calculate({ ...state, market }),
      every = [...R.now, ...R.earlier];
    let past;
    try {
      past = memory.history({ stocks: every, weeks: market.weeks(R.first) || [], market, today });
    } catch {
      past = { daily: false, points: [] };
    }
    return (kept = { key, market, R, past, lines: linesOf(state, market), here: new Set(Object.keys(prices)) });
  }
  return async function home({ amounts = false } = {}) {
    const now = clock(),
      today = new Date(now).toLocaleDateString('sv-SE', { timeZone: zone() }),
      market = marketAt(now, exchange()),
      state = await portfolio();
    if (!hasTrades(state)) return { ready: false, market, currency: base() };
    const c = await calculated(state, today);
    /* a new portfolio gets its prices one after another. Until they are all here the numbers are wrong, and Home Assistant never forgets a number.
       A stock that has no price anywhere must not hold up the rest for long */
    if (c.R.now.some((x) => x.sym && !c.here.has(x.sym))) {
      waiting ||= now;
      if (now - waiting < PATIENCE) return { ready: false, market, currency: base() };
    } else waiting = 0;
    const d = day(),
      yahoo = earnings(),
      S = computeLiveSummary({
        R: c.R,
        day: d,
        lines: c.lines,
        market: c.market,
        base: base(),
        earnings: state.earnings || {},
        yahoo,
        todayStr: today,
        past: c.past,
      });
    if (!S) return { ready: false, market, currency: base() };
    const hidden = state.hidden || {},
      shown = c.R.now.filter((x) => !hidden[x.isin]),
      nameOf = (x) => state.labels?.[x.isin] || x.name,
      live = S.anyLive && S.moving,
      points = c.past.points,
      dates = memory.records(points),
      highest = points.reduce((m, p) => Math.max(m, p.level), 0),
      pct = live ? S.dayPct : 0,
      reports = (x) => {
        const own = parseEarning(state.earnings?.[x.isin]),
          y = yahoo[x.sym];
        return own.date >= today
          ? { date: own.date, when: own.when || null, estimate: false }
          : y?.date >= today
            ? { date: y.date, when: y.when || (y.before ? 'before' : null), estimate: !!y.estimate }
            : null;
      };
    return {
      ready: true,
      live: S.anyLive,
      currency: base(),
      market,
      fetched: d?.fetched ?? null,
      day: {
        date: d?.day || market.day,
        pct: round(pct),
        weather: weatherOf(pct),
        currencyPct: live ? round(S.fxPct) : 0,
        ...(amounts ? { change: round(live ? S.dayDiff : 0), currencyChange: round(live ? S.fxDiff : 0) } : {}),
      },
      total: {
        timeWeightedPct: round(S.twrPct, 1),
        gainPct: round(S.totalPct, 1),
        ...(amounts
          ? {
              value: round(S.totalValue),
              gain: round(S.totalGain),
              return: round(S.totalReturn),
              cost: round(c.R.cost),
            }
          : {}),
      },
      /* today counts as a record by the cairn's own rule: a new high, at least four weeks after the one before */
      record:
        live &&
        points.length > 60 &&
        points.at(-1).level * (1 + pct / 100) > highest &&
        (Date.parse(today) - Date.parse(points.findLast((p) => p.level === highest).date)) / 864e5 >= 28,
      stones: dates.length,
      lastRecord: dates.at(-1) || null,
      milestone: S.milestone
        ? {
            pct: round(S.milestone.pct, 1),
            ...(amounts ? { target: S.milestone.target, left: round(S.milestone.diff) } : {}),
          }
        : null,
      stocks: shown.map((x) => {
        const s = S.stocks.get(x.isin),
          e = reports(x);
        return {
          id: x.isin,
          symbol: x.sym || null,
          name: nameOf(x),
          live: !!s?.live,
          pct: s?.live ? round(live ? s.dayPct : 0) : null,
          price: round(s?.price, 4),
          currency: x.currency,
          share: S.totalValue > 0 ? round((s?.value / S.totalValue) * 100, 1) : null,
          visiting: !!s?.live && live && s.dayPct >= 5,
          reportsToday: reportsOn(market.day, {
            own: state.earnings?.[x.isin],
            yahoo: yahoo[x.sym],
            market: marketOfSymbol(x.sym || ''),
          }),
          reported: d?.out?.[x.sym] ?? null,
          earnings: e,
          ...(amounts
            ? {
                value: round(s?.value),
                change: round(live ? s?.dayDiff : 0),
                gain: round(s?.gain),
                gainPct: round(s?.pct, 1),
                quantity: x.quantity,
              }
            : {}),
        };
      }),
    };
  };
}
