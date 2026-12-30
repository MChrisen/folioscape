// Layer upon layer. Each stock is one layer. The first buys are at the bottom, the newest at the top. Stocks you no longer own, and tiny holdings, share the bottom layer.
import { gl, HEAD, QUAD, NOISE, DITHER, prog, quad, dataTex, viewSize, rng, clamp, mix, smooth, hex } from './gl.js';
import { HOLD, NH, OWNED, WEEKS, CURVE, EXAMPLE, SMALL_REST, OLD, OTHERS, weekDate } from './data.js';
import { shorten, currency } from './names.js';
import { unit, short } from './currency.js';
import * as settings from './settings.js';
import { t, lang, percent } from './i18n.js';
import { isGuest } from './guest.js';
import { TV } from './screen.js';
/** UI margins and weekend baseline inside the 1920x1080 stage: normal board or 5% TV overscan safe-area. */
export function safeLayout(tv = false) {
  return tv
    ? { side: 96, top: 56, clockTop: 58, bottom: 64, yearY: 1024 }
    : { side: 72, top: 50, clockTop: 52, bottom: 46, yearY: 1050 };
}
const SAFE = safeLayout(TV);
/* the unit of the base currency stands after the number in Danish and before it in English */
const KR = unit(),
  before = KR.before
    ? `<span class="unit" style="letter-spacing:0;margin:0 ${KR.before.length > 1 ? 0.34 : 0.16}em 0 0">${KR.before}</span>`
    : '',
  after = KR.after ? `<span class="unit" style="letter-spacing:0">${KR.after}</span>` : '',
  PCT = lang() === 'da' ? '&nbsp;%' : '%',
  title = EXAMPLE ? t('board.example') : (settings.get().name || t('portfolio')).replace(/&/g, '&amp;');

const REST = CURVE.some((c) => c.rv > 0) ? 1 : 0,
  LN = NH + REST; /* number of layers in the weekend */
/* the height of the landscape follows the value, but damped, so the years with little money also become hills. The thickness of the layers relative to each other is always the true one, and today the height is exactly 1 */
const height = (t) => Math.pow(Math.max(0, t) / TOTAL, 0.62),
  part = (c, i) => ((REST ? (i ? c.v[i - 1] : c.rv) : c.v[i]) / Math.max(1, c.total)) * height(c.total);
const FOOT = 0.066,
  RISE = 0.455,
  SUB = 8,
  COL = 961,
  TOTAL =
    CURVE[WEEKS - 1].total ||
    Math.max(...CURVE.map((c) => c.total)) ||
    1 /* everything sold: measured against its own peak */,
  K = (WEEKS - 1) * SUB + 1;
/* ---- the boundaries between the layers, precomputed eight times per week ---- */
// the history is smoothed over about two months, so the edge looks like land and not price noise
const B = Array.from({ length: LN + 1 }, () => new Float32Array(K)),
  SOFT = Array.from({ length: LN + 1 }, () => new Float32Array(K)),
  TH = [];
