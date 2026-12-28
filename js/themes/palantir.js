// Palantir: defence, intelligence and data analysis. The land is an area of operations seen in cold steel light: mountain ranges with contour lines, fog in the valleys and a radar wave
// that runs out from right now and makes the terrain light up. A drone circles out there, and thin markers lock on to what matters and tie it together.
import { clamp, mix, smooth, hex, scale } from './relief-fine.js';
import { V as MV } from '../man.js';
import { W, H, KH, KZ, KB, SEA, LAND, MAST, mast, draw } from './palantir-plate.js';
/* the colours according to the day's result. Minus is a storm seen through night-vision gear, plus is everything in place in golden light */
const F = (sky, glow, g, land, far, mist, star, spark) => ({ sky, glow, g, land, far, mist, star, spark });
const STEP = {
  night: [
    [-5, F(['#020403', '#09130f', '#22352b'], '#8fb49e', 0.07, '#010302', '#07100c', '#465e50', 0, 0.55)],
    [-1.5, F(['#040708', '#0f1616', '#263130'], '#7d968e', 0.1, '#030606', '#0e1918', '#475955', 0, 0.7)],
    [-0.4, F(['#05090a', '#131c1d', '#2e3b3a'], '#8aa49c', 0.2, '#040809', '#121f1f', '#50635d', 0.2, 0.8)],
    [0.4, F(['#010d20', '#0a3049', '#3c7672'], '#f4d6a0', 0.8, '#020c15', '#0d3547', '#7aa08c', 1.1, 0.85)],
    [2, F(['#021024', '#0c3a50', '#4a877a'], '#f6dca4', 1, '#030e18', '#11404e', '#8ab096', 1.25, 0.9)],
    [5, F(['#031420', '#15505a', '#62b59c'], '#dcf7c4', 1.35, '#04141b', '#1d5a5c', '#9ad8b0', 1.5, 1)],
  ],
  morning: [
    [-5, F(['#06090f', '#1d232b', '#575356'], '#c2aba0', 0.09, '#05080d', '#121820', '#8d8584', 0, 0.5)],
    [-1.5, F(['#10151b', '#343a41', '#7d7b7b'], '#b8b0aa', 0.1, '#090d12', '#282f36', '#908d8c', 0, 0.7)],
    [-0.4, F(['#151c24', '#424a52', '#98938f'], '#cabfb6', 0.2, '#0b1117', '#323b43', '#a8a29d', 0, 0.75)],
    [0.4, F(['#0e254a', '#4a6694', '#f6b48a'], '#ffbc84', 1.05, '#0a172a', '#365070', '#eab28c', 0.1, 0.8)],
    [2, F(['#102a50', '#596c94', '#fcbe8a'], '#ffc28a', 1.25, '#0c192b', '#465975', '#eeba94', 0.1, 0.85)],
    [5, F(['#182c4c', '#84707a', '#ffd29c'], '#ffe4b4', 2, '#122036', '#64606e', '#f7cfa4', 0.1, 1)],
  ],
  day: [
    [-5, F(['#05090b', '#172328', '#546668'], '#c9d2c8', 0.08, '#04080a', '#0e191d', '#8b9f9e', 0, 0.5)],
    [-1.5, F(['#12191d', '#333d42', '#7b8487'], '#b4b9b8', 0.1, '#080d10', '#28343a', '#8f989a', 0, 0.7)],
    [-0.4, F(['#172127', '#3d494f', '#949d9f'], '#c6cac6', 0.2, '#0a1115', '#303e45', '#a5adae', 0, 0.75)],
    [0.4, F(['#042943', '#2a6a92', '#f2cc90'], '#ffc67c', 1.05, '#071a26', '#2a5f79', '#e8c994', 0, 0.8)],
    [2, F(['#052c46', '#30739a', '#fad08a'], '#ffc678', 1.35, '#081c28', '#30667e', '#f0cd94', 0, 0.85)],
    [5, F(['#0b2f3c', '#6f9088', '#ffd68a'], '#ffdb92', 2.5, '#0c2023', '#4b6f66', '#ffdc9a', 0, 1)],
  ],
  evening: [
    [-5, F(['#050405', '#1a1212', '#4a2a20'], '#c8683e', 0.12, '#050304', '#120c0d', '#6e4334', 0, 0.6)],
    [-1.5, F(['#0a0c0f', '#1f2226', '#4d423e'], '#a07462', 0.18, '#06080a', '#181b1f', '#64544e', 0, 0.75)],
    [-0.4, F(['#0b0e12', '#262a30', '#62524b'], '#bc8066', 0.32, '#07090d', '#1c2127', '#78625a', 0.05, 0.8)],
    [0.4, F(['#071026', '#2b3658', '#bc6242'], '#ff8a44', 1.15, '#060b16', '#1f2e48', '#c0704e', 0.5, 0.85)],
    [2, F(['#09122a', '#3a3a5a', '#d47044'], '#ff924a', 1.5, '#070c19', '#29324c', '#d47c52', 0.5, 0.9)],
    [5, F(['#0d1628', '#653c42', '#f88c48'], '#ffc478', 2.2, '#0d101a', '#48343e', '#f09c60', 0.35, 1)],
  ],
};
const ACC = [
  [-5, { k: '#8fd0a4' }],
  [-1.5, { k: '#8fb9b6' }],
  [0.4, { k: '#a6eaf0' }],
  [2.5, { k: '#b6f2e6' }],
  [5, { k: '#f2f0a4' }],
];
/* ---- the drone: a real shape in three dimensions that turns and banks as it circles ---- */
export const circle = (T, o = {}) => {
  const v = T * (o.v ?? 0.047) + (o.f ?? 0),
    R = o.R ?? 190;
  return {
    x: (o.x ?? 1190) + R * Math.cos(v),
    y: (o.y ?? 262) + R * 0.15 * Math.sin(v) + 3 * Math.sin(T * 0.31),
    v: v + Math.PI / 2,
    s: (o.s ?? 5.4) * (1 + 0.2 * Math.sin(v)),
    heading: 0.24,
  };
};
/* at night it flies low over the ranges, so that the line to him does not run across the figures */
const track = (t) => (t === 'night' ? { y: 392, R: 210 } : {});
export function drone(c, V, far, yaw, heading, S, T, prop = 1) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    ck = Math.cos(heading),
    sk = Math.sin(heading),
    E = -0.2;
  /* x forward, y to the left, z up. Seen a little from below */
  const p = (x, y, z) => {
      const Y = y * ck - z * sk,
        Z = y * sk + z * ck,
        d = x * sy + Y * cy;
      return [(x * cy - Y * sy) * S, (Z - d * E) * S];
    },
    fl = (m, ...q) => {
      c.fillStyle = V.css(V.bl(far, [0, 0, 0], m));
      c.beginPath();
      q.forEach((a, i) => (i ? c.lineTo(...p(...a)) : c.moveTo(...p(...a))));
      c.closePath();
      c.fill();
    };
  const limb = (a, b, r, q) => V.limb(p(...a), p(...b), r * S, q * S);
  for (const i of sy * ck > 0 ? [1, -1] : [-1, 1]) {
    fl(i > 0 ? 0.06 : 0.16, [0.75, i * 0.3, 0.1], [0.1, i * 9.6, 0.62], [-0.32, i * 9.6, 0.6], [-0.95, i * 0.3, 0.06]);
    fl(0.2, [-3.9, i * 0.1, 0.2], [-4.8, i * 2.1, 1.75], [-5.3, i * 2.1, 1.75], [-5, i * 0.1, 0.2]);
    c.fillStyle = V.css(V.bl(far, [0, 0, 0], 0.3));
    for (const y of [2.6, 4.1]) limb([0.75, i * y, -0.28], [-0.75, i * y, -0.28], 0.13, 0.1);
  }
  c.fillStyle = V.css(V.bl(far, [0, 0, 0], 0.12));
  limb([5, 0, 0.02], [3.4, 0, 0.1], 0.34, 0.56);
  limb([3.4, 0, 0.1], [0.5, 0, 0.05], 0.56, 0.44);
  limb([0.5, 0, 0.05], [-5, 0, 0.05], 0.44, 0.22);
  fl(0.25, [-4.3, 0, -0.1], [-4.9, 0, -1.35], [-5.3, 0, -1.35], [-5.1, 0, -0.1]);
  c.fillStyle = V.css(V.bl(far, [0, 0, 0], 0.4));
  limb([3.9, 0, -0.62], [3.88, 0, -0.66], 0.3, 0.3);
  if (prop) {
    const [a, b] = p(-5.35, 0, 0.05);
    c.fillStyle = V.css(far, 0.22);
    c.beginPath();
    c.ellipse(a, b, Math.max(0.25, Math.abs(sy) * 1.35) * S, 1.35 * S, 0, 0, 7);
    c.fill();
  }
}
/* ---- the man: field uniform, cap with headset, binoculars and tablet ---- */
const mirror = (p, s) => {
  if (s > 0) return p;
  const r = { ...p, v: -(p.v || 0) };
  for (const k in p) if (Array.isArray(p[k])) r[k] = [-p[k][0], p[k][1]];
  return r;
};
const ST = {
  binoculars: {
    basis: 'stand',
    neck: [1.2, 66],
    head: [2.2, 75.2],
    shoulderL: [-2.6, 62.8],
    shoulderR: [2.4, 63],
    elbowL: [8.6, 58.5],
    elbowR: [11.6, 60.8],
    handL: [8.4, 72.4],
    handR: [9.4, 74.2],
    hip: [-0.4, 41],
    kneeL: [-3.2, 21.4],
    kneeR: [4.2, 21.4],
    footL: [-6.2, 1.6],
    footR: [4.6, 1.6],
    hem: 5.5,
    v: 0.8,
  },
  tablet: {
    basis: 'stand',
    neck: [1.4, 65.4],
    head: [3.6, 73.6],
    shoulderL: [-2.8, 62.6],
    shoulderR: [2.6, 62.8],
    elbowL: [0.6, 51.4],
    elbowR: [4.4, 51.4],
    handL: [10, 53.6],
    handR: [11, 55.4],
    kneeL: [-3.2, 21.4],
    kneeR: [3.6, 21.4],
    footL: [-4.8, 1.6],
    footR: [4.2, 1.6],
    hem: 5.5,
    v: 0.8,
  },
  kneel: {
    basis: 'stand',
    neck: [3.4, 48],
    head: [5.2, 57],
    hip: [-1, 23.5],
    shoulderL: [-0.6, 45.2],
    shoulderR: [4.4, 45.4],
    elbowL: [9.6, 40.6],
    elbowR: [12.8, 42.4],
    handL: [11.6, 53.6],
    handR: [12.6, 55.6],
    kneeL: [8, 3.6],
    kneeR: [12.6, 21.5],
    footL: [-8.5, 2.4],
    footR: [12.4, 1.6],
    hem: 5,
    v: 0.9,
  },
  greet: {
    basis: 'stand',
    neck: [-0.4, 66.6],
    head: [-1.2, 76],
    shoulderL: [-3, 63],
    shoulderR: [2.6, 63.4],
    elbowL: [-6.6, 52.4],
    elbowR: [11.2, 71],
    handL: [-4.4, 42.4],
    handR: [17.4, 83.6],
    kneeL: [-3.2, 21.4],
    kneeR: [4.2, 21.4],
    footL: [-5.6, 1.6],
    footR: [5.4, 1.6],
    hem: 5.5,
    v: 0.7,
  },
  sit: {
    basis: 'sit',
    handL: [8, 20.4],
    handR: [9.4, 21.6],
    elbowR: [1.4, 20],
    elbowL: [-1.6, 19],
    head: [-5.6, 39.6],
  },
};
const dir = (t) => (t === 'day' || t === 'evening' ? -1 : 1);
const head = ({ c, K, V, x, y, v, s, side }) =>
  V.at(x, y, v, () => {
    const h = V.css(K.hat),
      m = V.css(V.bl(K.hat, [0, 0, 0], 0.35)),
      b = side > 0.3;
    c.fillStyle = h;
    if (b) {
      V.path([
        [-5.9 * s, -0.6],
        [-6.6 * s, 5.2, -3.8 * s, 7.2],
        [0.4 * s, 8.2, 4.2 * s, 6.6],
        [6 * s, 5.2, 5.7 * s, 1.9],
      ]);
      c.fill();
      c.fillStyle = m;
      V.path([
        [4.6 * s, 2.9],
        [8.4 * s, 3.3, 10.6 * s, 1.4],
        [8 * s, 1.6, 4.8 * s, 1.5],
      ]);
      c.fill();
      c.fillRect(Math.min(-5.9 * s, 5.6 * s), 1.2, 11.5, 1.2);
    } else {
      V.path([
        [-5.9, -1.8],
        [-6.6, 4.6, -4.2, 6.9],
        [0, 8.4, 4.2, 6.9],
        [6.6, 4.6, 5.9, -1.8],
      ]);
      c.fill();
      c.fillStyle = m;
      c.fillRect(-5.8, 0.4, 11.6, 1.2);
    }
    /* headset */ c.strokeStyle = m;
    c.lineWidth = 1.3;
    c.lineCap = 'round';
    c.beginPath();
    if (b) c.ellipse(-0.4 * s, 0.2, 2, 8.3, 0, 0.35, Math.PI - 0.35);
    else c.ellipse(0, -0.4, 6.9, 8.6, 0, 0.1, Math.PI - 0.1);
    c.stroke();
    c.fillStyle = m;
    for (const e of b ? [-0.3 * s] : [-6.3, 6.3]) {
      c.beginPath();
      c.ellipse(e, -1, b ? 2.3 : 1.5, 2.8, 0, 0, 7);
      c.fill();
    }
    if (b) {
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(0.4 * s, -2.6);
      c.quadraticCurveTo(3 * s, -5.4, 5.6 * s, -4.2);
      c.stroke();
    }
  });
