// Opening hours and closed days for the exchanges outside the US, in the exchange's own time. New York has its own exact calendar in time.js.
// Regular closed days only: a day of mourning or a storm is not known here, and then the board simply shows an open day without movement.
const DAY = 864e5,
  iso = (ms) => new Date(ms).toISOString().slice(0, 10),
  wd = (d) => new Date(d + 'T00:00Z').getUTCDay(),
  add = (d, n) => iso(Date.parse(d) + n * DAY);
/* first Monday, last Monday and the Friday between 19 and 25 June */
const firstMon = (y, m) => {
    for (let d = 1; ; d++) {
      const x = iso(Date.UTC(y, m, d));
      if (wd(x) === 1) return x;
    }
  },
  lastMon = (y, m) => {
    for (let d = 0; ; d--) {
      const x = iso(Date.UTC(y, m + 1, d));
      if (wd(x) === 1) return x;
    }
  },
  midsummer = (y) => {
    for (let d = 19; ; d++) {
      const x = iso(Date.UTC(y, 5, d));
      if (wd(x) === 5) return x;
    }
  };
const CO = 'Europe/Copenhagen',
  EURO = { GF: 1, EM: 1, '01-01': 1, '05-01': 1, '12-25': 1, '12-26': 1 };
/* tz, open, close · days: fixed dates and movable days · MT: Maundy Thursday, GF: Good Friday, EM: Easter Monday, AD: Ascension Day, AF: the Friday after, WM: Whit Monday */
const M = {
  CO: {
    tz: CO,
    open: [9, 0],
    close: [17, 0],
    days: ['01-01', 'MT', 'GF', 'EM', 'AD', 'AF', 'WM', '06-05', '12-24', '12-25', '12-26', '12-31'],
  },
  ST: {
    tz: 'Europe/Stockholm',
    open: [9, 0],
    close: [17, 30],
    days: ['01-01', '01-06', 'GF', 'EM', '05-01', 'AD', '06-06', 'MS', '12-24', '12-25', '12-26', '12-31'],
  },
  OL: {
    tz: 'Europe/Oslo',
    open: [9, 0],
    close: [16, 20],
    days: ['01-01', 'MT', 'GF', 'EM', '05-01', '05-17', 'AD', 'WM', '12-24', '12-25', '12-26', '12-31'],
  },
  HE: {
    tz: 'Europe/Helsinki',
    open: [10, 0],
    close: [18, 30],
    days: ['01-01', '01-06', 'GF', 'EM', '05-01', 'AD', 'MS', '12-06', '12-24', '12-25', '12-26', '12-31'],
  },
  DE: { tz: 'Europe/Berlin', open: [9, 0], close: [17, 30], days: [...Object.keys(EURO), '12-24', '12-31'] },
  AS: { tz: 'Europe/Amsterdam', open: [9, 0], close: [17, 30], days: Object.keys(EURO) },
  L: { tz: 'Europe/London', open: [8, 0], close: [16, 30], days: ['GF', 'EM', 'UK'] },
};
M.F = M.DE;
for (const s of ['PA', 'BR', 'MI', 'MC']) M[s] = { ...M.AS, tz: 'Europe/Paris' };
M.LS = { ...M.AS, tz: 'Europe/Lisbon', open: [8, 0], close: [16, 30] };
/* the names are keys in js/i18n: holiday.newyear … */
const NAMES = {
    '01-01': 'newyear',
    '01-06': 'epiphany',
    MT: 'maundy',
    GF: 'goodfriday',
    EM: 'eastermonday',
    '05-01': 'may1',
    AD: 'ascension',
    AF: 'afterascension',
    '05-17': 'norway',
    WM: 'whitmonday',
    '06-05': 'constitution',
    '06-06': 'sweden',
    MS: 'midsummer',
    '12-06': 'finland',
    '12-24': 'christmaseve',
    '12-25': 'christmas',
    '12-26': 'boxing',
    '12-31': 'newyearseve',
  },
  EASTER = { MT: -3, GF: -2, EM: 1, AD: 39, AF: 40, WM: 50 };
export const market = (code) => M[code] || null;
export const MARKET_CHOICES = ['US', 'CO', 'ST', 'OL', 'HE', 'DE', 'L', 'PA', 'AS'];
/** Exchange code for one symbol (e.g. 'CO' for NOVO-B.CO), or null for US / unknown */
export function marketOfSymbol(sym) {
  if (!sym || /=X$|-(USD|EUR|DKK)$/.test(sym)) return null;
  const c = sym.match(/\.([A-Z]+)$/)?.[1];
  return c && M[c] ? c : null;
}
/** the closed days of a year, {date: which holiday}. easter: Easter Sunday that year */
export function closedDays(code, y, easter) {
  const o = {};
  for (const k of M[code].days) {
    if (k === 'UK') {
      const sub = (d, name, taken) => {
          let x = d;
          while (wd(x) === 0 || wd(x) === 6 || taken.has(x)) x = add(x, 1);
          o[x] = name;
          taken.add(x);
        },
        t = new Set();
      sub(`${y}-01-01`, 'newyear', t);
      o[firstMon(y, 4)] = 'london';
      o[lastMon(y, 4)] = 'london';
      o[lastMon(y, 7)] = 'london';
      sub(`${y}-12-25`, 'christmas', t);
      sub(`${y}-12-26`, 'boxing', t);
      continue;
    }
    o[k === 'MS' ? midsummer(y) : k in EASTER ? add(easter, EASTER[k]) : `${y}-${k}`] = NAMES[k];
  }
  return o;
}
/** Which market do the holdings follow by default? [[symbol, value], …] → a code from the list above, or null for New York.
    One American stock is enough for New York: its day covers the European one as well, so nothing goes quiet while something still trades.
    Otherwise the exchange with the largest share decides. Currencies and coins have no say */
export function marketOf(list) {
  const sum = {};
  for (const [s, v] of list) {
    if (!s || /=X$|-(USD|EUR|DKK)$/.test(s)) continue;
    const c = s.match(/\.([A-Z]+)$/)?.[1];
    if (!c) return null;
    sum[c] = (sum[c] || 0) + (v || 0);
  }
  const top = Object.entries(sum).sort((a, b) => b[1] - a[1])[0]?.[0];
  return M[top] ? top : null;
}
/** Resolves an explicit market preference ('US', exchange code, or null for automatic) to a market code or null for New York */
export function resolveMarket(choice, list = []) {
  if (choice === 'US') return null;
  if (choice && M[choice]) return choice;
  return marketOf(list);
}