const wave = (seed) => {
  const r = rng(seed),
    v = Array.from({ length: 512 }, () => r() - 0.5);
  return (x) => {
    const i = Math.floor(x),
      f = x - i,
      s = f * f * (3 - 2 * f);
    return v[i & 511] + (v[(i + 1) & 511] - v[i & 511]) * s;
  };
};
{
  const G = Array.from({ length: 15 }, (_, k) => Math.exp(-((k - 7) ** 2) / 18)),
    gs = G.reduce((a, b) => a + b);
  for (let i = 0; i < LN; i++) {
    const a = CURVE.map((c) => part(c, i));
    TH.push(
      a.map((_, w) => {
        const h = Math.min(7, WEEKS - 1 - w);
        let s = 0,
          g = 0;
        for (let k = -h; k <= h; k++) {
          const q = G[k + 7];
          s += q * a[Math.max(0, w + k)];
          g += q;
        }
        return s / g;
      }),
    );
  }
  const big = TH.concat(0).map((_, i) => wave(41 + i * 7)),
    mid = TH.concat(0).map((_, i) => wave(300 + i * 11)),
    fine = TH.concat(0).map((_, i) => wave(900 + i * 13));
  for (let k = 0; k < K; k++) {
    const w = k / SUB,
      a = Math.min(WEEKS - 2, Math.floor(w)),
      f = w - a;
    let sum = 0;
    for (let i = 0; i <= LN; i++) {
      const th = i ? mix(TH[i - 1][a], TH[i - 1][a + 1], f) : 0.05,
        up = i < LN ? mix(TH[i][a], TH[i][a + 1], f) : th;
      if (i) sum += th;
      const amp = Math.min(0.03, 0.45 * mix(th, Math.min(th, up), smooth(0.001, 0.012, up))),
        g = sum + amp * big[i](w * 0.105 + i * 9);
      SOFT[i][k] = g;
      B[i][k] = g + amp * (mid[i](w * 0.4) * 0.34 + fine[i](w * 1.6) * 0.11);
    }
    for (let i = 1; i <= LN; i++) B[i][k] = Math.max(B[i][k], B[i - 1][k]);
  }
}
const edge = (i, w, A = B) => {
  const x = clamp(w, 0, WEEKS - 1) * SUB,
    k = Math.min(K - 2, Math.floor(x));
  return mix(A[i][k], A[i][k + 1], x - k);
};
/* ---- the history fills the screen out to NOW, and from there the land continues as a calm plain with today's exact thicknesses ---- */
const NOW = 0.775,
  roll = wave(77),
  own = TH.concat(0).map((_, i) => wave(500 + i * 17)),
  grain = TH.concat(0).map((_, i) => wave(700 + i * 19));
let cum = new Float32Array(LN + 1);
const land = (i, x, w, soft) => {
  const s = smooth(0.64, 0.85, x),
    a = s < 1 ? edge(i, Math.min(1, x / NOW) * w, soft ? SOFT : B) : 0,
    b =
      s > 0
        ? cum[i] * (1 + roll(x * 8.5) * 0.06) +
          (own[i](x * 15) * 0.012 + (soft ? 0 : grain[i](x * 110) * 0.004 + grain[i](x * 38 + 9) * 0.0035)) *
            Math.min(1, cum[LN] * 3)
        : 0;
  return a + (b - a) * s;
};
/* ---- the picture ---- */
const FS =
  HEAD +
  NOISE +
  `out vec4 o;uniform sampler2D uSky,uEdge;uniform vec2 uRes,uSun;uniform vec3 uNear,uMist,uRear,uDeep,uGlowC,uHor;uniform float uT,uFade,uGlow,uStar,uThin[${LN}];uniform float uShadeColour;
float ed(float x,int i){float f=x*960.;int a=int(f);return mix(texelFetch(uEdge,ivec2(a,i),0).r,texelFetch(uEdge,ivec2(min(a+1,960),i),0).r,fract(f));}
void main(){vec2 uv=gl_FragCoord.xy/uRes;const float P=.0009;/* if a name sits above or near the edge of the land, the sky there is taken from a little higher up: deeper and calmer behind the white lettering */
vec4 s=texture(uSky,vec2(uv.x,uv.y+uShadeColour*smoothstep(.45,.84,uv.x)*smoothstep(1.,.62,uv.y)));vec3 c=s.rgb;
if(uStar>.01){vec2 g=uv*vec2(176.,99.),id=floor(g),f=fract(g)-.5;float r=h(id);if(r>.962){vec2 q=(vec2(h(id+3.1),h(id+7.7))-.5)*.6;c+=uStar*(1.-s.a)*smoothstep(.05+(r-.962)*3.4,0.,length(f-q))*(.55+.45*sin(uT*(.6+h(id+1.)*1.6)+r*999.))*smoothstep(.45,.75,uv.y);}}
float top=ed(uv.x,${LN});vec2 sd=(uv-uSun)*vec2(1.778,1.);float near=exp(-sd.x*sd.x*2.6-max(0.,sd.y)*2.4),/* the width of the rim light, not a distance to a point */
 day=smoothstep(.56,.80,uv.x);/* the air clears up towards today */
if(uv.y<top+P){float hi=top;
 for(int i=${LN - 1};i>=0;i--){float base=ed(uv.x,i),lo=i>0?base:-.02;float y=hi;hi=lo;if(uv.y<lo-P)continue;
  float f=min(float(${LN - 1}-i)/${Math.max(1, LN - 1)}.+${LN === 1 ? '.62' : '0.'},1.),fi=float(i);float ys=ed(uv.x,i+${LN + 2}),ls=ed(uv.x,i+${LN + 1});float d=clamp((ys-uv.y)/max(ys-ls,.002),0.,1.);/* the haze follows the soft edge, so it does not get stripes */
  vec3 tone=mix(mix(uRear,uDeep,day),uNear,pow(f,.82));
  /* the haze differs from layer to layer: some feet disappear completely, others almost not at all */
  float fog=vn(vec2(uv.x*2.3-uT*.010+fi*4.7,fi*2.3+uT*.006))*.72+vn(vec2(uv.x*7.-uT*.018+fi*9.1,uv.y*13.))*.28;fog=smoothstep(.22,.80,fog);
  vec3 veil=mix(tone,uMist,.66-.34*f);
  vec3 L=mix(tone,veil,clamp(smoothstep(.0,1.,d)*(.18+1.05*fog)*(1.-.70*day),0.,1.));
  /* the past lies further out in the haze */
  L=mix(L,mix(uMist,uHor,.4),(1.-smoothstep(.0,.75,uv.x))*.30*(1.-f*.75));
  /* the rim light penetrates the haze between the layers */
  L=mix(L,uGlowC,near*uGlow*smoothstep(0.,1.,d)*(.25+.75*fog)*(1.05-.72*f)*(1.-day));
  float e=(y-uv.y)*1080.;L+=uGlowC*exp(-e*.55)*(.03+.42*near)*uGlow*(1.-f*.75);L+=uGlowC*exp(-e*.045)*near*.20*uGlow*(1.-f*.7);
  L=mix(L,mix(uMist,uHor,.5),uThin[i]*day*(.30+.42*exp(-e*.30))*(i==0?smoothstep(base-.006,base+.004,uv.y):1.));/* a thin layer appears as a light stripe */
  if(i==${LN - 1})L*=mix(1.,.86-.14*clamp(uShadeColour*5.5,0.,1.)*exp(-e*.02),day);/* the top layer carries lettering; deepen top-rim contrast when close to the crest */
  c=mix(c,L,smoothstep(-P,P,y-uv.y));if(uv.y>lo+P)break;}
 /* dissolve the base into a smooth dark valley floor, matching the weekday grounding instead of a hard footer bar */
 c=mix(c,mix(uNear*.78,c,smoothstep(.02,.15,uv.y)*.90+.10*smoothstep(0.,.06,uv.y)),smoothstep(-P,P,top-uv.y));
}
/* like a photograph: the corners fall off slightly, and a fine grain lies over everything */
{vec2 q=uv-.5;c*=1.-.30*smoothstep(.12,.62,dot(q,q)*1.15);c+=(h(gl_FragCoord.xy*.731+fract(floor(uT*12.)*.137)*91.)-.5)*.014*(.4+dot(c,vec3(.33)));}
o=vec4(c+${DITHER},uFade);}`;
let G,
  set,
  last = -1,
  tex = new Float32Array(COL * (LN + 1) * 2);
