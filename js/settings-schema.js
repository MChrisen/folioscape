// What can be set, what is allowed, and what applies when nothing is chosen. Pure functions: the page, the server and the tests use the same rules.
// A stored value of null means "automatic". `auto` is a snapshot of what automatic meant on the device where the portfolio was saved,
// so the screen on the wall counts in the same currency and speaks the same language as the phone that set it up.
import { LANGUAGES } from './i18n.js';
import { BASES } from './currency.js';
import { FLAGS } from './flags.js';
import { market } from './markets.js';
const oneOf =
    (...v) =>
    (x) =>
      v.includes(x),
  zones = new Map();
export const validZone = (z) => {
  if (typeof z !== 'string' || !/^[A-Za-z0-9_+/-]{2,40}$/.test(z)) return false;
  if (!zones.has(z)) {
    let ok = true;
    try {
      new Intl.DateTimeFormat('en', { timeZone: z });
    } catch {
      ok = false;
    }
    zones.set(z, ok);
  }
  return zones.get(z);
};
const AUTO = {
    language: oneOf(...Object.keys(LANGUAGES)),
    base: oneOf(...BASES),
    timeZone: validZone,
    clock: oneOf('12', '24'),
    hemisphere: oneOf('north', 'south'),
    flag: oneOf(...Object.keys(FLAGS)),
  },
  SWITCH = { christmas: true, visitors: true, antics: true, nightDim: false };
export const NAME_MAX = 30;
export const DIM_DEFAULT = { start: 23, end: 6.5, strength: 0.55 };
const validHour = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 24,
  validStrength = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0.1 && x <= 0.9,
  validMarket = (x) => x === 'US' || !!market(x),
  validDay = (x) => x === '' || (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)),
  cleanDim = (d) => {
    const o = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    return {
      start: validHour(o.start) ? o.start : DIM_DEFAULT.start,
      end: validHour(o.end) ? o.end : DIM_DEFAULT.end,
      strength: validStrength(o.strength) ? Math.round(o.strength * 100) / 100 : DIM_DEFAULT.strength,
    };
  },
  dimFault = (v) =>
    v !== null &&
    (typeof v !== 'object' ||
      Array.isArray(v) ||
      Object.keys(v).some((a) => !['start', 'end', 'strength'].includes(a)) ||
      (v.start !== undefined && !validHour(v.start)) ||
      (v.end !== undefined && !validHour(v.end)) ||
      (v.strength !== undefined && !validStrength(v.strength)));
const cleanName = (s) =>
  typeof s === 'string'
    ? s
        .replace(/[\u0000-\u001f\u007f<>]/g, '')
        .trim()
        .slice(0, NAME_MAX)
    : '';
/** Keeps what is valid and drops the rest */
export function clean(raw) {
  const o = raw && typeof raw === 'object' ? raw : {},
    out = { version: 1, name: cleanName(o.name), auto: null };
  for (const k in AUTO) out[k] = o[k] != null && AUTO[k](o[k]) ? o[k] : null;
  for (const k in SWITCH) out[k] = typeof o[k] === 'boolean' ? o[k] : SWITCH[k];
  out.dim = cleanDim(o.dim);
  out.market = o.market != null && validMarket(o.market) ? o.market : null;
  out.lastBackup = typeof o.lastBackup === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.lastBackup) ? o.lastBackup : '';
  if (o.auto && typeof o.auto === 'object') {
    const a = {};
    for (const k in AUTO) if (o.auto[k] != null && AUTO[k](o.auto[k])) a[k] = o.auto[k];
    if (Object.keys(a).length) out.auto = a;
  }
  return out;
}
/** The names of the fields that are not valid. The server refuses a file with any */
export function faults(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ['settings'];
  const bad = [];
  for (const k in raw) {
    const v = raw[k];
    if (
      k === 'version'
        ? v !== 1
        : k === 'auto'
          ? v !== null &&
            (typeof v !== 'object' || Object.keys(v).some((a) => !AUTO[a] || (v[a] != null && !AUTO[a](v[a]))))
          : k === 'name'
            ? typeof v !== 'string' || v.length > NAME_MAX * 2
            : k in AUTO
              ? v !== null && !AUTO[k](v)
              : k in SWITCH
                ? typeof v !== 'boolean'
                : k === 'dim'
                  ? dimFault(v)
                  : k === 'market'
                    ? v !== null && !validMarket(v)
                    : k === 'lastBackup'
                      ? v !== null && !validDay(v)
                      : true
    )
      bad.push(k);
  }
  return bad;
}

