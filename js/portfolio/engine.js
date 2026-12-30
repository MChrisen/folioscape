// The portfolio calculated from the brokers' lines. Pure functions: the same lines and the same prices always give the same answer.
// The ISIN is the identity. quantity is the actual number of shares on the day; the factor for later stock splits is only applied when quantity is multiplied by Yahoo's prices.
import { days, plusDays } from './read.js';
import { known, SHIFT, yahoo, american, namePlate, shortName } from './stocks.js';
import { t as tx, shares as pcs, date as dateText } from '../i18n.js';
import { money, price } from '../currency.js';
import { accountName } from './accounts.js';
import { manualLines, identify } from './manual.js';
const EPS = 1e-6,
  equal = (a, b) => Math.abs(a - b) <= EPS * Math.max(1, Math.abs(a), Math.abs(b)),
  sum = (a, f) => a.reduce((s, x) => s + f(x), 0),
  median = (a) => {
    a = [...a].sort((x, y) => x - y);
    return a.length ? a[a.length >> 1] : null;
  };
const zeroRow = (l) =>
  (l.kind === 'buy' || l.kind === 'sell') &&
  !l.id &&
  !l.money &&
  !l.general; /* the broker's own bookkeeping: shares are moved, but no money */

/** Combines the files. The same line in two exports is counted once; two identical trades in the same export are counted twice. */
export function collect(files) {
  const all = new Map();
  for (const f of [...files].sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : 0))) {
    const her = new Map();
    for (const l of f.lines) {
      const n = l.general
          ? `g|${l.m}|${l.isin}|${l.id || ''}|${l.date}|${l.time || ''}|${l.kind}|${l.quantity}|${l.price}`
          : l.m === 'nordnet'
            ? l.id
              ? `n|${l.account}|${l.id}`
              : `n|${l.account}|${l.date}|${l.kind}|${l.isin || ''}|${l.quantity || 0}|${l.amount || 0}`
            : l.id
              ? `s|${l.id}|${l.text}|${l.money}`
              : `s|${l.date}|${l.kind}|${l.text}|${l.money}`,
        a = her.get(n);
      a ? a.push(l) : her.set(n, [l]);
    }
    for (const [n, a] of her) {
      const b = all.get(n);
      all.set(n, b && b.length > a.length ? [...a, ...b.slice(a.length)] : a);
    }
  }
  return [...all.values()].flat();
}

const RANK = { split: 0, replace: 1, transfer: 2, buy: 3, in: 3, sell: 4, out: 4, switch: 5, cash: 6 };
const order = (a, b) =>
  a.date < b.date
    ? -1
    : a.date > b.date
      ? 1
      : (RANK[a.kind] === 0 ? 0 : 1) - (RANK[b.kind] === 0 ? 0 : 1) ||
        /* only Saxo's and Nordnet's own ids follow the time of day. Those of trades typed in are random */
        (a.general && b.general ? (RANK[a.kind] ?? 9) - (RANK[b.kind] ?? 9) : 0) ||
        (a.id && b.id && a.m === b.m ? a.id.length - b.id.length || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : 0) ||
        (RANK[a.kind] ?? 9) - (RANK[b.kind] ?? 9);

/* ---- currency: what did the foreign money that was traded for cost in the account's home currency? ---- */
/* Money in and out of a currency account is paired in order. A trade gets the rate that the same money was exchanged at, even when the exchange only happens afterwards. The rest use the broker's middle rate. */
function convert(lines, market) {
  const homeByAccount = new Map();
  for (const l of lines) {
    if (!l.account || homeByAccount.has(l.account)) continue;
    if (l.moneyCurrency) homeByAccount.set(l.account, l.moneyCurrency);
    else if (l.money && l.amountCurrency) homeByAccount.set(l.account, l.amountCurrency);
  }
  const homeOf = (l) => homeByAccount.get(l.account) || l.moneyCurrency || 'DKK',
    accounts = new Map(),
    rateOf = (l) => l.bankRate || market.rate(l.amountCurrency, homeOf(l), l.date),
    settled = new Map();
  for (const l of lines)
    if (l.kind === 'exchange' && l.amountCurrency === homeOf(l)) settled.set(l.account + l.voucher, Math.abs(l.amount));
  for (const l of lines.filter((l) => l.amountCurrency && l.amountCurrency !== homeOf(l) && l.amount).sort(order)) {
    const n = l.account + l.amountCurrency,
      k = accounts.get(n) || [];
    accounts.set(n, k);
    const post = {
      l,
      home: homeOf(l),
      rest: Math.abs(l.amount),
      sign: Math.sign(l.amount),
      fast:
        l.kind === 'exchange'
          ? settled.has(l.account + l.voucher)
            ? settled.get(l.account + l.voucher) / Math.abs(l.amount)
            : rateOf(l)
          : null,
      money: 0,
    };
    for (const p of k) {
      if (post.rest < EPS) break;
      if (p.sign === post.sign || p.rest < EPS) continue;
      const x = Math.min(p.rest, post.rest);
      post.money += x * (p.fast ?? rateOf(l));
      p.money += x * (post.fast ?? rateOf(p.l));
      p.rest -= x;
      post.rest -= x;
    }
    k.push(post);
  }
  const out = new Map();
  for (const k of accounts.values())
    for (const p of k) out.set(p.l, { amount: p.sign * (p.money + p.rest * (rateOf(p.l) || 0)), currency: p.home });
  return out;
}