const year0 = Array.from({ length: 12 }, (_, i) => weekDate(0).getUTCFullYear() + i).map((y) => [
  y,
  (Date.UTC(y, 0, 1) - weekDate(0)) / 6048e5,
]);
/* name and amount sit horizontally in two fixed columns on the plain, each inside its own layer. When a name would not fit in full, the names begin a little further to the left,
   and the man moves over by the same distance */
const SHIFT = SAFE.side - 72,
  NAMES = [1540 - SHIFT, 1500 - SHIFT],
  AMOUNT = 1920 - SAFE.side;
let NAME = NAMES[0];
/* the name sits in the middle of its layer. If the top layer is too thin for the lettering, the name sits on the sky just above the edge; other thin layers get the name just below them and a hairline up. Finally they are moved as little as possible, until no two touch each other */
let SIZE = 30,
  GAP = 42; /* the size of the names and the distance between them: larger when there are few and they all have the room, see nameSize */
const TOP = 500,
  BOTTOM = SAFE.yearY - 44,
  SMALL_Y = SAFE.yearY - 60,
  THIN = 34,
  PX = (y) => 1080 * (1 - FOOT - RISE * y);
const edges = (i, w) => {
  const a = NAME,
    b = AMOUNT;
  let lo = 0,
    hi = 0;
  for (let q = 0; q < 9; q++) {
    const x = (a + ((b - a) * q) / 8) / 1920;
    lo += land(i, x, w) / 9;
    hi += land(i + 1, x, w) / 9;
  }
  return [PX(lo), PX(hi)];
};
function places(w) {
  const P = HOLD.map((h, i) => {
      const [bottom, top] = edges(i + REST, w);
      return { h, i, bottom, top, thin: bottom - top < THIN };
    }),
    N = P.slice().reverse(),
    last = SMALL_REST ? SMALL_Y - GAP : BOTTOM; /* N: from the top down */
  let under = 0;
  for (let k = N.length - 1; k >= 0; k--) {
    const p = N[k];
    under = p.thin ? under || p.bottom : 0;
    p.goal = !p.thin ? (p.bottom + p.top) / 2 + 10.5 : k ? under + 34 : p.top - 15;
    p.min = !p.thin ? (N[k - 1]?.thin ? p.top + 34 : p.top + 24) : k ? under + 34 : TOP;
  }
  const G = [];
  N.forEach((p, k) => {
    let g = { s: p.goal - k * GAP, n: 1 };
    while (G.length && G.at(-1).s / G.at(-1).n > g.s / g.n) {
      const f = G.pop();
      g = { s: f.s + g.s, n: f.n + g.n };
    }
    G.push(g);
  });
  let k = 0;
  for (const g of G) for (let j = 0; j < g.n; j++, k++) N[k].y = g.s / g.n + k * GAP;
  N.forEach((p, k) => {
    p.y = Math.max(p.y, p.min, k ? N[k - 1].y + GAP : TOP);
  });
  for (let k = N.length - 1; k >= 0; k--) N[k].y = Math.min(N[k].y, k < N.length - 1 ? N[k + 1].y - GAP : last);
  return P;
}
/* a long name loses its last words and is set smaller if necessary, so it never reaches the amount */
const measurer = document.createElement('canvas').getContext('2d'),
  width = (t, v) => {
    measurer.font = v + ' 30px "Albert Sans"';
    return measurer.measureText(t).width;
  };
