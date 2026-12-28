// Language: every text on screen goes through t(key, params), and every number, date and time through the helpers below.
// The dictionaries are js/i18n/da.js and js/i18n/en.js. Both must have the same keys; test/i18n.test.mjs checks it.
//
//   t('save')                          → "Gem" / "Save"
//   t('own.count', {n: 3})             → plural entries are {one, other}; the form is chosen from params.n, which is also written as a number
//   t('sold.more', {date, name})       → "{date}" and "{name}" in the text are replaced
//
// js/settings.js sets the language before anything is drawn. Until then (and in tests) it is Danish.
import da from './i18n/da.js';
import en from './i18n/en.js';
const BOOKS = { da, en };
export const LANGUAGES = { da: 'Dansk', en: 'English' };
let language = 'da',
  region = 'da-DK',
  twelve = false,
  plural = new Intl.PluralRules('da-DK'),
  cache = new Map();

/** locale: the reader's own variant ('en-US', 'en-GB' …). It decides the order of dates */
export function setLanguage(lang, locale) {
  language = BOOKS[lang] ? lang : 'en';
  region = locale?.toLowerCase().startsWith(language) ? locale : { da: 'da-DK', en: 'en-GB' }[language];
  plural = new Intl.PluralRules(region);
  cache = new Map();
}
export const setHour12 = (v) => {
  twelve = !!v;
};
export const lang = () => language,
  locale = () => region,
  hour12 = () => twelve;
/** Other modules (themes, the board) may add their own texts: addTexts('en', {key: text}) */
export const addTexts = (l, texts) => Object.assign(BOOKS[l], texts);
export const has = (key) => key in BOOKS[language] || key in BOOKS.en;

export function t(key, params = {}) {
  let s = BOOKS[language][key] ?? BOOKS.en[key] ?? key;
  if (typeof s === 'object') s = s[plural.select(Math.abs(params.n ?? 0))] ?? s.other;
  return s.replace(/\{(\w+)\}/g, (whole, k) =>
    params[k] === undefined ? whole : typeof params[k] === 'number' ? num(params[k], 0, 4) : params[k],
  );
}

/* ---- numbers ---- */
const formatter = (id, make) => {
  let f = cache.get(id);
  if (!f) cache.set(id, (f = make()));
  return f;
};
/** 1.234,5 or 1,234.5. digits: fixed number of decimals, or a smallest and a largest number of them. Minus is a real minus sign */
export const num = (x, digits = 0, most = digits) =>
  formatter(
    `n${digits}|${most}`,
    () => new Intl.NumberFormat(region, { minimumFractionDigits: digits, maximumFractionDigits: most }),
  )
    .format(x)
    .replace('-', '−');
/** always with a sign, except for zero */
export const signed = (x, digits = 0) => {
  const s = num(Math.abs(x), digits);
  return (/^[0.,]+$/.test(s) ? '' : x < 0 ? '−' : '+') + s;
};
/** "72,9 %" in Danish, "72.9%" in English */
export const percent = (x, digits = 1, sign = true) =>
  (sign ? signed(x, digits) : num(x, digits)) + (language === 'da' ? '\u00a0%' : '%');
/** shares: up to four decimals, and more only when they are all there is */
export const shares = (n) => num(n, 0, Math.abs(n) < 0.01 ? 8 : 4);

/* ---- dates and times ---- */
const DATE = {
  long: { day: 'numeric', month: 'long', year: 'numeric' },
  short: { day: 'numeric', month: 'short', year: 'numeric' },
  day: { day: 'numeric', month: 'long' },
  weekday: { weekday: 'long' },
};
/** an ISO date ('2026-12-24') as text: long, short, day (no year) or weekday */
export const date = (iso, style = 'long') =>
  formatter('d' + style, () => new Intl.DateTimeFormat(region, { ...DATE[style], timeZone: 'UTC' })).format(
    new Date(iso + 'T12:00Z'),
  );
/** clock text for an hour and a minute: "15.30", "15:30" or "3:30 pm" */
export const clock = (h, m = 0) => {
  const mm = String(m).padStart(2, '0'),
    dot = language === 'da' ? '.' : ':';
  return twelve ? `${h % 12 || 12}${dot}${mm} ${h < 12 ? 'am' : 'pm'}` : `${String(h).padStart(2, '0')}${dot}${mm}`;
};
/** "a, b and c" */
export const list = (a) =>
  a.length < 2 ? a[0] || '' : formatter('l', () => new Intl.ListFormat(region, { type: 'conjunction' })).format(a);
