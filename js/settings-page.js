// The settings: add the brokers' files, see what you own, and save. The same module on config.html and as a layer on top of the board.
import { Market } from './portfolio/prices.js';
import { resolveMarket } from './markets.js';
import { readFile, template, fileCurrency, alreadyIn } from './portfolio/import.js';
import { alignAccounts } from './portfolio/fingerprint.js';
import { calculate, overTime, linesOf, difference, contains, pcs } from './portfolio/engine.js';
import * as store from './portfolio/store.js';
import { hasTrades, version } from './portfolio/validate.js';
import { merge } from './portfolio/merge.js';
import { accountName, accountsIn, OWN } from './portfolio/accounts.js';
import { landscape } from './landscape.js';
import { Odo, measure } from './odo.js';
import * as settings from './settings.js';
import { t, has, lang, num, signed, percent, date as day, list, clock } from './i18n.js';
import {
  nameInText,
  getBase,
  money,
  moneySigned,
  price,
  unit,
  pair,
  homeCurrency,
  short as shortMoney,
} from './currency.js';
import { sheet, esc as e, typed, options, download, reason } from './config/sheet.js';
import { request } from './request.js';
import { tradeForm } from './config/trade-form.js';
import { mappingForm } from './config/mapping-form.js';
import { guestSwitch, guestCover, setGuestMode, isGuestIndefinite } from './config/guest-switch.js';
import { firstSetup } from './config/first-setup.js';
import { isGuest, onGuest } from './guest.js';
import {
  preferencesHtml,
  choose,
  pinSheet,
  removePin,
  forgetSheet,
  backup,
  readBackup,
  isBackupDue,
  phoneConfigUrl,
  phoneQrSheet,
} from './config/preferences.js';
import * as memory from './memory.js';
import { holdingDay, tradesOf } from './day-result.js';
import { reportsOn } from './reports.js';
const short = (d) => day(d, 'short'),
  today = () => new Date().toLocaleDateString('sv-SE'),
  copy = (x) => JSON.parse(JSON.stringify(x)),
  large = (s) => s[0].toUpperCase() + s.slice(1),
  word = (n) => (has('word.n' + n) ? t('word.n' + n) : num(n));