/* what a layer is worth, or in guest mode how much of the portfolio it is */
const share = (x) => percent(Math.max(0.1, x * 100), x < 0.0095 ? 1 : 0, false),
  worth = (c, value) => {
    return isGuest() ? share(value / Math.max(1, c.now.total)) : short(value, { code: withCode });
  };
/* a currency without a sign of its own, such as SEK, stands at the big number. It is only repeated in the layers when every name still has the room it needs */
let withCode = true;
const AIR = 22,
  LEAST = 24 /* a name is set this small before it loses a word */,
  roomFor = (amount) => ((AMOUNT - NAME - AIR) * 30) / SIZE - width(amount, 400);
/* few names may be larger, as far as every one of them still stands in full beside its amount */
const FEW = 4,
  LARGE = 34,
  SMALL = 30;
/* the ways to set the rows, the best one first: with the currency and in the usual place, otherwise further left, and only then without the currency */
const WAYS = [true, false].flatMap((code) => NAMES.map((x) => [code, x]));
/* the part of a name that has to stay: the first two words, or the first when two are too long */
const telling = (name) => {
  const w = name.split(' '),
    two = w.slice(0, 2).join(' ');
  return width(two, 500) < 200 ? two : w[0];
};
function nameSize(c) {
  const rows = [
      ...HOLD.map((h, i) => [h.long, c.final.v[i]]),
      ...(SMALL_REST ? [[SMALL_REST.n, SMALL_REST.value]] : []),
    ],
    fits = () => rows.every(([name, value]) => (width(telling(name), 500) * LEAST) / 30 <= roomFor(worth(c, value)));
  SIZE = SMALL;
  for ([withCode, NAME] of WAYS) if (fits()) break;
  const widest = Math.max(1, ...rows.map(([name, value]) => width(name, 500) + width(worth(c, value), 400)));
  SIZE = NH > FEW ? SMALL : clamp(Math.floor((SMALL * (AMOUNT - NAME - AIR)) / widest), SMALL, LARGE);
  GAP = Math.round((42 * SIZE) / SMALL);
  last = -1;
}
const layerRow = (c, name, value, y, i, extra = '') => {
  const b = worth(c, value),
    room = roomFor(b);
  if (width(name, 500) > room)
    name = shorten(
      name,
      (t) => (width(t, 500) * LEAST) / 30 <= room,
      HOLD.map((h) => h.long),
    );
  const br = width(name, 500);
  let st = SIZE;
  if (br > room) {
    st = Math.max(23, (30 * room) / br);
    while (name.length > 4 && (width(name, 500) * st) / 30 > room)
      name = name.replace(/…$/, '').slice(0, -1).trimEnd() + '…';
  }
  return `<g class="in" style="--i:${i}"><text x="${NAME}" y="${y.toFixed(1)}" font-weight="500"${st < SIZE ? ` font-size="${st.toFixed(1)}"` : ''}>${name.replace(/[&<]/g, (x) => (x === '&' ? '&amp;' : '&lt;'))}</text><text x="${AMOUNT}" y="${y.toFixed(1)}" text-anchor="end" font-weight="400" opacity=".8">${b}</text>${extra}</g>`;
};
const names = (c) => {
  let n = 0;
  return (
    places(c.week)
      .map(({ h, i, y, bottom, top }) => {
        /* if the name sits outside its layer, a hairline ties it to the layer */
        const x = NAME - 16 - 9 * n,
          free =
            y - 26 > bottom
              ? (n++,
                `<path d="M${NAME - 6} ${(y - 10).toFixed(1)}H${x}V${((top + bottom) / 2).toFixed(1)}" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/>`)
              : '';
        return layerRow(c, h.long, c.now.v[i], y, NH - i, free);
      })
      .join('') +
    earlier(c) +
    (SMALL_REST && c.week >= WEEKS - 1 ? layerRow(c, SMALL_REST.n, SMALL_REST.value, SMALL_Y, NH + 1) : '')
  );
};
/* the old stocks get their name where the layer was thickest */
const WEST = (() => {
  if (!REST) return null;
  let b = 0,
    x = 0;
  for (let u = 0.05; u < 0.6; u += 0.01) {
    const at = (u) => (edge(1, (u / NOW) * (WEEKS - 1)) - edge(0, (u / NOW) * (WEEKS - 1))) * RISE * 1080,
      t = NH ? at(u) : Math.min(at(u - 0.065), at(u), at(u + 0.065));
    /* nothing else in the picture: room for the whole name */ if (t > b) {
      b = t;
      x = u;
    }
  }
  return b >= 30 ? x * 1920 : null;
})();
const earlier = (c) => {
  if (WEST === null || !OLD || c.week < WEEKS - 1) return '';
  const b = 250,
    a = Math.max(SAFE.side, Math.min(WEST - b / 2, 1100));
  let lo = 1e9,
    hi = 0;
  for (let q = 0; q <= 8; q++) {
    const x = (a + (b * q) / 8) / 1920;
    lo = Math.min(lo, PX(land(0, x, c.week)));
    hi = Math.max(hi, PX(land(1, x, c.week)));
  }
  if (lo - hi < 40) return '';
  /* if the layer is too thin for the lettering, it has no name */ return `<text class="in" style="--i:${NH + 1}" x="${a.toFixed(1)}" y="${((lo + hi) / 2 + 10).toFixed(1)}" font-weight="500">${t(SMALL_REST ? 'board.restAndPast' : 'board.past')}</text>`;
};
/* the bottom row is read from three or four metres away: the fewer columns, the larger the type, and never shrunk via CSS zoom */
export function columnLayout(cols, tv = TV) {
  const n = Math.max(4, cols),
    minMargin = tv ? safeLayout(true).side : 0,
    fit = (name, pct, price, margin, gap) => {
      const m = Math.max(minMargin, margin);
      return { cols: n, name, pct, price, margin: m, gap, colW: (1920 - 2 * m - (n - 1) * gap) / n };
    };
  if (cols <= 4) return fit(36, 54, 36, 72, 20);
  if (cols <= 6) return fit(32, 47, 34, 72, 20);
  if (cols <= 8) return fit(28, 38, 28, 72, 14);
  return fit(26, 34, 26, 72, 12);
}
const COLS = NH + (OTHERS ? 1 : 0),
  TYPE = columnLayout(COLS),
  COLW = TYPE.colW,
  label = (h) =>
    shorten(
      h.label,
      (t) => (width(t, 600) * TYPE.name * 1.03) / 30 <= COLW,
      HOLD.map((x) => x.label),
    ).replace(/[&<]/g, (x) => (x === '&' ? '&amp;' : '&lt;'));
