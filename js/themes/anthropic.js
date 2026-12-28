// Anthropic: a landscape of paper. The ranges are torn layers of paper with light between them, the edge is a meadow of dandelion clocks, and the seeds drift out over the land like ideas.
// The man writes and reads aloud to a little bird that he folded himself from rust-red paper. In the minus the ink runs, and on a big plus day the whole meadow takes off.
import { clamp, mix, smooth, hex, scale, rng } from './relief-fine.js';
import { V as MV } from '../man.js';
import { W, H, PAPER, EDGE, SP, draw } from './anthropic-plate.js';
const F = (sky, glow, g, land, far, mist, star, spark) => ({ sky, glow, g, land, far, mist, star, spark });
const STEP = {
  night: [
    [-5, F(['#06070b', '#16161c', '#3a3434'], '#c4b098', 0.1, '#050507', '#1c1a1f', '#5c524e', 0, 0.55)],
    [-1.5, F(['#070809', '#151516', '#2c2a2a'], '#b0a394', 0.14, '#050506', '#1a191a', '#4e4845', 0, 0.7)],
    [-0.4, F(['#0a0a0d', '#1f1b1d', '#443933'], '#ccb79c', 0.24, '#070607', '#282221', '#69594e', 0.3, 0.8)],
    [0.4, F(['#120b14', '#371f22', '#7c5139'], '#f8d09c', 0.72, '#0f0908', '#43281e', '#a5714f', 1.1, 0.85)],
    [2, F(['#140d16', '#402828', '#8c5f44'], '#fbd8a8', 0.9, '#110b0a', '#4e3026', '#b88260', 1.25, 0.9)],
    [5, F(['#170f17', '#4c3232', '#b07a56'], '#ffe9c0', 1.35, '#160d0d', '#6a4234', '#d8a47c', 1.4, 1)],
  ],
  morning: [
    [-5, F(['#1a1c23', '#3e3f47', '#7f7876'], '#d8c4b2', 0.1, '#131318', '#33343c', '#a09691', 0, 0.5)],
    [-1.5, F(['#2d2f35', '#5c5b60', '#9d9793'], '#d6c8bc', 0.16, '#19191d', '#4b4a50', '#aca49e', 0, 0.7)],
    [-0.4, F(['#3b3e47', '#7c7271', '#beb3a9'], '#e5d2c1', 0.28, '#201e23', '#665d5f', '#c7b9af', 0, 0.75)],
    [0.4, F(['#46506c', '#b88780', '#f8dcc4'], '#ffdfba', 0.82, '#2b232b', '#9a6d68', '#f4d0bb', 0.1, 0.8)],
    [2, F(['#4a5268', '#bc8c82', '#f7e0c8'], '#ffe6c4', 1.05, '#2c252c', '#9c716a', '#f4d5bf', 0.1, 0.85)],
    [5, F(['#564f6c', '#d8957f', '#ffe6c2'], '#fff0d0', 1.7, '#33262c', '#b87a68', '#ffdcb8', 0.1, 1)],
  ],
  day: [
    [-5, F(['#1d212b', '#4a4e57', '#989189'], '#ece2d2', 0.1, '#13151b', '#383c46', '#a7a29b', 0, 0.5)],
    [-1.5, F(['#33302f', '#6b6461', '#aaa49c'], '#d6cdc0', 0.18, '#1a1716', '#57504d', '#b0a9a1', 0, 0.7)],
    [-0.4, F(['#583e36', '#9b7869', '#d2c8ba'], '#ecdfcb', 0.3, '#271c19', '#816054', '#d4c6b6', 0, 0.75)],
    [0.4, F(['#874330', '#cc7856', '#f6e8d2'], '#fff0d2', 0.82, '#381f18', '#b36248', '#f4dcc0', 0, 0.8)],
    [2, F(['#90472f', '#d6815d', '#f6e8d0'], '#fff2d2', 1.05, '#3a2119', '#b8694d', '#f4dcc0', 0, 0.85)],
    [5, F(['#994a28', '#ea9560', '#ffecc6'], '#fff2d2', 1.7, '#432419', '#cc7a52', '#ffe6c0', 0, 1)],
  ],
  evening: [
    [-5, F(['#0c0b0f', '#282124', '#54413c'], '#d8a07c', 0.12, '#08070a', '#201a1c', '#7a6058', 0, 0.6)],
    [-1.5, F(['#151215', '#3a302f', '#6c564c'], '#c69a80', 0.22, '#0b090b', '#2e2526', '#86695c', 0, 0.75)],
    [-0.4, F(['#1f161b', '#624237', '#a8795c'], '#e6aa82', 0.42, '#120d0f', '#4b322d', '#b28065', 0.1, 0.8)],
    [0.4, F(['#2a171f', '#924629', '#ec9458'], '#ffb878', 1.15, '#1b0f11', '#6f3426', '#e08c58', 0.4, 0.85)],
    [2, F(['#2f1a20', '#a04c2c', '#f2a05e'], '#ffc284', 1.45, '#1f1113', '#7c3c2a', '#ec985e', 0.4, 0.9)],
    [5, F(['#3a1b22', '#b8502e', '#ffb468'], '#ffe2a6', 2.1, '#26141a', '#9a4a2e', '#ffb87a', 0.3, 1)],
  ],
};
/* ---- the meadow: fixed places across the land, size and stalk drawn once ---- */
const NB = 48,
  MEADOW = (() => {
    const r = rng(12);
    return Array.from({ length: NB }, (_, i) => {
      const x = ((i + 0.05 + 0.9 * r()) * 1920) / NB,
        density = 0.55 + 0.45 * Math.sin(x * 0.0089 + 1.2) + 0.35 * Math.sin(x * 0.021 + 4) - 0.15,
        q = r(),
        z = r(),
        large = q > 0.86 && density > 0.3,
        R = large ? 13 + 6 * z : 4.5 + 7 * z * z;
      return {
        x,
        down: 2 + r() * r() * 15,
        R: r() < density + 0.12 ? R : 0,
        stemHeight: R * 2.1 + 6 + r() * (large ? 44 : 30),
      };
    });
  })();