/* The rate the bank itself used, as units of the account's currency for one unit of the share's. Danish files write it that way round, English ones the other; the market tells which */
function bankRate(l, K, market) {
  if (!l.bankRate) return null;
  const m = market.rate(l.currency, K, l.date);
  if (!m) return null;
  return [l.bankRate, 1 / l.bankRate].find((s) => Math.abs(s / m - 1) < 0.08) || null;
}

/* ---- the calculation itself ---- */
export function calculate({ files, manual = [], corrections = {}, market }) {
  const R = { split: {}, paid: {}, price: {}, became: {}, seen: {}, ...corrections },
    look = [],
    notes = [],
    fromFiles = identify(collect(files), R),
    hand = manualLines(manual, fromFiles, market, R),
    lines = [...fromFiles, ...hand.lines].sort(order),
    fx = convert(
      lines.filter((l) => !l.general),
      market,
    );
  /* What a line cost or gave, in the base currency. The bank's own amount is used when it is in that currency. When it is not, it is converted: with the bank's own rate if the file has one that fits, otherwise with the week's market rate, and then it counts as approximate */
  const B = market.base,
    roughly = new Set(),
    homeOf = (l) => l.moneyCurrency || 'DKK',
    moneyOf = (l) => {
      if (l.money) {
        const K = homeOf(l),
          a = Math.abs(l.money);
        if (K === B) return a;
        if (l.amountCurrency === B && l.amount) return Math.abs(l.amount);
        if (l.currency === B) {
          const s = bankRate(l, K, market);
          if (s) return a / s;
        }
        roughly.add(l);
        return a * (market.rate(K, B, l.date) || 0);
      }
      if (fx.has(l)) {
        if (l.amountCurrency === B) return Math.abs(l.amount);
        const f = fx.get(l),
          a = Math.abs(f.amount);
        if (B === f.currency) return a;
        roughly.add(l);
        return a * (market.rate(f.currency, B, l.date) || 0);
      }
      const s =
        l.rate && l.rateTo === B
          ? l.rate
          : (B === homeOf(l) && !l.general && l.bankRate) || market.currency(l.currency, l.date);
      if (!s || !l.price) return 0;
      const f = l.fee ? l.fee * (l.feeCur === l.currency ? s : market.currency(l.feeCur, l.date) || 0) : 0;
      return Math.max(0, l.quantity * l.price * s + (l.kind === 'sell' ? -f : f));
    };
  notes.push(...hand.notes);
  look.push(...hand.look);
  /* who is the stock? */
  const stocks = new Map();
  for (const l of lines) {
    if (!l.isin) continue;
    const s = namePlate(l.name),
      a = stocks.get(l.isin) || { isin: l.isin, lines: [] };
    stocks.set(l.isin, a);
    a.lines.push(l);
    if (s.name) a.fullName = s.name;
    if (s.delisted) a.delisted = s.delisted;
    if (s.newestSym) a.new = s.newestSym;
    if (l.sym && (!a.sym || american(l.sym) || !american(a.sym))) a.sym = l.sym;
    if (l.ysym) a.ysym = l.ysym;
  }
  for (const a of stocks.values()) {
    const e = R.price[a.isin];
    a.y = e?.sym || known(a.isin)?.sym || yahoo(a.new || a.sym) || a.ysym || R.found?.[a.isin] || null;
    a.name = shortName(a.fullName, a.isin, a.y);
  }
  const name = (i) => stocks.get(i)?.name || known(i)?.name || i;

  /* bookkeeping without money: pairs that cancel each other, splits in two rows and changes of ISIN */
  const H = [],
    switches = [],
    used = new Set(),
    shift = lines.filter((l) => zeroRow(l) || l.kind === 'splitIn' || l.kind === 'splitOut'),
    isIn = (l) => l.kind === 'buy' || l.kind === 'splitIn',
    own = {};
  for (const u of shift) {
    if (isIn(u) || used.has(u)) continue;
    const k = shift.filter(
      (i) =>
        isIn(i) &&
        !used.has(i) &&
        i.m === u.m &&
        (i.kind === 'buy') === (u.kind === 'sell') &&
        days(i.date, u.date) <= 5,
    );
    const same = k.find((i) => i.isin === u.isin && equal(i.quantity, u.quantity)) || k.find((i) => i.isin === u.isin),
      i =
        same ||
        k.find(
          (i) =>
            u.kind === 'splitOut' ||
            Math.abs(i.quantity * i.price - u.quantity * u.price) <= 0.02 * u.quantity * u.price,
        );
    if (!i) continue;
    used.add(u).add(i);
    if (!same) switches.push({ from: u.isin, to: i.isin, ratio: i.quantity / u.quantity, date: u.date, m: u.m });
    else if (!equal(i.quantity, u.quantity))
      (own[u.isin] ??= []).push({ date: u.date, ratio: i.quantity / u.quantity, m: u.m });
    else
      notes.push({
        kind: 'bogfoert',
        isin: u.isin,
        date: u.date,
        rows: 2,
        text: tx('note.booked', { count: pcs(u.quantity), name: name(u.isin) }),
      });
  }
  const swaps = lines.filter((l) => l.kind === 'swap' && l.isin);
  for (const l of lines) {
    if (!l.isin || used.has(l)) continue;
    if (zeroRow(l) || l.kind === 'splitIn') {
      const b = swaps.filter((b) => b.m === l.m && days(b.date, l.date) <= 10),
        her = b.find((b) => b.isin === l.isin);
      if (!isIn(l)) {
        H.push({ ...l, kind: 'out' });
        continue;
      }
      if (her) {
        H.push({ ...l, kind: 'replace' });
        notes.push({ kind: 'swap', isin: l.isin, date: l.date, rows: 1, text: tx('note.exchange', { text: l.text }) });
      } else if (b.length === 1)
        switches.push({ from: b[0].isin, to: l.isin, quantity: l.quantity, date: l.date, m: l.m });
      else H.push({ ...l, kind: 'in', free: !l.price });
      continue;
    }
    if (l.kind === 'splitOut') {
      H.push({ ...l, kind: 'out' });
      continue;
    }
    if (l.kind === 'buy' || l.kind === 'sell' || l.kind === 'in' || l.kind === 'out') H.push(l);
    else if (l.kind === 'swap' && l.money > 0) H.push({ ...l, kind: 'cash' });
    else if (l.kind === 'unknown')
      look.push({
        kind: 'text',
        severity: 'check',
        id: `text|${l.isin}|${l.date}|${l.text}`,
        isin: l.isin,
        heading: tx('look.unread', { name: name(l.isin) }),
        text: tx('look.unread.text', { text: l.text || '', date: dateText(l.date) }),
      });
  }
  /* transfers between two brokers that have both been read in: the shares keep their purchase price */
  for (const i of H.filter((l) => l.kind === 'in')) {
    const u = H.find(
      (l) => l.kind === 'out' && l.isin === i.isin && equal(l.quantity, i.quantity) && days(l.date, i.date) <= 30,
    );
    if (!u) continue;
    H.splice(H.indexOf(u), 1);
    H.splice(H.indexOf(i), 1);
    H.push({ ...i, kind: 'transfer', from: u.m, date: u.date < i.date ? u.date : i.date });
  }

  /* stock splits. The broker often only writes that there has been one; the ratio comes from the price series, otherwise from your own trade prices, otherwise from the user */
  const rawFactor = (a, d, earlier) =>
    median(
      a.lines
        .filter(
          (l) =>
            l.price > 0 &&
            (l.kind === 'buy' || l.kind === 'sell') &&
            (earlier ? l.date < d : l.date >= d) &&
            days(l.date, d) < 500,
        )
        .map((l) => {
          const k = market.price(a.y, l.date),
            v = market.currency(l.currency, l.date),
            w = market.currency(market.series(a.y)?.v, l.date);
          return k && v && w ? (l.price * v) / (k * w) : null;
        })
        .filter(Boolean),
    );
  /* 1.032 for 1 is not a split, but Yahoo's correction of the price after a spin-off: it changes the price series, not the number of shares */
  const real = (f) =>
      [f, 1 / f].some((x) => x > 1 && [1, 2, 3, 4, 5, 10, 20].some((q) => Math.abs(x * q - Math.round(x * q)) < 1e-3)),
    fromMarket = (y) =>
      (market.series(y)?.s || []).map(([date, ratio]) => ({ date, ratio, source: 'market', onlyPrice: !real(ratio) }));
  for (const a of stocks.values()) {
    const M = fromMarket(a.y);
    a.splits = [...M];
    a.own = own[a.isin] || [];
    for (const e of a.own) if (!M.some((s) => days(s.date, e.date) <= 14)) a.splits.push({ ...e, source: 'file' });
    const set = [];
    for (const l of a.lines.filter((l) => l.kind === 'split')) {
      if (set.some((d) => days(d, l.date) <= 14)) continue;
      set.push(l.date);
      const id = `${a.isin}|${l.date}`;
      if (R.split[id]) {
        a.splits = a.splits.filter((s) => days(s.date, l.date) > 14);
        a.splits.push({ date: l.date, ratio: +R.split[id], source: 'corrected', id });
        continue;
      }
      if (a.splits.some((s) => !s.onlyPrice && days(s.date, l.date) <= 14)) continue;
      if (l.ratio) {
        a.splits.push({ date: l.date, ratio: l.ratio, source: 'file' });
        continue;
      }
      const f = rawFactor(a, l.date, true),
        e = rawFactor(a, l.date, false) ?? 1,
        g =
          f &&
          [2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 25, 30, 50, 1.5]
            .flatMap((x) => [x, 1 / x])
            .find((x) => Math.abs(f / e / x - 1) < 0.14);
      if (g) {
        a.splits.push({ date: l.date, ratio: g, source: 'handler' });
        continue;
      }
      a.splits.push({ date: l.date, ratio: null, source: 'missing', id });
    }
    a.splits.sort((x, y) => (x.date < y.date ? -1 : 1));
  }

  /* new ISINs: first the known ones, then the user's own, and finally those the arithmetic itself reveals */
  const last = (i, f = () => true) => stocks.get(i)?.lines.filter(f).at(-1)?.date,
    shiftDate = (from, to) =>
      swaps.filter((b) => b.isin === from).at(-1)?.date ||
      stocks.get(to)?.lines.find((l) => l.date >= last(from))?.date ||
      plusDays(last(from), 1);
  for (const [from, to, ratio] of [
    ...SHIFT,
    ...Object.entries(R.became)
      .filter(([, t]) => t !== 'away')
      .map(([f, t]) => [f, t, 1]),
  ])
    if (stocks.has(from) && !switches.some((s) => s.from === from)) {
      /* the user writes a symbol: it can be a stock from the files, a known stock or a completely new one */
      const holder = stocks.has(to) ? stocks.get(to) : [...stocks.values()].find((a) => a.isin !== from && a.y === to);
      let t = holder?.isin;
      if (!t) {
        const k = known(to) || known(null, to) || { isin: 'SYM:' + to, sym: to, name: to };
        t = k.isin;
        stocks.set(k.isin, { isin: k.isin, lines: [], y: k.sym, name: k.name, splits: fromMarket(k.sym), own: [] });
      }
      const d = shiftDate(from, t);
      /* if the change was also a split that the price series knows, it does not count twice */ switches.push({
        from,
        to: t,
        ratio: stocks.get(t).splits.some((s) => days(s.date, d) <= 14) ? 1 : ratio,
        date: d,
        known: true,
      });
    }
  let res;
  for (let i = 0; i < 8; i++) {
    res = run();
    const n = guessShift(res);
    if (!n) break;
    switches.push(n);
  }

  function run() {
    const S = new Map(),
      missing = [],
      moved = [],
      load = (isin, m) => {
        const n = isin + '|' + m;
        let s = S.get(n);
        if (!s) S.set(n, (s = { isin, m, q: 0, k: 0, real: 0, dividends: 0, bought: 0, sold: 0, history: [] }));
        return s;
      };
    const L = [...H, ...switches.map((s) => ({ ...s, kind: 'switch', s }))];
    for (const a of stocks.values())
      for (const s of a.splits)
        if (s.ratio && !s.onlyPrice)
          L.push({
            kind: 'split',
            isin: a.isin,
            date: s.date,
            ratio: s.ratio,
            except: s.source === 'market' ? a.own.filter((e) => days(e.date, s.date) <= 14).map((e) => e.m) : null,
          });
    for (const a of stocks.values())
      for (const e of a.own)
        if (a.splits.some((s) => s.source === 'market' && days(s.date, e.date) <= 14))
          L.push({ kind: 'split', isin: a.isin, date: e.date, ratio: e.ratio, only: e.m });
    L.sort(order);
    const write = (s, d) => {
      const t = s.history.at(-1);
      t && t[0] === d ? ((t[1] = s.q), (t[2] = s.k)) : s.history.push([d, s.q, s.k]);
    };
    const take = (s, n, l) => {
      if (n > s.q + EPS * Math.max(1, n)) {
        missing.push({ isin: s.isin, m: s.m, date: l.date, quantity: n - Math.max(0, s.q) });
      }
      const part = s.q > 0 ? Math.min(1, n / s.q) : 0,
        k = s.k * part;
      s.k -= k;
      s.q = equal(s.q, n) ? 0 : Math.max(0, s.q - n);
      if (!s.q) s.k = 0;
      return k;
    };
    for (const l of L) {
      if (l.kind === 'split') {
        for (const s of S.values())
          if (s.isin === l.isin && s.q > 0 && !l.except?.includes(s.m) && (!l.only || l.only === s.m)) {
            s.q *= l.ratio;
            if (Math.abs(s.q - Math.round(s.q)) < 1e-4) s.q = Math.round(s.q);
            write(s, l.date);
          }
        continue;
      }
      if (l.kind === 'switch') {
        for (const s of [...S.values()])
          if (s.isin === l.from && s.q > 0 && (!l.m || l.m === s.m)) {
            const t = load(l.to, s.m);
            const f = l.ratio || l.quantity / s.q;
            t.q += s.q * f;
            t.k += s.k;
            if (Math.abs(t.q - Math.round(t.q)) < 1e-4) t.q = Math.round(t.q);
            l.s.happened = [s.q, s.q * f];
            s.q = 0;
            s.k = 0;
            write(s, l.date);
            write(t, l.date);
          }
        continue;
      }
      const s = load(l.isin, l.m);
      if (l.kind === 'buy') {
        s.q += l.quantity;
        s.k += moneyOf(l);
        s.bought += moneyOf(l);
      } else if (l.kind === 'sell') {
        const k = take(s, l.quantity, l);
        s.real += moneyOf(l) - k;
        s.sold += moneyOf(l);
      } else if (l.kind === 'replace') {
        if (s.q > 0) s.q = l.quantity;
      } else if (l.kind === 'cash') {
        if (switches.some((x) => x.from === l.isin)) {
          const k = Math.min(s.k, moneyOf(l));
          s.k -= k;
          s.real += moneyOf(l) - k;
        } else {
          s.real += moneyOf(l) - s.k;
          s.q = 0;
          s.k = 0;
        }
        s.sold += moneyOf(l);
      } else if (l.kind === 'transfer') {
        const f = load(l.isin, l.from),
          k = take(f, l.quantity, l);
        s.q += l.quantity;
        s.k += k;
        write(f, l.date);
      } else if (l.kind === 'out') {
        take(s, l.quantity, l);
        moved.push({ l, out: true });
      } else if (l.kind === 'in') {
        const id = `${l.isin}|${l.date}|${l.quantity}`,
          own = R.paid[id],
          p = own ?? (l.free ? 0 : (l.price ?? 0)),
          v = market.currency(l.currency, l.date) || (B === homeOf(l) && l.bankRate) || 1;
        s.q += l.quantity;
        s.k += l.quantity * p * v;
        s.bought += l.quantity * p * v;
        moved.push({ l, id, own, p });
      }
      write(s, l.date);
    }
    return { S, missing, moved };
  }
  /* if more have been sold than bought, and exactly that number is left over in a stock that has been merged with another, it is the same stock with a new name */
  function guessShift({ S, missing }) {
    for (const x of missing)
      for (const s of S.values()) {
        if (s.isin === x.isin || s.m !== x.m || s.q <= 0 || switches.some((k) => k.from === s.isin)) continue;
        const b = swaps.filter((b) => b.isin === s.isin && b.date <= x.date).at(-1),
          lastDate = last(s.isin),
          sameName = name(s.isin).split(' ')[0].toLowerCase() === name(x.isin).split(' ')[0].toLowerCase();
        if (!b && !(sameName && lastDate <= x.date)) continue;
        const f = x.quantity / s.q,
          neat = [1, 2, 3, 4, 5, 10, 20, 0.5, 0.25, 0.2, 0.1, 0.05].find((p) => Math.abs(f / p - 1) < 1e-4);
        if (neat)
          return { from: s.isin, to: x.isin, ratio: neat, date: b?.date || plusDays(lastDate, 1), calculated: true };
      }
    return null;
  }

  /* ---- what needs a look ---- */
  for (const l of lines)
    if (l.kind === 'dividend' && l.isin) {
      const s = res.S.get(l.isin + '|' + l.m);
      if (s) s.dividends += (Math.sign(l.money || l.amount || 0) || 1) * moneyOf(l);
    }
  const { S, missing, moved } = res;
  for (const x of missing)
    look.push({
      kind: 'missing',
      severity: 'error',
      id: `missing|${x.isin}|${x.date}`,
      isin: x.isin,
      date: x.date,
      m: x.m,
      heading: tx('look.missing', { name: name(x.isin) }),
      text: tx('look.missing.text', { date: dateText(x.date), count: pcs(x.quantity) }),
    });
  for (const a of stocks.values())
    for (const s of a.splits)
      if (
        s.source === 'missing' &&
        [...S.values()].some(
          (t) =>
            t.isin === a.isin &&
            t.history.some(([d, q], i) => q > 0 && d <= s.date && (t.history[i + 1]?.[0] ?? '9') > s.date),
        )
      )
        look.push({
          kind: 'split',
          severity: 'error',
          id: `split|${s.id}`,
          isin: a.isin,
          heading: tx('look.split', { name: a.name }),
          text: tx('look.split.text', { date: dateText(s.date) }),
          field: { kind: 'split', key: s.id, label: tx('look.split.field') },
        });
  for (const f of moved) {
    const n = name(f.l.isin);
    if (f.out) {
      look.push({
        kind: 'moved',
        severity: 'check',
        id: `out|${f.l.isin}|${f.l.date}|${f.l.quantity}`,
        isin: f.l.isin,
        heading: tx('look.out', { count: pcs(f.l.quantity), name: n }),
        text: tx('look.out.text', { account: accountName(f.l.m), date: dateText(f.l.date) }),
      });
      continue;
    }
    if (f.l.free && f.own === undefined) {
      look.push({
        kind: 'free',
        severity: 'check',
        id: `free|${f.id}`,
        isin: f.l.isin,
        heading: tx('look.free', { count: pcs(f.l.quantity), name: n }),
        text: tx('look.free.text', { date: dateText(f.l.date), zero: money(0) }),
        field: { kind: 'paid', key: f.id, label: tx('look.price.field', { currency: f.l.currency || B }), value: 0 },
      });
      continue;
    }
    look.push({
      kind: 'moved',
      severity: 'check',
      id: `in|${f.id}`,
      isin: f.l.isin,
      corrected: f.own !== undefined,
      heading: tx('look.in', { count: pcs(f.l.quantity), name: n }),
      text: tx('look.in.text', { account: accountName(f.l.m), date: dateText(f.l.date) }),
      field: { kind: 'paid', key: f.id, label: tx('look.price.field', { currency: f.l.currency || B }), value: f.p },
    });
  }
  for (const s of S.values()) {
    const b = swaps.filter((b) => b.isin === s.isin).at(-1);
    if (s.q > 0 && b && !switches.some((k) => k.from === s.isin) && R.became[s.isin] !== 'away')
      look.push({
        kind: 'became',
        severity: 'error',
        id: `after|${s.isin}`,
        isin: s.isin,
        heading: tx('look.became', { name: name(s.isin) }),
        text: tx('look.became.text', { text: b.text, date: dateText(b.date), count: pcs(s.q) }),
        field: { kind: 'became', key: s.isin, label: tx('look.became.field') },
      });
    if (R.became[s.isin] === 'away') {
      s.q = 0;
      s.k = 0;
    }
  }
  /* Nordnet itself writes how many you have after each trade. It is a free check */
  for (const a of stocks.values()) {
    const n = new Map();
    for (const l of a.lines) if (l.m === 'nordnet' && l.total !== undefined) n.set(l.account, l);
    if (!n.size) continue;
    const l = [...n.values()].reduce((x, y) => (x.date > y.date ? x : y)),
      theirs = sum([...n.values()], (l) => l.total),
      t = S.get(a.isin + '|nordnet')
        ?.history.filter(([d]) => d <= l.date)
        .at(-1);
    const ours = t?.[1] ?? 0;
    a.check = equal(theirs, ours);
    if (!a.check && !switches.some((k) => k.from === a.isin || k.to === a.isin))
      look.push({
        kind: 'check',
        severity: 'error',
        id: `check|${a.isin}|${l.date}`,
        isin: a.isin,
        heading: tx('look.count', { name: a.name }),
        text: tx('look.count.text', { theirs: pcs(theirs), date: dateText(l.date), ours: pcs(ours) }),
      });
  }

  /* ---- the stocks as they are shown: old names are counted under the new one ---- */
  const end = (i) => {
      for (let n = 0; n < 9; n++) {
        const s = switches.find((s) => s.from === i && s.happened);
        if (!s) return i;
        i = s.to;
      }
      return i;
    },
    groups = new Map();
  for (const a of stocks.values()) {
    const r = end(a.isin),
      g = groups.get(r) || { isin: r, parts: [] };
    g.parts.push(a);
    groups.set(r, g);
  }
  const out = [];
  for (const g of groups.values()) {
    const a = stocks.get(g.isin),
      T = [...S.values()].filter((s) => g.parts.some((d) => d.isin === s.isin));
    if (!T.some((s) => s.bought || s.q || s.sold)) continue;
    const own = g.parts
        .flatMap((d) => d.lines.filter((l) => l.price > 0 && ['buy', 'sell', 'in'].includes(l.kind)))
        .sort(order),
      later = (d, b = a) => b.splits.filter((s) => s.ratio && s.date > d).reduce((f, s) => f * s.ratio, 1),
      hs = own.at(-1),
      /* how many shares of today's one from before the changes of name has become, also when only the numbers in the file tell */
      became = (isin, m, n = 0) => {
        const k = n < 9 && isin !== g.isin && switches.find((k) => k.from === isin && (!k.m || k.m === m));
        return k ? (k.ratio || (k.happened ? k.happened[1] / k.happened[0] : 1)) * became(k.to, m, n + 1) : 1;
      };
    /* does the price series fit the prices actually traded at? Otherwise the symbol has moved on to another company */
    const sample = median(
        a.lines
          .filter((l) => l.price > 0 && (l.kind === 'buy' || l.kind === 'sell'))
          .map((l) => {
            const k = market.price(a.y, l.date),
              v = market.currency(l.currency, l.date),
              w = market.currency(market.series(a.y)?.v, l.date);
            return k && v && w ? (l.price * v) / later(l.date) / (k * w) : null;
          })
          .filter(Boolean),
      ),
      e = R.price[g.isin],
      series =
        !e?.sym && sample && (sample < 0.55 || sample > 1.8)
          ? null
          : market.series(a.y); /* a symbol the user has chosen themselves stands */
    const x = {
      isin: g.isin,
      name: a.name,
      fullName: a.fullName || a.name,
      sym: series ? a.y : null,
      wants: a.y && !market.series(a.y) ? a.y : null /* the symbol whose prices are not here yet */,
      symbol: (a.y || '').replace(/\..*$/, '') || null,
      delisted: a.delisted || null,
      wasCalled: g.parts.filter((d) => d !== a).map((d) => d.name),
      splits: a.splits.filter((s) => s.ratio && !s.onlyPrice),
      bought: sum(T, (s) => s.bought),
      sold: sum(T, (s) => s.sold),
      realised: sum(T, (s) => s.real),
      dividend: sum(T, (s) => s.dividends),
      quantity: sum(T, (s) => s.q),
      cost: sum(T, (s) => s.k),
      atBroker: [...new Set(['saxo', 'nordnet', ...T.map((s) => s.m)])]
        .map((m) => ({
          m,
          quantity: sum(
            T.filter((s) => s.m === m),
            (s) => s.q,
          ),
          cost: sum(
            T.filter((s) => s.m === m),
            (s) => s.k,
          ),
        }))
        .filter((v) => v.quantity > 0),
      first: own[0]?.date || T.map((s) => s.history[0]?.[0]).sort()[0],
      last: own.at(-1)?.date,
      trades: own.length,
      histories: T.map((s) => ({
        history: s.history,
        factor: (d) => later(d, stocks.get(s.isin)) * became(s.isin, s.m),
      })),
      own: own.map((l) => [
        l.date,
        l.price * (market.currency(l.currency, l.date) || (B === homeOf(l) && l.bankRate) || 1),
      ]),
      undated: !!own[0]?.undated,
    };
    if (e?.price) {
      x.price = e.price;
      x.currency = hs?.currency || B;
      x.source = 'corrected';
    } else if (series) {
      x.price = series.last;
      x.currency = series.v;
      x.source = 'market';
      x.priceDate = series.date;
      x.previous = series.previous;
    } else if (x.quantity > 0 && a.delisted) {
      x.price = 0;
      x.currency = 'USD';
      x.source = 'delisted';
    } else if (hs) {
      x.price = hs.price / later(hs.date);
      x.currency = hs.currency;
      x.source = 'trade';
      x.priceDate = hs.date;
    }
    x.value = x.quantity * (x.price || 0) * (market.currency(x.currency) || 0);
    x.gain = x.value - x.cost;
    x.pct = x.cost > 0 ? (x.gain / x.cost) * 100 : null;
    for (const v of x.atBroker) {
      v.value = (x.value * v.quantity) / x.quantity;
      v.gain = v.value - v.cost;
    }
    if (x.quantity > 0 && x.source !== 'market' && x.source !== 'corrected')
      look.push({
        kind: 'price',
        severity: 'error',
        id: `price|${g.isin}`,
        isin: g.isin,
        heading: a.delisted ? tx('look.delisted', { name: x.name }) : tx('look.noPrice', { name: x.name }),
        text: a.delisted
          ? tx('look.delisted.text', { date: dateText(a.delisted), zero: money(0) })
          : x.priceDate
            ? tx('look.noPrice.text', { price: price(x.price, x.currency), date: dateText(x.priceDate) })
            : '',
        field: { kind: 'price', key: g.isin, label: tx('look.noPrice.field', { currency: x.currency || B }) },
      });
    out.push(x);
  }
  for (const s of switches)
    if (s.happened)
      notes.push({
        kind: 'change',
        isin: end(s.to),
        date: s.date,
        rows: 0,
        text:
          tx('note.became', { from: pcs(s.happened[0]), old: name(s.from), to: pcs(s.happened[1]), name: name(s.to) }) +
          (s.calculated ? ' ' + tx('note.became.why') : ''),
      });
  for (const x of out)
    for (const s of x.splits)
      if (
        x.histories.some(({ history }) =>
          history.some(([d, q], i) => q > 0 && d <= s.date && (history[i + 1]?.[0] ?? '9') >= s.date),
        )
      )
        notes.push({
          kind: 'split',
          isin: x.isin,
          date: s.date,
          rows: 0,
          source: s.source,
          id: s.id,
          text: tx(s.ratio >= 1 ? 'note.split' : 'note.merge', {
            name: x.name,
            ratio: pcs(s.ratio >= 1 ? s.ratio : 1 / s.ratio),
          }),
        });
  notes.sort((a, b) => (a.date < b.date ? 1 : -1));
  const now = out.filter((x) => x.quantity > 0).sort((a, b) => b.value - a.value || b.quantity - a.quantity),
    earlier = out.filter((x) => !(x.quantity > 0)).sort((a, b) => (a.last < b.last ? 1 : -1)),
    value = sum(now, (x) => x.value),
    cost = sum(now, (x) => x.cost);
  const rank = { error: 0, check: 1 },
    gain = value - cost,
    realised = sum(out, (x) => x.realised),
    dividend = sum(out, (x) => x.dividend);
  return {
    now,
    earlier,
    value,
    cost,
    gain,
    pct: cost > 0 ? (value / cost - 1) * 100 : null,
    realised,
    dividend,
    totalReturn: gain + realised + dividend,
    look: look
      .filter((s) => !R.seen[s.id] || s.severity === 'error')
      .sort((a, b) => rank[a.severity] - rank[b.severity]),
    notes,
    switches: switches.filter((s) => s.happened),
    trades: H.filter((l) => l.kind === 'buy' || l.kind === 'sell').length,
    roughly: {
      quantity: roughly.size,
      currencies: [...new Set([...roughly].map((l) => fx.get(l)?.currency || l.moneyCurrency || 'DKK'))],
    },
    first:
      [...now, ...earlier]
        .map((x) => x.first)
        .filter(Boolean)
        .sort()[0] || null,
  };
}
export { pcs, dateText };