/* The last column ends level with the clock, and it is as wide as its widest likely number, not as wide as the number it shows right now:
   otherwise every column would move a little sideways each time a digit changes */
const LAST = Math.ceil(
  Math.max(
    (Math.max(width('+8.88%', 500), width('−18.8%', 500)) * TYPE.pct) / 30 + TYPE.pct * 0.62,
    ...HOLD.concat(OTHERS || []).map((h) => (width(label(h), 600) * TYPE.name * 1.03) / 30),
  ),
);
/* a price: the share's own currency. The ninth column is money in the base currency */
const price = (k, v) => {
  const [a, b] = v === true ? [KR.before, KR.after] : currency(v);
  return `<div class="row col-price" style="font-size:${TYPE.price}px;font-weight:400"><span style="font-size:.8em;margin-right:${a.length > 1 ? 0.3 : 0.08}em">${a}</span>${k}${b ? `<span>&nbsp;${b}</span>` : ''}</div>`;
};
/* the ninth column has no share price. In guest mode it says how much of the portfolio the rest is */
const third = (c, h, k) =>
  k === 'o' && isGuest()
    ? `<div class="row col-price" style="font-size:${TYPE.price}px;font-weight:400">${t('guest.share', { percent: share(OTHERS.share) })}</div>`
    : price(c.O('p' + k), h.v);
