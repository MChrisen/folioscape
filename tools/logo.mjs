// The companies' own lettering (wordmarks) for the line on report days. The source is Wikidata, where every listed company has its ISIN and a reference
// to the logo on Wikimedia Commons. No key and no account. Only ISIN, symbol and company name leave the machine.
//   findLogo   looks the company up and fetches the file. If there is nothing certain and usable, the answer is no logo: a wrong logo is worse than a name
//   clean       reads the shapes in the file and draws them from scratch. Nothing from the file itself is passed on, only numbers, so nothing can come along into the page
//   Logos     stores the answer, also when there is nothing, and asks about at most one company at a time
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { KNOWN, yahoo, shortName } from '../js/portfolio/stocks.js';
export const UA = 'Folioscape/1.0',
  MAX = 300e3,
  OUT_MAX = 120e3,
  MIN = 2.2;
const DAY = 864e5,
  FOUND = 180 * DAY,
  NOTHING = 30 * DAY,
  PAUSE = 2500,
  wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ================= from foreign SVG to clean shapes ================= */
class Refused extends Error {}
const refuse = (s) => {
  throw new Refused(s);
};
const UNSAFE =
  /<\s*(?:[\w-]+:)?(script|foreignObject|iframe|embed|object|image|animate\w*|set|audio|video|link|handler|listener)\b/i;
const UNDER = new Set([
    'svg',
    'g',
    'path',
    'rect',
    'circle',
    'ellipse',
    'polygon',
    'polyline',
    'line',
    'use',
    'a',
    'switch',
  ]),
  SAVED = new Set([
    'defs',
    'symbol',
    'clipPath',
    'mask',
    'linearGradient',
    'radialGradient',
    'stop',
    'style',
    'title',
    'desc',
    'metadata',
    'pattern',
    'marker',
    'filter',
  ]);