/* ---- the portfolio over time ---- */
/* a brand new portfolio still gets a few empty weeks in front, so there is a picture to draw */
const MIN_WEEKS = 8,
  weeksFrom = (res, market) => {
    const all = market.weeks(res.first);
    return all.length >= MIN_WEEKS || !all.length ? all : market.weeks(plusDays(all.at(-1), -7 * (MIN_WEEKS - 1)));
  };
/** Value and purchase price per stock, week by week. weeks are Fridays as ISO dates; the last week is calculated with the newest prices. */
export function overTime(res, market, weeks = weeksFrom(res, market)) {
  const on = (history, d) => {
    let r = null;
    for (const t of history) {
      if (t[0] > d) break;
      r = t;
    }
    return r;
  };
  const series = (x) => {
    const v = [],
      c = [];
    weeks.forEach((d, i) => {
      let vv = 0,
        cc = 0;
      const now = i === weeks.length - 1;
      const p = x.sym ? (now ? market.last(x.sym) : market.price(x.sym, d)) : null,
        f = x.sym ? market.currency(market.series(x.sym).v, now ? undefined : d) : null;
      for (const { history, factor } of x.histories) {
        const t = on(history, d);
        if (!t || !t[1]) continue;
        cc += t[2];
        vv += p && f ? t[1] * factor(d) * p * f : t[1] * ownPrice(x.own, d);
      }
      if (now && x.quantity > 0) vv = x.value;
      v.push(vv);
      c.push(cc);
    });
    return { isin: x.isin, name: x.name, sym: x.sym, v, c, estimate: !x.sym };
  };
  return { weeks, now: res.now.map(series), earlier: res.earlier.map(series) };
}
/* if there are no prices, a straight line is drawn between the prices you have traded at yourself */
function ownPrice(own, d) {
  if (!own.length) return 0;
  if (d <= own[0][0]) return own[0][1];
  for (let i = 1; i < own.length; i++)
    if (d <= own[i][0]) {
      const [a, p] = own[i - 1],
        [b, q] = own[i],
        l = days(a, b);
      return l ? p + ((q - p) * days(a, d)) / l : q;
    }
  return own.at(-1)[1];
}