const column = (c, h, i, k) =>
  `<div class="in" ${k === 'o' ? '' : `data-h="${i}"`} style="--i:${4 + i};line-height:1.3;white-space:nowrap"><div class="col-name" style="font-size:${TYPE.name}px;font-weight:600">${label(h)}</div><div class="row pct" style="font-size:${TYPE.pct}px;font-weight:500;letter-spacing:-.015em;margin-top:-2px">${c.TRI('c' + k)}${c.O('c' + k)}<span>${PCT}</span></div><div class="none" style="line-height:${TYPE.pct * 1.3}px">${t('board.noPrice')}</div>${third(c, h, k)}</div>`;

/* ---- top left: how it is going ---- */
const line = (size, weight, inner, more = '') =>
  `<div class="row" style="font-size:${size}px;font-weight:${weight};${more}">${inner}</div>`;
/* the week. c.weekResult: {label, amount} or null. The amount is left out in guest mode */
const week = (c) =>
  !c.weekResult
    ? ''
    : line(
        36,
        500,
        `<span style="font-weight:400;margin-right:.5em">${c.weekResult.label}</span>${c.O('weekResult')}<span>${PCT}</span>${c.weekResult.amount && !isGuest() ? `<span style="margin-left:.7em">${c.weekResult.amount}</span>` : ''}`,
        'margin-top:8px',
      );
const ANY = OWNED.length;
const amounts = (c) =>
  line(156, 300, before + c.O('total') + after, `letter-spacing:-.035em;margin:-4px 0 0 ${KR.before ? 0 : -12}px`) +
  (!ANY
    ? ''
    : line(
        74,
        500,
        `${c.TRI('chg')}${c.O('chg')}<span style="margin:0 .7em 0 ${KR.after ? '.22em' : '0'}">${KR.after}</span>${c.O('pct')}<span>${PCT}</span>`,
        'letter-spacing:-.015em;margin-top:-2px',
      ));
/* guest mode: the percentage takes the place of the total, and the arrow the place of the amount */
const percentages = (c) =>
  !ANY
    ? ''
    : line(
        156,
        300,
        `${c.O('pct')}<span style="font-size:.62em;letter-spacing:0">${PCT}</span>`,
        'letter-spacing:-.035em;margin:-4px 0 0 -6px',
      );
const head = (
  c,
  extra,
) => `<div class="in" style="left:${SAFE.side}px;top:${SAFE.top}px"><div style="font-size:34px;line-height:48px;font-weight:500">${isGuest() && ANY && c.st.view !== 'weekend' ? t('guest.today', { name: title }) : title}</div>${isGuest() ? percentages(c) : amounts(c)}${extra}</div>
<div class="in" style="right:${SAFE.side}px;top:${SAFE.clockTop}px;text-align:right;--i:2"><div id="clockT" style="font-size:60px;line-height:1;font-weight:300">${c.clock.time}</div><div id="clockN" style="font-size:36px;font-weight:500;margin-top:12px">${c.clock.name}</div><div id="clockX" style="font-size:36px;line-height:1.25">${c.clock.next}</div><div id="special"></div></div>`;
let key = '',
  yw = 0;