const HIDE_LOCAL_KEY = 'folioscape-hide-local';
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
/** Merges live api/day prices into calculated portfolio R, plus TWR, total return, movers, visitors, earnings and milestones */
export function computeLiveSummary({
  R,
  day = null,
  lines = [],
  market,
  base = getBase(),
  earnings = {},
  yahoo = {},
  todayStr = today(),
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
    const weeks = market?.weeks?.(R.first) || [];
    const past = memory.history({ stocks: every, weeks, market, today: todayStr });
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
const relativeAge = (iso, now = Date.now()) => {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const s = Math.max(0, Math.floor((now - ms) / 1000));
  if (s < 60) return t('health.justNow');
  if (s < 3600) return t('health.ago', { time: t('time.m', { m: Math.floor(s / 60) }) });
  if (s < 86400) return t('health.ago', { time: t('time.h', { h: Math.floor(s / 3600) }) });
  return t('health.ago', { time: t('health.days', { d: Math.floor(s / 86400) }) });
};
/* what a broker's reader put aside is noted in Danish in the stored files; the page says it in its own language */
const reasonText = (g) => (lang() === 'da' || !has('aside.' + g) ? g : t('aside.' + g));
/* „Tesla 276 → 266. SpaceX is new.“ */
const changes = (D) => {
  const a = (s) => D.filter((d) => d.kind === s),
    n = (l) =>
      list(
        l.length > 3
          ? [...l.slice(0, 2).map((d) => d.name), t('diff.others', { n: l.length - 2 })]
          : l.map((d) => d.name),
      ),
    out = [],
    an = a('quantity');
  if (an.length)
    out.push(
      list([
        ...an.slice(0, 3).map((d) => `${d.name} ${pcs(d.from)} → ${pcs(d.to)}`),
        ...(an.length > 3 ? [t('diff.others', { n: an.length - 3 })] : []),
      ]),
    );
  for (const [s, k] of [
    ['new', 'diff.new'],
    ['sold', 'diff.gone'],
  ])
    if (a(s).length) out.push(t(k, { n: a(s).length, names: n(a(s)) }));
  if (a('cost').length) out.push(t('diff.cost', { names: n(a('cost')) }));
  return out.length > 1 ? out.join('. ') + '.' : out[0];
};
/** Draws the settings in root. layer: lies on top of the board, and close() closes it */
export async function settingsPage(root, { layer = false, close = () => {} } = {}) {
  await settings.load();
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
    market = new Market();
  let saved = null,
    draft = copy(store.EMPTY),
    R = null,
    before = null,
    phase = 'loading',
    message = null,
    errors = [],
    opened = new Set(),
    saving = '',
    missing = new Set(),
    odo = null,
    pricesError = false,
    lastNumber = 0,
    riseUntil = 0,
    prefError = '',
    clashes = [],
    behind = false,
    back = null,
    code = '',
    showCode = false,
    health = null,
    dayData = null,
    dimTonight = null,
    live = null,
    roomNote = null,
    roomBusy = false,
    roomNoteTimer = 0,
    hideLocal = (() => {
      try {
        return !layer && globalThis.localStorage?.getItem(HIDE_LOCAL_KEY) === '1';
      } catch {
        return false;
      }
    })(),
    pinNote = null,
    reloadNote = null,
    clearing = false,
    reloading = false,
    systemToggled = false,
    pinNoteTimer = 0,
    reloadNoteTimer = 0;
  market.base = getBase();
  const toBoard = new URLSearchParams(location.search).has('board');
  root.classList.add('settings');
  root.innerHTML = `<div class="land"><canvas class="painting" aria-hidden="true"></canvas><canvas class="man" width="300" height="240" aria-hidden="true"></canvas><header></header><div class="layers"></div></div><div class="ground"></div><div class="line" hidden></div><input type="file" multiple hidden accept=".xlsx,.csv,.tsv,.txt,.json,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"><p class="hidden" role="status" aria-live="polite"></p>`;
  const $ = (q) => root.querySelector(q),
    $$ = (q) => [...root.querySelectorAll(q)],
    top = $('header'),
    rows = $('.layers'),
    ground = $('.ground'),
    line = $('.line'),
    land = $('.land'),
    picker = $('input[type=file]'),
    announce = (s) => {
      $('[role=status]').textContent = '';
      setTimeout(() => ($('[role=status]').textContent = s), 60);
    };

  const man = $('.man');
  let M = null,
    K = null,
    manClock = 0;
  const painting = landscape($('.painting'), calm);

  /* ---- calculate ---- */
  const snapshot = (x) => {
      x = x || store.EMPTY;
      return JSON.stringify([
        x.files.map((f) => [f.broker, f.from, f.to, f.lines.length]),
        { ...x.corrections, found: 0 },
        x.earnings,
        x.hidden || {},
        x.labels || {},
        x.manual,
      ]);
    },
    changed = () => snapshot(draft) !== snapshot(saved) || !!back;
  /* Yahoo's date for the next earnings. If it is confirmed, the board uses it on its own. An estimate you have to accept yourself */
  let yahoo = {};
  const recomputeLive = () => {
    live = R
      ? computeLiveSummary({
          R,
          day: dayData?.day || null,
          lines: linesOf(draft, market),
          market,
          base: getBase(),
          earnings: draft.earnings,
          yahoo,
          todayStr: today(),
        })
      : null;
  };
  const recalculate = () => {
    settings.suggestCurrency(fileCurrency(draft.files));
    market.base = getBase();
    R = hasTrades(draft) ? calculate({ ...draft, market }) : null;
    before = hasTrades(saved) ? calculate({ ...saved, market }) : null;
    recomputeLive();
    phase = !R ? 'empty' : layer && isGuest() ? 'guest' /* on the board itself, with guests in the room */ : 'ready';
  };
  const suggestion = (x, v) => {
    const y = yahoo[x.sym];
    if (!y || y.date < today() || v === y.date || (v && v >= today())) return '';
    const d = day(y.date, 'day');
    return y.estimate
      ? `<button class="text" data-g="earningsYahoo" data-i="${e(x.isin)}">${t('earnings.use', { date: d })}</button><span class="muted">${t('earnings.estimate')}</span>`
      : `<span class="muted">${t('earnings.yahoo', { date: d })}</span>`;
  };
  const pairWith = (c) => [...c].map((v) => pair(v, getBase())).filter(Boolean),
    symbols = () => [
      ...new Set([
        ...(R?.now || []).flatMap((x) => x.sym || x.wants || []),
        ...pairWith(new Set((R?.now || []).map((x) => x.currency))),
      ]),
    ];
  const soldSymbols = () => [...new Set((R?.earlier || []).flatMap((x) => x.sym || x.wants || []))];
  /* the currencies the trades were settled in: their rates must be known back in time */
  const currenciesUsed = () => {
    const c = new Set();
    for (const l of draft.files.flatMap((f) => f.lines)) {
      if (l.currency) c.add(l.currency);
      if (l.money) c.add(l.moneyCurrency || 'DKK');
      if (l.feeCur) c.add(l.feeCur);
    }
    for (const m of draft.manual) {
      c.add(m.currency);
      if (m.feeCurrency) c.add(m.feeCurrency);
    }
    return c;
  };
  /* a stock known only by its ISIN is looked up once. Yahoo gives several exchanges; the one that trades in the file's currency is the right one */
  const lookedUp = new Set();
  async function findSymbols() {
    let fresh = 0;
    for (const x of R.now
      .filter(
        (x) =>
          !x.sym && /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(x.isin) && !draft.corrections.found[x.isin] && !lookedUp.has(x.isin),
      )
      .slice(0, 12)) {
      lookedUp.add(x.isin);
      try {
        const h = await store.search(x.isin),
          s = (h.find((a) => homeCurrency(a.sym) === x.currency) || h[0])?.sym;
        if (s && draft.files.length + draft.manual.length) {
          draft.corrections.found[x.isin] = s;
          fresh++;
        }
      } catch {
        break;
      }
    }
    return fresh;
  }
  async function freshPrices() {
    if (await fetchPrices()) {
      recalculate();
      show();
    }
  }
  /* true when there is something new to show */
  async function fetchPrices() {
    if (!store.SERVER || !R) return false;
    if (await findSymbols()) recalculate();
    if (!R) return false;
    const v = pairWith(currenciesUsed()).filter((s) => !market.series(s)),
      unknown = [...R.now, ...R.earlier]
        .filter((x) => !x.sym && x.symbol)
        .map(
          (x) =>
            draft.corrections.found[x.isin] ||
            draft.manual.find((m) => m.isin === x.isin)?.sym ||
            draft.files.flatMap((f) => f.lines).find((l) => l.isin === x.isin && l.ysym)?.ysym ||
            x.symbol,
        )
        .filter((s) => !missing.has(s));
    try {
      const r = await store.prices([...new Set([...symbols(), ...soldSymbols(), ...v, ...unknown])]);
      r.missing.forEach((s) => missing.add(s));
      await new Promise((k) => setTimeout(k, Math.max(0, riseUntil - performance.now())));
      /* the landscape must be allowed to finish building */ market.lay(r);
      pricesError = r.old.length > 0;
      return true;
    } catch (x) {
      if (x.reason === 'locked') lock();
      else {
        pricesError = true;
        showTop();
      }
      return false;
    }
  }
  /* exchange rates a file needs before its amounts can be understood */
  async function fetchRates(pairs) {
    const need = pairs.filter((s) => s && !market.series(s) && !missing.has(s));
    if (!store.SERVER || !need.length) return;
    try {
      market.lay(await store.prices(need));
    } catch {
      /* the file is read without them, and the money counts as Danish kroner */
    }
  }

  /* ---- on to reading files ---- */
  async function take(files) {
    files = [...files];
    if (!store.SERVER || !files.length || phase === 'locked' || ['offline', 'guest', 'prices'].includes(phase)) return;
    errors = [];
    message = null;
    saving = '';
    const first = !hasTrades(draft);
    if (first) {
      phase = 'reading';
      show();
    } else {
      message = t('reading.files', { n: files.length });
      showTop();
    }
    const start = performance.now(),
      fresh = [],
      ask = [],
      refuse = (name, x) => {
        if (x.name !== 'FileError') console.error(x);
        errors.push({ name, text: x.name === 'FileError' ? x.message : t('file.unreadable') });
      };
    let fetched = false;
    for (const f of files) {
      try {
        if (f.size > 25e6) throw Object.assign(new Error(t('file.tooBig')), { name: 'FileError' });
        const b = new Uint8Array(await f.arrayBuffer());
        if (/\.json$/i.test(f.name) || b[0] === 123) {
          const k = readBackup(new TextDecoder().decode(b));
          if (!k) throw Object.assign(new Error(t('file.notBackup')), { name: 'FileError' });
          draft = copy(store.complete(k.portfolio));
          back = { settings: k.settings };
          fetched = true;
          continue;
        }
        const r = await readFile(f.name, b, {
          mappings: draft.mappings,
          known: accountsIn(draft),
          market,
          rates: fetchRates,
        });
        r.guess ? ask.push(r) : fresh.push({ ...r.file, read: new Date().toISOString() });
      } catch (x) {
        refuse(f.name, x);
      }
    }
    if (first && !calm && !ask.length)
      await new Promise((r) => setTimeout(r, Math.max(0, 650 - (performance.now() - start))));
    /* an unknown file: the columns are shown, and the answer is remembered for next time */
    for (const g of ask) {
      const m = await mappingForm(root, g, { accounts: accountsIn(draft) });
      if (m) {
        fresh.push({ ...m.file, read: new Date().toISOString() });
        draft.mappings[m.signature] = m.mapping;
      }
    }
    const beforeThat = R;
    let isNew = false;
    for (let n of fresh) {
      const name = n.name || '';
      delete n.name;
      try {
        [n] = (await store.keyAccounts({ files: [n] })).files;
      } catch {
        /* the server does it on save */
      }
      draft.files = alignAccounts(draft.files, n);
      const i = draft.files.find((f) => contains(f, n));
      if (i) continue; /* everything is already there */
      const double = alreadyIn(
        n,
        draft.files.filter((f) => !contains(n, f)),
      );
      if (double) {
        errors.push({ name, text: t('file.already', { account: accountName(double.broker) }) });
        continue;
      }
      isNew = true;
      draft.files = draft.files.filter((f) => !contains(n, f));
      draft.files.push(n);
    }
    recalculate();
    /* the first time there is not a single price yet, and the numbers would be wrong until they come */
    let laid = false;
    if (first && R && store.SERVER) {
      phase = 'prices';
      show();
      const under = fetchPrices();
      laid = await Promise.race([under.then(() => true), new Promise((r) => setTimeout(r, 25000, false))]);
      if (phase === 'locked') return;
      if (!laid)
        under.then((n) => {
          if (!n) return;
          recalculate();
          show();
        });
      recalculate();
    }
    message = fetched
      ? t('backup.ready')
      : fresh.length && !isNew && !errors.length
        ? t('file.nothingNew', { n: fresh.length })
        : null;
    show(first && !!R);
    if (R) announce(message || t('own.status', { n: R.now.length, value: mask(money, R.value) }));
    else if (errors.length) announce(errors.map((f) => f.name + ': ' + f.text).join(' '));
    if (first && R) root.scrollTo?.({ top: 0 });
    if (beforeThat !== R && !(first && store.SERVER)) freshPrices();
  }

  /* ---- what is shown ---- */
  const arrow = (x) =>
    Math.round(x)
      ? `<b class="tri${x < 0 ? ' dn' : ''}" aria-hidden="true"></b>`
      : ''; /* no arrow at zero, as on the board */
  /* what to do on an empty page. Without a server there are no real prices, so there it is only a demo */
  const start = () => {
    const file = matchMedia('(hover:hover) and (pointer:fine) and (min-width:700px)').matches
        ? 'start.file.text'
        : 'start.file.touch',
      own = `<li><button class="primary" data-g="choose" data-f="choose">${t('start.file')}</button><span>${t(file)}</span></li><li><button data-g="newTrade" data-f="newTrade">${t('start.type')}</button><span>${t('start.type.text')}</span></li>`,
      look = `<li><a class="button" href="index.html?example">${t('start.example')}</a><span>${t('start.example.text')}</span></li>`;
    return `${store.SERVER ? '' : `<p class="help">${t('start.demo.text')}</p>`}<ul class="start">${store.SERVER ? own : ''}${layer ? '' : look}</ul><p class="language"><span>${e(t('start.now', { language: t('language.name'), currency: nameInText(getBase()) }))}</span><button class="text" data-g="choice">${t('change')}</button></p>`;
  };
  const mask = (fn, ...a) => (hideLocal ? t('guest.masked') : fn(...a));
  /* everything the portfolio has earned, also what has been sold */
  const totalReturn = () => {
    const parts = [];
    if (Math.abs(live.realised) >= 1 || live.dividend >= 1) parts.push(mask(moneySigned, live.totalReturn));
    if (live.twrPct !== null) parts.push(t('return.twr', { pct: percent(live.twrPct) }));
    if (Math.abs(live.realised) >= 1) parts.push(t('return.realised', { amount: mask(moneySigned, live.realised) }));
    if (live.dividend >= 1) parts.push(t('return.dividend', { amount: mask(money, live.dividend) }));
    return parts.join(' · ');
  };
  const wallNowHtml = () => {
    if (!store.SERVER || phase !== 'ready' || !R?.now.length || !live) return '';
    const rows = [];
    if (live.movers.length)
      rows.push([
        t('wall.movers'),
        live.movers.map((m) => `${m.name} ${mask(moneySigned, m.dayDiff)} (${percent(m.dayPct)})`).join(' · '),
      ]);
    if (live.moving && (Math.abs(live.fxPct) >= 0.15 || Math.abs(live.fxDiff) >= 100))
      rows.push([t('wall.fx'), `${mask(moneySigned, live.fxDiff)} (${percent(live.fxPct)})`]);
    if (live.visitors.some((v) => !live.movers.some((m) => m.name === v.name)))
      rows.push([t('wall.visitors'), live.visitors.map((v) => `${v.name} ${percent(v.dayPct)}`).join(' · ')]);
    if (live.earningsToday.length) rows.push([t('wall.earningsToday'), list(live.earningsToday.map((x) => x.name))]);
    if (live.nextEarnings)
      rows.push([
        t('wall.nextEarnings'),
        t('wall.nextEarningsItem', { name: live.nextEarnings.name, date: day(live.nextEarnings.date, 'day') }),
      ]);
    if (totalReturn()) rows.push([t('return.total'), totalReturn()]);
    rows.push([
      t('wall.cairn'),
      live.cairnStones > 0 ? t('wall.stones', { n: live.cairnStones }) : t('wall.stonesNone'),
    ]);
    if (live.milestone)
      rows.push([
        t('wall.milestone'),
        hideLocal
          ? t('wall.milestonePct', { pct: percent(live.milestone.pct, 1, false) })
          : t('wall.milestoneDist', {
              diff: shortMoney(live.milestone.diff),
              pct: percent(live.milestone.pct, 1, false),
              target: shortMoney(live.milestone.target),
            }),
      ]);
    const teaser = live.movers.length
      ? `${live.movers[0].name} ${percent(live.movers[0].dayPct)}`
      : live.earningsToday.length
        ? t('wall.earningsToday')
        : live.nextEarnings
          ? `${t('wall.nextEarnings')}: ${t('wall.nextEarningsItem', { name: live.nextEarnings.name, date: day(live.nextEarnings.date, 'day') })}`
          : '';
    const summaryText = teaser ? `${t('wall.title')} · ${teaser}` : t('wall.title');
    return `<details class="wall-now" data-d="wallNow"${opened.has('wallNow') ? ' open' : ''}><summary data-f="wallNow">${e(summaryText)}</summary>${rows.length ? `<dl class="wall-list">${rows.map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>` : `<p class="muted">${t('wall.quiet')}</p>`}</details>`;
  };
  const phoneQrBtnHtml = () =>
    layer && store.SERVER && phoneConfigUrl(health)
      ? `<button type="button" class="text" data-g="phoneQr">${t('phone.open')}</button>`
      : '';
  const syncPhoneQrSlot = () => {
    const slot = top.querySelector('.phone-qr-slot');
    if (slot) slot.innerHTML = phoneQrBtnHtml();
  };
  function showTop() {
    const quantity = R?.now.length || 0,
      thing = R?.look.length || 0,
      board = `<a class="button" href="${store.SERVER ? '/' : 'index.html'}" data-board-link>${t('seeBoard')}</a>`,
      qrSlot = layer && store.SERVER ? `<span class="phone-qr-slot">${phoneQrBtnHtml()}</span>` : '',
      right = `<div class="right">${layer ? `<button class="close" data-g="close">${t('close')}</button>${qrSlot}` : phase !== 'locked' && saved ? board : ''}</div>`,
      H = (x) => `<div class="left"><h1>${t('portfolio')}</h1>${x}</div>${right}`;
    const F = errors.length
      ? `<ul class="errors">${errors.map((f) => `<li><b>${e(f.name)}</b> ${e(f.text)}</li>`).join('')}</ul>`
      : '';
    if (phase === 'loading') top.innerHTML = H('');
    else if (phase === 'offline')
      top.innerHTML = H(
        `<p class="large">${t('offline.title')}</p><p class="help">${t('offline.text')}</p><button class="primary" data-g="again">${t('tryAgain')}</button>`,
      );
    else if (phase === 'locked')
      top.innerHTML = H(
        `<p class="large">${t('pin.enter')}</p><form class="lock" data-form="code" novalidate><label for="code">${t('pin.enter.text')}</label><span class="pair"><span class="pin-wrap"><input id="code" data-f="code" name="pin" type="${showCode ? 'text' : 'password'}" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="64"><button type="button" class="text pin-eye" data-g="toggleCode" aria-controls="code" aria-label="${t(showCode ? 'pin.hideLabel' : 'pin.showLabel')}">${t(showCode ? 'pin.hide' : 'pin.show')}</button></span><button class="primary">${t('pin.unlock')}</button></span><span class="answer" role="alert">${e(code)}</span></form><p class="muted forgotten">${t('pin.forgot')}</p>`,
      );
    else if (phase === 'guest') top.innerHTML = H(guestCover());
    else if (phase === 'prices') top.innerHTML = H(`<p class="large">${t('reading.prices')}</p>`);
    else if (!R)
      top.innerHTML = H(
        phase === 'reading'
          ? `<p class="large">${t('reading')}</p>`
          : `<p class="large">${t(store.SERVER ? 'start.title' : 'start.demo')}</p>${F}${start()}`,
      );
    else {
      const d = market.date(symbols().filter((s) => !s.includes('='))),
        K = unit(),
        priceDay = d ? t('prices.from', { date: day(d, 'day') }) : '',
        val = live ? live.totalValue : R.value,
        gain = live ? live.totalGain : R.gain,
        pct = live ? live.totalPct : R.pct,
        todayHtml = live?.moving
          ? `<p class="today-gain">${arrow(live.dayDiff)}<span>${mask(moneySigned, live.dayDiff)}</span> <span>${percent(live.dayPct)}</span> <small>${t('today.change')}</small></p>`
          : '';
      top.innerHTML = `<div class="left"><h1>${quantity ? t(quantity === 1 ? 'own.one' : 'own.some', { count: word(quantity) }) : t('own.none')}</h1><p class="total"><span class="hidden">${mask(money, val)}</span>${!hideLocal && K.before ? `<span class="unit" aria-hidden="true">${K.before}</span>` : ''}<span data-total aria-hidden="true">${hideLocal ? t('guest.masked') : ''}</span>${!hideLocal && K.after ? `<span class="unit" aria-hidden="true">${K.after}</span>` : ''}</p>${todayHtml}<p class="gain">${arrow(gain)}<span>${mask(moneySigned, gain)}</span> <span>${pct === null ? '' : percent(pct)}</span> <small>${t(Math.round(gain) < 0 ? 'loss.since' : 'gain.since')}</small></p><p class="status">${message ? `<span>${e(message)}</span>` : ''}${thing ? `<button class="text" data-g="look">${thing === 1 ? t('look.one') : t('look.some', { count: large(word(thing)) })}</button>` : ''}${priceDay ? `<span class="mobileOnly">${priceDay}</span>` : ''}${pricesError ? `<span class="mobileOnly price-error" role="alert">${t('prices.none')}</span>` : ''}</p>${hasTrades(saved) ? guestSwitch({ hideLocal, showLocalToggle: !layer }) : firstSetup()}${wallNowHtml()}${F}</div><div class="right">${layer ? `<button class="close" data-g="close">${t('close')}</button>${qrSlot}` : saved ? board : ''}<p class="price-day">${priceDay}</p>${pricesError ? `<p class="price-error" role="alert">${t('prices.none')}</p>` : ''}</div>`;
      if (!hideLocal) {
        const el = $('[data-total]'),
          v = { v: lastNumber || 0 };
        odo = new Odo(
          el,
          () => Math.round(v.v),
          (x) => num(x),
        );
        v.v = val;
        odo.set(calm || (!!lastNumber && Math.abs(lastNumber - val) < 1));
        lastNumber = val;
        if (!calm) roll();
      } else {
        odo = null;
      }
    }
  }
  let rolls = 0;
  function roll() {
    cancelAnimationFrame(rolls);
    let s = performance.now(),
      n = 0;
    const f = (t) => {
      const o = odo;
      if (!o) return;
      o.step(Math.min(0.04, (t - s) / 1000));
      s = t;
      if (o.settling() && n++ < 360) rolls = requestAnimationFrame(f);
      else if (o.settling()) o.set(true);
    };
    rolls = requestAnimationFrame(f);
  }

  function showLayer() {
    if (!R?.now.length || phase === 'guest' || phase === 'prices') {
      rows.innerHTML = '';
      rows.removeAttribute('role');
      return;
    }
    const accounts = ['saxo', 'nordnet'],
      all = [...new Set([...accounts, ...R.now.flatMap((x) => x.atBroker.map((v) => v.m))])].filter((m) =>
        R.now.some((x) => x.atBroker.some((v) => v.m === m)),
      ),
      m =
        all.length > 3
          ? []
          : all /* there is no room for more than three accounts side by side; they are listed under each stock */,
      D = hasTrades(saved) ? new Map(difference(before, R).map((d) => [d.isin, d])) : new Map(),
      notOk = new Map(),
      costFix = new Map();
    for (const s of R.look) {
      if (s.severity === 'error' && !notOk.has(s.isin)) notOk.set(s.isin, s);
      if (s.field?.kind === 'paid' && !costFix.has(s.isin)) costFix.set(s.isin, s);
    }
    const totalVal = live ? live.totalValue : R.value;
    rows.style.setProperty('--m', m.length > 1 ? m.length + 1 : 1);
    rows.setAttribute('role', 'table');
    rows.setAttribute('aria-label', t('yourStocks'));
    const quantity = (x) =>
      m.length > 1
        ? [...m.map((k) => [accountName(k), x.atBroker.find((v) => v.m === k)?.quantity]), [t('col.total'), x.quantity]]
        : [[t('col.count'), x.quantity]];
    rows.innerHTML =
      `<div class="heading" role="row"><span role="columnheader">${t('col.stock')}</span>${quantity(R.now[0])
        .map(([n]) => `<span role="columnheader">${e(n)}</span>`)
        .join(
          '',
        )}<span role="columnheader">${t('col.value')}</span><span role="columnheader">${t('col.gain')}</span></div>` +
      R.now
        .map((x, i) => {
          const d = D.get(x.isin),
            isOpen = opened.has(x.isin),
            s = notOk.get(x.isin),
            cf = costFix.get(x.isin),
            lx = live?.stocks.get(x.isin),
            rowVal = x.source === 'delisted' ? 0 : lx ? lx.value : x.value,
            rowGain = lx ? lx.gain : x.gain,
            rowPct = lx ? lx.pct : x.pct,
            isHidden = !!draft.hidden?.[x.isin];
          return `<div class="layer${isHidden ? ' is-hidden' : ''}" style="--i:${i};--share:${(rowVal / (totalVal || 1)).toFixed(3)}"><div class="row${x.atBroker.length > 1 && m.length > 1 ? ' several' : ''}" role="row"><span class="name" role="rowheader"><button data-g="openRow" data-i="${e(x.isin)}" data-f="openRow${e(x.isin)}" aria-expanded="${isOpen}">${e(x.name)}</button>${isHidden ? `<small class="muted hidden-tag">${t('row.hidden')}</small>` : ''}${d ? `<small class="new">${d.kind === 'new' ? t('row.new') : d.kind === 'quantity' ? t('row.before', { count: pcs(d.from) }) : t('row.cost')}</small>` : ''}${s ? `<small><button class="text" data-g="look" data-i="${e(s.id)}">${s.kind === 'split' ? t('row.split') : s.kind === 'price' ? t(x.delisted ? 'row.delisted' : 'row.noPrice') : t('row.look')}</button></small>` : cf ? `<small class="check-tag"><button class="text" data-g="look" data-i="${e(cf.id)}"><i class="dot" aria-hidden="true"></i>${t('row.costMissing')}</button></small>` : ''}</span>${quantity(
            x,
          )
            .map(
              ([n, a], j, l) =>
                `<span role="cell" class="quantity${j === l.length - 1 ? ' sum' : ''}"><i>${e(n)} </i>${a ? pcs(a) : `<span aria-hidden="true">·</span><span class="hidden">${t('none')}</span>`}</span>`,
            )
            .join(
              '',
            )}<span role="cell" class="value">${mask(money, rowVal)}</span><span role="cell" class="result">${rowPct === null ? '' : `<span class="b">${mask(moneySigned, rowGain)}</span><span class="p">${percent(rowPct, Math.abs(rowPct) < 1000 ? 1 : 0)}</span>`}</span></div>${isOpen ? details(x, all.length > 3, cf) : ''}</div>`;
        })
        .join('');
  }
  const details = (x, accounts, cf = null) => {
    const n = R.notes
        .filter(
          (n) =>
            n.isin === x.isin || (x.wasCalled.length && R.switches.some((s) => s.from === n.isin && s.to === x.isin)),
        )
        .filter((n, i, l) => l.findIndex((m) => m.date === n.date && m.text === n.text) === i),
      lx = live?.stocks.get(x.isin),
      curPrice = lx?.live ? lx.price : x.price,
      isHidden = !!draft.hidden?.[x.isin],
      customLbl = draft.labels?.[x.isin] || '',
      lblId = 'lbl' + x.isin.replace(/\W/g, '');
    return `<div class="more"><dl>${[[t('detail.cost'), mask(money, x.cost)], [t('detail.average'), mask(money, x.cost / x.quantity, { digits: x.cost / x.quantity < 10 ? 2 : 0 })], [t('detail.price'), curPrice ? price(curPrice, x.currency) : t('none')], ...(lx?.live ? [[t('detail.today'), `${mask(moneySigned, lx.dayDiff)} (${percent(lx.dayPct)})`]] : []), [t(x.undated ? 'detail.counted' : 'detail.first'), x.first ? short(x.first) : ''], ...(Math.abs(x.realised) >= 1 ? [[t(x.realised < 0 ? 'detail.soldLoss' : 'detail.sold'), mask(moneySigned, x.realised)]] : []), ...(x.dividend >= 1 ? [[t('detail.dividend'), mask(money, x.dividend)]] : []), ...(accounts ? x.atBroker.map((v) => [accountName(v.m), pcs(v.quantity)]) : [])].map(([a, b]) => `<div><dt>${e(a)}</dt><dd>${e(b)}</dd></div>`).join('')}</dl>${n.length ? `<ul>${n.map((n) => `<li><time>${short(n.date)}</time> ${e(n.text)}</li>`).join('')}</ul>` : ''}<div class="more-label"><label for="${lblId}">${t('detail.boardLabel')}</label><input id="${lblId}" type="text" maxlength="24" autocomplete="off" spellcheck="false" data-f="${lblId}" data-label="${e(x.isin)}" placeholder="${e(x.symbol || x.name)}" value="${e(customLbl)}">${customLbl ? `<button type="button" class="text" data-g="clearLabel" data-i="${e(x.isin)}">${t('remove')}</button>` : ''}</div><p class="more-actions">${cf ? `<button class="text" data-g="look" data-i="${e(cf.id)}">${t('detail.setCost')}</button>` : ''}<button class="text" data-g="newTrade" data-i="${e(x.isin)}">${t('trade.addTo', { name: e(x.name) })}</button><button class="text" data-g="toggleHidden" data-i="${e(x.isin)}" data-f="hide${e(x.isin)}" aria-pressed="${isHidden}">${t(isHidden ? 'detail.showOnBoard' : 'detail.hideOnBoard')}</button></p></div>`;
  };

  function paidCalcText(val, qty, cur, d) {
    if (!(val >= 0 && qty > 0)) return '';
    const base = getBase(),
      total = qty * val,
      parts = [
        t('fix.calc', {
          count: pcs(qty),
          price: price(val, cur),
          total: money(total, { cur, digits: cur === base ? 0 : 2 }),
        }),
      ];
    if (cur && cur !== base) {
      const r = market.rate(cur, base, d) || market.currency(cur, d);
      if (r) parts.push(t('fix.calcApprox', { base: money(total * r) }));
    }
    return parts.join(' · ');
  }
  function field(s) {
    const f = s.field,
      id = 'f' + Math.abs([...s.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)),
      v = f.kind === 'paid' ? num(f.value, 2) : '';
    if (f.kind !== 'paid')
      return `<form data-field="${f.kind}" data-n="${e(f.key)}" data-id="${e(s.id)}"><label for="${id}">${e(f.label)}</label><span class="pair"><input id="${id}" data-f="${id}" name="v" autocomplete="off" spellcheck="false" ${f.kind === 'split' ? 'inputmode="decimal"' : 'autocapitalize="characters"'} value="${v}"><button>${t('use')}</button></span><span class="answer" role="alert"></span></form>`;
    const [, transferDate = '', qtyStr = '0'] = f.key.split('|'),
      qty = +qtyStr || 0,
      st = R?.now.find((x) => x.isin === s.isin),
      sym = st?.sym || '',
      cur = st?.currency || getBase(),
      calc = paidCalcText(Number(f.value), qty, cur, transferDate),
      lookup =
        sym && store.SERVER
          ? `<div class="paid-lookup"><label for="${id}-d" class="muted">${t('fix.onlyDate')}</label><span class="pair"><input type="date" id="${id}-d" name="d" max="${today()}" min="1950-01-01"><button type="button" data-g="lookupClose" data-i="${e(s.id)}">${t('fix.lookupClose')}</button></span><span class="muted lookup-note" data-lookup-note role="status"></span></div>`
          : '';
    return `<form data-field="paid" data-n="${e(f.key)}" data-id="${e(s.id)}" data-qty="${qty}" data-cur="${e(cur)}" data-date="${e(transferDate)}" data-sym="${e(sym)}"><label for="${id}">${e(f.label)}</label><span class="pair"><input id="${id}" data-f="${id}" name="v" autocomplete="off" spellcheck="false" inputmode="decimal" value="${v}"><button>${t('fix.price')}</button></span><p class="muted paid-calc" data-paid-calc aria-live="polite">${e(calc)}</p>${lookup}<span class="answer" role="alert"></span></form>`;
  }
  const prefs = (approx = null) =>
    preferencesHtml({
      approx,
      problem: prefError,
      health,
      pinNote,
      reloadNote,
      roomNote,
      newYork: !resolveMarket(
        settings.get().market,
        (R?.now || []).map((x) => [x.sym, x.value]),
      ),
      dimTonight,
      roomBusy,
      backupDue: hasTrades(draft) && isBackupDue(settings.get().lastBackup),
      systemOpen: opened.has('system'),
      clearing,
      reloading,
    });
  function earningsInnerHtml() {
    if (!R?.now.length) return '';
    return `<h2 id="i-earnings">${t('earnings')}</h2><div><p class="prose muted">${t('earnings.auto')}</p><ul class="earnings">${R.now
      .map((x) => {
        const entry = parseEarning(draft.earnings[x.isin]),
          isPast = !!entry.date && entry.date < today(),
          inputVal = isPast ? '' : entry.date,
          id = 'r' + x.isin.replace(/\W/g, '');
        return `<li><label for="${id}">${e(x.name)}</label><input type="date" id="${id}" data-f="${id}" data-earnings="${e(x.isin)}" value="${e(inputVal)}"><select data-f="${id}w" data-earnings-when="${e(x.isin)}" aria-label="${e(t('earnings.when', { name: x.name }))}"${inputVal ? '' : ' hidden'}>${options(
          [
            ['', t('earnings.when.auto')],
            ['before', t('earnings.when.before')],
            ['after', t('earnings.when.after')],
          ],
          entry.when,
        )}</select>${entry.date ? `<button class="text" data-g="earningsAway" data-i="${e(x.isin)}" aria-label="${e(t('earnings.remove', { name: x.name }))}">${t('remove')}</button>` : ''}${isPast ? `<span class="muted">${t('earnings.pastWas', { date: short(entry.date) })}</span>` : ''}${suggestion(x, inputVal)}</li>`;
      })
      .join('')}</ul></div>`;
  }
  function updateEarningsSection() {
    if (phase !== 'ready' || !R?.now.length) return;
    const sec = ground.querySelector('[data-earnings-section]');
    if (sec?.tagName === 'SECTION') {
      if (!sec.contains(document.activeElement)) sec.innerHTML = earningsInnerHtml();
    } else refreshGround();
  }
  function showGround() {
    if (!R || phase === 'guest' || phase === 'prices') {
      ground.innerHTML = phase === 'empty' ? prefs() : '';
      return;
    }
    const look = R.look
      .map(
        (s) =>
          `<li tabindex="-1" data-look="${e(s.id)}"><div><h3>${e(s.heading)}</h3><p>${e(s.text)}</p></div><div class="actions">${s.field ? field(s) : ''}${s.kind === 'missing' ? `<button data-g="typeTrade" data-i="${e(s.id)}">${t('look.missing.type')}</button>` : ''}${s.kind === 'twice' ? `<button data-g="deleteTrade" data-i="${e(s.manual)}">${t(s.id.startsWith('held') ? 'look.held.remove' : 'look.twice.remove')}</button>` : ''}${s.kind === 'became' ? `<button class="text" data-g="away" data-i="${e(s.isin)}">${t('look.became.gone')}</button>` : ''}${s.severity === 'check' ? `<button class="text" data-g="ok" data-i="${e(s.id)}">${t(s.field ? 'look.keepPrice' : s.kind === 'twice' && !s.id.startsWith('held') ? 'look.twice.both' : 'look.right')}</button>` : ''}</div></li>`,
      )
      .join('');
    const file = [...draft.files].sort((a, b) =>
        a.broker < b.broker ? 1 : a.broker > b.broker ? -1 : a.to < b.to ? 1 : -1,
      ),
      others = new Map();
    for (const f of file)
      for (const a of f.others || []) {
        const x = others.get(a.reason) || { ...a, quantity: 0 };
        x.quantity += a.quantity;
        others.set(a.reason, x);
      }
    const sold = R.earlier.filter((x) => x.trades),
      same = (n, i, l) => l.findIndex((m) => m.date === n.date && m.text === n.text) === i,
      notes = R.notes.filter((n) => n.rows || n.kind === 'change').filter(same),
      accounts = (f) => list([...new Set(f.lines.map((l) => l.m))].map(accountName)),
      own = [...draft.manual].sort((a, b) => ((b.date || b.added || '') < (a.date || a.added || '') ? -1 : 1)),
      shown = opened.has('all') ? own : own.slice(0, 8),
      trade = (x) =>
        `<li><b>${e(x.name)}</b><span>${e(t('mine.' + x.kind, { count: pcs(x.quantity), price: mask(price, x.price, x.currency) }))}</span><span class="muted">${[x.date ? short(x.date) : '', x.account !== OWN ? e(accountName(x.account)) : ''].filter(Boolean).join(' · ')}</span><button class="text" data-g="editTrade" data-i="${e(x.id)}" data-f="h${e(x.id)}" aria-label="${e(t('mine.edit', { name: x.name }))}">${t('edit')}</button></li>`;
    ground.innerHTML = `${look ? `<section aria-labelledby="i-look"><h2 id="i-look">${t('look')}</h2><ul class="look">${look}</ul></section>` : ''}
  <section aria-labelledby="i-own"><h2 id="i-own">${t('mine')}</h2><div>${own.length ? `<ul class="files">${shown.map(trade).join('')}</ul>${own.length > shown.length ? `<p><button class="text" data-g="all">${t('mine.all', { n: own.length })}</button></p>` : ''}` : `<p class="prose">${t('mine.none')}</p>`}<p class="buttons"><button data-g="newTrade" data-f="newTrade">${t('trade.new')}</button></p></div></section>
  <section aria-labelledby="i-files"><h2 id="i-files">${t('files')}</h2><div>${
    file.length
      ? `<ul class="files">${file
          .map((f) => {
            const age = f.read ? relativeAge(f.read) : '';
            return `<li><b>${e(accounts(f))}</b><span>${f.from && f.to ? t('fromTo', { from: short(f.from), to: short(f.to) }) : ''}</span><span class="muted">${[t('trades', { n: f.lines.filter((l) => l.kind === 'buy' || l.kind === 'sell').length }), age ? t('files.fetched', { when: age }) : ''].filter(Boolean).join(' · ')}</span><button class="text" data-g="remove" data-i="${draft.files.indexOf(f)}" aria-label="${e(t('files.remove', { account: accounts(f) }))}">${t('remove')}</button></li>`;
          })
          .join('')}</ul>`
      : ''
  }<p class="prose muted">${t('files.which')}</p><p class="buttons"><button data-g="choose" data-f="choose">${t('files.add')}</button><button class="text" data-g="template">${t('files.template')}</button></p>
   ${others.size || notes.length ? `<details data-d="rest"${opened.has('rest') ? ' open' : ''}><summary>${t('files.rest')}</summary><ul class="rest">${notes.map((n) => `<li><time>${short(n.date)}</time><span>${e(n.text)}</span></li>`).join('')}${[...others.values()].map((a) => `<li><time>${t('rows', { n: a.quantity })}</time><span>${e(reasonText(a.reason))}.</span></li>`).join('')}</ul></details>` : ''}</div></section>
  ${corrected()}${R.now.length ? `<section aria-labelledby="i-earnings" data-earnings-section>${earningsInnerHtml()}</section>` : ''}
  ${
    sold.length
      ? `<section aria-labelledby="i-sold"><h2 id="i-sold">${t('sold')}</h2><details data-d="sold"${opened.has('sold') ? ' open' : ''}><summary>${t(
          'sold.sum',
          {
            n: sold.length,
            money: mask(
              moneySigned,
              sold.reduce((s, x) => s + x.realised, 0),
            ),
          },
        )}</summary><ul class="sold">${sold.map((x) => `<li><b>${e(x.name)}</b><span>${t('fromTo', { from: short(x.first), to: short(x.last) })}</span><span class="number">${mask(moneySigned, x.realised)}</span></li>`).join('')}</ul></details></section>`
      : ''
  }${prefs(R.roughly)}`;
  }
  function refreshGround() {
    if (!['ready', 'empty'].includes(phase)) return;
    if (root.contains(document.activeElement) && document.activeElement.matches?.('input:not([type=checkbox]),select'))
      return;
    const f = ground.contains(document.activeElement) ? document.activeElement.dataset?.f : null;
    showGround();
    if (f) ground.querySelector(`[data-f="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
  }
  const clearSoon = (which, ms = 6000) => {
    if (which === 'pin') {
      clearTimeout(pinNoteTimer);
      pinNoteTimer = setTimeout(() => {
        pinNote = null;
        refreshGround();
      }, ms);
      pinNoteTimer.unref?.();
    } else if (which === 'room') {
      clearTimeout(roomNoteTimer);
      roomNoteTimer = setTimeout(() => {
        roomNote = null;
        refreshGround();
      }, ms);
      roomNoteTimer.unref?.();
    } else {
      clearTimeout(reloadNoteTimer);
      reloadNoteTimer = setTimeout(() => {
        reloadNote = null;
        refreshGround();
      }, ms);
      reloadNoteTimer.unref?.();
    }
  };
  async function fetchHealth() {
    if (!store.SERVER) return;
    try {
      const h = await request('api/health');
      if (!h || typeof h !== 'object') return;
      health = h;
      if (!systemToggled && (h.piThrottled === true || (Number(h.yahoo?.rateLimitedUntil) || 0) > Date.now()))
        opened.add('system');
      syncPhoneQrSlot();
      refreshGround();
    } catch {
      /* health is optional; older servers or offline state simply omit the status section */
    }
  }

  const nameOf = (i) =>
    [...(R?.now || []), ...(R?.earlier || [])].find((x) => x.isin === i)?.name ||
    draft.files.flatMap((f) => f.lines).find((l) => l.isin === i)?.name ||
    i;
  /* what you have corrected yourself can always be taken back */
  function corrected() {
    const r = draft.corrections,
      N = nameOf,
      out = [];
    for (const k in r.split) {
      const [i, d] = k.split('|');
      out.push([
        'split',
        k,
        N(i),
        t(r.split[k] >= 1 ? 'fixed.split' : 'fixed.merge', {
          date: short(d),
          ratio: pcs(r.split[k] >= 1 ? r.split[k] : 1 / r.split[k]),
        }),
      ]);
    }
    for (const k in r.paid) {
      const [i, d, a] = k.split('|');
      out.push(['paid', k, N(i), t('fixed.price', { count: pcs(+a), date: short(d), price: num(r.paid[k], 0, 2) })]);
    }
    for (const k in r.price)
      out.push([
        'price',
        k,
        N(k),
        r.price[k].sym
          ? t('fixed.symbol', { symbol: r.price[k].sym })
          : t('fixed.quote', { price: num(r.price[k].price, 0, 2) }),
      ]);
    for (const k in r.became)
      out.push([
        'became',
        k,
        N(k),
        r.became[k] === 'away' ? t('fixed.gone') : t('fixed.became', { symbol: r.became[k] }),
      ]);
    const s = Object.keys(r.seen).filter((i) => !Object.keys(r.paid).some((k) => i.endsWith(k))).length;
    return out.length || s
      ? `<section aria-labelledby="i-corrections"><h2 id="i-corrections">${t('fixed')}</h2><ul class="files">${out.map(([a, k, n, v]) => `<li><b>${e(n)}</b><span>${e(v)}</span><button class="text" data-g="forget" data-i="${e(a + '>' + k)}" aria-label="${e(t('fixed.remove', { name: n }))}">${t('remove')}</button></li>`).join('')}${s ? `<li><span>${s === 1 ? t('fixed.approved.one') : t('fixed.approved', { count: large(word(s)) })}</span><button class="text" data-g="forget" data-i="seen>">${t('fixed.showAgain')}</button></li>` : ''}</ul></section>`
      : '';
  }

  function showLine() {
    const a = changed(),
      D = hasTrades(saved) ? difference(before, R || { now: [] }) : [];
    root.classList.toggle('unsaved', (a && phase !== 'empty') || (a && !!saved));
    if (saving === 'saved' && !a) {
      line.hidden = false;
      const advice = store.SERVER && !settings.hasPin() && hasTrades(saved);
      line.innerHTML = `<p>${t(hasTrades(draft) ? 'saved.yours' : 'saved.example')}${advice ? ` <small>${t('saved.pin')} <button class="text" data-g="pin">${t('pin.choose')}</button></small>` : ''}</p>${layer ? `<button class="primary" data-g="close">${t('seeBoard')}</button>` : `<a class="button primary" href="index.html">${t('seeBoard')}</a>`}`;
      return;
    }
    if (!a || ['reading', 'prices', 'loading', 'locked', 'offline', 'guest'].includes(phase)) {
      line.hidden = true;
      return;
    }
    line.hidden = false;
    const s = ['error', 'full', 'close', 'rejected', 'others'].includes(saving)
      ? t(
          {
            error: 'save.offline',
            full: 'save.full',
            close: 'save.leaving',
            rejected: 'save.refused',
            others: clashes.length ? 'save.clash' : 'save.others',
          }[saving],
          { names: list(clashes) },
        )
      : !hasTrades(saved)
        ? t(draft.files.length ? 'save.check' : 'save.checkOwn')
        : !D.length
          ? t(
              back
                ? 'save.restored'
                : snapshot({ ...saved, earnings: {} }) === snapshot({ ...draft, earnings: {} })
                  ? 'save.earnings'
                  : snapshot({ ...saved, hidden: {} }) === snapshot({ ...draft, hidden: {} })
                    ? 'save.hidden'
                    : snapshot({ ...saved, labels: {} }) === snapshot({ ...draft, labels: {} })
                      ? 'save.labels'
                      : 'save.same',
            )
          : changes(D);
    line.innerHTML = `<p${['error', 'others'].includes(saving) ? ' role="alert"' : ''}>${e(large(s))}</p><span><button data-g="${saving === 'close' ? 'discard' : 'undo'}">${t(saving === 'close' ? 'save.discard' : 'undo')}</button><button class="primary" data-g="save"${saving === 'saving' ? ' disabled' : ''}>${t(saving === 'saving' ? 'saving' : saving === 'error' ? 'tryAgain' : 'save')}</button></span>`;
  }

  function show(buildOp = false) {
    if (!layer) document.title = t('page.title');
    root.dataset.drop = t('drop');
    if (calm) manDraw();
    const f = root.contains(document.activeElement) ? document.activeElement.dataset.f : null;
    root.dataset.phase = phase;
    showTop();
    showLayer();
    showGround();
    showLine();
    if (f) root.querySelector(`[data-f="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
    arrange(buildOp);
    rows.classList.remove('rise');
    if (buildOp && !calm) {
      void rows.offsetWidth;
      rows.classList.add('rise');
      riseUntil = performance.now() + 1500 + R.now.length * 130;
    }
  }

  /* ---- the picture follows the rows ---- */
  let previousB = 0;
  function arrange(buildOp = false) {
    const b = land.clientWidth,
      r = land.getBoundingClientRect();
    if (!b) return;
    const rowTops = $$('.layer').map((l) => l.getBoundingClientRect().top - r.top);
    const v0 = top.querySelector('.left').getBoundingClientRect(),
      text = v0.bottom - r.top;
    let tops,
      his = [],
      lift = 0;
    if (rowTops.length) {
      const foot = rows.getBoundingClientRect().top - r.top,
        t = overTime(R, market),
        v = t.weeks.map((_, i) => [...t.now, ...t.earlier].reduce((s, x) => s + x.v[i], 0)),
        m = Math.max(...v, 1);
      tops = [foot, ...rowTops.slice(1).map((y) => y - 7), land.offsetHeight - 92];
      his = v.map((x) => Math.pow(x / m, 0.62));
      const low =
        ($('.wall-now') || $('.guest'))?.getBoundingClientRect().bottom - r.top ||
        text; /* the last line above the land */
      lift =
        b < 900
          ? Math.max(40, Math.min(150, foot - text - 56))
          : Math.max(60, Math.min(210, (foot - 90) * 0.36, foot - low - 14));
    } else {
      const H = land.offsetHeight,
        y = Math.max(H * 0.74, Math.min(text + 150, H - 110));
      tops = [0, 0.27, 0.58, 0.85].map((q) => y + (H - y) * q);
    }
    painting.set({
      b,
      height: land.offsetHeight,
      h: tops[0],
      tops,
      history: his,
      lift,
      haze: Math.max(60, Math.min(230, tops[0] - text - 4)),
      buildOp,
    });
    previousB = b;
  }
  const measurer = new ResizeObserver(() => {
    if (land.clientWidth !== previousB) arrange();
  });
  measurer.observe(land);
  const watcher = new IntersectionObserver((a) => painting.visible(a[0].isIntersecting));
  watcher.observe($('.painting'));

  /* the man from the board sits on the edge of today. While the land is empty, he stands waiting */
  const manU = () => (land.clientWidth < 700 ? 0.86 : 0.8);
  painting.moved = () => {
    const x = manU() * land.clientWidth,
      y = painting.edge(manU());
    man.style.transform = `translate(${(x - 75).toFixed(1)}px,${(y - 102).toFixed(1)}px)`;
  };
  import('./man.js')
    .then((m) => {
      M = m.V;
      K = m.palette(
        {
          hor: [0.62, 0.74, 0.82],
          top: [0.1, 0.27, 0.45],
          land: [0.06, 0.17, 0.29],
          glow: [1, 0.83, 0.63],
          wind: 0.2,
          santa: false,
        },
        0,
      );
      manDraw();
      if (!calm)
        manClock = setInterval(() => {
          if (!document.hidden) manDraw();
        }, 110);
    })
    .catch(() => {});
  function manDraw() {
    if (!M) return;
    const n = R ? 'sit' : 'stand',
      c = man.getContext('2d'),
      T = performance.now() / 1000;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 300, 240);
    c.setTransform(1.7, 0, 0, -1.7, 150, 204);
    try {
      M.man(c, n, K, calm ? 0 : T, 0.2);
    } catch {
      clearInterval(manClock);
    }
    man.style.opacity = 1;
  }

  /* ---- actions ---- */
  async function save() {
    saving = 'saving';
    showLine();
    try {
      if (back?.settings) await settings.replace(back.settings);
      await settings.settle();
      saved = copy(await store.save(draft, symbols(), version(saved), soldSymbols()));
      draft = copy(saved);
      back = null;
      saving = 'saved';
      recalculate();
      message = null;
      show();
      announce(t('saved'));
      root.dispatchEvent(new CustomEvent('saved'));
      const g = $('.line .primary');
      g?.focus({ preventScroll: true });
      if (behind) catchUp();
    } catch (x) {
      if (x.reason === 'locked') {
        saving = '';
        return lock();
      }
      if (x.reason === 'changed') {
        saving = '';
        if (await catchUp(true)) return $('[data-g=save]')?.focus();
      }
      saving = x?.name === 'QuotaExceededError' ? 'full' : x.status === 400 || x.status === 413 ? 'rejected' : 'error';
      showLine();
      $('[data-g=save]')?.focus();
    }
  }
  function lock() {
    phase = 'locked';
    R = null;
    showCode = false;
    health = null;
    show();
  }
  /* The portfolio has been saved from another device. What was changed here is laid on top of it, and nothing is saved before the person has seen it */
  function rebase(theirs) {
    const mine = changed(),
      m = mine && merge(saved || store.EMPTY, draft, theirs || store.EMPTY);
    saved = theirs;
    draft = copy(m ? m.state : theirs || store.EMPTY);
    recalculate();
    clashes = m ? [...new Set(m.clashes.map((c) => c.name || nameOf(c.key.split('|')[0])))] : [];
    saving = mine && changed() ? 'others' : '';
  }
  /** now: the person is waiting for it. Otherwise it waits for whoever is writing in a field, and for a save under way. Returns whether it worked */
  async function catchUp(now = false) {
    const writing = () =>
        saving === 'saving' ||
        document.activeElement?.closest?.('dialog.sheet') ||
        (root.contains(document.activeElement) && document.activeElement.matches('input:not([type=checkbox]),select')),
      idle = () => ['ready', 'empty', 'guest'].includes(phase);
    if (!idle()) return false;
    if (!now && writing()) {
      behind = true;
      return false;
    }
    behind = false;
    try {
      const r = await store.load();
      if (!idle()) return false;
      if (!now && writing()) {
        behind = true;
        return false;
      }
      if (version(r.state) === version(saved)) return true;
      if (r.prices) market.lay({ stocks: r.prices });
      rebase(r.state);
      message = null;
      show();
      freshPrices();
      return true;
    } catch (x) {
      if (x.reason === 'locked') lock();
      return x.reason === 'locked';
    }
  }
  root.addEventListener('focusout', () =>
    setTimeout(() => {
      if (behind) catchUp();
    }),
  );
  /* guest mode, for every screen at once */
  async function switchGuest(on, indefinite = false) {
    try {
      await setGuestMode(on, { indefinite });
      message = null;
      recalculate();
      show();
      announce(
        on
          ? isGuestIndefinite()
            ? t('guest.onIndefinite')
            : t('guest.on', { time: clock(3) })
          : t('guest.off', { time: clock(3) }),
      );
    } catch (x) {
      message = reason(x);
      show();
    }
  }
  onGuest(() => {
    if (['ready', 'guest'].includes(phase)) {
      recalculate();
      show();
    }
  });
  store.listen(
    () => catchUp(),
    () => version(saved),
  );
  const corrections = () => {
    saving = '';
    message = null;
    const had = !!R;
    recalculate();
    show(!had && !!R);
  };
  /* a trade typed in by hand */
  const owned = () =>
      [...(R?.now || []), ...(R?.earlier || [])].map((x) => ({
        sym: x.sym || draft.manual.find((m) => m.isin === x.isin)?.sym || null,
        name: x.name,
        isin: x.isin,
        quantity: x.quantity || 0,
        accounts: (x.atBroker || []).filter((v) => v.quantity > 0),
        /* shares held now are the shares held then, if nothing has happened since */
        since: linesOf(draft, market).reduce((d, l) => (l.isin === x.isin && l.date > d ? l.date : d), ''),
      })),
    layTrade = (x) => {
      const i = draft.manual.findIndex((m) => m.id === x.id);
      i < 0 ? draft.manual.push(x) : (draft.manual[i] = x);
      errors = [];
      corrections();
      freshPrices();
    },
    form = (o) =>
      tradeForm(root, {
        market,
        accounts: accountsIn(draft),
        owned: owned(),
        save: layTrade,
        remove: (i) => G.deleteTrade(i),
        ...o,
      });
  const G = {
    choose: () => picker.click(),
    again: () => load(),
    save,
    undo: () => {
      draft = copy(saved || store.EMPTY);
      back = null;
      errors = [];
      corrections();
    },
    close: () => {
      if (changed() && saving !== 'close' && (hasTrades(draft) || hasTrades(saved))) {
        saving = 'close';
        showLine();
        $('[data-g=save]')?.focus();
        return;
      }
      close();
    },
    discard: () => {
      draft = copy(saved || store.EMPTY);
      back = null;
      corrections();
      close();
    },
    guestOff: () => switchGuest(false),
    guestTimed: () => switchGuest(true, false),
    guestIndefinite: () => switchGuest(true, true),
    dimTonight: async () => {
      if (!store.SERVER || roomBusy) return;
      roomBusy = true;
      roomNote = null;
      refreshGround();
      try {
        const nextOn = !dimTonight?.on;
        dimTonight = await request('api/dim-tonight', { method: 'PUT', body: { on: nextOn } });
        roomNote = { text: t(dimTonight?.on ? 'room.dimTonightActive' : 'room.dimTonightOff') };
        announce(roomNote.text);
        clearSoon('room');
      } catch (x) {
        if (x.reason === 'locked') {
          roomBusy = false;
          return lock();
        }
        roomNote = { text: reason(x), error: true };
        announce(roomNote.text);
      } finally {
        roomBusy = false;
        refreshGround();
      }
    },
    showWeekend: async () => {
      if (!store.SERVER || roomBusy) return;
      roomBusy = true;
      roomNote = null;
      refreshGround();
      try {
        await request('api/show-weekend', { method: 'POST', body: { minutes: 5 } });
        roomNote = { text: t('room.weekendShown') };
        announce(roomNote.text);
        clearSoon('room');
      } catch (x) {
        if (x.reason === 'locked') {
          roomBusy = false;
          return lock();
        }
        roomNote = { text: reason(x), error: true };
        announce(roomNote.text);
      } finally {
        roomBusy = false;
        refreshGround();
      }
    },
    lookupClose: async (id, btn) => {
      const f = btn?.closest?.('form') || root.querySelector(`form[data-id="${CSS.escape(id || '')}"]`);
      if (!f) return;
      const d = f.elements?.d?.value || '',
        sym = f.dataset.sym || '',
        cur = f.dataset.cur || getBase(),
        qty = +f.dataset.qty || 0,
        note = f.querySelector('[data-lookup-note]');
      if (!d) {
        if (note) note.textContent = t('trade.err.date');
        f.elements?.d?.focus?.();
        return;
      }
      if (!sym) return;
      if (btn) btn.disabled = true;
      if (note) note.textContent = t('fix.lookingUp');
      try {
        const res = await store.close(sym, d),
          raw = typeof res === 'number' ? res : res?.price,
          closeDate = (typeof res === 'object' && res?.date) || d,
          closeCur = (typeof res === 'object' && res?.currency) || cur;
        if (raw != null && Number.isFinite(raw)) {
          const factor = closeCur && closeCur !== cur ? market.rate(closeCur, cur, closeDate) || 1 : 1,
            p = raw * factor;
          if (f.elements?.v) f.elements.v.value = num(p, 2);
          const calcEl = f.querySelector('[data-paid-calc]');
          if (calcEl) calcEl.textContent = paidCalcText(p, qty, cur, d);
          if (note) note.textContent = t('fix.closeFound', { date: day(closeDate, 'day'), price: price(p, cur) });
          f.elements?.v?.focus?.();
        } else if (note) note.textContent = t('fix.closeNotFound');
      } catch {
        if (note) note.textContent = t('fix.closeNotFound');
      } finally {
        if (btn) btn.disabled = false;
      }
    },
    openRow: (i) => {
      opened.has(i) ? opened.delete(i) : opened.add(i);
      show();
    },
    toggleHidden: (i) => {
      if (!draft.hidden) draft.hidden = {};
      if (draft.hidden[i]) delete draft.hidden[i];
      else draft.hidden[i] = true;
      corrections();
    },
    clearLabel: (i) => {
      if (draft.labels?.[i]) delete draft.labels[i];
      corrections();
    },
    ok: (i) => {
      draft.corrections.seen[i] = true;
      corrections();
    },
    away: (i) => {
      draft.corrections.became[i] = 'away';
      corrections();
    },
    forget: (i) => {
      const n = i.indexOf('>'),
        a = i.slice(0, n),
        k = i.slice(n + 1);
      if (a === 'seen') draft.corrections.seen = {};
      else {
        delete draft.corrections[a][k];
        if (a === 'paid') for (const s in draft.corrections.seen) if (s.endsWith(k)) delete draft.corrections.seen[s];
      }
      corrections();
    },
    earningsAway: (i) => {
      delete draft.earnings[i];
      corrections();
    },
    earningsYahoo: (i) => {
      const x = R.now.find((x) => x.isin === i),
        y = yahoo[x?.sym];
      if (y) draft.earnings[i] = y.date;
      corrections();
    },
    remove: (i) => {
      draft.files.splice(+i, 1);
      corrections();
      $('[data-g=choose]')?.focus();
    },
    newTrade: (i) => form(i ? { preset: { share: owned().find((x) => x.isin === i) } } : {}),
    editTrade: (i) => form({ trade: draft.manual.find((m) => m.id === i) }),
    deleteTrade: (i) => {
      draft.manual = draft.manual.filter((m) => m.id !== i);
      for (const s in draft.corrections.seen) if (s.endsWith('|' + i)) delete draft.corrections.seen[s];
      corrections();
    },
    all: () => {
      opened.add('all');
      show();
    },
    typeTrade: (i) => {
      const s = R.look.find((s) => s.id === i);
      if (s) form({ preset: { kind: 'buy', share: owned().find((x) => x.isin === s.isin), date: '', account: s.m } });
    },
    template: () => download(t('files.template.name'), template(), 'text/csv'),
    choice: () => $('#choice')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }),
    toggleCode: () => {
      const i = $('#code'),
        b = $('[data-g=toggleCode]');
      if (!i || !b) return;
      showCode = i.type === 'password';
      i.type = showCode ? 'text' : 'password';
      b.textContent = t(showCode ? 'pin.hide' : 'pin.show');
      b.setAttribute('aria-label', t(showCode ? 'pin.hideLabel' : 'pin.showLabel'));
      i.focus();
    },
    pin: () =>
      pinSheet(root, () => {
        pinNote = null;
        show();
        announce(t('pin.on'));
        fetchHealth();
      }),
    pinoff: async () => {
      try {
        await removePin();
        prefError = '';
        pinNote = null;
      } catch (x) {
        prefError = reason(x);
      }
      show();
      fetchHealth();
    },
    clearSessions: async () => {
      if (!store.SERVER || clearing) return;
      clearing = true;
      pinNote = null;
      refreshGround();
      try {
        await request('api/sessions/clear', { method: 'POST', body: {} });
        pinNote = { text: t('pin.cleared') };
        announce(t('pin.cleared'));
        clearSoon('pin');
      } catch (x) {
        if (x.reason === 'locked') {
          clearing = false;
          return lock();
        }
        pinNote = { text: reason(x), error: true };
        announce(pinNote.text);
      } finally {
        clearing = false;
        refreshGround();
      }
    },
    reloadBoard: async () => {
      if (!store.SERVER || reloading) return;
      reloading = true;
      reloadNote = null;
      refreshGround();
      try {
        await request('api/reload', { method: 'POST', body: {} });
        reloadNote = { text: t('health.reloaded') };
        announce(t('health.reloaded'));
        clearSoon('reload');
      } catch (x) {
        if (x.reason === 'locked') {
          reloading = false;
          return lock();
        }
        reloadNote = { text: reason(x), error: true };
        announce(reloadNote.text);
      } finally {
        reloading = false;
        refreshGround();
      }
    },
    phoneQr: () => {
      const url = phoneConfigUrl(health);
      if (url) phoneQrSheet(root, url);
    },
    copy: async () => {
      await backup({ ...draft, saved: draft.saved || null });
      refreshGround();
    },
    fetchCopy: () => picker.click(),
    deleteAll: () =>
      forgetSheet(root, {
        copy: () => G.copy(),
        done() {
          saved = null;
          draft = copy(store.EMPTY);
          back = null;
          errors = [];
          lastNumber = 0;
          pinNote = null;
          reloadNote = null;
          corrections();
          root.dispatchEvent(new CustomEvent('saved'));
          (root.closest('dialog') || window).scrollTo({ top: 0 });
          fetchHealth();
        },
      }),
    look: (i) => {
      const l = i ? root.querySelector(`[data-look="${CSS.escape(i)}"]`) : $('[data-look]');
      if (!l) return;
      l.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
      (l.querySelector('input') || l).focus({ preventScroll: true });
    },
  };
  function leaveSheet(href) {
    const D = sheet(
      root,
      `<h2>${t('leave.title')}</h2><p>${t('leave.text')}</p><div class="bottom"><button type="button" class="text" data-leave>${t('leave.discard')}</button><span><button type="button" data-cancel>${t('cancel')}</button><button type="button" class="primary" data-save-leave>${t('leave.saveAndGo')}</button></span></div>`,
      { label: t('leave.title') },
    );
    D.$('[data-cancel]').onclick = D.close;
    D.$('[data-leave]').onclick = () => {
      draft = copy(saved || store.EMPTY);
      back = null;
      D.close();
      location.href = href;
    };
    D.$('[data-save-leave]').onclick = async () => {
      D.close();
      await save();
      if (!changed()) location.href = href;
    };
    D.$('[data-save-leave]').focus();
  }
  if (!layer && globalThis.window?.addEventListener) {
    window.addEventListener('beforeunload', (e) => {
      if (changed() && (hasTrades(draft) || hasTrades(saved))) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }
  root.addEventListener('click', (x) => {
    const boardLink = x.target.closest?.('a[data-board-link]');
    if (boardLink && root.contains(boardLink) && !layer && changed() && (hasTrades(draft) || hasTrades(saved))) {
      x.preventDefault();
      leaveSheet(boardLink.getAttribute('href') || 'index.html');
      return;
    }
    const b = x.target.closest('[data-g]');
    if (b && root.contains(b)) {
      G[b.dataset.g]?.(b.dataset.i, b);
      return;
    }
    const l = x.target.closest('.row');
    if (l && !getSelection()?.toString()) G.openRow(l.querySelector('[data-g=openRow]').dataset.i);
  });
  root.addEventListener('input', (x) => {
    const inp = x.target;
    if (inp?.name !== 'v') return;
    const f = inp.closest?.('form[data-field="paid"]');
    if (!f) return;
    const calcEl = f.querySelector('[data-paid-calc]');
    if (!calcEl) return;
    const val = typed(inp.value, lang());
    calcEl.textContent =
      val !== null && val >= 0
        ? paidCalcText(val, +f.dataset.qty || 0, f.dataset.cur || getBase(), f.dataset.date || '')
        : '';
  });
  root.addEventListener(
    'toggle',
    (x) => {
      const d = x.target.dataset?.d;
      /* a section that is drawn open also says so. That is not a tap */
      if (!d || x.target.open === opened.has(d)) return;
      x.target.open ? opened.add(d) : opened.delete(d);
      if (d === 'system') {
        systemToggled = true;
        if (x.target.open) fetchHealth();
      } else if (d === 'wallNow') arrange();
    },
    true,
  );
  root.addEventListener('change', async (x) => {
    if ('guest' in (x.target.dataset || {})) {
      switchGuest(x.target.checked);
      return;
    }
    if ('hideLocal' in (x.target.dataset || {})) {
      hideLocal = !!x.target.checked;
      try {
        hideLocal ? localStorage.setItem(HIDE_LOCAL_KEY, '1') : localStorage.removeItem(HIDE_LOCAL_KEY);
      } catch {}
      show();
      return;
    }
    if (x.target.dataset?.pref || x.target.dataset?.dim) {
      prefError = await choose(x.target);
      show();
      announce(prefError || t('saved'));
      return;
    }
    if (x.target.dataset?.earningsWhen) {
      const i = x.target.dataset.earningsWhen,
        cur = parseEarning(draft.earnings[i]);
      if (cur.date) {
        draft.earnings[i] = encodeEarning(cur.date, x.target.value);
        corrections();
      }
      return;
    }
    const lblIsin = x.target.dataset?.label;
    if (lblIsin) {
      if (!draft.labels) draft.labels = {};
      const cleaned = String(x.target.value || '')
        .replace(/[\u0000-\u001f\u007f<>]/g, '')
        .trim()
        .slice(0, 24);
      if (cleaned) draft.labels[lblIsin] = cleaned;
      else delete draft.labels[lblIsin];
      corrections();
      return;
    }
    const i = x.target.dataset?.earnings;
    if (!i) return;
    const cur = parseEarning(draft.earnings[i]);
    const next = encodeEarning(x.target.value, cur.when);
    next ? (draft.earnings[i] = next) : delete draft.earnings[i];
    corrections();
  });
  root.addEventListener('submit', async (x) => {
    const f = x.target;
    if (f.dataset.form === 'code') {
      x.preventDefault();
      try {
        await store.unlock(f.elements.pin.value);
        code = '';
        showCode = false;
        if (toBoard) {
          location.replace('index.html');
          return;
        }
        await load();
      } catch (y) {
        code = reason(y);
        show();
        $('#code').focus();
      }
      return;
    }
    if (!f.dataset.field) return;
    x.preventDefault();
    const s = f.dataset.field,
      n = f.dataset.n,
      raw = f.elements.v.value.trim(),
      answer = (t) => {
        f.querySelector('.answer').textContent = t;
        f.elements.v.setAttribute('aria-invalid', 'true');
        f.elements.v.focus();
      },
      number = typed(raw, lang()) ?? NaN;
    if (!raw) return answer(t('fix.empty'));
    if (s === 'split') {
      const m = raw.match(/^([\d.,]+)\s*(?::|for|til|to|\/)\s*([\d.,]+)$/i),
        v = m ? +m[1].replace(',', '.') / +m[2].replace(',', '.') : number;
      if (!(v > 0 && v < 1000)) return answer(t('fix.splitHelp'));
      draft.corrections.split[n] = v;
    } else if (s === 'paid') {
      if (!(number >= 0)) return answer(t('trade.err.price'));
      draft.corrections.paid[n] = number;
      draft.corrections.seen[f.dataset.id] = true;
    } else if (number > 0 && s === 'price') draft.corrections.price[n] = { price: number };
    else {
      const sym = raw.toUpperCase().replace(/\s/g, '');
      if (!market.series(sym)) {
        const b = f.querySelector('button');
        b.disabled = true;
        b.textContent = t('trade.searching');
        let r = null;
        try {
          r = await store.prices([sym]);
        } catch {}
        b.disabled = false;
        b.textContent = t('use');
        if (r) market.lay(r);
        if (!market.series(sym))
          return answer(
            !store.SERVER
              ? t(s === 'price' ? 'fix.unknownPrice' : 'fix.unknown')
              : !r || r.old.includes(sym)
                ? t('fix.offline')
                : t('fix.yahoo', { symbol: sym }),
          );
      }
      if (s === 'price') draft.corrections.price[n] = { sym };
      else draft.corrections.became[n] = sym;
    }
    corrections();
    freshPrices();
  });
  picker.addEventListener('change', () => {
    const f = [...picker.files];
    picker.value = '';
    saving = '';
    take(f);
  });
  let depth = 0;
  const hasFiles = (x) => [...(x.dataTransfer?.types || [])].includes('Files'),
    drop = (v) => {
      root.classList.toggle('drop', v);
      painting.drop(v);
    },
    goal = layer ? root.parentElement || root : window;
  const busy = () => !!root.querySelector('dialog.sheet'),
    on = {
      dragenter(x) {
        if (!hasFiles(x) || busy()) return;
        x.preventDefault();
        depth++;
        drop(true);
      },
      dragover(x) {
        if (hasFiles(x)) {
          x.preventDefault();
          x.dataTransfer.dropEffect = 'copy';
        }
      },
      dragleave(x) {
        if (hasFiles(x) && --depth <= 0) {
          depth = 0;
          drop(false);
        }
      },
      drop(x) {
        if (!hasFiles(x)) return;
        x.preventDefault();
        depth = 0;
        drop(false);
        if (!busy()) take(x.dataTransfer.files);
      },
    };
  for (const k in on) goal.addEventListener(k, on[k]);

  let lastDay = '',
    resting = false;
  async function fetchDay() {
    if (!store.SERVER) return;
    try {
      const o = await fetch('api/day', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null));
      if (!o || typeof o !== 'object') return;
      const now = JSON.stringify(o);
      if (dayData && now === lastDay) return; /* nothing new: leave the page alone */
      lastDay = now;
      dayData = o;
      yahoo = { ...o.earnings, ...o.day?.earnings };
      if ('dimTonight' in o) {
        dimTonight = o.dimTonight || null;
        const dimBtn = ground.querySelector('[data-g="dimTonight"]');
        if (dimBtn?.tagName === 'BUTTON') {
          const dimmed = !!dimTonight?.on;
          dimBtn.classList.toggle('is-active', dimmed);
          dimBtn.setAttribute('aria-pressed', String(dimmed));
          dimBtn.textContent = t(dimmed ? 'room.dimTonightOn' : 'room.dimTonight');
        }
      }
      recomputeLive();
      if (phase === 'ready') {
        if (!root.contains(document.activeElement?.closest?.('input,select'))) {
          showTop();
          showLayer();
          arrange();
        }
        updateEarningsSection();
      }
    } catch {
      /* api/day is optional while offline */
    }
  }
  async function load() {
    phase = 'loading';
    show();
    try {
      const r = await store.load();
      if (r.prices) market.lay({ stocks: r.prices });
      rebase(r.state); /* also after the PIN has been entered in the middle of a change */
      show(!!R);
      freshPrices();
      if (store.SERVER) {
        fetchHealth();
        fetchDay();
      }
    } catch (x) {
      phase = x.reason === 'locked' ? 'locked' : 'offline';
      show();
      $('#code')?.focus();
    }
  }
  settings.on(() => {
    if (
      ['loading', 'locked', 'offline', 'reading', 'prices'].includes(phase) ||
      (market.base === getBase() && !root.isConnected)
    )
      return;
    recalculate();
    show();
    freshPrices();
  });
  measure('Albert Sans');
  document.fonts?.ready.then(() => {
    measure('Albert Sans');
    if (odo) showTop();
    arrange();
  });
  await load();
  /* the numbers of the day keep up for as long as somebody is looking */
  const look = () => {
    if (!document.hidden && !resting && root.isConnected && phase === 'ready') fetchDay();
  };
  setInterval(look, 6e4).unref?.();
  document.addEventListener('visibilitychange', look);
  return {
    close: () => G.close(),
    read: take,
    again() {
      resting = false;
      if (store.SERVER && phase === 'ready') {
        fetchDay();
        fetchHealth();
      }
      arrange();
      if (!manClock && M && !calm) manClock = setInterval(manDraw, 110);
      painting.visible(true);
    },
    rest() {
      resting = true;
      clearInterval(manClock);
      manClock = 0;
      painting.visible(false);
    },
    _: {
      painting,
      get R() {
        return R;
      },
      get draft() {
        return draft;
      },
      get health() {
        return health;
      },
      get live() {
        return live;
      },
      get dayData() {
        return dayData;
      },
      get dimTonight() {
        return dimTonight;
      },
      fetchHealth,
      fetchDay,
    },
  };
}

/** Opens the settings as a layer on top of the board */
let dialog = null,
  page = null;
export async function openSettings(after = () => {}) {
  if (!dialog) {
    if (!document.querySelector('link[href$="settings-page.css"]')) {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = new URL('../settings-page.css', import.meta.url);
      const ready = new Promise((r) => {
        l.onload = l.onerror = r;
      });
      document.head.append(l);
      await ready;
    }
    dialog = document.createElement('dialog');
    dialog.className = 'panel';
    dialog.setAttribute('aria-label', t('settings'));
    const r = document.createElement('div');
    dialog.append(r);
    document.body.append(dialog);
    dialog.addEventListener('cancel', (x) => {
      x.preventDefault();
      page?.close();
    });
    let isNew = false;
    r.addEventListener('saved', () => (isNew = true));
    dialog.showModal();
    page = await settingsPage(r, {
      layer: true,
      close() {
        dialog.close();
        page.rest();
        document.body.classList.remove('settings-open');
        after(isNew);
        isNew = false;
      },
    });
  } else {
    dialog.showModal();
    page.again();
  }
  document.body.classList.add('settings-open');
}
