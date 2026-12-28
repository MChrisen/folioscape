// From file to rows: unpacks .xlsx and reads .csv in the character set it is written in. Pure JavaScript, can run in both the browser and Node.
import { t } from '../i18n.js';

/** An error that can be shown as it is. */
export class FileError extends Error {
  constructor(text, kind = 'unknown') {
    super(text);
    this.name = 'FileError';
    this.kind = kind;
  }
}

/* ---- zip: only the parts a spreadsheet consists of ---- */
const LOCAL = 0x04034b50,
  CONTENTS = 0x02014b50,
  END = 0x06054b50;
async function inflatePart(raw) {
  const s = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export function zip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    n = bytes.length;
  let e = n - 22;
  for (; e >= 0 && e > n - 66000; e--) if (v.getUint32(e, true) === END) break;
  if (e < 0 || v.getUint32(e, true) !== END) throw new FileError(t('file.broken'), 'broken');
  const parts = new Map();
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i--;) {
    if (p + 46 > n || v.getUint32(p, true) !== CONTENTS) throw new FileError(t('file.broken'), 'broken');
    const method = v.getUint16(p + 10, true),
      length = v.getUint32(p + 20, true),
      nl = v.getUint16(p + 28, true),
      el = v.getUint16(p + 30, true),
      kl = v.getUint16(p + 32, true),
      l = v.getUint32(p + 42, true);
    parts.set(new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nl)), { method, length, l });
    p += 46 + nl + el + kl;
  }
  return {
    names: [...parts.keys()],
    async text(name) {
      const d = parts.get(name);
      if (!d) return '';
      if (v.getUint32(d.l, true) !== LOCAL) throw new FileError(t('file.broken'), 'broken');
      const start = d.l + 30 + v.getUint16(d.l + 26, true) + v.getUint16(d.l + 28, true),
        raw = bytes.subarray(start, start + d.length);
      return new TextDecoder().decode(d.method === 0 ? raw : await inflatePart(raw));
    },
  };
}

/* ---- xlsx ---- */
const xml = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
const T = /<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g,
  texts = (s) => [...s.matchAll(T)].map((m) => xml(m[1])).join('');
const column = (ref) => {
  let n = 0;
  for (const c of ref.match(/^[A-Z]+/)?.[0] || 'A') n = n * 26 + c.charCodeAt(0) - 64;
  return n - 1;
};
/** All sheets as rows of text fields. Dates are still Excel's serial numbers. */
export async function spreadsheet(bytes) {
  const z = zip(bytes),
    sheet = z.names
      .filter((n) => /^xl\/worksheets\/[^/]+\.xml$/i.test(n))
      .sort((a, b) => (+a.match(/\d+/)?.[0] || 0) - (+b.match(/\d+/)?.[0] || 0));
  if (!sheet.length) throw new FileError(t('file.notASheet'), 'type');
  const shared = [
      ...(await z.text('xl/sharedStrings.xml')).matchAll(/<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/g),
    ].map((m) => texts(m[1])),
    out = [];
  for (const a of sheet) {
    const rows = [];
    for (const r of (await z.text(a)).matchAll(/<(?:\w+:)?row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/g)) {
      const fields = [];
      for (const c of r[1].matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const ref = c[1].match(/\br="([^"]*)"/)?.[1],
          t = c[1].match(/\bt="([^"]*)"/)?.[1],
          i = ref ? column(ref) : fields.length,
          body = c[2] || '',
          v = body.match(/<(?:\w+:)?v[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1] ?? '';
        fields[i] = t === 's' ? (shared[+v] ?? '') : t === 'inlineStr' ? texts(body) : xml(v);
      }
      if (fields.length) rows.push(Array.from(fields, (x) => x ?? ''));
    }
    out.push(rows);
  }
  return out;
}

/* ---- csv ---- */
export function decode(b) {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2));
  const zero = b.subarray(0, 400).filter((x, i) => i % 2 && x === 0).length;
  if (zero > Math.min(b.length, 400) / 4) return new TextDecoder('utf-16le').decode(b);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b).replace(/^\ufeff/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(b);
  }
}
export function csv(text, sign) {
  const top = text.slice(0, text.search(/[\r\n]/) >>> 0),
    separator = sign || ['\t', ';', ','].map((s) => [s, top.split(s).length]).sort((a, b) => b[1] - a[1])[0][0],
    out = [];
  let field = '',
    row = [],
    quoted = false;
  const endField = () => {
      row.push(field.trim());
      field = '';
    },
    endRow = () => {
      endField();
      if (row.some((x) => x)) out.push(row);
      row = [];
    };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"' && !field.trim()) quoted = true;
    else if (c === separator) endField();
    else if (c === '\n') endRow();
    else if (c !== '\r') field += c;
  }
  if (field || row.length) endRow();
  return out;
}

/* ---- numbers and dates ---- */
/** style 'da': 1.596,58 · style 'en': 1,233.84. A number that is guessed wrong is a thousand times too large, so the style is determined once for the whole file. */
export function number(s, style = 'en') {
  if (s == null) return null;
  s = String(s)
    .replace(/[\s\u00a0']/g, '')
    .replace(/^[−–]/, '-');
  if (!s || s === '-') return null;
  const n = Number(style === 'da' ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}
/** Looks at the prices in a whole file and decides whether comma or point is the decimal mark. */
export function numberStyle(texts, otherwise = 'en') {
  let da = 0,
    en = 0;
  for (const t of texts) {
    if (/\d,\d{3}\.\d|(^|\D)\d+\.(\d{1,2}|\d{4,})(\D|$)/.test(t)) en++;
    if (/\d\.\d{3},\d|(^|\D)\d+,(\d{1,2}|\d{4,})(\D|$)/.test(t)) da++;
  }
  return da > en ? 'da' : en > da ? 'en' : otherwise;
}
const DAY = 864e5,
  iso = (ms) => new Date(ms).toISOString().slice(0, 10);
/* month names as Saxo writes them, for example 02-Apr-2025 */
const MONTH = [
  ['jan'],
  ['feb'],
  ['mar', 'mrt', 'mär'],
  ['apr'],
  ['maj', 'may', 'mei', 'mai'],
  ['jun'],
  ['jul'],
  ['aug'],
  ['sep'],
  ['oct', 'okt'],
  ['nov'],
  ['dec', 'dez', 'des'],
];
export function date(s) {
  s = String(s ?? '').trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[0];
  if ((m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})/)))
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if ((m = s.match(/^(\d{1,2})[-. ]([a-zæøå]{3})[a-z]*[-. ]+(\d{4})/i))) {
    const i = MONTH.findIndex((x) => x.includes(m[2].toLowerCase()));
    if (i >= 0) return `${m[3]}-${String(i + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  const n = Number(s);
  return n > 20000 && n < 80000 ? iso(Date.UTC(1899, 11, 30) + Math.floor(n) * DAY) : null;
}
export const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / DAY,
  plusDays = (d, n) => iso(Date.parse(d) + n * DAY);