/* ---- the paper bird: folded from a single piece of rust-red paper. (0,0) is under its feet, and it looks to the right ---- */
const bird = (c, K, V, { hop = 0, peck = 0, wing = 0, calm = 0, white = 0 } = {}) => {
  const [l, m, d, e] = (
      white ? ['#fbf8f0', '#e9e2d3', '#b9ab98', '#d98a6c'] : ['#e29374', '#cc785c', '#94503a', '#f0eee6']
    ).map((h) => (white ? V.bl(K.far(h, 0), K.glow, 0.52) : K.far(h, 0.05))),
    fl = (f, ...q) => {
      c.fillStyle = V.css(f);
      V.path(q);
      c.fill();
      c.strokeStyle = V.css(f);
      c.lineWidth = 0.35;
      c.stroke();
    };
  c.save();
  c.translate(0, hop - calm * 2.4);
  c.strokeStyle = V.css(d);
  c.lineWidth = 0.9;
  c.lineCap = 'round';
  if (calm < 0.5 && hop < 6) {
    c.beginPath();
    c.moveTo(-0.6, 4.6);
    c.lineTo(-1.2, 0.2 - hop * 0.2);
    c.lineTo(1, 0 - hop * 0.2);
    c.moveTo(2.8, 4.6);
    c.lineTo(2.6, 0.2 - hop * 0.2);
    c.lineTo(4.8, 0 - hop * 0.2);
    c.stroke();
  }
  fl(d, [-17, 12.6], [-8.4, 10.2], [-6.4, 6.6]);
  fl(m, [-17, 12.6], [-14.2, 15.2], [-7.6, 11.6], [-8.4, 10.2]);
  fl(d, [-8.4, 10.2], [-1.2, 3], [4, 3.4], [8.6, 8.6], [1, 10.6]);
  fl(m, [-8.4, 10.2], [1, 10.6], [8.6, 8.6], [8.8, 14.6], [-0.8, 15.2]);
  V.at(7.4, 13.4, peck, () => {
    fl(l, [-4.8, -0.4], [1.2, -4.6], [4.4, 7], [-0.2, 6]);
    fl(m, [1.2, -4.6], [2.2, 0.6], [4.4, 7]);
    fl(l, [-0.2, 6], [4.4, 7.8], [7.2, 4.4], [3.4, 1.6]);
    fl(m, [3.4, 1.6], [7.2, 4.4], [4.6, 3.4]);
    fl(e, [6.4, 6], [11.8, 3.4], [6.9, 3.4]);
    c.fillStyle = V.css(K.far('#241a17', 0.05));
    c.beginPath();
    c.arc(4.5, 5.3, 0.75, 0, 7);
    c.fill();
  });
  if (wing <= 0.02) {
    fl(e, [-0.6, 15], [5, 10.8], [3.8, 9.6], [-12.6, 6]);
    fl(l, [-0.6, 15], [3.8, 9.8], [-14, 6.8]);
    fl(m, [-14, 6.8], [-1.2, 10.6], [-0.2, 12.8]);
  } else {
    const v = wing;
    fl(d, [-2.6, 14.4], [4.6, 13.4], [-3.6, 14 + 17 * v * 0.86], [-6.6, 14 + 13 * v * 0.86]);
    fl(l, [-3.6, 14.2], [4.8, 12.4], [-7.4, 13 + 22 * v]);
    fl(e, [-3.6, 14.2], [-7.4, 13 + 22 * v], [-9.8, 13 + 15 * v]);
  }
  c.restore();
};
/* ---- the man: poses, book, pencil and armchair ---- */
const WRITE = {
    basis: 'sit',
    neck: [-3, 31.4],
    head: [-0.2, 40],
    hip: [-2.6, 7],
    shoulderL: [-4.8, 28.2],
    shoulderR: [-1, 28.6],
    elbowL: [-1.4, 18.6],
    elbowR: [4, 17.6],
    handL: [8.6, 21.6],
    handR: [11.4, 24.4],
    kneeL: [13.4, 18.4],
    kneeR: [11.6, 20.4],
    footL: [21.6, 1.6],
    footR: [18.6, 1.6],
    hem: 4,
    v: 1,
  },
  READ = {
    ...WRITE,
    neck: [-3.6, 31.8],
    head: [-2.4, 41.2],
    elbowR: [5, 21.4],
    handR: [11.2, 29.6],
    elbowL: [1.6, 19],
    handL: [9.6, 27.4],
  },
  CHAIR = {
    basis: 'sit',
    neck: [-4.6, 46],
    head: [-2.4, 54.8],
    hip: [-2, 22],
    shoulderL: [-6, 42.6],
    shoulderR: [-2.2, 43],
    elbowL: [-1, 32.4],
    elbowR: [3.4, 34],
    handL: [7.6, 41.2],
    handR: [9, 42.8],
    kneeL: [12.4, 24.4],
    kneeR: [13.4, 25.6],
    footL: [14.4, 1.6],
    footR: [17.4, 1.6],
    hem: 4,
    v: 1,
  };
