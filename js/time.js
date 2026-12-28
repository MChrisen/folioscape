// The trading day. Everything is calculated in New York time, so that the weeks where summer time is out of step take care of themselves, and shown in the chosen time zone (Danish time until told otherwise).
// A trading day runs from 9 p.m. the evening before to 8 p.m. in New York: normally 03:00 to 02:00 here in Denmark.
import { market, closedDays } from './markets.js';
import { t as tx, date } from './i18n.js';
export const NEW_YORK = 'America/New_York',
  DK = 'Europe/Copenhagen',
  T5 = 3e5;
const MIN = 6e4,
  HOUR = 36e5,
  DAY = 864e5,
  F = {};
const parts = (ms, tz) => {
  const f = (F[tz] ??= new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })),
    o = {};
  for (const p of f.formatToParts(ms)) o[p.type] = +p.value;
  return o;
};
const offset = (ms, tz) => {
  const p = parts(ms, tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
};
const iso = (ms) => new Date(ms).toISOString().slice(0, 10),
  plus = (d, n) => iso(Date.parse(d) + n * DAY),
  weekday = (d) => new Date(d + 'T00:00Z').getUTCDay();
/** the time in ms when the clock in the time zone shows h:m on that day. h may well be negative: -3 is 9 p.m. the evening before */
export const timeAt = (d, h, m = 0, tz = NEW_YORK) => {
  const u = Date.parse(d) + h * HOUR + m * MIN;
  let ms = u - offset(u, tz);
  return u - offset(ms, tz);
};
/* the time zone and the way the clock is written, set by js/settings.js. Only what is shown depends on them, never when the market opens */
let zone = DK,
  face = (h, m) => String(h).padStart(2, '0') + '.' + String(m).padStart(2, '0');
export const setClock = ({ timeZone, format }) => {
  if (timeZone) zone = timeZone;
  if (format) face = format;
};
/** the next time it is h o'clock in a time zone, after ms */
export const nextAt = (ms, h, tz = zone) => {
  const p = parts(ms, tz),
    d = iso(Date.UTC(p.year, p.month - 1, p.day)),
    at = timeAt(d, h, 0, tz);
  return at > ms ? at : timeAt(plus(d, 1), h, 0, tz);
};
export const localTime = (ms) => {
  const p = parts(ms, zone);
  return { date: iso(Date.UTC(p.year, p.month - 1, p.day)), h: p.hour, m: p.minute, clock: face(p.hour, p.minute) };
};
/* ---- NYSE's holidays and half days, calculated for any year ---- */
const nthWeekday = (y, m, day, n) => {
    const f = Date.UTC(y, m, 1),
      u = (day - new Date(f).getUTCDay() + 7) % 7;
    return iso(f + (u + (n - 1) * 7) * DAY);
  },
  last = (y, m, day) => {
    const s = Date.UTC(y, m + 1, 0);
    return iso(s - ((new Date(s).getUTCDay() - day + 7) % 7) * DAY);
  };
const easter = (y) => {
  const a = y % 19,
    b = (y / 100) | 0,
    c = y % 100,
    d = b >> 2,
    e = b % 4,
    f = ((b + 8) / 25) | 0,
    g = ((b - f + 1) / 3) | 0,
    h = (19 * a + b - d - g + 15) % 30,
    i = c >> 2,
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = ((a + 11 * h + 22 * l) / 451) | 0,
    n = h + l - 7 * m + 114;
  return iso(Date.UTC(y, ((n / 31) | 0) - 1, (n % 31) + 1));
};
const shift = (d) => (weekday(d) === 6 ? plus(d, -1) : weekday(d) === 0 ? plus(d, 1) : d),
  years = {};
const calendar = (y) =>
  (years[y] ??= (() => {
    const n = `${y}-01-01`,
      thanksgiving = nthWeekday(y, 10, 4, 4),
      h = {
        [nthWeekday(y, 0, 1, 3)]: 'mlk',
        [nthWeekday(y, 1, 1, 3)]: 'presidents',
        [plus(easter(y), -2)]: 'goodfriday',
        [last(y, 4, 1)]: 'memorial',
        [shift(`${y}-06-19`)]: 'juneteenth',
        [shift(`${y}-07-04`)]: 'independence',
        [nthWeekday(y, 8, 1, 1)]: 'labor',
        [thanksgiving]: 'thanksgiving',
        [shift(`${y}-12-25`)]: 'christmas',
      };
    if (weekday(n) !== 6)
      h[weekday(n) === 0 ? plus(n, 1) : n] = 'newyear'; /* if it falls on a Saturday, it is not moved */
    const half = new Set([plus(thanksgiving, 1)]);
    for (const d of [`${y}-07-03`, `${y}-12-24`]) if (weekday(d) > 0 && weekday(d) < 5) half.add(d);
    return { h, half };
  })());
/* The exchange the board follows: New York, unless the holdings are all from elsewhere. Then the day still runs from 03.00 to 02.00 in Denmark, so the curve and the land stay the same */
let MK = null,
  CODE = null;
const closed = {};
export const useMarket = (code) => {
    MK = market(code);
    CODE = MK ? code : null;
  },
  followed = () => CODE;
/** which holiday is it? A key from js/i18n (holiday.…), or null */
export const holiday = (d, code = CODE) => {
    const m = code ? market(code) : null,
      y = +d.slice(0, 4);
    return (m ? (closed[code + y] ??= closedDays(code, y, easter(y))) : calendar(y).h)[d] || null;
  },
  halfDay = (d, code = CODE) => !code && calendar(+d.slice(0, 4)).half.has(d);
export const tradingDay = (d, code = CODE) => weekday(d) > 0 && weekday(d) < 6 && !holiday(d, code);
export const nextDay = (d, code = CODE) => {
    do d = plus(d, 1);
    while (!tradingDay(d, code));
    return d;
  },
  previousDay = (d, code = CODE) => {
    do d = plus(d, -1);
    while (!tradingDay(d, code));
    return d;
  };
/** the trading date: changes at 9 p.m. in New York, 03:00 here in Denmark, and not at midnight */
export const tradeDate = (ms) => {
  if (MK) {
    const p = parts(ms - 3 * HOUR, DK);
    return iso(Date.UTC(p.year, p.month - 1, p.day));
  }
  const p = parts(ms + 3 * HOUR, NEW_YORK);
  return iso(Date.UTC(p.year, p.month - 1, p.day));
};
/** the day's times in ms */
export const times = (d) => {
  if (MK) {
    const start = timeAt(d, 3, 0, DK),
      close = timeAt(d, ...MK.close, MK.tz);
    return {
      day: d,
      half: false,
      start,
      pre: timeAt(d, 7, 0, DK),
      open: timeAt(d, ...MK.open, MK.tz),
      close,
      post: close,
      end: start + 23 * HOUR,
    };
  }
  /* no trading before or after: the morning is only the light */ const half = halfDay(d);
  return {
    day: d,
    half,
    start: timeAt(d, -3),
    pre: timeAt(d, 4),
    open: timeAt(d, 9, 30),
    close: timeAt(d, half ? 13 : 16),
    post: timeAt(d, half ? 17 : 20),
    end: timeAt(d, 20),
  };
};
const Large = (s) => s[0].toUpperCase() + s.slice(1);
export const duration = (ms) => {
  const m = Math.max(0, Math.ceil(ms / MIN)),
    t = (m / 60) | 0,
    r = m % 60;
  return t ? tx(r ? 'time.hm' : 'time.h', { h: t, m: r }) : tx('time.m', { m });
};
/** "Opens Monday at 15:30". d: the trading day */
export const opens = (ms, d) => {
  const a = times(d).open,
    A = localTime(a),
    n = localTime(ms).date,
    day = A.date === n ? tx('day.today') : A.date === plus(n, 1) ? tx('day.tomorrow') : date(A.date, 'weekday');
  return tx('next.day', { day, time: A.clock });
};
/** Everything about right now. session: night, morning, day, evening or null when the exchange is closed. h: hours on the board's day, 3 to 26 */
export function status(ms) {
  const day = tradeDate(ms),
    D = localTime(ms),
    t = times(day),
    clock = D.clock;
  if (!tradingDay(day)) {
    const h = D.h + D.m / 60,
      week = weekday(D.date);
    return {
      day,
      trade: false,
      session: null,
      sky: h < 6 || h >= 23 ? 'night' : h < 11 ? 'morning' : h < 18 ? 'day' : 'evening',
      h: null,
      clock,
      name: holiday(day) && week > 0 && week < 6 ? tx('holiday.' + holiday(day)) : Large(date(D.date, 'weekday')),
      next: opens(ms, nextDay(day)),
      t,
    };
  }
  const inTime = (what, to) => tx('next.' + what, { time: duration(to - ms) }),
    name = (k) => tx('session.' + k),
    s =
      MK && ms < t.open
        ? [ms < t.pre ? 'night' : 'morning', name('closed'), inTime('open', t.open)]
        : ms < t.pre
          ? ['night', name('overnight'), inTime('pre', t.pre)]
          : ms < t.open
            ? ['morning', name('pre'), inTime('open', t.open)]
            : ms < t.close
              ? ['day', name(t.half ? 'half' : 'open'), inTime('close', t.close)]
              : ms < t.post
                ? ['evening', name('after'), inTime('end', t.post)]
                : ['evening', name('closed'), opens(ms, nextDay(day))];
  return { day, trade: true, session: s[0], sky: s[0], h: 3 + (ms - t.start) / HOUR, clock, name: s[1], next: s[2], t };
}