const inside = {
  head,
  back({ c, K, V, q }) {
    const s = q.v < -0.3 ? -1 : 1;
    if (Math.abs(q.v) < 0.3) return;
    /* rucksack with a radio, seen from the side */ const n = q.neck,
      p = q.hip,
      vx = Math.atan2(n[0] - p[0], n[1] - p[1]);
    V.at((n[0] + p[0]) / 2 - 7.4 * s, (n[1] + p[1]) / 2 + 4, -vx, () => {
      c.fillStyle = V.css(K.backpack);
      V.path([
        [-4.6, -10],
        [-6, 0, -4.4, 9],
        [0, 11.4, 4.4, 9],
        [5, 0, 4.4, -10],
      ]);
      c.fill();
      c.strokeStyle = V.css(K.pole);
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(-2.6 * s, 8);
      c.quadraticCurveTo(-3.6 * s, 24, -6.4 * s, 33);
      c.stroke();
      c.fillStyle = V.css(V.bl(K.backpack, [0, 0, 0], 0.3));
      c.fillRect(-4.8, -3.4, 9.4, 1.1);
      c.fillRect(-4.8, 3.4, 9.4, 1.1);
    });
  },
};
const outfit = {
  colours: (K) => ({
    jacket: K.far('#2c322f'),
    trousers: K.far('#373b34'),
    boots: K.far('#191b1b'),
    hat: K.far('#363c35'),
    backpack: K.far('#40453a'),
  }),
  body({ c, K, T, wind, q, V }) {
    V.man(c, q, K, T, wind, inside);
    const s = q.v < -0.3 ? -1 : 1,
      h = [(q.handR[0] + q.handL[0]) / 2, (q.handR[1] + q.handL[1]) / 2],
      density = Math.hypot(q.handR[0] - q.handL[0], q.handR[1] - q.handL[1]) < 4.5,
      op = Math.hypot(h[0] - q.head[0], h[1] - q.head[1]);
    if (Math.abs(q.v) < 0.3) return;
    const m = V.bl(K.pole, [0, 0, 0], 0.25);
    if (density && op < 9) {
      /* the binoculars to his eyes */ V.at(q.head[0] + 7.4 * s, q.head[1] + 0.3, 0.03 * s, () => {
        c.fillStyle = V.css(m);
        c.fillRect(s > 0 ? -2.2 : -3.4, -1.5, 5.6, 3);
        c.fillRect(s > 0 ? 2.4 : -7.4, -2.2, 5, 4.4);
        c.fillStyle = V.css(V.bl(K.glow, m, 0.35));
        c.fillRect(s > 0 ? 7.2 : -7.8, -1.6, 0.7, 3.2);
      });
    } else if (density) {
      /* the tablet */ V.at(h[0] + 1.6 * s, h[1] + 1.6, -0.95 * s, () => {
        c.fillStyle = V.css(m);
        c.fillRect(-7, -0.9, 14, 1.8);
        c.fillStyle = V.css(V.bl(hex(acc), K.white, 0.3), 0.9);
        c.fillRect(-6, 0.7, 12, 0.7);
      });
    }
  },
};
let acc = '#a6eaf0';
/* ---- the field antenna beside him: a tripod with a flat dish pointing up, and a case ---- */
const antenna = ({ c, K, V }) => {
  const m = K.far('#2a2e2c'),
    l = K.far('#6c736c');
  c.strokeStyle = V.css(m);
  c.lineCap = 'round';
  c.lineWidth = 1.5;
  for (const x of [-10, 1.5, 11]) {
    c.beginPath();
    c.moveTo(0, 23);
    c.lineTo(x, x === 1.5 ? 1 : -1);
    c.stroke();
  }
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(0, 20);
  c.lineTo(0, 31);
  c.stroke();
  V.at(0, 35, 0.52, () => {
    const g = c.createLinearGradient(-15, 0, 15, 0);
    g.addColorStop(0, V.css(V.bl(l, [0, 0, 0], 0.45)));
    g.addColorStop(1, V.css(l));
    c.fillStyle = g;
    V.path([
      [-15, -2.6],
      [0, -6.2, 15, -2.6],
      [14, 1.4],
      [0, -1.6, -14, 1.4],
    ]);
    c.fill();
    c.strokeStyle = V.css(m);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-9, 0);
    c.lineTo(0, 13);
    c.lineTo(9, 0);
    c.stroke();
    c.fillStyle = V.css(m);
    c.beginPath();
    c.arc(0, 13.4, 1.9, 0, 7);
    c.fill();
  });
  c.fillStyle = V.css(K.far('#343a31'));
  V.path([
    [-33, 0],
    [-33, 10],
    [-32, 11.4],
    [-16, 11.4],
    [-15, 10],
    [-15, 0],
  ]);
  c.fill();
  c.fillStyle = V.css(m);
  c.fillRect(-33, 6.4, 18, 1);
  c.fillRect(-26.5, 11, 5, 1.4);
  c.strokeStyle = V.css(m);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-15, 3);
  c.bezierCurveTo(-9, -2, -6, 6, -1, 13);
  c.stroke();
};
/* ---- what the shader needs to know about the radar and the markers ---- */
const OML = 11; /* seconds between two radar waves */
const lock = (T, i, n = 3, p = 9) => {
  /* the markers take turns locking on: quickly in, stay, let go again */ const u = (((T / p - i) % n) + n) % n;
  return u < 2.4 ? smooth(0, 0.1, u) * (1 - smooth(2.2, 2.4, u)) : 0;
};
export default {
  id: 'palantir',
  ticker: 'PLTR',
  name: 'Palantir',
  vegetation: 0,
  withoutClouds: true,
  covers: true,
  colours: (t, d) => scale(STEP[t], d),
  adapt(u, { a, g, T, d, t, E, dt }) {
    const U = u.uUp,
      V = u.uDown,
      nx = u.uSun[0] * 1920,
      s = dir(t),
      dr = circle(T, track(t));
    const ak = scale(ACC, d).k,
      A = typeof ak === 'string' ? hex(ak) : ak;
    acc =
      '#' +
      A.map((x) =>
        Math.round(clamp(x) * 255)
          .toString(16)
          .padStart(2, '0'),
      ).join('');
    u.uPalA = [U, V, E('palnight', t === 'night' ? 1 : 0, dt)[0], smooth(-0.1, -4.6, d)];
    u.uPalM = u.uMid;
    u.uPalK = E('drone', A, dt);
    const f = (T % OML) / OML;
    u.uPalR = [f * 2.5, (1 - smooth(0.62, 0.95, f)) * smooth(0, 0.03, f)];
    /* markers in screen pixels from the bottom: the man, the drone, the mast (only the shader knows its height) */
    const ripple = V > 0.4 ? (Math.sin(T * 13.7) > -0.2 ? 1 : 0.25) : 1,
      L = (i) => (U > 0.8 ? 1 : lock(T, i) * (1 - 0.75 * smooth(0.5, 1, V)) * ripple);
    /* the frame around the man follows whether he is standing, sitting or lying down */
    const sit =
        t === 'night' && d < 3.2
          ? g > a
            ? [2, 16, 48, 26]
            : d > -1.6 && d < 4.2 && T % 50 < 34
              ? [5 * s, 26, 42, 38]
              : null
          : g > a && d >= 1.4 && d < 3.2
            ? [8, 26, 44, 36]
            : null,
      bx = E('palbx', sit || (d <= -3.6 ? [3 * s, 38, 34, 50] : [3 * s, 46, 34, 58]), dt, 2.5);
    u.uPalB = [nx + bx[0], bx[1], bx[2], bx[3], dr.x, 1080 - dr.y, 60, 30, mast[0] - 61, mast[1] + 28, 26, 42];
    u.uPalL = g > a ? [lock(T, 1.0, 3, 8), 0, 0] : [L(0), L(1), L(2)];
    u.uPalT = (T * 0.21) % 1;
    if (a > 0.004) {
      /* the theme paints its light itself: only the calm parts of the ordinary weather are allowed to join in */ u.uUp =
        mix(U, Math.min(U, 0.48), a);
      if (u.uStormDark) {
        const m = (k, h) => (u[k] = u[k].map((x, i) => mix(x, h[i], a)));
        m(
          'uStormDark',
          u.uTop.map((x) => x * 0.8),
        );
        m(
          'uStormLight',
          u.uMid.map((x, i) => mix(x, u.uHor[i], 0.55)),
        );
        m(
          'uStormStripe',
          u.uHor.map((x, i) => mix(x, u.uGlowC[i], 0.45)),
        );
      }
    }
  },
  plate: { w: W, h: H, draw },
  glsl: {
    sky: `uniform vec4 uPalA;
vec3 palantirSky(vec3 c,vec2 uv,float a,float g){if(uv.y<uH||a<.004)return c;/* thin, long veils high up, so that the sky has depth */
 float e=uv.y-uH,x=uv.x*1.778+uT*.0011,k=vn(vec2(x*1.5+e*2.2,e*9.+3.))*.6+vn(vec2(x*4.1+e*5.,e*31.+7.))*.4,X=(uv.x-uSun.x)*1.778;
 float s=smoothstep(.46,.86,k)*smoothstep(.02,.12,e)*exp(-e*4.6);c+=mix(uHor,uGlowC,.6*exp(-X*X*2.))*s*.20*a*(1.-uDown);
 /* the big day: golden light breaks out behind the peaks and stands in broad rays above them */
 float st=smoothstep(.62,.98,uPalA.x)*a;if(st>.002){vec3 gu=mix(uGlowC,vec3(1.,.66,.26),.42*(1.-.7*uPalA.z));float v=atan(X,e+.16),st1=vn(vec2(v*5.5+3.,uT*.018)),st2=vn(vec2(v*14.-uT*.011,7.)),ra=smoothstep(.40,.86,st1*.72+st2*.28)*mix(.12,1.,smoothstep(.10,.42,abs(v)));/* never a column right above him */
  float halo=exp(-e*5.4)*exp(-X*X*1.5);c=mix(c,gu,min(halo*.72*st,1.));c+=gu*ra*exp(-e*4.2)*smoothstep(.0,.05,e)*exp(-X*X*.75)*.46*st;}
 return c;}`,
    land: `uniform vec4 uPalA,uPalB[3];uniform vec3 uPalM,uPalK,uPalL;uniform vec2 uPalR;uniform float uPalT;
/* the plate read in its own pixels, y downwards. The colours are premultiplied by the coverage and divided out again */
vec4 palP(float x,float y,float l){vec4 t=textureLod(uPlate,vec2(x/${W}.,1.-y/${H}.),l);t.rgb/=max(t.a,.004);return t;}
/* the radar wave: a sharp front and a long, soft afterglow. depth: how far away the thing is. In a storm it loses contact in patches */
float palRadar(vec2 uv,float depth){vec2 q=(uv-vec2(uNow,uH+uMan.y))*vec2(1.778,1.);float d=uPalR.x-length(q)-depth;if(d<-.02)return 0.;
 float s=(exp(-max(d,0.)*4.2)*.62+exp(-abs(d)*90.)*.65)*uPalR.y*smoothstep(-.02,0.,d);if(uPalA.w>.01)s*=mix(1.,smoothstep(.45,.62,vn(vec2(uv.x*9.+floor(uT*3.)*7.,uv.y*22.))),uPalA.w*.85);return s;}
vec3 palantirLand(vec3 L,vec2 uv,float dp,float a,float g){if(a<.004)return L;float y0=dp*1010.,y=${LAND[1] - 2}.-abs(${LAND[1] - 2}.-y0);/* deeper than the plate the map goes on as its own mirror image, not as stretched stripes */vec4 t=palP(uv.x*1920.+60.,${LAND[0]}.+y+1.,0.);t.b*=1.-.75*smoothstep(${LAND[1] - 90}.,${LAND[1] + 20}.,y0);
 float X=(uv.x-uNow)*1.778,sd=clamp(-X*5.,-1.,1.),n=(t.r*2.-1.)*sd,near=exp(-X*X*2.4),down=smoothstep(.155,.26,uv.y);
 float re=.80+.55*(t.g-.5)+.40*n*(.35+.65*near);vec3 c=mix(L,uLand,.2)*mix(1.,re*1.12,.9*down);
 c+=uGlowC*max(n,0.)*near*exp(-dp*11.)*.16*min(uGlow,1.4);
 float r=palRadar(uv,dp*.6),k=t.b*down;vec3 K=mix(uPalK,uGlowC,.55*near*exp(-dp*14.));
 {float st=smoothstep(.62,.98,uPalA.x);K=mix(K,mix(uGlowC,vec3(1.,.70,.30),.35*(1.-uPalA.z)),st*.75);c+=K*k*(.13+.62*r+(.13+.52*exp(-X*X*1.1))*st)*(1.-.45*uPalA.w);c+=uGlowC*max(n,0.)*exp(-X*X*1.2)*exp(-dp*6.)*.22*st;}/* on the big day the whole map lights up in gold */c+=K*r*.030*down;
 return mix(L,c,a);}`,
    air: `/* distant terrain with contour lines. k: the range, d: how deep in the haze */
const float PH_[5]=float[5](${KZ.map((x) => x + '.').join()});const float PS_[5]=float[5](${KH.map((x) => x + '.').join()});const float PB_[5]=float[5](${KB.map((x) => x + '.').join()});const float PY_[5]=float[5](.088,.066,.034,-.012,-.070);const float PD_[5]=float[5](.84,.70,.42,.34,.20);
float palFoot(int k,vec4 b,float b4){return uH+PY_[k]+(k<4?b[k]-.172+.0325*float(k):b4-.042)*.62;}/* the foot of the range follows the old day's curve */
float palMastY(){return palFoot(${MAST.chain},P(uPalB[2].x/1920.,2),0.)*1080.+uPalB[2].y;}
vec3 palWorld(vec2 uv){vec4 s=texture(uSky,uv);vec3 c=s.rgb+stars(uv,1.-s.a)*smoothstep(uH+.08,.72,uv.y);float Y=uv.y-uH,X=(uv.x-uSun.x)*1.778,gx=exp(-X*X*1.9),gl=1.-exp(-gx*uGlow*1.35),V=uPalA.w;
 if(Y>.27)return c;vec3 haze=mix(uHor,uGlowC,gl*.55);float sd=clamp(-X*3.,-1.,1.);
 /* the fog in the valleys */
 float hs=.112+.012*V;vec3 S=mix(uPalM,uHor,.34),B=mix(uHor,uGlowC,.18+.62*gl),fogLayer=mix(S,B,.45);{float st=smoothstep(.62,.98,uPalA.x);vec3 gu=mix(uGlowC,vec3(1.,.68,.28),.38*(1.-.7*uPalA.z));B=mix(B,gu*1.04,st*(.35+.60*gl));fogLayer=mix(fogLayer,B,st*.72);haze=mix(haze,gu,st*gl*.55);}
 c=mix(c,haze,smoothstep(hs+.075,hs,Y)*.85);if(Y<hs){float v=(hs-Y)*1080.;vec4 t=palP(uv.x*1880.+80.+40.*sin(uT*.011),${SEA[0]}.+min(v*.90+1.5,${SEA[1] - 9}.),1.7*smoothstep(12.,110.,v));float l=t.g+(t.r*2.-1.)*sd*.5;vec3 h=mix(S,B,smoothstep(.22,.92,l));h=mix(h,h*.72+uLand*.25,smoothstep(20.,260.,v)*.75);c=mix(c,h,smoothstep(0.,60.,v)*.88);}
 vec4 b=P(uv.x,2);float b4=P(uv.x,3).x;for(int k=0;k<5;k++){float f=float(k),y=(uv.y-palFoot(k,b,b4))*1080.,h=PH_[k];if(y>PS_[k]-2.5||y<.5)continue;
  vec4 t=palP(uv.x*1920.+61.,PB_[k]-.5-y,0.);if(t.a<.01)continue;float q=y/h,D=PD_[k],n=(t.r*2.-1.)*sd;
  float w=vn(vec2(uv.x*(9.-f)+f*7.-uT*.012,q*2.6+f*3.+uT*.006))*.7+vn(vec2(uv.x*(31.-4.*f)-uT*.02,q*7.))*.3;
  float sight=smoothstep(.02,.40,q-.30*w+.10-.16*V);/* the foot lies in fog */
  vec3 r=mix(uFar,uLand,.10+.13*f)*(.45+.95*t.g);r+=mix(uPalM,uHor,.6)*smoothstep(.50,.95,t.g)*.20;r+=uGlowC*smoothstep(.0,.75,n)*(.07+.42*gl)*(1.-.4*V);
  r=mix(r,mix(haze,fogLayer,.35),D*(.74+.26*(1.-q)));r=mix(r,fogLayer,(1.-smoothstep(.05,.62,q))*.45);
  float rd=palRadar(uv,.10+.62*(1.-f*.22));r+=mix(uPalK,uGlowC,.35*gl)*t.b*(.085+.60*rd+.13*smoothstep(.6,1.,uPalA.x))*(1.-.62*D)*(1.-.5*V);r+=uPalK*rd*.035*(1.-D);
  c=mix(c,r,t.a*sight);}
 return c;}
/* a marker: four corner brackets. p and b in screen pixels, l: how locked it is */
float palCorners(vec2 p,vec4 b,float l){if(l<.004)return 0.;vec2 d=abs(p-b.xy),h=b.zw*mix(1.55,1.,l),e=abs(d-h);if(d.x>h.x+2.||d.y>h.y+2.)return 0.;float L=10.;
 return max(smoothstep(1.35,.45,e.x)*step(h.y-L,d.y),smoothstep(1.35,.45,e.y)*step(h.x-L,d.x))*l*step(d.x,h.x+.9)*step(d.y,h.y+.9);}
/* a data line between two things, with a small pulse running along it */
float palLine(vec2 p,vec2 a,vec2 b,float ra,float rb,float t){vec2 e=b-a;float L=length(e);e/=L;float s=dot(p-a,e);if(s<ra||s>L-rb)return 0.;float d=abs((p.x-a.x)*e.y-(p.y-a.y)*e.x);if(d>4.)return 0.;
 float z=mix(ra,L-rb,t),q=(s-z);return smoothstep(1.1,.2,d)*(.42+.58*exp(-abs(q)*.012)*step(q,0.))+smoothstep(2.6,.8,length(vec2(q,d)))*.9;}
vec3 palantirAir(vec3 c,vec2 uv,float yc,float a,float g){float over=smoothstep(-.0009,.0009,uv.y-yc);vec2 p=uv*vec2(1920.,1080.);
 if(a>.004&&over>0.){float e=uv.x-uNow,d=uv.y-yc,X=e*1.778;vec3 v=palWorld(uv);v+=uGlowC*(exp(-d*34.)*.12+exp(-d*7.)*.05)*exp(-X*X*(e<0.?9.:24.))*uSpark*min(uGlow,1.3)*(1.-v*.6);c=mix(c,v,over*a);}
 float my=(uH+uMan.y)*1080.;vec4 m=uPalB[0];m.y+=my;vec4 dr=uPalB[1],ma=uPalB[2];
 if(a>.004){ma.y=palMastY();float l=palCorners(p,m,uPalL.x)+palCorners(p,dr,uPalL.y)+palCorners(p,ma,uPalL.z);
  l+=.5*palLine(p,m.xy+vec2(0.,26.),dr.xy,38.,44.,uPalT)*min(uPalL.x,uPalL.y)+.42*palLine(p,ma.xy,m.xy+vec2(0.,10.),42.,50.,uPalT)*min(uPalL.x,uPalL.z);
  float light=dot(c,vec3(.2126,.7152,.0722));vec3 K=mix(uPalK,vec3(1.),.25);c=mix(c,K,min(l,1.)*mix(.80,1.,smoothstep(.3,.6,light))*a*mix(1.,over,step(p.y,my-14.)));
  if(uPalA.z>.01&&uPalA.w<.9){/* the satellite: a silent dot with a thin trail */float q=fract(uT/64.);vec2 s0=vec2(930.,1120.),s1=vec2(1560.,690.),z=mix(s0,s1,q*1.25),r=normalize(s1-s0);vec2 o=p-z;float b=-dot(o,r),n=abs(o.x*r.y-o.y*r.x);if(b>-3.&&b<230.&&n<4.)c+=mix(uPalK,vec3(1.),.6)*(smoothstep(1.2,.2,n)*exp(-max(b,0.)*.017)*.40+smoothstep(2.1,.5,length(o))*.9)*uPalA.z*a*(1.-uPalA.w)*smoothstep(1.,.86,q*1.25)*step(z.y,1080.);}
  /* noise in the picture when the weather is at its worst */
  if(uPalA.w>.3){float w=smoothstep(.3,1.,uPalA.w)*a,z=h(floor(p/1.6)+fract(uT*7.3)*91.)-.5,l2=vn(vec2(p.y*.06+uT*2.,floor(uT*2.)));c+=mix(uPalK,vec3(1.),.4)*z*(.05+.10*smoothstep(.86,.97,l2))*w;c*=1.-.05*w*step(.5,fract(p.y/3.));}}
 if(g>.004){float l=palCorners(p,m,uPalL.x);c=mix(c,vec3(1.),min(l,1.)*.72*g);}
 return c;}`,
  },
  outfit,
  choose(d, t, T) {
    const s = dir(t),
      v = (p) => [mirror(MV.pose(ST[p]), s), { hat: 1 }];
    if (d <= -3.6) return v('kneel');
    if (d >= 4.2) return v('greet');
    if (t === 'night' && d > -1.6) return T % 50 < 34 ? v('sit') : v('binoculars');
    return T % 44 < 27 ? v('binoculars') : v('tablet');
  },
  draw({ a, g, x, d, t, T, thing, K, V }) {
    const s = dir(t);
    if (a > 0.01) {
      thing('pal-antenna', {
        w: 76,
        h: 66,
        ox: 42,
        oy: 58,
        x: x - 46 * s,
        alpha: a,
        mirror: s < 0,
        key: 'a',
        behind: true,
        draw: antenna,
        edge: 0.7,
      });
    }
    const v = Math.max(a, g),
      dr = circle(T, track(t));
    if (v > 0.01) {
      thing('pal-drone', {
        w: 130,
        h: 84,
        ox: 65,
        oy: 42,
        x: dr.x,
        y: dr.y,
        alpha: v * (1 - 0.55 * smooth(-2.5, -5, d)),
        edge: 0.35,
        behind: true,
        draw: ({ c, K, V }) =>
          drone(
            c,
            V,
            t === 'night'
              ? V.bl(K.top, K.glow, a > g ? 0.5 : 0.44)
              : V.bl(
                  K.distant('#23292d', 0.12),
                  V.bl(K.top, K.hor, 0.62),
                  a > g || t === 'evening' ? smooth(-1, 0.4, d) : 0,
                ) /* against a dark sky the bow catches the glow, against a grey one it stands dark */,
            dr.v,
            dr.heading,
            dr.s,
            T,
          ),
      });
    }
    /* on a big plus day a formation passes over the land against the light */
    if (a > 0.01 && d >= 4) {
      const u = (T % 96) / 78;
      if (u < 1)
        thing('pal-form', {
          w: 330,
          h: 120,
          ox: 165,
          oy: 60,
          x: mix(380, 1840, u),
          y: mix(404, 366, u),
          alpha: a * smooth(4, 4.6, d) * smooth(0, 0.1, u) * (1 - smooth(0.88, 1, u)),
          key: 'f',
          edge: 0.5,
          behind: true,
          draw: ({ c, K, V }) =>
            [
              [128, 14],
              [62, 24],
              [66, -8],
              [-10, 34],
              [0, -30],
            ].forEach(([x, y], i) => {
              c.save();
              c.translate(x, y);
              drone(c, V, K.distant('#2a2f33', 0.22), 0.42, 0.05, 2.5 - 0.16 * (i % 3), T, 0);
              c.restore();
            }),
        });
    }
  },
  sequences: [
    /* he launches a small reconnaissance drone from his hand */
    {
      id: 'fieldDrone',
      time: 24,
      can: (s) => Math.abs(s.d) < 3.6,
      step(t, A, s) {
        const cast = 7.4,
          sd = s.x > 1500 ? -1 : 1,
          I = smooth;
        A.dir = sd;
        const P = (o) => ({ ...MV.pose(ST.tablet), ...o });
        if (t < 3.4)
          A.pose = P({
            head: [3.2, 73.8],
            elbowL: [2, 52],
            elbowR: [6, 52],
            handL: [9.6, 55],
            handR: [11.4, 56 + Math.sin(t * 5) * 0.8],
          });
        else if (t < cast) {
          const q = I(3.4, 6.6, t),
            z = I(6.7, cast, t);
          A.pose = P({
            neck: [0.6 - z * 2, 66.2],
            head: [2, 75.6],
            elbowL: [-6, 52],
            handL: [-7, 43],
            elbowR: [mix(6, 9, q) - z * 6, mix(52, 73, q)],
            handR: [mix(11.4, 11, q) - z * 10, mix(56, 84.5, q) - z * 2],
          });
        } else if (t < 8.6)
          A.pose = P({
            neck: [3.6, 65.6],
            head: [5, 75],
            hip: [1, 40.6],
            elbowR: [13, 68],
            handR: [23, 74],
            elbowL: [-7, 53],
            handL: [-10, 44],
            kneeR: [7, 21.6],
            footR: [9, 1.6],
          });
        else if (t < 19) A.pose = MV.pose(ST.greet);
        else A.pose = MV.pose(ST.tablet);
        A.k = t > cast - 0.1 && t < 9 ? 15 : 4.5;
        if (t < cast)
          A.after = (v) => {
            const m = I(0.6, 1.6, t);
            if (m < 0.02) return;
            v.c.save();
            v.c.globalAlpha = m;
            v.c.translate(v.q.handR[0] + 5 * (v.q.v < 0 ? -1 : 1), v.q.handR[1] + 7);
            v.c.rotate(0.2 * I(3.4, 6.6, t));
            fieldDrone(v.c, v.V, v.K.far('#565d5a'), 0.3, 0.05, 4.9);
            v.c.restore();
          };
        else {
          const u = t - cast,
            z = 1 - 0.72 * I(0.5, 13, u),
            x = s.x + sd * (24 + 58 * u + 1.1 * u * u),
            y = s.groundY(s.x) - 78 - 15 * u - 26 * I(1, 6, u);
          if (x > 40 && x < 1890)
            A.thing('pal-field', {
              w: 110,
              h: 84,
              ox: 55,
              oy: 42,
              x,
              y,
              mirror: sd < 0,
              alpha: 1 - I(12, 14.5, u),
              edge: 0.5,
              draw: ({ c, K, V }) =>
                fieldDrone(
                  c,
                  V,
                  K.far('#4a5150'),
                  0.42 + 0.35 * I(2, 8, u),
                  0.05 - 0.35 * I(1, 3, u) * (1 - I(5, 8, u)),
                  4.9 * z,
                ),
            });
        }
      },
    },
  ],
};
/* the reconnaissance drone: a small motor glider the size of a rucksack */
function fieldDrone(c, V, far, yaw, heading, S) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    ck = Math.cos(heading),
    sk = Math.sin(heading),
    p = (x, y, z) => {
      const Y = y * ck - z * sk,
        Z = y * sk + z * ck,
        d = x * sy + Y * cy;
      return [(x * cy - Y * sy) * S, (Z + d * 0.22) * S];
    },
    fl = (m, ...q) => {
      c.fillStyle = V.css(V.bl(far, [0, 0, 0], m));
      c.beginPath();
      q.forEach((a, i) => (i ? c.lineTo(...p(...a)) : c.moveTo(...p(...a))));
      c.closePath();
      c.fill();
    },
    limb = (a, b, r, q) => V.limb(p(...a), p(...b), r * S, q * S);
  fl(0.22, [0.55, 0, 0.35], [0.45, -4.4, 0.62], [-0.35, -4.4, 0.6], [-0.5, 0, 0.3]);
  c.fillStyle = V.css(V.bl(far, [0, 0, 0], 0.12));
  limb([1.7, 0, -0.05], [-0.6, 0, 0.1], 0.42, 0.34);
  limb([-0.6, 0, 0.1], [-3.4, 0, 0.18], 0.18, 0.1);
  fl(0.28, [-2.9, 0, 0.2], [-3.3, 0, 1.25], [-3.8, 0, 1.25], [-3.7, 0, 0.15]);
  fl(0.18, [-3, 1.3, 0.2], [-3, -1.3, 0.2], [-3.6, -1.3, 0.2], [-3.6, 1.3, 0.2]);
  fl(0, [0.55, 0, 0.35], [0.45, 4.4, 0.62], [-0.35, 4.4, 0.6], [-0.5, 0, 0.3]);
}
