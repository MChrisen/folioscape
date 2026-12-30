// What one holding has done today, also when it has been bought, sold or gone ex-dividend since yesterday.
// The board and the settings page both ask here, so the wall and the phone never tell two different stories.
import { dayRate } from './currency.js';
import { divOn } from './portfolio/prices.js';
import { owned } from './memory.js';
import { plusDays } from './memory-days.js';

/** On the ex-dividend day the share opens lower by the dividend. It is added back, so the drop never looks like a crash.
    The first point (slot 0) is always yesterday's last price, so nothing is added to that one, nor before the share has traded */
export function withoutDividend(s, dividend) {
  if (!(dividend > 0)) return s;
  const traded = s.p?.some(([slot]) => slot > 0) || s.price !== (s.p?.at(-1)?.[1] ?? s.close);
  if (!traded) return s;
  return {
    ...s,
    price: s.price + dividend,
    p: (s.p || []).map(([slot, price]) => [slot, slot > 0 ? price + dividend : price]),
  };
}
/* the average of some trades: {base: in the base currency, own: in the share's own, rate}. A trade without a price counts as made at the last close */
function average(trades, x, { stocks, market, day }, v, close) {
  let n = 0,
    base = 0,
    own = 0,
    rate = 0;
  for (const l of trades) {
    const q = l.quantity || 0;
    if (!(q > 0)) continue;
    let b = close * v.close,
      o = close,
      r = v.close;
    if (l.price > 0) {
      const c = l.currency || x.currency,
        known = l.rate && l.rateTo === market.base;
      r = known
        ? l.rate
        : c === x.currency
          ? v.price || v.close
          : dayRate(stocks, c, market.base)?.price || market.currency(c, day) || v.price || v.close;
      b = l.price * r;
      o = known || c === x.currency ? l.price : b / (v.price || v.close || 1);
    }
    n += q;
    base += q * b;
    own += q * o;
    rate += q * r;
  }
  return n ? { base: base / n, own: own / n, rate: rate / n } : { base: close * v.close, own: close, rate: v.close };
}
/** Today's trades of a holding */
export const tradesOf = (x, lines, day) =>
  lines.filter(
    (l) =>
      l.date === day &&
      (l.kind === 'buy' || l.kind === 'sell') &&
      l.quantity > 0 &&
      (l.isin === x.isin || (x.sym && l.ysym === x.sym)),
  );
/** One holding's day, in the base currency. at: {stocks: the server's prices, market, day, trades: today's trades of this holding}
    → null when there is nothing to say, otherwise {before, now, local, worth, …}
    before: what the day is measured from: yesterday's value, and the purchase price of what was bought today
    now − before: the day's result, also of what has been sold · local: the same without the movement of the currency
    worth: what the shares that are still owned are worth, at the price they trade at · without: there are no prices today */
export function holdingDay(x, at) {
  const { stocks, market, day, trades = [] } = at,
    raw = x.sym && stocks[x.sym],
    v = dayRate(stocks, x.currency, market.base),
    sells = trades.filter((l) => l.kind === 'sell'),
    started = trades.length ? owned(x, plusDays(day, -1)) : x.quantity,
    sum = (l) => l.reduce((s, t) => s + t.quantity, 0);
  if (!raw || !v) {
    if (x.quantity > 0) return { without: true, before: x.value, now: x.value, local: 0, worth: x.value };
    /* sold off completely, and the server no longer asks for its price: the day's gain up to the sale still counts */
    const series = x.sym && market.series(x.sym),
      close = series ? (series.date === day ? series.previous : series.last) : 0,
      rate = v?.close || market.currency(x.currency, day) || 0,
      q = Math.min(started, sum(sells));
    if (!(q > 0 && close > 0 && rate > 0)) return null;
    const before = q * close * rate,
      now = q * average(sells, x, at, { close: rate, price: rate }, close).base;
    return { without: true, before, now, local: now - before, worth: 0 };
  }
  const s = withoutDividend(raw, x.sym ? divOn(market.series(x.sym), day) : 0),
    buys = trades.filter((l) => l.kind === 'buy'),
    bought = sum(buys),
    sold = sum(sells),
    oldSold = Math.min(started, sold),
    kept = Math.min(x.quantity, Math.max(0, started - oldSold)),
    fresh = Math.min(bought, Math.max(0, x.quantity - kept)),
    old = x.quantity - fresh,
    freshSold = Math.min(bought - fresh, sold - oldSold),
    buy = average(buys, x, at, v, s.close),
    sell = average(sells, x, at, v, s.close),
    close = s.close * v.close;
  return {
    raw,
    s,
    v,
    old,
    fresh,
    oldSold,
    freshSold,
    buy,
    sell,
    before: (old + oldSold) * close + (fresh + freshSold) * buy.base,
    now: (old + fresh) * s.price * v.price + (oldSold + freshSold) * sell.base,
    local:
      old * (s.price - s.close) * v.close +
      fresh * (s.price - buy.own) * buy.rate +
      oldSold * (sell.own - s.close) * v.close +
      freshSold * (sell.own - buy.own) * buy.rate,
    worth: x.quantity * raw.price * v.price,
  };
}