/* removes everything between two markers. One that is not closed means a broken file */
function without(s, a, b, look) {
  let out = '',
    i = 0;
  for (;;) {
    const j = s.indexOf(a, i);
    if (j < 0) return out + s.slice(i);
    const k = s.indexOf(b, j + a.length);
    if (k < 0) refuse('unreadable');
    look?.(s.slice(j, k));
    out += s.slice(i, j);
    i = k + b.length;
  }
}
/** XML to a tree. Only what a logo needs */
function tree(s) {
  const root = { n: '#', a: {}, b: [], t: '' },
    st = [root],
    R = /<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([\w:.-]{1,80})((?:[^<>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/y;
  let m,
    number = 0;
  while (R.lastIndex < s.length) {
    m = R.exec(s);
    if (!m) refuse('unreadable');
    const o = st.at(-1);
    if (m[1] != null) {
      o.t += m[1];
      continue;
    }
    if (m[6] != null) {
      o.t += m[6];
      continue;
    }
    const n = m[3].replace(/^svg:/, '');
    if (m[2]) {
      for (let i = st.length - 1; i > 0; i--)
        if (st[i].n === n) {
          st.length = i;
          break;
        }
      continue;
    }
    if (++number > 4000 || st.length > 60) refuse('too many parts');
    const a = {};
    for (const x of m[4].matchAll(/([\w:.-]{1,80})\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) a[x[1]] = x[2] ?? x[3];
    const e = { n, a, b: [], t: '' };
    o.b.push(e);
    if (!m[5]) st.push(e);
  }
  return root;
}
const numberList = (s) => (String(s ?? '').match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number),
  length = (s, v = 0) => {
    const m = /^\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*(px|pt|mm|cm|in)?\s*$/i.exec(s ?? '');
    return m ? +m[1] * ({ pt: 4 / 3, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 }[(m[2] || '').toLowerCase()] || 1) : v;
  };
const multiply = (a, b) => [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ],
  SAME = [1, 0, 0, 1, 0, 0];
function matrix(s) {
  if (s?.length > 2000) refuse('unknown transform');
  let M = SAME;
  for (const [, n, p] of (s || '').matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const v = numberList(p),
      g = ((v[0] || 0) * Math.PI) / 180;
    let m;
    if (n === 'matrix' && v.length === 6) m = v;
    else if (n === 'translate') m = [1, 0, 0, 1, v[0] || 0, v[1] || 0];
    else if (n === 'scale') m = [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0];
    else if (n === 'skewX') m = [1, 0, Math.tan(g), 1, 0, 0];
    else if (n === 'skewY') m = [1, Math.tan(g), 0, 1, 0, 0];
    else if (n === 'rotate') {
      const c = Math.cos(g),
        q = Math.sin(g),
        [, x = 0, y = 0] = v;
      m = [c, q, -q, c, x - c * x + q * y, y - q * x - c * y];
    } else refuse('unknown transform');
    M = multiply(M, m);
  }
  return M;
}
/** A path as pure M, L, C and Z with absolute points. Curves of every kind become C */
function parsePath(d) {
  const out = [],
    T = /([MLHVCSQTAZmlhvcsqtaz])|([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/gi;
  const tok = [];
  /* the flags of arcs may stand without spaces: a1 1 0 01.5.5 */
  for (const [, k, arg] of String(d || '').matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
    const v = [];
    if (k === 'a' || k === 'A') {
      const r = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
      let i = 0,
        s = arg;
      while ((s = s.replace(/^[\s,]+/, ''))) {
        const f = i % 7 === 3 || i % 7 === 4 ? /^[01]/.exec(s) : /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/i.exec(s);
        if (!f) break;
        v.push(+f[0]);
        s = s.slice(f[0].length);
        i++;
      }
    } else v.push(...numberList(arg));
    tok.push([k, v]);
  }
  let x = 0,
    y = 0,
    sx = 0,
    sy = 0,
    px = null,
    py = null,
    qx = null,
    qy = null;
  const C = (a, b, c, e, f, g) => {
      out.push(['C', a, b, c, e, f, g]);
      x = f;
      y = g;
    },
    L = (a, b) => {
      out.push(['L', a, b]);
      x = a;
      y = b;
    };
  for (const [k, v] of tok) {
    const K = k.toUpperCase(),
      r = k !== K,
      n = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }[K];
    if (K === 'Z') {
      out.push(['Z']);
      x = sx;
      y = sy;
      px = qx = null;
      continue;
    }
    for (let i = 0; i + n <= v.length; i += n) {
      const w = v.slice(i, i + n),
        X = r ? x : 0,
        Y = r ? y : 0;
      let np = null,
        nq = null;
      if (K === 'M') {
        if (i) L(w[0] + X, w[1] + Y);
        else {
          x = sx = w[0] + X;
          y = sy = w[1] + Y;
          out.push(['M', x, y]);
        }
      } else if (K === 'L') L(w[0] + X, w[1] + Y);
      else if (K === 'H') L(w[0] + X, y);
      else if (K === 'V') L(x, w[0] + Y);
      else if (K === 'C') {
        np = [w[2] + X, w[3] + Y];
        C(w[0] + X, w[1] + Y, ...np, w[4] + X, w[5] + Y);
      } else if (K === 'S') {
        np = [w[0] + X, w[1] + Y];
        C(px == null ? x : 2 * x - px, px == null ? y : 2 * y - py, ...np, w[2] + X, w[3] + Y);
      } else if (K === 'Q' || K === 'T') {
        const c = K === 'Q' ? [w[0] + X, w[1] + Y] : qx == null ? [x, y] : [2 * x - qx, 2 * y - qy],
          e = K === 'Q' ? [w[2] + X, w[3] + Y] : [w[0] + X, w[1] + Y];
        nq = c;
        C(
          x + ((c[0] - x) * 2) / 3,
          y + ((c[1] - y) * 2) / 3,
          e[0] + ((c[0] - e[0]) * 2) / 3,
          e[1] + ((c[1] - e[1]) * 2) / 3,
          ...e,
        );
      } else arc(x, y, ...w.slice(0, 5), w[5] + X, w[6] + Y, C, L);
      px = np ? np[0] : null;
      py = np ? np[1] : null;
      qx = nq ? nq[0] : null;
      qy = nq ? nq[1] : null;
    }
    if (out.length > 30000) refuse('too many points');
  }
  return out;
}
function arc(x1, y1, rx, ry, fi, large, sweep, x2, y2, C, L) {
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (!rx || !ry) return L(x2, y2);
  if (x1 === x2 && y1 === y2) return;
  const f = (fi * Math.PI) / 180,
    c = Math.cos(f),
    s = Math.sin(f),
    dx = (x1 - x2) / 2,
    dy = (y1 - y2) / 2,
    a = c * dx + s * dy,
    b = -s * dx + c * dy,
    l = (a / rx) ** 2 + (b / ry) ** 2;
  if (l > 1) {
    rx *= Math.sqrt(l);
    ry *= Math.sqrt(l);
  }
  const q =
      (large === sweep ? -1 : 1) *
      Math.sqrt(
        Math.max(0, (rx * rx * ry * ry - rx * rx * b * b - ry * ry * a * a) / (rx * rx * b * b + ry * ry * a * a)),
      ),
    u = (q * rx * b) / ry,
    v = (-q * ry * a) / rx,
    cx = c * u - s * v + (x1 + x2) / 2,
    cy = s * u + c * v + (y1 + y2) / 2,
    t1 = Math.atan2((b - v) / ry, (a - u) / rx);
  let dt = Math.atan2((-b - v) / ry, (-a - u) / rx) - t1;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9)),
    d = dt / n,
    k = (4 / 3) * Math.tan(d / 4),
    P = (t, o) => {
      const X = rx * (Math.cos(t) - o * Math.sin(t)),
        Y = ry * (Math.sin(t) + o * Math.cos(t));
      return [c * X - s * Y + cx, s * X + c * Y + cy];
    };
  for (let i = 0; i < n; i++) {
    const t = t1 + i * d;
    C(...P(t, k), ...P(t + d, -k), ...(i === n - 1 ? [x2, y2] : P(t + d, 0)));
  }
}
const oval = (cx, cy, rx, ry) =>
  rx > 0 && ry > 0
    ? parsePath(`M${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}Z`)
    : [];
function form(e) {
  const a = e.a,
    l = (k) => (/%/.test(a[k] || '') ? refuse('measurements in percent') : length(a[k]));
  switch (e.n) {
    case 'path':
      return parsePath(a.d);
    case 'rect': {
      const x = l('x'),
        y = l('y'),
        w = l('width'),
        h = l('height');
      let rx = a.rx != null ? l('rx') : l('ry'),
        ry = a.ry != null ? l('ry') : rx;
      rx = Math.min(rx, w / 2);
      ry = Math.min(ry, h / 2);
      if (!(w > 0 && h > 0)) return [];
      return rx > 0 && ry > 0
        ? parsePath(
            `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`,
          )
        : parsePath(`M${x} ${y}H${x + w}V${y + h}H${x}Z`);
    }
    case 'circle':
      return oval(l('cx'), l('cy'), l('r'), l('r'));
    case 'ellipse':
      return oval(l('cx'), l('cy'), l('rx'), l('ry'));
    case 'line':
      return parsePath(`M${l('x1')} ${l('y1')}L${l('x2')} ${l('y2')}`);
    case 'polygon':
    case 'polyline': {
      const p = numberList(a.points);
      if (p.length < 4) return [];
      return parsePath('M' + p.slice(0, p.length & ~1).join(' ') + (e.n === 'polygon' ? 'Z' : ''));
    }
  }
  return [];
}
/* colours: only lightness and likeness matter here */
const NAMES = {
  black: [0, 0, 0],
  white: [255, 255, 255],
  red: [255, 0, 0],
  blue: [0, 0, 255],
  green: [0, 128, 0],
  navy: [0, 0, 128],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  silver: [192, 192, 192],
  orange: [255, 165, 0],
  yellow: [255, 255, 0],
  gold: [255, 215, 0],
  purple: [128, 0, 128],
  teal: [0, 128, 128],
  maroon: [128, 0, 0],
};
function colour(s, find) {
  s = (s || '').trim();
  if (!/^url/i.test(s)) s = s.toLowerCase();
  if (!s || s === 'currentcolor' || s === 'inherit') return [0, 0, 0];
  if (s === 'none' || s === 'transparent') return null;
  let m;
  if ((m = /^#([0-9a-f]{3,4})$/.exec(s))) {
    const v = [...m[1]].map((c) => parseInt(c + c, 16));
    return v[3] < 26 ? null : v.slice(0, 3);
  }
  if ((m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s)))
    return m[2] && parseInt(m[2], 16) < 26 ? null : [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  if (/^rgba?\(/.test(s)) {
    const v = numberList(s);
    if (v[3] < 0.1) return null;
    return v.slice(0, 3).map((x) => (/%/.test(s) ? x * 2.55 : x));
  }
  if ((m = /^url\(\s*['"]?#([^'")]+)['"]?\s*\)/.exec(s))) {
    let g = find(m[1]);
    for (let i = 0; g && i < 5 && !g.b.some((x) => x.n === 'stop'); i++)
      g = find((g.a['xlink:href'] || g.a.href || '').replace(/^#/, ''));
    if (!g) refuse('refers to something that is not there');
    if (g.n === 'pattern') refuse('pattern');
    const v = g.b
      .filter((x) => x.n === 'stop')
      .map((x) => colour(style(x)['stop-color'] || 'black', find))
      .filter(Boolean);
    return v.length ? [0, 1, 2].map((i) => v.reduce((q, x) => q + x[i], 0) / v.length) : [0, 0, 0];
  }
  if (/^url/.test(s)) refuse('refers outside the file');
  return NAMES[s] || [90, 90, 90];
}
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
let RULES = [];
/* CSS in the file: only the very simple rules. More advanced ones are skipped */
const css = (s) =>
    without(s, '/*', '*/')
      .split('}')
      .map((x) => x.split('{'))
      .filter((x) => x.length === 2)
      .flatMap(([v, r]) => v.split(',').map((x) => [x.trim(), declarations(r)])),
  declarations = (s) =>
    Object.fromEntries(
      (s || '')
        .split(';')
        .map((x) =>
          x
            .split(/:(.*)/s)
            .slice(0, 2)
            .map((y) => y?.replace(/!important/, '').trim()),
        )
        .filter((x) => x[0] && x[1]),
    );
function style(e) {
  const o = { ...e.a },
    k = (e.a.class || '').split(/\s+/);
  for (const [v, r] of RULES)
    if (
      v === e.n ||
      v === '*' ||
      (v[0] === '#' && v.slice(1) === e.a.id) ||
      (v[0] === '.' && k.includes(v.slice(1))) ||
      (v[0] !== '.' && k.some((c) => c && v === e.n + '.' + c))
    )
      Object.assign(o, r);
  return Object.assign(o, declarations(e.a.style));
}
/* curves into short pieces, so that the shapes can be measured */
function flat(c) {
  const P = [];
  let p = null;
  for (const [k, ...v] of c) {
    if (k === 'M') {
      p = [[v[0], v[1]]];
      P.push(p);
    } else if (!p) continue;
    else if (k === 'L') p.push(v);
    else if (k === 'C') {
      const [a, b] = p.at(-1),
        n = 10;
      for (let i = 1; i <= n; i++) {
        const t = i / n,
          q = 1 - t;
        p.push([
          q * q * q * a + 3 * q * q * t * v[0] + 3 * q * t * t * v[2] + t * t * t * v[4],
          q * q * q * b + 3 * q * q * t * v[1] + 3 * q * t * t * v[3] + t * t * t * v[5],
        ]);
      }
    } else {
      p.closed = true;
      const s = p[0];
      p = [[...s]];
      P.push(p);
    }
  }
  return P.filter((p) => p.length > 1);
}
const edge = (P) => {
  let a = 1 / 0,
    b = 1 / 0,
    c = -1 / 0,
    d = -1 / 0;
  for (const p of P)
    for (const [x, y] of p) {
      a = Math.min(a, x);
      b = Math.min(b, y);
      c = Math.max(c, x);
      d = Math.max(d, y);
    }
  return [a, b, c, d];
};
/* a stroke as small quadrilaterals, one per piece, so that line-drawn logos can be measured too */
const stroke = (P, w, face) =>
  P.flatMap((p) => {
    const L = p.closed ? [...p, p[0]] : p,
      n = L.length - 2;
    return L.slice(1).map((b, i) => {
      const a = L[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        x = (((b[0] - a[0]) / l) * w) / 2,
        y = (((b[1] - a[1]) / l) * w) / 2,
        A = face && !p.closed && i === 0 ? 0 : 1,
        B = face && !p.closed && i === n ? 0 : 1;
      return [
        [a[0] - A * x - y, a[1] - A * y + x],
        [b[0] + B * x - y, b[1] + B * y + x],
        [b[0] + B * x + y, b[1] + B * y - x],
        [a[0] - A * x + y, a[1] - A * y - x],
      ];
    });
  });
/** All visible shapes in the order they are painted */
function shapes(text) {
  if (text.length > MAX) refuse('too large');
  if (/<!ENTITY/i.test(text)) refuse('entities');
  if (UNSAFE.test(text)) refuse('active content or a picture: ' + UNSAFE.exec(text)[1]);
  const root = tree(
      without(
        without(without(text.replace(/^\uFEFF/, '').replace(/<!doctype/gi, '<!DOCTYPE'), '<!--', '-->'), '<?', '?>'),
        '<!DOCTYPE',
        '>',
        (d) => {
          if (d.includes('[')) refuse('entities');
        },
      ),
    ),
    svg = root.b.find((e) => e.n === 'svg');
  if (!svg) refuse('not an SVG');
  const id = new Map(),
    all = [];
  (function g(e) {
    all.push(e);
    if (e.a.id) id.set(e.a.id, e);
    e.b.forEach(g);
  })(svg);
  RULES = all.filter((e) => e.n === 'style').flatMap((e) => css(e.t));
  const find = (i) => id.get(i),
    out = [];
  let step = 0,
    points = 0;
  const countStep = () => {
    if (++step > 20000) refuse('too many parts');
  };
  const local = (e) => {
    countStep();
    const h = e.a.href ?? e.a['xlink:href'] ?? '';
    if (!h.startsWith('#')) refuse('refers outside the file');
    return find(h.slice(1));
  };
  const clip = (v, M) => {
    const m = /^url\(\s*['"]?#([^'")]+)/.exec(v || '');
    if (!m) return null;
    const k = find(m[1]);
    if (!k) return null;
    if (/objectBoundingBox/.test(k.a.clipPathUnits || k.a.maskContentUnits || '')) refuse('clip path');
    const P = [];
    (function r(e, M) {
      for (const b of e.b) {
        countStep();
        const B = multiply(M, matrix(b.a.transform));
        if (b.n === 'g') r(b, B);
        else if (b.n === 'use') {
          const t = local(b);
          if (t) r({ b: [t] }, multiply(B, [1, 0, 0, 1, length(b.a.x), length(b.a.y)]));
        } else P.push(...flat(transformed(form(b), B)));
      }
    })(k, multiply(M, matrix(k.a.transform)));
    return P.length ? edge(P) : null;
  };
  (function walk(e, M, inherited, clips, depth) {
    countStep();
    if (depth > 40) refuse('too deep');
    if (SAVED.has(e.n) && !inherited.used) return;
    if (!UNDER.has(e.n) && e.n !== 'symbol') {
      if (/^(text|tspan|textPath|flowRoot)$/.test(e.n)) refuse('text with a typeface');
      return;
    }
    const s = style(e);
    if (s.display === 'none') return;
    if (s.filter && s.filter !== 'none') refuse('filter');
    const op = inherited.op * (s.opacity == null ? 1 : /%/.test(s.opacity) ? parseFloat(s.opacity) / 100 : +s.opacity);
    if (op < 0.1) return;
    if (e.n === 'svg' && depth && (e.a.viewBox || e.a.x || e.a.y)) refuse('embedded drawing');
    M = multiply(M, matrix(s.transform));
    const a = {
      op,
      fill: s.fill && s.fill !== 'inherit' ? (s.fill === 'currentColor' ? inherited.color : s.fill) : inherited.fill,
      color: s.color || inherited.color,
      stroke:
        s.stroke && s.stroke !== 'inherit'
          ? s.stroke === 'currentColor'
            ? inherited.color
            : s.stroke
          : inherited.stroke,
      sw: s['stroke-width'] ?? inherited.sw,
      rule: s['fill-rule'] || inherited.rule,
      cap: s['stroke-linecap'] || inherited.cap,
      join: s['stroke-linejoin'] || inherited.join,
      fo: s['fill-opacity'] ?? inherited.fo,
      so: s['stroke-opacity'] ?? inherited.so,
      show: s.visibility || inherited.show,
    };
    const kk = [...clips];
    for (const v of [s['clip-path'], s.mask]) {
      const k = clip(v, M);
      if (k) kk.push(k);
      else if (v && v !== 'none' && !/^url\(\s*['"]?#/.test(v)) refuse('clip path');
    }
    if (e.n === 'use') {
      const t = local(e);
      if (t) walk(t, multiply(M, [1, 0, 0, 1, length(e.a.x), length(e.a.y)]), { ...a, used: true }, kk, depth + 1);
      return;
    }
    if (['svg', 'g', 'a', 'switch', 'symbol'].includes(e.n)) {
      if (e.n === 'symbol' && e.a.viewBox && e.a.viewBox !== svg.a.viewBox) refuse('symbol with its own size');
      for (const b of e.b) walk(b, M, a, kk, depth + 1);
      return;
    }
    if (a.show === 'hidden' || a.show === 'collapse') return;
    const c = transformed(form(e), M),
      P = flat(c);
    if (!P.length) return;
    if ((points += P.reduce((s, p) => s + p.length, 0)) > 2e5) refuse('too many points');
    const F = +a.fo < 0.1 || e.n === 'line' ? null : colour(a.fill, find),
      Sf = a.stroke && +a.so >= 0.1 ? colour(a.stroke, find) : null,
      w = length(a.sw, 1) * Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])),
      B = edge(P);
    /* a clip path larger than the shape makes no difference. If it cuts into it, we dare not guess */
    for (const k of kk) {
      const g = 0.02 * Math.max(B[2] - B[0], B[3] - B[1]);
      if (k[0] > B[0] + g || k[1] > B[1] + g || k[2] < B[2] - g || k[3] < B[3] - g)
        refuse('clip path that cuts into the shape');
    }
    if (F) out.push({ c, P, colour: F, eo: a.rule === 'evenodd', edge: B });
    if (Sf && w > 0) {
      const Q = stroke(P, w, a.cap === 'butt');
      out.push({ c, P: Q, colour: Sf, w, cap: a.cap, join: a.join, edge: edge(Q) });
    }
    if (out.length > 1500) refuse('too many shapes');
  })(
    svg,
    SAME,
    {
      op: 1,
      fill: 'black',
      color: 'black',
      stroke: 'none',
      sw: '1',
      rule: 'nonzero',
      cap: 'butt',
      join: 'miter',
      fo: 1,
      so: 1,
      show: 'visible',
    },
    [],
    0,
  );
  return out;
}
const transformed = (c, M) =>
  c.map(([k, ...v]) => {
    const o = [k];
    for (let i = 0; i < v.length; i += 2)
      o.push(M[0] * v[i] + M[2] * v[i + 1] + M[4], M[1] * v[i] + M[3] * v[i + 1] + M[5]);
    if (o.some((x, i) => i && !Number.isFinite(x))) refuse('invalid numbers');
    return o;
  });
/** Paints shapes on a small grid. ink: 0 nothing, otherwise the number of the shape + 1 */
function paint(F, [x0, y0, x1, y1], H = 180) {
  const s = H / (y1 - y0),
    W = Math.min(12000, Math.max(1, Math.round((x1 - x0) * s))),
    I = new Uint16Array(W * H);
  F.forEach((f, n) => {
    for (let j = 0; j < H; j++) {
      const y = y0 + (j + 0.5) / s;
      if (y < f.edge[1] || y > f.edge[3]) continue;
      const X = [];
      for (const p of f.P)
        for (let i = 0; i < p.length; i++) {
          const a = p[i],
            b = p[(i + 1) % p.length];
          if (a[1] <= y !== b[1] <= y)
            X.push([a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), b[1] > a[1] ? 1 : -1]);
        }
      X.sort((a, b) => a[0] - b[0]);
      let v = 0;
      for (let i = 0; i < X.length - 1; i++) {
        v += X[i][1];
        if (f.eo ? i % 2 === 0 : v !== 0) {
          const a = Math.max(0, Math.ceil((X[i][0] - x0) * s - 0.5)),
            b = Math.min(W - 1, Math.floor((X[i + 1][0] - x0) * s - 0.5));
          for (let k = a; k <= b; k++) f.paint(I, j * W + k, n);
        }
      }
    }
  });
  return { I, W, H };
}
/** connected blobs */
function blobs({ I, W, H }, sweep) {
  const set = new Uint8Array(W * H),
    out = [];
  for (let s = 0; s < W * H; s++) {
    if (set[s] || !sweep(I[s])) continue;
    const st = [s];
    set[s] = 1;
    const p = { n: 0, x0: W, x1: 0, y0: H, y1: 0, out: false };
    while (st.length) {
      const i = st.pop(),
        x = i % W,
        y = (i - x) / W;
      p.n++;
      p.x0 = Math.min(p.x0, x);
      p.x1 = Math.max(p.x1, x);
      p.y0 = Math.min(p.y0, y);
      p.y1 = Math.max(p.y1, y);
      if (!x || !y || x === W - 1 || y === H - 1) p.out = true;
      for (const [j, ok] of [
        [i - 1, x > 0],
        [i + 1, x < W - 1],
        [i - W, y > 0],
        [i + W, y < H - 1],
      ])
        if (ok && !set[j] && sweep(I[j])) {
          set[j] = 1;
          st.push(j);
        }
    }
    out.push(p);
  }
  return out;
}
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1],
  r2 = (x) => +x.toFixed(2);
/** Foreign SVG → {svg, ratio, …} or {refused: the reason}. The cleaned logo is white on transparent and cropped to what can be seen.
    The measurements are fitted to a line of text: the letters run from y=0 (the top) to y=100 (the baseline), and what sticks out above and below lies outside */
export function clean(text) {
  try {
    let F = shapes(String(text));
    if (!F.length) refuse('empty');
    /* a coloured box behind the logo would become a solid block in one colour. It is taken away, and then whatever has the colour of the box is the holes */
    let bottom = [255, 255, 255];
    for (let i = 0; i < 3 && F.length > 1; i++) {
      const whole = combined(F),
        f = F[0],
        b = f.edge,
        filled = !f.w && areal(f) / ((whole[2] - whole[0]) * (whole[3] - whole[1]));
      if (!(filled > 0.8 && b[2] - b[0] >= 0.97 * (whole[2] - whole[0]) && b[3] - b[1] >= 0.97 * (whole[3] - whole[1])))
        break;
      const events = F.slice(1).filter((g) => distance(g.colour, f.colour) > 40);
      if (!events.length) break;
      bottom = f.colour;
      F = F.slice(F.indexOf(events[0]));
    }
    const ink = F.map((f) => distance(f.colour, bottom) > 60);
    if (!ink.some(Boolean)) {
      if (bottom[0] + bottom[1] + bottom[2] < 765) refuse('only background');
      ink.fill(true);
    } /* a white logo for a dark background */
    F.forEach((f, i) => (f.ink = ink[i]));
    while (F.length && !F[0].ink) F.shift();
    let double = 0;
    F.forEach(
      (f) =>
        (f.paint = (I, k, n) => {
          if (!f.ink) {
            I[k] = 0;
            return;
          }
          if (I[k] && distance(F[I[k] - 1].colour, f.colour) > 70) double++;
          I[k] = n + 1;
        }),
    );
    let K = combined(F.filter((f) => f.ink));
    if (!(K[2] - K[0] > 0 && K[3] - K[1] > 0)) refuse('empty');
    if ((K[2] - K[0]) / (K[3] - K[1]) > 60) refuse('too wide');
    /* crop to what is visible: first coarsely, then finely */
    let B = paint(F, K);
    const sight = blobs(B, (x) => x > 0);
    if (!sight.length) refuse('empty');
    const sk = (K[3] - K[1]) / B.H,
      X0 = Math.min(...sight.map((p) => p.x0)),
      X1 = Math.max(...sight.map((p) => p.x1)) + 1,
      Y0 = Math.min(...sight.map((p) => p.y0)),
      Y1 = Math.max(...sight.map((p) => p.y1)) + 1;
    if (X0 > 1 || Y0 > 1 || X1 < B.W - 1 || Y1 < B.H - 1) {
      K = [
        Math.max(K[0], K[0] + (X0 - 1) * sk),
        Math.max(K[1], K[1] + (Y0 - 1) * sk),
        Math.min(K[2], K[0] + (X1 + 1) * sk),
        Math.min(K[3], K[1] + (Y1 + 1) * sk),
      ];
      double = 0;
      B = paint(F, K);
    }
    const ratio = (K[2] - K[0]) / (K[3] - K[1]);
    if (ratio < MIN) refuse(`a symbol or too tall (${r2(ratio)}:1)`);
    if (ratio > 30) refuse('too wide');
    const everything = blobs(B, (x) => x > 0),
      sum = everything.reduce((s, p) => s + p.n, 0),
      parts = everything.filter((p) => p.n > sum * 0.002),
      holes = blobs(B, (x) => !x).filter((p) => !p.out && p.n > sum * 0.001).length;
    if (double > sum * 0.08) refuse('the colours cover each other and would melt together');
    const lump = parts.find((p) => {
      const w = p.x1 - p.x0 + 1,
        h = p.y1 - p.y0 + 1;
      return p.n > 0.8 * w * h && h > 0.8 * B.H && w > h;
    });
    if (lump || sum > 0.8 * B.W * B.H) refuse('a solid block in one colour');
    if (parts.length + holes < 4) refuse('only a symbol, no letters');
    /* the band of the letters: most letters share a baseline. If they are small, the height is measured from there, so that all names look equally large */
    const high = parts.filter((p) => p.y1 - p.y0 > 0.2 * B.H),
      D = high.length > 2 ? high : parts,
      baseline = middle(D.map((p) => p.y1)) + 1,
      on = D.filter((p) => Math.abs(p.y1 + 1 - baseline) < 0.08 * B.H),
      hm = middle(on.map((p) => baseline - p.y0)),
      capHeight = Math.max(...on.filter((p) => baseline - p.y0 < 1.7 * hm).map((p) => baseline - p.y0)),
      h = hm < 0.85 * capHeight ? Math.max(capHeight * 0.94, hm / 0.74) : capHeight;
    const q = 100 / ((h / B.H) * (K[3] - K[1])),
      oy = K[1] + (baseline / B.H) * (K[3] - K[1]) - 100 / q,
      T = [q, 0, 0, q, -K[0] * q, -oy * q],
      d = (c) => c.map(([k, ...v]) => k + v.map(r2).join(' ')).join('');
    const v = [0, r2((K[1] - oy) * q), r2((K[2] - K[0]) * q), r2((K[3] - K[1]) * q)],
      hole = F.some((f) => !f.ink),
      CAP = { round: 'round', square: 'square' },
      JOIN = { round: 'round', bevel: 'bevel' };
    const s = F.map((f) => {
      const c = hole ? (f.ink ? '#fff' : '#000') : '#fff';
      return f.w
        ? `<path fill="none" stroke="${c}" stroke-width="${r2(f.w * q)}"${CAP[f.cap] ? ` stroke-linecap="${CAP[f.cap]}"` : ''}${JOIN[f.join] ? ` stroke-linejoin="${JOIN[f.join]}"` : ''} d="${d(transformed(f.c, T))}"/>`
        : `<path fill="${c}"${f.eo ? ' fill-rule="evenodd"' : ''} d="${d(transformed(f.c, T))}"/>`;
    }).join('');
    const box = `x="${v[0]}" y="${v[1]}" width="${v[2]}" height="${v[3]}"`,
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.join(' ')}" width="${v[2]}" height="${v[3]}">${hole ? `<mask id="m" maskUnits="userSpaceOnUse" ${box}>${s}</mask><rect ${box} fill="#fff" mask="url(#m)"/>` : s}</svg>`;
    if (svg.length > OUT_MAX) refuse('too many details');
    return { svg, ratio: r2(ratio), parts: parts.length, holes };
  } catch (e) {
    if (e instanceof Refused) return { refused: e.message };
    return { refused: 'unreadable: ' + e.message };
  }
}
const combined = (F) =>
  F.map((f) => f.edge).reduce((a, b) => [
    Math.min(a[0], b[0]),
    Math.min(a[1], b[1]),
    Math.max(a[2], b[2]),
    Math.max(a[3], b[3]),
  ]);
const areal = (f) => {
  let n = 0;
  f.paint = () => n++;
  const G = paint([f], f.edge, 60);
  return (n / (G.W * G.H)) * (f.edge[2] - f.edge[0]) * (f.edge[3] - f.edge[1]);
};

/* ================= the lookup ================= */
const WD = 'https://www.wikidata.org/w/api.php?format=json&formatversion=2&',
  CO = 'https://commons.wikimedia.org/w/api.php?format=json&formatversion=2&',
  EXCHANGES = ['Q82059', 'Q13677']; /* Nasdaq and New York: the symbols that have no suffix at Yahoo */
let last = 0;
const calm = async () => {
  const v = last + PAUSE - Date.now();
  last = Math.max(Date.now(), last + PAUSE);
  if (v > 0) await wait(v);
};
/** Fetches text from Wikimedia. Throws on a network error, so that an outage is never remembered as "no logo" */
async function net(url, max = 4e6) {
  for (let n = 0; ; n++) {
    await calm();
    const r = await fetch(url, {
      headers: { 'User-Agent': UA },
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    if ((r.status === 429 || r.status >= 500) && n < 2) {
      const s = +r.headers.get('retry-after') || 0;
      if (s > 60) throw new Error('Wikimedia asks for a pause');
      await wait(Math.max(s * 1e3, 4e3 * (n + 1)));
      continue;
    }
    if (!r.ok) throw Object.assign(new Error('Wikimedia answered ' + r.status), { code: r.status });
    if (+r.headers.get('content-length') > max) return '';
    let n2 = 0;
    const d = [];
    for await (const c of r.body) {
      n2 += c.length;
      if (n2 > max) return '';
      d.push(c);
    }
    return Buffer.concat(d).toString('utf8');
  }
}
const smooth = (s) =>
  (s || '')
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a')
    .normalize('NFD')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => !/^(the|inc|corp|corporation|company|co|ltd|plc|as|a|s|b|c|group|holdings?)$/.test(w))
    .join(' ');
const names = (e) =>
  ['labels', 'aliases']
    .flatMap((k) =>
      Object.values(e[k] || {})
        .flat()
        .map((x) => smooth(x.value)),
    )
    .filter(Boolean);
/** A year on a file that has come to an end: "Intel logo (2006-2020)" */
const oldFile = (n) =>
  /\b(19|20)\d\d\s*[-–—]\s*(19|20)\d\d\b/.test(n) || /\b(old|former|historic|anniversary)\b/i.test(n);
/** The files that apply now: the preferred one first, then the newest */
export function candidates(P154) {
  const yearOf = (c) => +(c.qualifiers?.P580?.[0]?.datavalue?.value?.time || '').slice(1, 5) || 0;
  return (P154 || [])
    .filter((c) => c.rank !== 'deprecated' && c.mainsnak?.datavalue && !c.qualifiers?.P582)
    .sort((a, b) => (b.rank === 'preferred') - (a.rank === 'preferred') || yearOf(b) - yearOf(a))
    .map((c) => c.mainsnak.datavalue.value)
    .filter((n) => /\.svg$/i.test(n) && !oldFile(n))
    .slice(0, 5);
}
/** Looks the company up: first by ISIN, which is unambiguous. Otherwise by symbol and name together, and finally by name alone when exactly one listed company has that name */
export async function findCompany({ ticker = '', name = '', isin = '' }, load = net) {
  const js = async (u) => {
      const j = JSON.parse((await load(u)) || 'null');
      if (!j || j.error) throw new Error('Wikidata gave no proper answer');
      return j;
    },
    search = async (q) =>
      (
        await js(WD + 'action=query&list=search&srprop=&srlimit=3&srsearch=' + encodeURIComponent(q))
      ).query?.search?.map((x) => x.title) || [],
    entitiesOf = async (l) =>
      l.length
        ? Object.values(
            (await js(WD + 'action=wbgetentities&props=labels|aliases|claims&languages=en|da|mul&ids=' + l.join('|')))
              .entities || {},
          )
        : [],
    hasClaim = (e, p) => !!e.claims?.[p]?.length;
  if (/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin)) {
    const l = await search('haswbstatement:P946=' + isin);
    if (l.length === 1) return { e: (await entitiesOf(l))[0], via: 'ISIN' };
    if (l.length > 1) return { refused: 'several companies with the same ISIN' };
  }
  const n = smooth(name);
  if (!n) return { refused: 'no name' };
  if (/^[A-Z]{1,5}(-[A-Z])?$/.test(ticker)) {
    const l = await search(
        'haswbstatement:' + EXCHANGES.map((b) => `P414=${b}[P249=${ticker.replace('-', '.')}]`).join('|'),
      ),
      e = (await entitiesOf(l)).filter((e) => names(e).some((x) => x === n || x.split(' ')[0] === n.split(' ')[0]));
    if (e.length === 1) return { e: e[0], via: 'symbol and name' };
  }
  if (n.length < 3) return { refused: 'name too short' };
  const l = (
      (
        await js(
          WD + 'action=wbsearchentities&type=item&language=en&uselang=en&limit=10&search=' + encodeURIComponent(name),
        )
      ).search || []
    ).map((x) => x.id),
    e = (await entitiesOf(l)).filter((e) => names(e).includes(n) && (hasClaim(e, 'P414') || hasClaim(e, 'P946')));
  return e.length === 1
    ? { e: e[0], via: 'name' }
    : { refused: e.length ? 'several companies have the same name' : 'not found' };
}
/** {ticker, name, isin} → {svg, ratio, file, side, licence, q, via} or {refused, …}. Throws when there is no connection */
export async function findLogo(a, load = net) {
  const s = await findCompany(a, load);
  if (s.refused) return { refused: s.refused };
  const q = s.e.id,
    to = { q, via: s.via, company: s.e.labels?.en?.value || s.e.labels?.mul?.value || q },
    l = candidates(s.e.claims?.P154);
  if (!l.length) return { ...to, refused: 'no logo as SVG' };
  const j = JSON.parse(
      (await load(
        CO +
          'action=query&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiextmetadatafilter=License|LicenseShortName&titles=' +
          l.map((n) => encodeURIComponent('File:' + n)).join('|'),
      )) || '{}',
    ),
    pr = new Map((j.query?.pages || []).map((p) => [p.title.replace(/^File:/, ''), p.imageinfo?.[0]])),
    tried = [];
  for (const n of l) {
    const i = pr.get(n) || pr.get(n.replaceAll('_', ' ')),
      turnDown = (g) => tried.push([n, g]);
    if (!i) {
      turnDown('does not exist');
      continue;
    }
    const licence = i.extmetadata?.LicenseShortName?.value || i.extmetadata?.License?.value || '';
    if (i.mime !== 'image/svg+xml' || i.size > MAX) {
      turnDown('too large');
      continue;
    }
    let u;
    try {
      u = new URL(i.url);
    } catch {
      turnDown('address');
      continue;
    }
    if (u.protocol !== 'https:' || u.host !== 'upload.wikimedia.org') {
      turnDown('address');
      continue;
    }
    u.search = '';
    const t = await load(u.href, MAX);
    const r = clean(t);
    if (r.refused) {
      turnDown(r.refused);
      continue;
    }
    return {
      ...to,
      ...r,
      file: n,
      side: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(n.replaceAll(' ', '_')),
      licence,
      tried,
    };
  }
  return { ...to, refused: 'no usable wordmark', tried };
}

/* ================= stored on the machine ================= */
/** Who is the symbol in the stored portfolio? The ISIN is on the broker's lines. null: not in the portfolio, or a currency */
export function company(t, s) {
  if (!Array.isArray(t?.symbols) || !t.symbols.includes(s) || /[=^]/.test(s)) return null;
  const k = KNOWN.find((a) => a.sym === s);
  if (k) return { ticker: s, name: k.name, isin: k.isin };
  const l = (Array.isArray(t.files) ? t.files : [])
    .flatMap((f) => (Array.isArray(f?.lines) ? f.lines : []))
    .filter((l) => l?.isin && (t.corrections?.price?.[l.isin]?.sym || yahoo(l.sym) || l.ysym) === s)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return { ticker: s, name: l?.name ? shortName(l.name, l.isin, s) : '', isin: l?.isin || '' };
}
/** new Logos(folder).fetch({ticker, name, isin}) → a cleaned SVG, null: there is none, undefined: it could not be asked right now */
export class Logos {
  #queue = Promise.resolve();
  #running = new Map();
  #error = new Map();
  #round = 0;
  constructor(folder, find = findLogo) {
    this.folder = folder;
    this.find = find;
  }
  file(t) {
    return path.join(this.folder, encodeURIComponent(t) + '.json');
  }
  /** When everything is deleted: what is being looked for is not kept, and the folder is emptied */
  async forget() {
    this.#round++;
    this.#running.clear();
    this.#error.clear();
    await fs.rm(this.folder, { recursive: true, force: true });
    await fs.mkdir(this.folder, { recursive: true, mode: 0o700 });
  }
  async load({ ticker, name, isin }) {
    let c = null;
    try {
      c = JSON.parse(await fs.readFile(this.file(ticker), 'utf8'));
    } catch {}
    if (c && (c.isin !== (isin || '') || c.name !== (name || ''))) c = null;
    if (c && Date.now() - c.fetched < (c.svg ? FOUND : NOTHING)) return c.svg || null;
    if (Date.now() < (this.#error.get(ticker) || 0)) return c?.svg || undefined;
    if (!this.#running.has(ticker)) {
      const mine = this.#round;
      const job = this.#queue.then(async () => {
        if (mine !== this.#round) return undefined;
        try {
          const r = await this.find({ ticker, name, isin }),
            o = { fetched: Date.now(), isin: isin || '', name: name || '', ...r, svg: r.svg || null },
            f = this.file(ticker),
            t = f + '.' + process.pid + '.new';
          if (mine !== this.#round) return undefined;
          await fs.mkdir(this.folder, { recursive: true, mode: 0o700 });
          await fs.writeFile(t, JSON.stringify(o), { mode: 0o600 });
          await fs.rename(t, f);
          return o.svg;
        } catch (e) {
          if (mine === this.#round) this.#error.set(ticker, Date.now() + 36e5);
          return c?.svg || undefined;
        } finally {
          if (mine === this.#round) this.#running.delete(ticker);
        }
      });
      this.#queue = job;
      this.#running.set(ticker, job);
    }
    /* an old logo is good enough while a new one is being looked for */
    return c?.svg || this.#running.get(ticker);
  }
}