let shade = 0;
const thin = new Float32Array(LN),
  DEPTH = { night: 0, morning: 0.18, day: 0.18, evening: 0.12 };
export default {
  strata: true,
  weekendHorizon: 0.14,
  init() {
    G = prog(QUAD, FS);
    set = dataTex(2, COL, (LN + 1) * 2);
  },
  weekdayHtml: (c) =>
    head(c, isGuest() ? week(c) : '') +
    `
<div class="cols" style="bottom:${SAFE.bottom}px;grid-template-columns:repeat(${Math.max(4, COLS) - 1},minmax(0,1fr)) ${LAST}px${COLS > 6 || TV ? `;left:${TYPE.margin}px;right:${TYPE.margin}px;gap:0 ${TYPE.gap}px` : ''}">${c.HOLD.map((h, i) => column(c, h, i, i)).join('')}${OTHERS ? column(c, { ...OTHERS, v: true }, NH, 'o') : ''}</div>`,
  weekendHtml: (c) => (
    nameSize(c),
    head(
      c,
      ANY
        ? `<div data-since="${isGuest() ? 'pct' : 'chg'}" style="font-size:34px;margin-top:2px"></div>` + week(c)
        : line(34, 500, t('own.none'), 'margin-top:8px'),
    )
  ),
  /* where the man sits at the weekend, and how high the land is there */
  get spot() {
    return { x: 0.762 + (NAME - 1540) / 1920 };
  },
  weekendGround: (x, w) => FOOT + RISE * land(LN, x, Math.max(0.5, w), true),
  weekendDraw(c, u, k, dt) {
    const t = c.palette,
      w = Math.max(0.5, c.week);
    if (w !== last) {
      last = w;
      for (let i = 0; i < LN; i++) cum[i + 1] = cum[i] + part(c.now, i);
      for (let i = 0; i <= LN; i++)
        for (let x = 0; x < COL; x++) {
          const u = x / (COL - 1);
          tex[i * COL + x] = FOOT + RISE * land(i, u, w);
          tex[(i + LN + 1) * COL + x] = FOOT + RISE * land(i, u, w, true);
        }
      set(tex);
      const P = places(w),
        o = P.at(-1);
      thin.fill(0);
      for (const p of P) thin[p.i + REST] = smooth(26, 9, p.bottom - p.top);
      shade = o ? (o.thin ? 1 : smooth(64, 24, o.y - o.top)) : 0;
    }
    const [vw, vh] = viewSize();
    gl.viewport(0, 0, vw, vh);
    G({
      ...u,
      uEdge: 2,
      uThin: thin,
      uShadeColour: c.E('lshade', shade * DEPTH[c.st.time], dt)[0],
      uRes: [vw, vh],
      uNear: c.E('lnear', t.near, dt),
      uMist: c.E('lmist', t.mist, dt),
      uRear: c.E('lrear', t.rear, dt),
      uDeep: c.E('ldeep', t.deep, dt),
      uFade: k,
    });
    quad();
  },
  frame(c) {
    if (c.st.view !== 'weekend') return;
    const sv = c.sv;
    if (!sv.firstChild) {
      sv.innerHTML = `<g fill="#fff" font-size="30" font-weight="500"></g><g fill="#fff" font-size="${SIZE}"></g>`;
      key = '';
      yw = 0;
    }
    const w = Math.max(0.5, c.week);
    if (yw !== w) {
      yw = w;
      const y = year0.filter(([, q]) => q <= w).map(([n, q]) => [n, (Math.max(0, q) / w) * NOW * 1920]);
      sv.firstChild.innerHTML =
        y
          .map(([n, x], i) => {
            const X = Math.max(SAFE.side, x),
              end = y[i + 1]?.[1] ?? NAME;
            return end - X < 110 ? '' : `<text x="${X.toFixed(1)}" y="${SAFE.yearY}">${n}</text>`;
          })
          .join('') + `<text x="${NAME}" y="${SAFE.yearY}">${t('board.today')}</text>`;
    }
    const now = c.growing ? '' : c.st.time + w;
    if (now !== key) {
      key = now;
      sv.lastChild.innerHTML = key ? names(c) : '';
    }
  },
};