let withoutBook = false; /* set by an antic that needs his hands */
const book = (c, K, V, h, s, write) => {
  const p = K.far('#f0eee6', 0.02),
    o = K.far('#c06a50', 0.04),
    m = V.bl(o, [0, 0, 0], 0.28);
  if (write)
    return V.at(h[0] - 1.4 * s, h[1] - 2.2, -0.42 * s, () => {
      c.fillStyle = V.css(o);
      V.path([
        [-9.6, -1.4],
        [0, -2.6],
        [9.6, -1.4],
        [9.6, -0.2],
        [0, -1.2],
        [-9.6, -0.2],
      ]);
      c.fill();
      c.fillStyle = V.css(p);
      V.path([
        [0, -1.2],
        [-4.6, 2.4, -9.2, 0.6],
        [-9.2, -0.4],
        [0, -1.4],
      ]);
      c.fill();
      c.fillStyle = V.css(V.bl(p, K.jacket, 0.14));
      V.path([
        [0, -1.2],
        [4.6, 2.4, 9.2, 0.6],
        [9.2, -0.4],
        [0, -1.4],
      ]);
      c.fill();
    });
  /* when he reads, the book is seen half from outside: the cover towards us, the pages towards him */ V.at(
    h[0] + 2.2 * s,
    h[1] + 2.2,
    0.1 * s,
    () => {
      const q = (f, ...a) => {
        c.fillStyle = V.css(f);
        V.path(a.map(([x, y]) => [x * s, y]));
        c.fill();
      };
      q(m, [-1.6, -5.6], [-6, -3.6], [-5.2, 8], [-0.8, 6.8]);
      q(p, [-1.8, -4.8], [-5.4, -3.1], [-4.6, 7.4], [-1, 6.3]);
      q(o, [-2, -5.8], [6.2, -4.4], [7, 7.4], [-1.2, 7]);
      q(m, [-2, -5.8], [-1, -5.7], [-0.2, 7.1], [-1.2, 7]);
    },
  );
};
const outfit = {
  colours: (K) => ({
    jacket: K.far('#3a3331'),
    trousers: K.far('#5b4a40'),
    boots: K.far('#2a201d'),
    hat: K.far('#33292a'),
    umbrella: K.far('#b5614a', 0.08),
    pole: K.far('#2a211f'),
    tent: K.far('#f0e4cc', 0.04),
    pose: K.far('#b5614a'),
    yellow: K.far('#e6cfa0', 0.06),
  }),
  body({ c, K, T, wind, q, V }) {
    const sit = q.hip[1] < 26 && q.handL[1] > q.hip[1] + 8,
      s = q.v < -0.3 ? -1 : 1,
      h = [(q.handR[0] + q.handL[0]) / 2, (q.handR[1] + q.handL[1]) / 2];
    V.man(c, q, K, T, wind, null);
    const ub = withoutBook;
    withoutBook = false;
    if (!sit || ub) return;
    const write = q.handR[1] < 26;
    book(c, K, V, h, s, write);
    /* the hand and the pencil are in front of the page */ if (write) {
      const x = q.handR[0] + (Math.sin(T * 5.1) * 0.9 + Math.sin(T * 1.3) * 1.6) * s,
        y = q.handR[1] + 0.6;
      c.fillStyle = V.css(K.skin);
      c.beginPath();
      c.arc(x, y, 1.7, 0, 7);
      c.fill();
      c.strokeStyle = V.css(K.far('#6b2f22', 0.04));
      c.lineWidth = 0.95;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x + 1 * s, y - 2.8);
      c.lineTo(x - 3.4 * s, y + 5.6);
      c.stroke();
    }
  },
};
/* the reading nook at night: a wing chair and a lamp with warm light */
const chair = ({ c, K, V }) => {
  const a = K.far('#a4583f', 0.05),
    d = K.far('#6d3727', 0.08),
    b = K.far('#2a1c18', 0.1);
  c.fillStyle = V.css(b);
  c.fillRect(-15, 0, 3, 8);
  c.fillRect(12, 0, 3, 8);
  c.fillStyle = V.css(d);
  V.path([
    [-17, 6],
    [-21, 30, -20.5, 58],
    [-20, 67, -11, 67.5],
    [-4, 67.5, -5, 58],
    [-7, 34, -4, 20],
    [-4, 6],
  ]);
  c.fill();
  c.fillStyle = V.css(a);
  V.path([
    [-14, 14],
    [-15.5, 40, -14.5, 60],
    [-13, 65, -9, 64],
    [-5, 62, -6, 54],
    [-8, 34, -5, 22],
  ]);
  c.fill();
  c.fillStyle = V.css(d);
  V.path([
    [-17, 6],
    [-17, 20],
    [16, 20],
    [17, 13],
    [16, 6],
  ]);
  c.fill();
  c.fillStyle = V.css(a);
  V.path([
    [-10, 18],
    [-9, 22.4, -4, 22.6],
    [12, 22.4],
    [17, 22, 16.4, 17],
    [-10, 16.6],
  ]);
  c.fill();
};
const armrest = ({ c, K, V }) => {
  const a = K.far('#8a4934', 0.05);
  c.fillStyle = V.css(a);
  V.path([
    [-12, 8],
    [-12, 27],
    [-10, 32, -3, 31.6],
    [10, 31.4],
    [15.4, 31, 15, 26],
    [14, 22.4, 11, 22.6],
    [11.4, 8],
  ]);
  c.fill();
  c.strokeStyle = V.css(K.far('#5d2f22', 0.1), 0.8);
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(10.6, 9);
  c.lineTo(10.4, 22.6);
  c.quadraticCurveTo(14.8, 23, 14.4, 27);
  c.stroke();
};
const lamp = ({ c, K, V }) => {
  const m = K.far('#2a1f1c', 0.08);
  c.strokeStyle = V.css(m);
  c.lineWidth = 1.7;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, 1);
  c.lineTo(0, 78);
  c.bezierCurveTo(0, 106, -16, 108, -18, 94);
  c.stroke();
  c.fillStyle = V.css(m);
  c.beginPath();
  c.ellipse(0, 1, 9, 1.8, 0, 0, 7);
  c.fill();
  const q = c.createLinearGradient(0, 96, 0, 78);
  q.addColorStop(0, '#dca066');
  q.addColorStop(1, '#fff0cc');
  c.fillStyle = q;
  V.path([
    [-22.5, 95],
    [-13.5, 95],
    [-6.5, 79],
    [-18, 76.6, -29.5, 79],
  ]);
  c.fill();
  c.fillStyle = '#fffaf0';
  c.beginPath();
  c.ellipse(-18, 78.6, 11.2, 1.5, 0, 0, 7);
  c.fill();
};
let groundY = null; /* the edge of the land, borrowed from draw(), so that the meadow can stand on it */
const dir = (t) => (t === 'day' || t === 'evening' ? -1 : 1),
  mirror = (p, s) => {
    const q = MV.pose(p);
    if (s > 0) return q;
    const r = { ...q, v: -q.v };
    for (const k in q) if (Array.isArray(q[k])) r[k] = [-q[k][0], q[k][1]];
    return r;
  };
const iChair = (d, t) => t === 'night' && d > -1.6 && d < 4.2,
  iGrass = (d, t) => t !== 'night' && d > -0.3 && d < 4.2,
  reads = (T) => T % 46 > 26;