/* ---- the automatic values ---- */
const PLACE = {
  'Europe/Copenhagen': 'DK',
  'Atlantic/Faroe': 'DK',
  'America/Nuuk': 'DK',
  'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO',
  'Europe/London': 'GB',
  'Europe/Zurich': 'CH',
  'Europe/Vaduz': 'LI',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'Europe/Rome': 'IT',
  'Europe/Madrid': 'ES',
  'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE',
  'Europe/Vienna': 'AT',
  'Europe/Dublin': 'IE',
  'Europe/Helsinki': 'FI',
  'Europe/Lisbon': 'PT',
  'Europe/Athens': 'GR',
  'Europe/Luxembourg': 'LU',
  'Europe/Tallinn': 'EE',
  'Europe/Riga': 'LV',
  'Europe/Vilnius': 'LT',
  'Europe/Ljubljana': 'SI',
  'Europe/Bratislava': 'SK',
  'Europe/Zagreb': 'HR',
  'Europe/Malta': 'MT',
  'Asia/Nicosia': 'CY',
  'Europe/Warsaw': 'PL',
  'Atlantic/Reykjavik': 'IS',
  'Asia/Tokyo': 'JP',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Edmonton': 'CA',
  'America/Winnipeg': 'CA',
  'America/Halifax': 'CA',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Phoenix': 'US',
  'America/Los_Angeles': 'US',
  'America/Anchorage': 'US',
  'Pacific/Honolulu': 'US',
};
const MONEY = {
  DK: 'DKK',
  SE: 'SEK',
  NO: 'NOK',
  GB: 'GBP',
  CH: 'CHF',
  LI: 'CHF',
  PL: 'PLN',
  JP: 'JPY',
  CA: 'CAD',
  AU: 'AUD',
  US: 'USD',
};
for (const c of 'DE FR IT ES NL BE AT IE FI PT GR LU EE LV LT SI SK HR MT CY'.split(' ')) MONEY[c] = 'EUR';
const offset = (zone, ms) => {
  const p = {};
  for (const x of new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(ms))
    p[x.type] = +x.value;
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - ms;
};
/** South of the equator? Summer time in January tells most of them; the rest are listed */
export const isSouth = (zone) =>
  /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Fiji|Tongatapu|Apia|Noumea|Port_Moresby)|^America\/(Sao_Paulo|Argentina|Buenos_Aires|Montevideo|Asuncion|Santiago|La_Paz|Lima|Bahia|Cuiaba|Campo_Grande|Porto_Velho|Rio_Branco)|^Africa\/(Johannesburg|Harare|Maputo|Windhoek|Gaborone|Lusaka|Luanda|Blantyre|Maseru|Mbabane)|^Indian\/(Antananarivo|Mauritius|Reunion)/.test(
    zone,
  ) || offset(zone, Date.UTC(2026, 0, 10)) > offset(zone, Date.UTC(2026, 6, 10));
/** env: {languages: ['da-DK', …], timeZone, hour12} from the browser. currency: what the imported files are in, when they agree */
export function automatic({ languages = [], timeZone = 'UTC', hour12 = false } = {}, currency = null) {
  const zone = validZone(timeZone) ? timeZone : 'UTC',
    language = languages.map((l) => l.slice(0, 2).toLowerCase()).find((l) => LANGUAGES[l]) || 'en',
    region = languages.map((l) => /[-_]([A-Z]{2})\b/i.exec(l)?.[1].toUpperCase()).find(Boolean),
    land =
      PLACE[zone] || (zone.startsWith('Australia/') ? 'AU' : null) || region || (languages[0] === 'da' ? 'DK' : null);
  return {
    language,
    base: BASES.includes(currency) ? currency : MONEY[land] || 'USD',
    timeZone: zone,
    clock: hour12 ? '12' : '24',
    hemisphere: isSouth(zone) ? 'south' : 'north',
    flag: hasLand(land) ? land.toLowerCase() : 'plain',
  };
}
const hasLand = (l) => !!l && l.toLowerCase() in FLAGS;
/** The settings that apply: what is chosen, then what was automatic where the portfolio was saved, then what is automatic here */
export function resolve(raw, env, currency) {
  const s = clean(raw),
    here = automatic(env, currency),
    out = { name: s.name };
  for (const k in AUTO) out[k] = s[k] ?? s.auto?.[k] ?? here[k];
  const own = (env?.languages || []).find((l) => l.toLowerCase().startsWith(out.language));
  out.locale = own && own.length > 2 ? own : { da: 'da-DK', en: out.clock === '12' ? 'en-US' : 'en-GB' }[out.language];
  out.hour12 = out.clock === '12';
  for (const k in SWITCH) out[k] = s[k];
  out.dim = s.dim;
  out.market = s.market;
  out.lastBackup = s.lastBackup;
  return out;
}
/** What an installation from before the settings existed has always shown. It keeps doing so until someone chooses otherwise */
export const ORIGINAL = {
  language: 'da',
  base: 'DKK',
  timeZone: 'Europe/Copenhagen',
  clock: '24',
  hemisphere: 'north',
  flag: 'dk',
};
