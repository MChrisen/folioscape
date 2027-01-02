// The day in numbers, worked out from the trades and the day's prices: what the phone page shows, and what the server tells Home Assistant.
// Pure: no page, no clock and no requests, so both get the same answer as the wall.
import { getBase } from './currency.js';
import { holdingDay, tradesOf } from './day-result.js';
import * as memory from './memory.js';
import { reportsOn } from './reports.js';
/** Reads an earnings entry (plain YYYY-MM-DD string or {date, when}) into {date, when} */
export const parseEarning = (v) =>
  typeof v === 'string'
    ? { date: v, when: '' }
    : v && typeof v === 'object' && typeof v.date === 'string'
      ? { date: v.date, when: v.when === 'before' || v.when === 'after' ? v.when : '' }
      : { date: '', when: '' };
/** Encodes manual earnings while preserving plain YYYY-MM-DD strings when timing is unspecified */
export const encodeEarning = (date, when = '') =>
  !date ? null : when === 'before' || when === 'after' ? { date, when } : date;
const SMALLEST_STEP = { DKK: 1e4, SEK: 1e4, NOK: 1e4, JPY: 1e5 };
/** Next round milestone boulder strictly above x in the given currency */
export function nextMilestone(x, currency = 'DKK') {
  const min = SMALLEST_STEP[currency] || 1e3;
  if (!(x > 0) || x < min) return min;
  let probe = x;
  for (let i = 0; i < 4; i++) {
    const size = 10 ** Math.floor(Math.log10(probe) + 1e-12),
      m = probe / size,
      step = m < 2 ? 0.1 : m < 5 ? 0.2 : 0.5,
      below = memory.roundBelow(probe, currency),
      next = Math.round((below / size + step) * 10) * (size / 10);
    if (next > x * (1 + 1e-9)) return next;
    probe = next;
  }
  return min;
}
/** Merges live api/day prices into calculated portfolio R, plus TWR, total return, movers, visitors, earnings and milestones.
    past: memory.history of the same portfolio, when the caller has it already */
export function computeLiveSummary({
  R,
  day = null,
  lines = [],
  market,
  base = getBase(),
  earnings = {},
  yahoo = {},
  todayStr = new Date().toLocaleDateString('sv-SE'),
  past = null,
}) {
  if (!R) return null;
  const dayStocks = day?.stocks || null,
    hasLive = !!(dayStocks && Object.keys(dayStocks).length > 0),
    stocks = new Map();
  let totalValue = 0,
    prevTotal = 0,
    localDiff = 0,
    result = 0,
    anyLive = false;
  /* on a Saturday the server already has Monday ready, but nothing has moved yet */
  const moving = hasLive && Object.values(dayStocks).some((s) => s.p?.length > 1 || s.price !== s.close);
  /* the same day as on the wall: with today's trades and dividends, and with what has been sold off since yesterday */
  for (const x of [...R.now, ...R.earlier]) {
    const trades = hasLive ? tradesOf(x, lines, day.day || todayStr) : [];
    if (!x.quantity && !trades.length) continue;
    const d = hasLive ? holdingDay(x, { stocks: dayStocks, market, day: day.day || todayStr, trades }) : null;
    if (d) {
      result += d.now - d.before;
      prevTotal += d.before;
      localDiff += d.local;
    }
    if (!x.quantity) continue;
    const known = !!d && !d.without,
      value = known ? d.worth : x.source === 'delisted' ? 0 : x.value,
      gain = known ? value - x.cost : x.gain;
    if (known) anyLive = true;
    if (!d) prevTotal += value;
    totalValue += value;
    stocks.set(x.isin, {
      isin: x.isin,
      name: x.name,
      price: known ? d.raw.price : x.price,
      value,
      dayDiff: known ? d.now - d.before : 0,
      dayPct: known ? (d.s.price / d.s.close - 1) * 100 : 0,
      gain,
      pct: known ? (x.cost > 0 ? (gain / x.cost) * 100 : null) : x.pct,
      live: known,
    });
  }
  const dayDiff = result,
    dayPct = prevTotal > 0 ? (dayDiff / prevTotal) * 100 : 0,
    fxDiff = dayDiff - localDiff,
    fxPct = prevTotal > 0 ? (fxDiff / prevTotal) * 100 : 0,
    totalGain = totalValue - R.cost,
    totalPct = R.cost > 0 ? (totalGain / R.cost) * 100 : null;
  const every = [...R.now, ...R.earlier],
    realised = every.reduce((sum, x) => sum + (x.realised || 0), 0),
    dividend = every.reduce((sum, x) => sum + (x.dividend || 0), 0),
    totalReturn = totalGain + realised + dividend;
  let twrPct = null,
    cairnStones = 0,
    highestEver = totalValue;
  try {
    past ??= memory.history({ stocks: every, weeks: market?.weeks?.(R.first) || [], market, today: todayStr });
    if (past.points.length >= 2) {
      const lastLevel = past.points.at(-1).level;
      if (Number.isFinite(lastLevel) && lastLevel > 0) {
        const liveLevel = anyLive ? lastLevel * (1 + dayPct / 100) : lastLevel;
        twrPct = (liveLevel - 1) * 100;
      }
    }
    cairnStones = memory.records(past.points).length;
    for (const p of past.points) if (p.value > highestEver) highestEver = p.value;
  } catch {
    /* history is optional when market lacks series */
  }
  const movers = anyLive
      ? [...stocks.values()]
          .filter((x) => x.live && (Math.abs(x.dayDiff) >= 1 || Math.abs(x.dayPct) >= 0.05))
          .sort((a, b) => Math.abs(b.dayDiff) - Math.abs(a.dayDiff))
          .slice(0, 2)
      : [],
    visitors = anyLive
      ? [...stocks.values()].filter((x) => x.live && x.dayPct >= 5).sort((a, b) => b.dayPct - a.dayPct)
      : [],
    earningsToday = R.now.filter((x) => {
      const own = parseEarning(earnings[x.isin]).date || undefined;
      return reportsOn(todayStr, { own, yahoo: yahoo[x.sym] });
    });
  let nextEarnings = null;
  for (const x of R.now) {
    const own = parseEarning(earnings[x.isin]).date,
      y = yahoo[x.sym]?.date,
      d = own && own > todayStr ? own : y && y > todayStr ? y : null;
    if (d && (!nextEarnings || d < nextEarnings.date)) nextEarnings = { name: x.name, date: d, isin: x.isin };
  }
  const target = nextMilestone(highestEver, base),
    milestone =
      totalValue > 0 && target > totalValue
        ? { target, diff: target - totalValue, pct: ((target - totalValue) / totalValue) * 100 }
        : null;
  return {
    anyLive,
    moving,
    totalValue,
    prevTotal,
    dayDiff,
    dayPct,
    localDiff,
    fxDiff,
    fxPct,
    totalGain,
    totalPct,
    realised,
    dividend,
    totalReturn,
    twrPct,
    stocks,
    movers,
    visitors,
    earningsToday,
    nextEarnings,
    cairnStones,
    milestone,
  };
}