/* where the bird is: x from the man, y above the ground, wing 0 = folded */
function theBird(T, s, d, t) {
  const u = T % 19,
    hop = u < 1.1 ? Math.abs(Math.sin((u / 1.1) * Math.PI * 2)) * 4 : 0,
    peck = 0.16 * Math.sin(T * 0.7) + 0.12 * Math.sin(T * 1.9) - (u > 8 && u < 11 ? 0.35 : 0);
  if (d >= 4.2) {
    const v = T * 0.55;
    return {
      x: Math.cos(v) * 92,
      y: 112 + Math.sin(v * 2) * 20,
      hop: 9,
      peck: 0,
      wing: 0.25 + 0.75 * Math.abs(Math.sin(T * 7)),
      calm: 1,
      flip: Math.sin(v) > 0,
    };
  }
  return { x: (iChair(d, t) ? 47 : iGrass(d, t) ? 45 : 27) * s, y: 0, hop, peck, wing: 0, calm: 0, flip: s > 0 };
}
export default {
  id: 'anthropic',
  ticker: 'ANT',
  name: 'Anthropic',
  onlyPlus: true,
  vegetation: 0,
  withoutClouds: true,
  covers: true,
  colours: (t, d) => scale(STEP[t], d),
  adapt(u, { a, g, T, d, t, dt, E }) {
    const U = u.uUp,
      V = smooth(-0.5, -4.8, d);
    u.uAntA = [
      U,
      V,
      E('antnight', t === 'night' ? 1 : 0, dt)[0],
      E('antseed', a > g ? mix(0.1, 1, smooth(2.4, 5, d)) * (1 - smooth(-0.2, -1.4, d)) : 0.42, dt)[0],
    ];
    u.uAntF = E('antthin', 0.67 * (1 - 0.5 * smooth(0.2, -0.5, d)), dt)[0];
    const nx0 = u.uSun[0] * 1920 - dir(t) * 40;
    u.uAntL = [
      (nx0 + 18 * dir(t)) / 1920,
      groundY ? 1 - (groundY(nx0) - 84) / 1080 : 0.5,
      E('antlight', iChair(d, t) ? 1 : 0, dt)[0] * a * (0.97 + 0.03 * Math.sin(T * 1.7)),
    ];
    u.uAntP = u.uHor.map((x, i) => mix(x, mix(u.uGlowC[i], 1, 0.12), 0.52));
    u.uAntM = u.uMid;
    if (a > 0.004) {
      const wind = 0.25 + 1.1 * V,
        nx = u.uSun[0] * 1920,
        B = [];
      for (const b of MEADOW) {
        const n = (b.x - nx) * dir(t),
          free = smooth(-52, -30, n) * (1 - smooth(66, 92, n));
        /* there is open space around the man and the bird */ B.push(
          b.x,
          (groundY ? 1080 - groundY(b.x) : 0) - b.down,
          b.stemHeight * (1 - 0.25 * V) * (1 - free),
          groundY ? b.R * (1 - free) : 0,
        );
      }
      u.uAntB = B;
      u.uAntV = wind;
      u.uUp = mix(U, Math.min(U, 0.48), a);
      u.uDown *= 1 - a;
    }
  },
  plate: { w: W, h: H, draw },
  glsl: {
    sky: `uniform vec4 uAntA;
vec3 anthropicSky(vec3 c,vec2 uv,float a,float g){if(uv.y<uH-.02||a<.004)return c;/* the sky is a watercolour wash on paper: the paint has gathered in soft runs */
 float w=textureLod(uPlate,vec2(.02+uv.x*.94,1.-(.02+(1.-uv.y)*.54)),0.).b-.5,V=uAntA.y;vec3 k=c*(1.+w*.34*smoothstep(uH,uH+.12,uv.y));
{float e=uv.y-uH,X=(uv.x-uSun.x)*1.778,tx=smoothstep(.56,.46,uv.x)*smoothstep(uH+.22,uH+.27,uv.y);k=mix(k,mix(uHor,uGlowC,.55*exp(-X*X*2.)),exp(-max(e-.15,0.)*9.)*(.34+.42*exp(-X*X*1.3))*(1.-.6*tx)*(1.-.8*V));}
 if(V>.004){/* the ink runs: dark tongues that sink down through the wet sky and gather at the edge */
  float n=vn(vec2(uv.x*4.3+2.,1.5+uT*.004))*.62+vn(vec2(uv.x*15.+7.,4.5+uT*.007))*.27+vn(vec2(uv.x*47.,8.5))*.11,f=mix(1.12,.56,V)+(.5-n)*.52*V+.015*sin(uT*.05+uv.x*9.),d=uv.y-f;
  float i=smoothstep(-.012,.16,d)*.72+smoothstep(-.010,.006,d)*exp(-max(d,0.)*30.)*.24,st=vn(vec2(uv.x*120.,uv.y*2.2))*.5+vn(vec2(uv.x*38.,uv.y*1.3+3.))*.5;
  float drop=smoothstep(.62,.86,vn(vec2(uv.x*58.+3.,2.5)))*smoothstep(f-.24,f+.02,uv.y);i=max(i,drop*.42*V);
  vec3 b=mix(uTop,uMid,.12)*.52;k=mix(k,b*(1.+w*.5),clamp(i*(.82+.36*st),0.,.94)*smoothstep(0.,.35,V));}
 return mix(c,k,a);}`,
    land: `uniform vec4 uAntA,uAntB[${NB}];uniform vec3 uAntP,uAntM,uAntL;uniform float uAntV;
vec4 antPaper(vec2 uv){return textureLod(uPlate,vec2(.02+uv.x*.9375,1.-(1.-abs(uv.y-.46)/.56)*${((PAPER - 4) / H).toFixed(5)}),0.);}
vec3 antRift(float x,float r){return textureLod(uPlate,vec2(x*.9375+.03,1.-(${EDGE[0]}.+6.+16.*r)/${H}.),0.).rgb-.5;}
/* the land is sheets of paper laid on top of each other, one sheet per stock. Each sheet has a torn, light edge and casts a soft shadow on the sheet behind */
vec3 anthropicLand(vec3 L,vec2 uv,float dp,float a,float g){if(a<.004)return L;vec3 q=antRift(uv.x,0.),r=antRift(uv.x,1.);vec4 p=antPaper(uv);float h=dp+uv.y+uDrop-(uH-.236),X=(uv.x-uNow)*1.778,near=exp(-X*X*2.6);vec4 k=P(uv.x,4);
 vec3 c=mix(L,uLand,.10)*mix(vec3(1.),vec3(1.13,.98,.84),.85*(1.-uAntA.y)),pap=mix(uAntP,uHor,.25);float down=smoothstep(.13,.30,uv.y),b0=.0016+.0050*clamp(q.y+.5,0.,1.);
 c+=pap*.10*smoothstep(.10,.0,dp);
 for(int i=${3 - 1};i>=0;i--){float t=i==2?q.x*.012+r.y*.006:i==1?r.x*.013+q.z*.005:r.z*.012+q.y*.006,yb=uv.y+dp-(1.-k[i])*h+t,d=yb-uv.y,w=.0014+.0052*clamp((i==1?q.x:r.y)+.45,0.,1.);
  c*=1.-vec3(.80,1.,1.12)*.42*exp(-max(-d,0.)*62.)*step(d,0.)*down;if(d>-.0012){vec3 f=mix(uLand,i==2?mix(uFar,uAntM,.35):i==1?mix(uLand,uAntP,.26):uFar*.55,(.40+.20*k[i])*down);f=mix(f,L,.30);f+=pap*.05*exp(-d*22.)*down;
   vec3 rv=mix(f,pap,(.34+.30*near)*down)*(1.+(p.g-.5)*.9);c=mix(c,mix(rv,f,smoothstep(w-.0010,w+.0012,d)),smoothstep(-.0009,.0009,d));}}
 float kk=smoothstep(b0+.0012,b0-.0010,dp);c=mix(c,mix(pap,uGlowC,.55*near)*(1.+(p.g-.5)*.8),kk*.82);
 c*=1.+(p.r-.5)*mix(.24,.62,down)+(p.g-.5)*.22*down+(p.b-.5)*.20*down;return mix(L,c,a);}`,
    air: `/* one leaf of the backdrop: the ranges (0-4) and, when the land lies low, waves of paper (5-7) */
vec3 antWorld(vec2 uv,vec4 p){vec3 outside=vec3(0.),T=vec3(1.),veil=vec3(0.);float sl=0.,Y=uv.y-uH,X=(uv.x-uSun.x)*1.778,V=uAntA.y;
 if(Y<.262){float gl=1.-exp(-exp(-X*X*2.)*uGlow*1.35);float sated=1.-.55*smoothstep(.4,1.,uAntA.x);vec3 haze=mix(uHor,uGlowC,gl*.7*sated),ink=mix(uFar,uAntM,.25);vec4 B=P(uv.x,2);float b4=P(uv.x,3).x;vec3 q=antRift(uv.x,0.),r=antRift(uv.x,1.),m=antRift(uv.x,2.),n=antRift(uv.x,3.);
  float st=V>.01?smoothstep(.40,.85,vn(vec2(uv.x*92.+3.,Y*2.6+1.))*.7+vn(vec2(uv.x*31.,Y*4.+5.))*.3):0.;
  veil=haze;sl=.30*smoothstep(.24,.12,Y)*(1.-V);
  for(int i=7;i>=0;i--){float f=float(i),e,w,bl;
   if(i<5){float am=.5+.14*f;float t=i==0?q.x*.8+r.z*.3:i==1?q.y+r.x*.3:i==2?q.z+r.y*.4:i==3?r.x+q.y*.4:r.y+q.x*.4;e=(i<4?B[i]:b4)+(i==0?m.x*.075+.004:i==1?m.y*.085:i==2?m.z*.080-.004:i==3?n.x*.074-.004:n.y*.060)+t*.017*am;w=(.0010+.0058*clamp((i==0?r.y:i==1?q.z:i==2?r.x:i==3?q.x:r.z)+.42,0.,1.))*am;}
   else{float j=f-5.,x=uv.x*(9.-1.7*j)+j*2.1+.22*sin(uT*(.21+.05*j)+j*2.);float bo=sin(x*6.283);e=-.012-.046*j+(.0075+.003*j)*(bo-.35*cos(x*12.566))+.003*sin(uT*.33+j)+(j==0.?q.x:j==1.?r.x:q.z)*.008;w=.0014+.0045*clamp((j==1.?q.y:r.z)+.45,0.,1.);}
   float d=e-Y;bl=.0007+.00030*max(4.-f,0.);
   if(d<-bl){/* the shadow the leaf casts on what lies behind. Near the glow the light seeps out instead */float u=-d;if(u<.12){outside+=T*uGlowC*.10*gl*sated*exp(-u*34.);T*=1.-vec3(.78,1.,1.14)*(.36+.03*f)*exp(-u*mix(74.,40.,f/7.))*(1.-.70*gl);}continue;}
   float dy=f<4.5?.14+.165*f:.50+.13*(f-5.);vec3 k=f<4.5?mix(mix(haze,uFar,dy),uLand,f*.035):mix(mix(ink,uAntM,.35),uLand,.26+.13*(f-5.));
   float bottom=f<4.5?smoothstep(0.,.105-.008*f,d):0.;k=mix(k,mix(k,haze,.62-.05*f),bottom*(.65+.35*p.b));k+=uGlowC*gl*sated*.05*(5.-min(f,5.))*exp(-d*30.);
   k*=1.+(p.b-.5)*(.16+.05*f)+(p.g-.5)*.10;if(V>.01)k*=1.-V*(.16+.30*st)*smoothstep(.0,.05,d)*(.5+.1*min(f,5.));
   vec3 rv=mix(mix(k,uAntP,.70-.03*f),uGlowC,.45*gl)*(1.+(p.g-.5)*.8)*(1.-.35*V);
   k=mix(rv,k,smoothstep(w-.0012,w+.0010,d));float da=smoothstep(-bl,bl,d);outside+=T*k*da;T*=1.-da;if(da>.998)return outside*(1.+(p.r-.5)*.46);}}
 vec4 s=textureLod(uSky,uv,0.);vec3 c=mix(s.rgb+stars(uv,1.-s.a)*smoothstep(uH+.05,.72,uv.y),veil,sl);
 return(outside+T*c)*(1.+(p.r-.5)*.46);}
/* a plant from the plate. n: which one, q: -1 to 1, lod: how small it stands */
vec4 antPlant(float n,vec2 q,float vertical){vec2 t=vec2((n+.5+q.x*.48)*${SP[1]}.,${SP[0]}.+${SP[1]}.*(.5-q.y*.48));vec4 k=textureLod(uPlate,vec2(t.x/${W}.,1.-t.y/${H}.),vertical);k.rgb/=max(k.a,.01);return k;}
vec4 antSeed(vec2 q,float n,float vertical){vec2 t=vec2(${SP[1] * 3}.+192.*n+96.+q.x*92.,${SP[0]}.+96.-q.y*92.);vec4 k=textureLod(uPlate,vec2(t.x/${W}.,1.-t.y/${H}.),vertical);k.rgb/=max(k.a,.01);return k;}
/* seeds on the wind: two distant layers are just glowing dust, two near ones have stalk and parachute. m: how many */
uniform float uAntF;/* how many of the seeds are kept: half as many on a minus day, when it rains */
vec3 antWhoosh(vec3 c,vec2 uv,float m,float strength){float X=(uv.x-uSun.x)*1.778,light=.45+.75*exp(-X*X*1.6),calm=1.-.90*max(smoothstep(.68,.40,uv.x)*smoothstep(.61,.68,uv.y),smoothstep(.68,.78,uv.x)*smoothstep(.66,.745,uv.y));float hs=uv.y-uH-.10-.09*sin(uv.x*4.2+1.+uT*.03);calm*=smoothstep(.17,.25,uv.y);if(calm<.02||m<.004)return c;/* they take off from the meadow and drift away in long streams */
 m*=(.25+1.15*smoothstep(.30,.72,vn(vec2(uv.x*2.6-uT*.03,uv.y*4.2-uT*.012+3.))))*mix(1.,exp(-hs*hs*(hs>0.?9.:60.))*1.25+.05,smoothstep(.12,.5,m))*uAntF;vec3 F=mix(uGlowC,vec3(1.),.35),stub=mix(vec3(.22,.135,.085),uLand*1.4,uAntA.z);/* the seed itself is warm brown, whatever colour the land has. At night it takes the dark of the land */
 for(int i=0;i<4;i++){float f=float(i),n=i==0?30.:i==1?19.:i==2?11.:6.5;vec2 p=vec2(uv.x*1.778,uv.y)*n;p.x-=uT*(.16+.05*f)*(.6+uWind);p.y-=uT*(.035+.02*f)+.35*sin(uT*(.23+.05*f)+uv.x*5.+f*2.);vec2 G=floor(p),q=fract(p)-.5;G.y=mod(G.y,97.);G.x=mod(G.x,211.);float a=h(G+f*17.+2.);if(a>m*(1.05-.17*f))continue;float b=fract(a*91.7+f*.37);q-=(vec2(b,fract(a*413.3+.19))-.5)*(i<2?.7:.34);
  if(i<2){float l=length(q),R=mix(.045,.085,b);c=mix(c,F,smoothstep(R,R*.2,l)*.70*light*strength*calm);c+=uGlowC*exp(-l*l*90.)*.07*light*strength*calm;}
  else{float R=.20,v=.5*sin(uT*(.5+.4*b)+a*40.)+.35*(b-.5);q=mat2(cos(v),-sin(v),sin(v),cos(v))*q/R;if(abs(q.x)>1.||abs(q.y)>1.)continue;vec4 k=antSeed(q*vec2(1.,.98)+vec2(0.,-.02),step(.5,b),i==2?2.6:1.9);c=mix(c,mix(stub,F*(.62+.5*light),smoothstep(.28,.62,k.g)),k.a*min(1.,(.75+.35*light))*strength*calm);}}
 return c;}
vec3 anthropicAir(vec3 c,vec2 uv,float yc,float a,float g){vec2 p=uv*vec2(1920.,1080.);
 if(a>.004){vec4 pp=antPaper(uv);float over=smoothstep(-.0009,.0009,uv.y-yc);
  if(over>0.){float e=uv.x-uNow,d=uv.y-yc,X=e*1.778;vec3 v=antWorld(uv,pp);v+=uGlowC*(exp(-d*34.)*.12+exp(-d*8.)*.06)*exp(-X*X*(e<0.?8.:20.))*uSpark*min(uGlow,1.3)*(1.-.75*dot(v,vec3(.33)));c=mix(c,v,over*a);}
  if(uAntL.z>.01){/* the reading lamp: a warm cone down over the chair and a soft glow on the paper behind */vec2 l=(uv-uAntL.xy)*vec2(1.778,1.);float r2=dot(l,l),k=smoothstep(.02,-.05,l.y)*exp(-l.x*l.x/(.0012+.42*l.y*l.y));float ly=1./(1.+7.*dot(c,vec3(.33)));c+=(c*vec3(1.55,1.05,.62)*(exp(-r2*110.)*.55+k*exp(-r2*30.)*.95)+vec3(.30,.175,.08)*(exp(-r2*900.)*.70+exp(-r2*90.)*.22))*ly*uAntL.z;}
  /* ink rain: drops that turn into streaks on the wet paper */
  float V=uAntA.y;if(V>.16){float r=0.;for(int i=0;i<2;i++){float f=float(i),n=i==0?92.:47.;float x=uv.x*n+uv.y*uAntV*(1.2+f),I=floor(x),o=h(vec2(I,3.+f)),y=uv.y*(i==0?7.:4.)+uT*(2.1+f*.9)*(.8+.5*o)+o*31.;float J=floor(y),b=h(vec2(mod(J,97.),I+f*7.));if(b<.55)continue;float fy=fract(y),fx=abs(fract(x)-.5+.25*(b-.75));r=max(r,smoothstep(.10+.02*f,.02,fx/(.35+.65*fy))*smoothstep(.0,.55,1.-fy)*smoothstep(.0,.12,fy)*(b-.4));}
   vec3 bk=mix(uLand,mix(uHor,uGlowC,.3),uAntA.z*.55+.12);c=mix(c,bk,min(r*1.15,1.)*smoothstep(.16,.8,V)*.62*a*smoothstep(.16,.26,uv.y));}
  /* the meadow */
  if(p.y>120.&&p.y<760.){int n=int(p.x*${(NB / 1920).toFixed(6)});float X=(uv.x-uSun.x)*1.778,ba=exp(-X*X*2.2)*min(uGlow,1.5);vec3 S=mix(uLand,uHor,.10+.16*ba+.30*V),FR=mix(uAntP,uGlowC,.5)*(.70+.45*ba);
   for(int i=max(n-1,0);i<=min(n+1,${NB - 1});i++){vec4 b=uAntB[i];if(b.z<.5||abs(p.x-b.x)>62.||p.y<b.y-4.||p.y>b.y+max(20.,b.z+b.w*1.3))continue;float f=float(i),v1=h(vec2(f,3.)),v2=h(vec2(f,8.));vec2 g0=p-b.xy;if(b.z>.5&&g0.y>-3.&&g0.y<19.)for(int k=0;k<4;k++){float K=float(k),o=h(vec2(f,20.+K)),w=h(vec2(f,31.+K)),H1=5.+13.*w*w,t=(g0.y+2.)/H1;if(t<0.||t>1.)continue;float dx=abs(g0.x-(o-.5)*40.-((w-.5)*9.+uAntV*4.*(1.+.4*sin(uT*1.1+f+K)))*t*t);c=mix(c,S,smoothstep(1.,.3,dx/(1.25*(1.-t)+.25))*.85*a*smoothstep(0.,.2,t));}if(b.w<.5)continue;
    for(int j=0;j<2;j++){float J=float(j),st=b.z*(j==0?1.:.52+.2*v1),R=b.w*(j==0?1.:.60),x0=b.x+(j==0?0.:(v1>.5?1.:-1.)*(7.+9.*v2));vec2 q=p-vec2(x0,b.y);if(q.y<-1.||q.y>st+R*1.2||abs(q.x)>46.)continue;
     float sv=(v2-.5)*9.+uAntV*(7.+3.*sin(uT*(.9+.5*v1)+f*1.7+J))*st*.02,t=clamp(q.y/st,0.,1.),dx=q.x-sv*t*t,op=smoothstep(R*.3+st,st-1.,q.y);
     c=mix(c,S,smoothstep(1.15,.35,abs(dx)*(1.+.25*t))*op*a*.92*smoothstep(-1.,4.,q.y));vec2 o=(q-vec2(sv,st))/(R*1.22);if(abs(o.x)<1.&&abs(o.y)<1.){float low=smoothstep(.2,.8,V),ease=smoothstep(.55,1.,uAntA.x),kind=v2*.75+low*.55+ease*.42;vec4 k=antPlant(kind>.86?2.:kind>.60?1.:0.,(v1>.5?o:o*vec2(-1.,1.)),clamp(log2(${SP[1] * 0.48}/(R*1.22))-.75,0.,5.));
      float edge=length(o)*1.25;c=mix(c,mix(S,FR*(1.+.35*edge*edge*ba),smoothstep(.30,.62,k.g)),min(k.a*(1.25+.3*ba),1.)*a);}}}}
  c=antWhoosh(c,uv,uAntA.w,a*(1.-.8*V));}
 if(g>.004){/* guest: a rush of glowing seeds in a band across the land */float b=exp(-pow((uv.y-uH-.115-.05*sin(uv.x*5.+uT*.05))*7.,2.));c=antWhoosh(c,uv,uAntA.w*b*1.3,g);}
 return c;}`,
  },
  outfit,
  choose(d, t, T) {
    const s = dir(t);
    if (iChair(d, t)) return [mirror(CHAIR, s), { hat: 1 }];
    if (iGrass(d, t))
      return [mirror(reads(T) ? { ...READ, handR: [11.2 + 1.2 * Math.sin(T * 0.9), 29.6] } : WRITE, s), { hat: 1 }];
    return null;
  },
  draw({ a, g, x, d, t, T, thing, K, V, groundY: jy }) {
    groundY = jy;
    const s = dir(t);
    if (a > 0.01 && iChair(d, t)) {
      thing('ant-chair', {
        w: 60,
        h: 84,
        ox: 30,
        oy: 76,
        x,
        alpha: a,
        mirror: s < 0,
        key: 's',
        behind: true,
        draw: chair,
      });
      thing('ant-arm', { w: 44, h: 46, ox: 22, oy: 40, x, alpha: a, mirror: s < 0, key: 'a', draw: armrest });
      thing('ant-lamp', {
        w: 50,
        h: 116,
        ox: s > 0 ? 16 : 34,
        oy: 108,
        x: x + s * -40,
        alpha: a,
        mirror: s > 0,
        key: 'l',
        behind: true,
        draw: lamp,
        edge: 0.2,
      });
    }
    if (a > 0.01) {
      const f = theBird(T, s, d, t);
      thing('ant-bird', {
        w: 52,
        h: 62,
        ox: 26,
        oy: 48,
        x: x + f.x,
        y: groundY(x + (f.y ? 0 : f.x)) - f.y,
        alpha: a,
        mirror: f.flip,
        draw: ({ c, K, V }) => bird(c, K, V, f),
      });
    }
    if (g > 0.01) {
      /* the guest: the bird comes flying, lands, looks around and flies on */ const u = T % 74,
        L = t === 'night' ? 64 : 58,
        s2 = x > 1500 ? -1 : 1,
        arriving = smooth(4, 11, u),
        out = smooth(58, 66, u);
      if (u > 4 && u < 66) {
        const fly = arriving < 1 || out > 0,
          fx = x + s2 * L - s2 * (1 - arriving) * 560 + s2 * out * 620,
          h = (1 - arriving) * (150 + 40 * Math.sin(u * 1.3)) + out * 190,
          n = u % 9;
        thing('ant-visitor', {
          w: 52,
          h: 62,
          ox: 26,
          oy: 48,
          x: fx,
          y: groundY(Math.min(1900, Math.max(20, fly ? x + s2 * L : fx))) - h,
          alpha: g * smooth(4, 5, u) * (1 - smooth(65, 66, u)),
          mirror: out > 0 || fly ? s2 < 0 : s2 > 0,
          draw: ({ c, K, V }) =>
            bird(c, K, V, {
              hop: fly ? 9 : n < 0.9 ? Math.abs(Math.sin((n / 0.9) * 6.283)) * 4 : 0,
              calm: fly ? 1 : 0,
              peck: fly ? 0 : 0.16 * Math.sin(T * 0.8) - (n > 4 && n < 6 ? 0.3 : 0),
              wing: fly ? 0.2 + 0.8 * Math.abs(Math.sin(T * (out > 0 ? 8 : 6.4))) : 0,
            }),
        });
      }
    }
  },
  sequences: [
    /* he tears out a page, folds it into a bird and lets it fly */
    {
      id: 'paperBird',
      time: 27,
      can: (s) => s.dry && !s.night && s.d < 4,
      step(t, A, s) {
        const I = smooth,
          sd = dir(s.t);
        A.dir = sd;
        const P = (o) => ({ ...MV.pose(WRITE), ...o });
        if (t < 3.6) {
          A.pose = P({});
          return;
        }
        withoutBook = true;
        const r = I(3.6, 4.6, t),
          n = t < 9.6 ? Math.sin(t * 6.5) * 1.5 * (1 - I(8.8, 9.6, t)) : 0,
          op = I(9.8, 11.4, t),
          ef = I(12.6, 13.6, t);
        A.pose = P({
          head: [mix(-0.2, -2.2, op), mix(40, 41.4, op)],
          handR: [mix(11.4, 15.4, op) - n * 0.5, mix(27 + 3 * r, 40, op)],
          elbowR: [mix(4, 6.6, op), mix(18.6, 26.5, op)],
          handL: [8.8 + n * 0.5, mix(25.4, 21.6, op)],
          elbowL: [-1, 18.8],
        });
        A.k = 6;
        const u = t - 12.8;
        if (u < 0)
          A.after = (v) => {
            const c = v.c,
              V = v.V,
              h = [(v.q.handR[0] * 2 + v.q.handL[0]) / 3, (v.q.handR[1] * 2 + v.q.handL[1]) / 3],
              f = I(5, 9.4, t),
              p = v.K.far('#fbf8f0', 0.02),
              m = v.K.far('#cfc3b1', 0.04);
            if (t < 9.6)
              V.at(h[0] + 1.6, h[1] + 3.4, -0.25 + 0.12 * Math.sin(t * 3.2), () => {
                const w = mix(8.6, 5.4, f),
                  e = mix(10.5, 5.5, f),
                  k = mix(0, 0.9, f);
                c.fillStyle = V.css(m);
                V.path([
                  [-w, -1],
                  [0, -2 - k * 2],
                  [w, e * (1 - k * 0.2)],
                  [-w * (1 - k * 0.5), e],
                ]);
                c.fill();
                c.fillStyle = V.css(p);
                V.path([
                  [-w, -1],
                  [w * (1 - k * 0.3), -1.4],
                  [w, e * (1 - k * 0.2)],
                  [-w * (1 - k), e * (1 - k * 0.35)],
                ]);
                c.fill();
              });
            else {
              c.save();
              c.translate(v.q.handR[0] + 1.5, v.q.handR[1] + 1.6);
              c.scale(0.62, 0.62);
              bird(c, v.K, V, {
                white: 1,
                peck: 0.2 * Math.sin(t * 3),
                wing: t > 11.4 ? 0.18 + 0.6 * Math.abs(Math.sin(t * 9)) : 0,
              });
              c.restore();
            }
          };
        else {
          const x = s.x + sd * (17 + 13 * u + 3.4 * u * u),
            y = s.groundY(s.x) - 41 - 60 * I(0, 7, u) - 34 * Math.sin(u * 0.75) * I(1, 3, u);
          if (x > 30 && x < 1890)
            A.thing('ant-fold', {
              w: 52,
              h: 62,
              ox: 26,
              oy: 48,
              x,
              y,
              mirror: sd < 0,
              scale: mix(0.62, 0.86, I(0, 3, u)),
              alpha: 1 - I(10.5, 13, u),
              draw: ({ c, K, V }) =>
                bird(c, K, V, {
                  white: 1,
                  calm: I(0, 0.6, u),
                  hop: 9 * I(0, 0.6, u),
                  wing: 0.2 + 0.8 * Math.abs(Math.sin(t * (7 - 2 * I(2, 6, u)))),
                }),
            });
        }
      },
    },
    /* he picks a dandelion clock and blows the seeds out over the land */
    {
      id: 'dandelion',
      time: 21,
      can: (s) => s.dry && !s.night && s.d < 4,
      step(t, A, s) {
        const I = smooth,
          sd = s.x > 1300 ? -1 : 1,
          b = I(1, 2.2, t) * (1 - I(3, 4.4, t)),
          h = I(4.4, 6, t),
          breathe = 6.8;
        A.dir = sd;
        withoutBook = true;
        A.pose = {
          basis: 'stand',
          v: 0.8,
          hem: 12,
          neck: [mix(1, 9, b), mix(66, 51, b)],
          head: [mix(2, 12.4, b) + (t > breathe - 0.6 && t < breathe + 1.4 ? 1.4 : 0), mix(75.2, 58, b)],
          hip: [mix(-0.4, -5, b), mix(41, 36, b)],
          shoulderL: [mix(-2.6, 4, b), mix(62.8, 48, b)],
          shoulderR: [mix(2.4, 8.6, b), mix(63, 49, b)],
          elbowL: [mix(-4, 1, b), mix(52, 38, b)],
          handL: [mix(-3, 4, b), mix(43, 29, b)],
          elbowR: [mix(mix(5, 15, b), 10.6, h), mix(mix(52.5, 35, b), 56.4, h)],
          handR: [mix(mix(9, 18.6, b), 14.4, h), mix(mix(44, 22, b), 65.6, h)],
          kneeL: [-3.2, 21.4],
          kneeR: [4.6, 21.4],
          footL: [-6, 1.6],
          footR: [5, 1.6],
        };
        A.k = 6;
        const u = t - breathe;
        A.after = (v) => {
          if (t < 2.2) return;
          const c = v.c,
            V = v.V,
            x = v.q.handR[0] + 1,
            y = v.q.handR[1],
            R = 6.4,
            p = V.bl(v.K.glow, [1, 1, 1], 0.45);
          c.strokeStyle = V.css(v.K.far('#5d5a3c', 0.1));
          c.lineWidth = 1.1;
          c.beginPath();
          c.moveTo(x - 1.5, y - 15);
          c.quadraticCurveTo(x + 0.5, y - 4, x + 1, y + 7);
          c.stroke();
          c.lineWidth = 0.55;
          for (let i = 0; i < 34; i++) {
            const w = i * 2.39996,
              k = Math.sqrt((i + 0.5) / 34);
            if (u > 0.1 + (((i * 7) % 34) / 34) * 2.1) continue;
            const X = x + 1 + Math.cos(w) * R * k,
              Y = y + 7 + Math.sin(w) * R * k;
            c.strokeStyle = V.css(p, 0.42);
            c.beginPath();
            c.moveTo(x + 1, y + 7);
            c.lineTo(X, Y);
            c.stroke();
            c.fillStyle = V.css(p, 0.55);
            c.beginPath();
            c.arc(X, Y, 1.15, 0, 7);
            c.fill();
          }
          c.fillStyle = V.css(v.K.far('#4a3a2c', 0.1));
          c.beginPath();
          c.arc(x + 1, y + 7, 1.5, 0, 7);
          c.fill();
        };
        if (u > 0)
          A.thing('ant-breathe', {
            w: 420,
            h: 210,
            ox: 20,
            oy: 130,
            x: s.x + sd * 18,
            y: s.groundY(s.x) - 73,
            mirror: sd < 0,
            alpha: 1 - I(9, 13, u),
            edge: 0.25,
            draw: ({ c, K, V }) => {
              const p = V.bl(K.glow, [1, 1, 1], 0.45);
              c.lineCap = 'round';
              for (let i = 0; i < 24; i++) {
                const q = u - 0.1 - (((i * 7) % 24) / 24) * 2.1;
                if (q <= 0) continue;
                const r = (i * 0.618) % 1,
                  x = (26 + 20 * r) * q + 2.6 * Math.sin(q * 1.3 + i),
                  y = (r - 0.42) * 13 * q + 5 * Math.sin(q * 0.9 + i * 2) - 1.2 * q,
                  z = 4.6 + 2.6 * r,
                  a = 0.35 * Math.sin(q * 1.1 + i * 3) + 0.25;
                if (x > 385 || y > 120 || y < -74) continue;
                V.at(x, y, a, () => {
                  c.strokeStyle = V.css(p, 0.85);
                  c.lineWidth = 0.6;
                  c.beginPath();
                  c.moveTo(0, 0);
                  c.lineTo(0, -z * 1.3);
                  for (let k = -4; k <= 4; k++) {
                    c.moveTo(0, 0);
                    c.lineTo(k * z * 0.23, z * 0.62 - Math.abs(k) * 0.1 * z);
                  }
                  c.stroke();
                  c.strokeStyle = V.css(K.far('#4a3a2c', 0.1));
                  c.lineWidth = 1.1;
                  c.beginPath();
                  c.moveTo(0, -z * 1.3);
                  c.lineTo(0, -z * 1.72);
                  c.stroke();
                });
              }
            },
          });
      },
    },
  ],
};