/** What is different from last time? */
export function difference(before, after) {
  const A = new Map((before?.now || []).map((x) => [x.isin, x])),
    out = [];
  for (const x of after?.now || []) {
    const a = A.get(x.isin);
    A.delete(x.isin);
    if (!a) out.push({ isin: x.isin, name: x.name, kind: 'new', from: 0, to: x.quantity });
    else if (!equal(a.quantity, x.quantity))
      out.push({ isin: x.isin, name: x.name, kind: 'quantity', from: a.quantity, to: x.quantity });
    else if (Math.abs(a.cost - x.cost) > 1)
      out.push({ isin: x.isin, name: x.name, kind: 'cost', from: a.cost, to: x.cost });
  }
  for (const a of A.values()) out.push({ isin: a.isin, name: a.name, kind: 'sold', from: a.quantity, to: 0 });
  return out;
}
/** Is everything in the old export also in the new one? Then the old one can be put aside. */
export const contains = (fresh, old) =>
  fresh.broker === old.broker && collect([old, fresh]).length === collect([fresh]).length;

/** Every trade of a portfolio, from the files and typed in by hand, as the same kind of lines */
export function linesOf({ files = [], corrections = {}, manual = [] }, market) {
  const fromFiles = identify(collect(files), corrections);
  return [...fromFiles, ...manualLines(manual, fromFiles, market, corrections).lines];
}
