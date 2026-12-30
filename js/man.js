// The little man. He stands on the land at right now and dresses for the day: hat and cane on a calm day, rain gear and umbrella in rain,
// his arms in the air on a huge up day. At night he sleeps by a campfire, and if it rains, he lies in a tent.
// The figure is a skeleton of joints. A pose is the positions of the joints, and between two poses the joints glide. Measurements are in pixels on the screen, y upwards from the ground.
import { clamp, mix, smooth, rng } from './gl.js';
import { FLAGS, hasFlag } from './flags.js';
import * as settings from './settings.js';
import { FIRE, campGround } from './memory-camp.js';
const W = 300,
  H = 250,
  OX = 150,
  OY = 205,
  SS = 2; // the size of the canvas, the position of the ground point and extra resolution
let cv, g, F, f, R, r;
export function init(stage, before) {
  cv = document.createElement('canvas');
  cv.id = 'man';
  cv.width = W * SS;
  cv.height = H * SS;
  cv.setAttribute('aria-hidden', 'true');
  stage.insertBefore(cv, before);
  g = cv.getContext('2d');
  [F, f] = layer();
  [R, r] = layer();
}
const layer = () => {
  const c = document.createElement('canvas');
  c.width = W * SS;
  c.height = H * SS;
  return [c, c.getContext('2d')];
};
/* ---- poses: [x,y] for neck, head, pelvis, shoulders, elbows, hands, knees, feet · hem: length of the coat · v: how much he is seen from the side ---- */
const P = (o) => ({
  neck: [0.3, 66.5],
  head: [0.5, 75.6],
  hip: [0, 41],
  shoulderL: [-7.4, 63.2],
  shoulderR: [7.4, 63.2],
  elbowL: [-10.8, 52.5],
  elbowR: [10.8, 52.5],
  handL: [-7.4, 43],
  handR: [7.4, 43],
  kneeL: [-3.7, 21.5],
  kneeR: [4.1, 21.2],
  footL: [-4.9, 1.6],
  footR: [5.6, 1.6],
  hem: 12.5,
  v: 0,
  ...o,
});
const ST = {
  stand: P({ elbowR: [11.8, 53.5], handR: [14.2, 45.5] }),
  cold: P({
    neck: [1, 65],
    head: [2.2, 73],
    shoulderL: [-6.6, 63.2],
    shoulderR: [8, 63],
    elbowL: [-9.9, 52],
    elbowR: [11, 51.8],
    handL: [-5.6, 44.4],
    handR: [7, 44.2],
    kneeL: [-3, 21.4],
    kneeR: [3.4, 21.4],
    footL: [-3.8, 1.6],
    footR: [4.4, 1.6],
  }),
  coffee: P({ elbowR: [12.4, 54.5], handR: [13.4, 60.5] }),
  sip: P({ head: [0.2, 76.2], elbowR: [13.4, 58.5], handR: [7.2, 69.5] }),
  umbrella: P({ neck: [0.6, 65.8], head: [1.2, 74.4], elbowR: [12.6, 55.2], handR: [9.8, 62.8], hem: 18 }),
  storm: P({
    neck: [-6.5, 61.5],
    head: [-10.4, 69],
    hip: [1.5, 38.5],
    shoulderL: [-12.5, 58],
    shoulderR: [-1, 60.5],
    elbowL: [-20, 54.5],
    elbowR: [-9.5, 51],
    handL: [-18.5, 62],
    handR: [-17, 58],
    kneeL: [-7.6, 21.5],
    kneeR: [7.5, 21],
    footL: [-12.5, 1.6],
    footR: [14, 1.6],
    hem: 18,
    v: -0.8,
  }),
  cheer: P({
    neck: [0, 67],
    head: [0, 76.8],
    shoulderL: [-7.8, 64.6],
    shoulderR: [7.8, 64.6],
    elbowL: [-14.8, 74.5],
    elbowR: [15, 75],
    handL: [-18.6, 87.5],
    handR: [19, 88.5],
    kneeL: [-5, 21.6],
    kneeR: [5.2, 21.6],
    footL: [-8, 1.6],
    footR: [8.2, 1.6],
  }),
  wonder: P({
    neck: [-0.4, 66.4],
    head: [-1.6, 75.4],
    elbowL: [-12.8, 53],
    elbowR: [12.8, 53],
    handL: [-15.8, 42.5],
    handR: [15.8, 42.5],
  }),
  sit: P({
    neck: [-8.6, 31],
    head: [-8.2, 40.6],
    hip: [0, 7],
    shoulderL: [-9.6, 28],
    shoulderR: [-5.6, 28.4],
    elbowL: [-16.6, 17.5],
    elbowR: [1.2, 20.5],
    handL: [-20, 3.2],
    handR: [9.4, 17.6],
    kneeL: [17, 8.4],
    kneeR: [14.4, 18.4],
    footL: [33, 2.6],
    footR: [24, 1.8],
    hem: 5,
    v: 1,
  }),
  edge: P({
    neck: [-4.6, 32],
    head: [-3.6, 41.6],
    hip: [-1, 7.5],
    shoulderL: [-6.4, 29],
    shoulderR: [-2.4, 29],
    elbowL: [-9.4, 19.6],
    elbowR: [3.6, 20.6],
    handL: [-1.4, 13.4],
    handR: [9.6, 22.6],
    kneeL: [14.4, 8.6],
    kneeR: [13.6, 10.4],
    footL: [16.4, -10],
    footR: [13.4, -8.4],
    hem: 4,
    v: 1,
  }),
};
ST.kite = P({ neck: [0.6, 66.3], head: [-0.4, 75.4], elbowR: [13.4, 60], handR: [14.6, 72.5] });
ST.lantern = P({ neck: [0.8, 65.6], head: [1.8, 74], elbowR: [12.8, 54.5], handR: [19.5, 52] });
ST.flag = P({ head: [0.4, 76.2], elbowR: [14.4, 60.5], handR: [23.4, 63] });
const walk = (ph, d) => {
  const s = Math.sin(ph),
    c = Math.cos(ph),
    b = Math.abs(c) * 1.3,
    foot = (q, cq) => [d * q * 12.5, 1.6 + Math.max(0, cq) * 5.2],
    knee = (q, cq) => [d * (q * 7 + 2.6 + Math.max(0, cq) * 2.6), 21.4 + Math.max(0, cq) * 2.4];
  return P({
    neck: [d * 2.4, 66.4 + b],
    head: [d * 3.6, 75.4 + b],
    hip: [0, 40.6 + b],
    shoulderL: [d * 1.2, 63 + b],
    shoulderR: [d * 1.6, 63 + b],
    elbowL: [d * (-s * 5.5 - 1.2), 52 + b],
    elbowR: [d * (s * 5.5 - 1.2), 52 + b],
    handL: [d * (-s * 10 + 2.2), 43 + b],
    handR: [d * (s * 10 + 2.2), 43 + b],
    kneeL: knee(s, c),
    kneeR: knee(-s, -c),
    footL: foot(s, c),
    footR: foot(-s, -c),
    hem: 11,
    v: d,
  });
};
/* ---- state ---- */
let p = null,
  name = '',
  X = null,
  ph = 0,
  walking = 0,
  w = {
    hat: 1,
    rain: 0,
    umbrella: 0,
    flip: 0,
    cup: 0,
    cane: 1,
    inHand: 0,
    bed: 0,
    tent: 0,
    kite: 0,
    lantern: 0,
    flag: 0,
    snow: 0,
  },
  neckTime = 0,
  thenTime = -9,
  smoke = [],
  rn = rng(7);
const DOWN = (a, b, q) => a + (b - a) * q,
  mixInto = (a, b, q) => {
    for (const k in a) a[k] = Array.isArray(a[k]) ? a[k].map((x, i) => DOWN(x, b[k][i], q)) : DOWN(a[k], b[k], q);
    return a;
  };
/* what he is doing right now. d: the day's result, t: time of day */
function choice(d, t, we, T, growing, special, christmas) {
  const night = t === 'night',
    o = {
      hat: 1,
      rain: 0,
      umbrella: 0,
      flip: 0,
      cup: 0,
      cane: 0,
      inHand: 0,
      bed: 0,
      tent: 0,
      kite: 0,
      lantern: 0,
      flag: 0,
      snow: 0,
    };
  if (we)
    return growing
      ? ['walk', { ...o, cane: 1 }]
      : night
        ? ['stand', { ...o, bed: 1 }]
        : t === 'morning'
          ? ['coffee', { ...o, cup: 1 }]
          : ['sit', o];
  if (special === 'record') return night || !hasFlag(settings.get().flag) ? ['wonder', o] : ['flag', { ...o, flag: 1 }];
  if (special === 'rainbow')
    return [
      'stand',
      { ...o, hat: 0, rain: 1, cane: 1 },
    ]; /* the raincoat is still on, but the umbrella is folded and used as a cane */
  if (special === 'christmas' && !night && d > -1.6) return ['cold', { ...o, snow: 1 }];
  if (special === 'fog' && !night) return ['lantern', { ...o, lantern: 1 }];
  if (night && d <= -1.6) return ['stand', { ...o, tent: 1 }];
  if (night && d < 3.2) return ['stand', { ...o, bed: 1 }];
  if (d >= 4.2) return ['cheer', { ...o, hat: 0, inHand: 1 }];
  if (night || d >= 3.2) return ['wonder', o];
  if (d >= 1.4) return ['sit', o];
  if (d > -0.3)
    return t === 'morning' ? [T % 14 > 11.6 ? 'sip' : 'coffee', { ...o, cup: 1 }] : ['stand', { ...o, cane: 1 }];
  if (d > -1.6) return ['cold', o];
  if (christmas) return [d > -3.9 ? 'cold' : 'storm', o]; /* in December it snows: Santa hat instead of rain gear */
  if (d > -3.9) return ['umbrella', { ...o, hat: 0, rain: 1, umbrella: 1 }];
  /* in the worst weather the wind now and then turns the umbrella inside out */
  return ['storm', { ...o, hat: 0, rain: 1, umbrella: 1, flip: d <= -7 && T % 46 > 39 ? 1 : 0 }];
}
/* ---- brushes ---- */
const css = (c, a = 1) => `rgba(${c.map((x) => Math.round(clamp(x) * 255)).join()},${a})`,
  hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255),
  bl = (a, b, q) => a.map((x, i) => x + (b[i] - x) * q);
/* a limb: two round ends, each with its own thickness */
function limb(a, b, ra, rb) {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    l = Math.hypot(x, y) || 1,
    v = Math.atan2(y, x),
    k = Math.acos(clamp((ra - rb) / l, -1, 1));
  f.beginPath();
  f.arc(a[0], a[1], ra, v + k, v - k + Math.PI * 2);
  f.arc(b[0], b[1], rb, v - k, v + k);
  f.closePath();
  f.fill();
}
const path = (q, close = 1) => {
  f.beginPath();
  f.moveTo(q[0][0], q[0][1]);
  for (const s of q.slice(1))
    s.length === 2 ? f.lineTo(...s) : s.length === 4 ? f.quadraticCurveTo(...s) : f.bezierCurveTo(...s);
  if (close) f.closePath();
};
const at = (x, y, v, fn) => {
  f.save();
  f.translate(x, y);
  f.rotate(v);
  fn();
  f.restore();
};
/* the toolbox for sequences and themes. on(ctx,fn) lets the tools draw on another canvas */
export function on(c, fn) {
  const g0 = f;
  f = c;
  try {
    fn();
  } finally {
    f = g0;
  }
}
/* ---- the figure ---- */
function drawBoot(q, b, re) {
  // boot with its toe in the direction of walking
  const s = re || 1;
  path([
    [q[0] - 2.6 * s, q[1] + 4.4],
    [q[0] + 2.4 * s, q[1] + 4.4],
    [q[0] + 3 * s, q[1] + 1.4, q[0] + 5.4 * s, q[1] + 0.6],
    [q[0] + 6.4 * s, q[1] - 1.6, q[0] + 5 * s, q[1] - 1.7],
    [q[0] - 3 * s, q[1] - 1.7],
  ]);
  f.fill();
}
/* outfit: a theme's own look, e.g. a spacesuit. head, back and body can be drawn by the theme itself */
let outfit = null;
function body(q, K, T, wind) {
  if (outfit?.body) return outfit.body({ c: f, K, T, wind, q, V });
  if (outfit?.back) outfit.back({ c: f, K, T, wind, q, V });
  const s = q.v < -0.3 ? -1 : 1,
    side = Math.abs(q.v),
    L = K.rain > 0.5;
  // legs
  f.fillStyle = css(K.trousers);
  const hv = [q.hip[0] - 3.4 * (1 - side), q.hip[1] - 1],
    hh = [q.hip[0] + 3.4 * (1 - side), q.hip[1] - 1];
  limb(hv, q.kneeL, 4.5, 3.4);
  limb(q.kneeL, [q.footL[0], q.footL[1] + 3], 3.3, 2.6);
  limb(hh, q.kneeR, 4.5, 3.4);
  limb(q.kneeR, [q.footR[0], q.footR[1] + 3], 3.3, 2.6);
  f.fillStyle = css(L ? bl(K.boots, [0.1, 0.12, 0.1], 0.3) : K.boots);
  drawBoot(q.footL, 0, side > 0.3 ? s : -0.75);
  drawBoot(q.footR, 0, side > 0.3 ? s : 0.75);
  const jk = L ? K.yellow : K.jacket,
    mk = bl(jk, [0, 0, 0], 0.24);
  // the far arm is only seen from the side
  if (side > 0.3) {
    f.fillStyle = css(mk);
    limb(q.shoulderR, q.elbowR, 3.5, 2.9);
    limb(q.elbowR, q.handR, 2.9, 2.1);
  }
  // the skirt of the coat, which the wind catches
  const bw = mix(8.2, 6.4, side),
    hy = q.hip[1] - q.hem,
    bv = wind * (1.6 + 1.1 * Math.sin(T * 3.1)) + Math.sin(T * 1.1) * 0.25,
    sitting = q.hip[1] < 20;
  /* the skirt follows the back when he bends deeply */
  const hl = Math.atan2(q.neck[0] - q.hip[0], q.neck[1] - q.hip[1]),
    dr = -Math.sign(hl) * Math.max(0, Math.abs(hl) - 0.35) * 0.8;
  f.save();
  f.translate(q.hip[0], q.hip[1]);
  f.rotate(dr);
  f.translate(-q.hip[0], -q.hip[1]);
  f.fillStyle = css(jk);
  if (!sitting) {
    path([
      [q.hip[0] - bw + 0.4, q.hip[1] + 9],
      [q.hip[0] + bw - 0.4, q.hip[1] + 9],
      [q.hip[0] + bw + 0.4, q.hip[1] - 2, q.hip[0] + bw + 1.6 + bv * 1.7, hy + Math.sin(T * 3.7) * wind * 0.8],
      [q.hip[0] + bv * 0.8, hy - 1.5, q.hip[0] - bw - 1.4 + bv, hy + 0.3],
      [q.hip[0] - bw - 0.6, q.hip[1] - 2, q.hip[0] - bw + 0.4, q.hip[1] + 9],
    ]);
    f.fill();
    // the vent in the middle of the back
    if (side < 0.5) {
      f.strokeStyle = css(mk, 0.9);
      f.lineWidth = 0.9;
      f.beginPath();
      f.moveTo(q.hip[0] + 0.2, q.hip[1] + 1);
      f.quadraticCurveTo(q.hip[0] + bv * 0.4, q.hip[1] - 6, q.hip[0] + bv * 0.8, hy);
      f.stroke();
    }
  }
  f.restore();
  f.fillStyle = css(jk);
  if (sitting) limb([q.hip[0] - 1, q.hip[1] + 1], [q.hip[0] + (q.v < -0.3 ? -7 : 7), q.hip[1] + 3], 6.6, 5);
  // upper body
  const br = [q.neck[0] + (q.hip[0] - q.neck[0]) * 0.22, q.neck[1] + (q.hip[1] - q.neck[1]) * 0.22];
  limb(br, [q.hip[0], q.hip[1] + 3], mix(7.6, 6.6, side), mix(7.4, 6.3, side));
  limb(q.shoulderL, q.shoulderR, 3.7, 3.7);
  limb([q.neck[0], q.neck[1] - 1], br, 3.4, 6.4);
  // arms
  const arm = (a, b, c, m) => {
    f.fillStyle = css(m ? mk : bl(jk, [0, 0, 0], 0.08));
    limb(a, b, 3.6, 3);
    limb(b, c, 3, 2.3);
    f.fillStyle = css(K.skin);
    limb(c, [c[0] + (c[0] - b[0]) * 0.14, c[1] + (c[1] - b[1]) * 0.14], 1.9, 1.7);
  };
  arm(q.shoulderL, q.elbowL, q.handL, 0);
  if (side <= 0.3) arm(q.shoulderR, q.elbowR, q.handR, 0);
  // neck and head
  const vh = Math.atan2(q.head[0] - q.neck[0], q.head[1] - q.neck[1]);
  f.fillStyle = css(K.skin);
  limb(q.neck, q.head, 2.8, 2.8);
  at(q.head[0], q.head[1], -vh * 0.7, () => {
    f.fillStyle = css(side > 0.3 ? K.skin : K.hair);
    f.beginPath();
    f.ellipse(0, 0, 5.3, 6.1, 0, 0, 7);
    f.fill();
    if (side > 0.3) {
      f.beginPath();
      f.arc(5.2 * s, -0.4, 1.15, 0, 7);
      f.fill();
      f.fillStyle = css(K.hair);
      f.beginPath();
      f.ellipse(-1.5 * s, 0.8, 4.6, 5.6, 0, 0, 7);
      f.fill();
    } else {
      f.fillStyle = css(K.skin);
      for (const e of [-5.2, 5.2]) {
        f.beginPath();
        f.ellipse(e, -0.6, 1.1, 1.7, 0, 0, 7);
        f.fill();
      }
    }
  });
  // scarf: a couple of loops and an end that flutters
  if (w.rain < 0.5 && !outfit?.withoutScarf) {
    f.fillStyle = css(K.red);
    limb([q.neck[0] - 3.4, q.neck[1] + 1.6], [q.neck[0] + 3.4, q.neck[1] + 1.8], 2.5, 2.5);
    const n = 9,
      A = [];
    let x = q.neck[0] + 1.5,
      y = q.neck[1] + 1,
      vv = mix(-1.45, -0.12, clamp(wind * 1.05));
    for (let i = 0; i < n; i++) {
      A.push([x, y]);
      const b = vv + Math.sin(T * (3.2 + wind * 4) - i * 0.85) * (0.1 + 0.3 * clamp(wind * 1.3)) * (i / n + 0.25);
      x += Math.cos(b) * 2.5;
      y += Math.sin(b) * 2.5;
    }
    f.strokeStyle = css(K.red);
    f.lineCap = 'round';
    f.lineJoin = 'round';
    f.lineWidth = 3.5;
    f.beginPath();
    A.forEach((a, i) => (i ? f.lineTo(...a) : f.moveTo(...a)));
    f.stroke();
  }
  headwear(q.head[0], q.head[1], -vh * 0.7, K, s, side, T, wind);
}
function headwear(x, y, v, K, s, side, T, wind) {
  if (outfit?.head) return outfit.head({ c: f, K, T, wind, x, y, v, s, side, V });
  if (w.rain > 0.02) {
    f.globalAlpha = clamp(w.rain);
    at(x, y, v, () => {
      f.fillStyle = css(K.yellow);
      path([
        [-6.6, -5.4],
        [-8, 2, -5.4, 6.6],
        [-2, 9.6, 1.4, 8.2],
        [7.4, 6.4, 6.9, 0],
        [6.8, -3.4, 6.2, -5.8],
      ]);
      f.fill();
      if (side > 0.3) {
        f.fillStyle = css(bl(K.skin, [0, 0, 0], 0.35));
        f.beginPath();
        f.ellipse(3.9 * s, -0.2, 2.6, 4.2, 0, 0, 7);
        f.fill();
      }
    });
    f.globalAlpha = 1;
  }
  if (w.hat > 0.02 && !K.santa) {
    f.globalAlpha = clamp(w.hat);
    at(x, y + 2.9, v, () => hat(K));
    f.globalAlpha = 1;
  }
  if (K.santa && w.rain < 0.5) at(x, y + 1.8, v, () => santa(K, T, wind));
}
function hat(K) {
  f.fillStyle = css(K.hat);
  f.beginPath();
  f.ellipse(0, 0, 9.8, 2.3, 0, 0, 7);
  f.fill();
  path([
    [-5.7, 0.4],
    [-5.6, 6.2, -3.6, 7.5],
    [0, 6.3, 3.6, 7.5],
    [5.6, 6.2, 5.7, 0.4],
  ]);
  f.fill();
  f.fillStyle = css(bl(K.hat, K.red, 0.45));
  f.fillRect(-5.7, 0.7, 11.4, 1.6);
}
function santa(K, T, wind) {
  f.fillStyle = css(K.red);
  const s = Math.sin(T * 1.7) * 0.6 + wind * 3;
  path([
    [-6, 0],
    [-5.6, 8, 0.6, 10.6],
    [7 + s, 11, 10.6 + s, 4.6],
    [8 + s, 6.6, 6, 5],
    [6.4, 2.4, 6, 0],
  ]);
  f.fill();
  f.fillStyle = css(K.white);
  limb([-5.6, 0.4], [5.6, 0.4], 2, 2);
  f.beginPath();
  f.arc(10.8 + s, 3.8, 2.3, 0, 7);
  f.fill();
}
/* ---- things in the hand ---- */
function umbrella(q, K, T, wind) {
  const h = q.handR,
    pose = q.v < -0.3,
    sway = Math.sin(T * 1.9) * 0.03 + Math.sin(T * 5.3) * 0.035 * wind,
    v = mix(0.06, 0.66, smooth(0.3, 0.8, -q.v)) + sway;
  at(h[0], h[1], v, () => {
    f.strokeStyle = css(K.pole);
    f.lineWidth = 1.3;
    f.lineCap = 'round';
    f.beginPath();
    f.moveTo(0, -7);
    f.lineTo(0, 31);
    f.stroke();
    f.beginPath();
    f.arc(-2, -7, 2, Math.PI, 0);
    f.stroke();
    const V = smooth(0, 1, w.flip),
      y = 30,
      rr = 27,
      hj = mix(13.5, -9, V),
      kn = mix(0, 17, V);
    f.globalAlpha = clamp(w.umbrella);
    // the canopy: six panels with a curved lower edge. The light shines faintly through out towards the edge
    const gr = f.createLinearGradient(-rr, 0, rr, 0);
    gr.addColorStop(0, css(bl(K.umbrella, K.light, 0.3)));
    gr.addColorStop(0.45, css(K.umbrella));
    gr.addColorStop(1, css(bl(K.umbrella, [0, 0, 0], 0.25)));
    f.fillStyle = gr;
    f.beginPath();
    f.moveTo(-rr, y - 6 + kn);
    f.bezierCurveTo(-rr * 0.86, y + hj * 0.72, -rr * 0.42, y + hj, 0, y + hj * 0.99);
    f.bezierCurveTo(rr * 0.42, y + hj, rr * 0.86, y + hj * 0.72, rr, y - 6 + kn);
    for (let i = 0; i < 6; i++) {
      const a = rr - ((i + 1) * rr) / 3,
        m = a + rr / 6,
        b = mix(-6 + Math.sin(((a / rr) * Math.PI) / 2 + Math.PI / 2) * 2.2, -4, V) + kn * Math.abs(a / rr) ** 2;
      f.quadraticCurveTo(m, y + b + 2.6, a, y + b);
    }
    f.closePath();
    f.fill();
    f.strokeStyle = css(bl(K.umbrella, [0, 0, 0], 0.45), 0.55);
    f.lineWidth = 0.6;
    for (const a of [-0.62, -0.22, 0.22, 0.62]) {
      f.beginPath();
      f.moveTo(0, y + hj * 0.99);
      f.quadraticCurveTo(a * rr * 0.8, y + hj * 0.8, a * rr * 1.04, y - 5 + kn * a * a);
      f.stroke();
    }
    f.fillStyle = css(K.pole);
    f.fillRect(-0.6, y + hj * 0.95, 1.2, 3.4);
    f.globalAlpha = 1;
  });
}
function cup(q, K, T) {
  const h = q.handR;
  f.globalAlpha = clamp(w.cup);
  f.fillStyle = css(K.white);
  f.fillRect(h[0] - 1.2, h[1] - 1.4, 5, 5.2);
  f.lineWidth = 1;
  f.strokeStyle = css(K.white);
  f.beginPath();
  f.arc(h[0] + 4.2, h[1] + 1.2, 1.4, -1.5, 1.5);
  f.stroke();
  f.globalAlpha = 1;
}
function steam(c, x, y, T, a, K, n = 3) {
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const u = (T * 0.22 + i / n) % 1;
    c.strokeStyle = css(K.steam, a * Math.sin(u * Math.PI) * 0.55);
    c.lineWidth = 1 + u * 2.4;
    c.beginPath();
    for (let k = 0; k <= 5; k++) {
      const yy = u * 24 + k * 2.1,
        xx = Math.sin(yy * 0.17 + i * 2.1 + T * 0.6) * (1 + yy * 0.07) + yy * 0.16 * K.wind;
      k ? c.lineTo(x + xx, y + yy) : c.moveTo(x + xx, y + yy);
    }
    c.stroke();
  }
}
/* Any other flag than the Danish one: js/flags.js gives the colours, painted in the same thin waving strips and dimmed like everything white in the picture */
function cloth(F, K, T, wind, x, top) {
  const L = 56,
    H = L * F.ratio,
    n = 56;
  for (let i = 0; i < n; i++) {
    const y = top - H - 1 + Math.sin(T * 3.3 - i * 0.13) * (i / n) * (3.2 + 2 * wind) - (i / n) ** 2 * 3.5,
      l = 0.86 + 0.2 * Math.cos(T * 3.3 - i * 0.13);
    for (const [a, b, c] of F.bands((i + 0.5) / n)) {
      f.fillStyle = css([1, 3, 5].map((k, j) => (parseInt(c.slice(k, k + 2), 16) / 255) * K.white[j] * l));
      f.fillRect(x + 1 + (i * L) / n, y + H * (1 - b), L / n + 0.35, H * (b - a) + 0.2);
    }
  }
}
/* Dannebrog on a pole beside him. The cloth is cut into narrow strips that wave */
function flag(K, T, wind) {
  const a = clamp(w.flag),
    x = 24,
    top = mix(20, 137, smooth(0, 1, a));
  f.globalAlpha = Math.min(1, a * 2);
  f.strokeStyle = css(K.white);
  f.lineWidth = 2;
  f.lineCap = 'round';
  f.beginPath();
  f.moveTo(x, -1);
  f.lineTo(x, 137);
  f.stroke();
  f.fillStyle = css(K.gold);
  f.beginPath();
  f.arc(x, 139, 2.4, 0, 7);
  f.fill();
  const F = FLAGS[settings.get().flag];
  if (F) {
    cloth(F, K, T, wind, x, top);
    f.globalAlpha = 1;
    return;
  }
  const L = 56,
    H2 = (L * 28) / 37,
    n = 56,
    y0 = top - H2 - 1,
    b = (i) => Math.sin(T * 3.3 - i * 0.13) * (i / n) * (3.2 + 2 * wind) - (i / n) ** 2 * 3.5;
  for (let i = 0; i < n; i++) {
    const y = y0 + b(i),
      l = 0.86 + 0.2 * Math.cos(T * 3.3 - i * 0.13),
      k = (i / n) * 37,
      c = k >= 12 && k < 16 ? K.white : K.cloth;
    f.fillStyle = css(c.map((q) => q * l));
    f.fillRect(x + 1 + (i * L) / n, y, L / n + 0.35, H2);
    if (!(k >= 12 && k < 16)) {
      f.fillStyle = css(K.white.map((q) => q * l));
      f.fillRect(x + 1 + (i * L) / n, y + (H2 * 12) / 28, L / n + 0.35, (H2 * 4) / 28);
    }
  }
  f.globalAlpha = 1;
}
/* the kite on earnings days: it stands high, with a string to his hand and a tail with bows */
function kite(q, K, T, sd) {
  const a = clamp(w.kite),
    X = sd * (96 + Math.sin(T * 0.7) * 9),
    Y = mix(70, 166, smooth(0, 1, a)) + Math.sin(T * 1.1) * 6,
    h = q.handR;
  f.globalAlpha = Math.min(1, a * 2);
  f.strokeStyle = css(K.white, 0.75);
  f.lineWidth = 0.7;
  f.beginPath();
  f.moveTo(h[0] * sd, h[1] + 1);
  f.quadraticCurveTo(X * 0.62, Y * 0.6 + 16, X, Y);
  f.stroke();
  f.strokeStyle = css(K.cloth);
  f.lineWidth = 1.3;
  f.beginPath();
  const H2 = [];
  for (let i = 0; i <= 16; i++) {
    const xx = X - sd * (i * 1.1) + Math.sin(T * 2.6 - i * 0.55) * i * 0.42,
      yy = Y - 17 - i * 2.7;
    H2.push([xx, yy]);
    i ? f.lineTo(xx, yy) : f.moveTo(xx, yy);
  }
  f.stroke();
  f.fillStyle = css(K.yellow);
  for (const i of [5, 10, 15]) {
    const [u, v] = H2[i];
    path([
      [u - 4, v + 2],
      [u, v],
      [u - 4, v - 2],
    ]);
    f.fill();
    path([
      [u + 4, v + 2],
      [u, v],
      [u + 4, v - 2],
    ]);
    f.fill();
  }
  at(X, Y, -sd * 0.38 + Math.sin(T * 1.4) * 0.12, () => {
    f.fillStyle = css(K.cloth);
    path([
      [0, 17],
      [12, 3],
      [0, -18],
    ]);
    f.fill();
    f.fillStyle = css(bl(K.cloth, [1, 1, 1], 0.22));
    path([
      [0, 17],
      [-12, 3],
      [0, -18],
    ]);
    f.fill();
    f.strokeStyle = css(K.white, 0.8);
    f.lineWidth = 0.7;
    f.beginPath();
    f.moveTo(0, 17);
    f.lineTo(0, -18);
    f.moveTo(-12, 3);
    f.lineTo(12, 3);
    f.stroke();
  });
  f.globalAlpha = 1;
}
/* the snowman */
function snowman(K) {
  f.globalAlpha = clamp(w.snow);
  const x = 44;
  for (const [y, r] of [
    [11, 13.5],
    [30, 10],
    [45, 7.4],
  ]) {
    const q = f.createRadialGradient(x - r * 0.2, y + r * 0.5, r * 0.2, x, y, r);
    q.addColorStop(0, css(K.snow));
    q.addColorStop(1, css(bl(K.snow, K.jacket, 0.34)));
    f.fillStyle = q;
    f.beginPath();
    f.ellipse(x, y, r, r * 0.95, 0, 0, 7);
    f.fill();
  }
  f.strokeStyle = css(K.trousers);
  f.lineWidth = 1.1;
  f.lineCap = 'round';
  f.beginPath();
  f.moveTo(x - 9, 31);
  f.lineTo(x - 20, 38);
  f.moveTo(x - 16, 35.4);
  f.lineTo(x - 17.5, 40);
  f.moveTo(x + 9, 31);
  f.lineTo(x + 20, 41);
  f.stroke();
  f.fillStyle = css(K.trousers);
  for (const [a, b] of [
    [-2.6, 47],
    [1.6, 47],
    [0, 34],
    [0, 29.5],
    [0, 25],
  ]) {
    f.beginPath();
    f.arc(x + a, b, 0.95, 0, 7);
    f.fill();
  }
  f.fillStyle = css(bl(K.yellow, K.red, 0.5));
  path([
    [x - 0.6, 45.8],
    [x - 7.4, 44],
    [x - 0.6, 43.9],
  ]);
  f.fill();
  f.fillStyle = css(K.red);
  limb([x - 5.4, 38.2], [x + 5.4, 38.2], 1.9, 1.9);
  limb([x + 3, 38], [x + 4.6, 30], 1.6, 1.9);
  f.fillStyle = css(K.hat);
  f.fillRect(x - 7.6, 50.6, 15.2, 1.5);
  f.fillRect(x - 4.7, 51.6, 9.4, 8);
  f.globalAlpha = 1;
}
/* the lantern in fog */
function lantern(q, K, T) {
  const h = q.handR,
    sv = Math.sin(T * 1.3) * 0.1;
  f.globalAlpha = clamp(w.lantern);
  at(h[0], h[1], sv, () => {
    f.strokeStyle = css(K.pole);
    f.lineWidth = 1;
    f.beginPath();
    f.arc(0, -4, 3.4, 0, Math.PI);
    f.stroke();
    f.fillStyle = css(K.pole);
    f.fillRect(-3.8, -6, 7.6, 1.8);
    f.fillRect(-3.8, -16.4, 7.6, 1.8);
    f.fillStyle = '#ffd98a';
    f.fillRect(-2.9, -14.8, 5.8, 8.8);
    f.strokeStyle = css(K.pole);
    f.lineWidth = 0.8;
    f.beginPath();
    f.moveTo(0, -6);
    f.lineTo(0, -15);
    f.stroke();
  });
  f.globalAlpha = 1;
}
/* ---- the night: the sleeping bag by the fire, and the tent in rain ---- */
function bed(K, T) {
  const a = Math.sin(T * 1.15) * 0.75,
    hu = [0.42, 0.36, 0.3];
  f.fillStyle = css(bl(K.jacket, [0, 0, 0], 0.2));
  path([
    [-34, 0],
    [-35, 2.4, -32, 2.8],
    [33, 2.8],
    [35, 0],
  ]);
  f.fill(); // sleeping mat
  f.fillStyle = css(K.backpack);
  path([
    [25, 1],
    [23, 13, 28, 16],
    [37, 17, 39, 9],
    [40, 2, 38, 0],
  ]);
  f.fill(); // the rucksack is a pillow
  f.fillStyle = css(K.pose);
  path([
    [-33, 1.5],
    [-37, 7, -32, 10.5],
    [-26, 13.5, -20, 10.8],
    [-10, 8.6 + a * 0.4, -2, 11.2 + a],
    [8, 15.4 + a, 16, 12 + a * 0.6],
    [22, 10, 23, 5],
    [23, 1.6, 20, 1.2],
  ]);
  f.fill();
  f.strokeStyle = css(bl(K.pose, [0, 0, 0], 0.4), 0.6);
  f.lineWidth = 0.7;
  for (const x of [-24, -13, -2, 9]) {
    f.beginPath();
    f.moveTo(x, 2);
    f.quadraticCurveTo(x + 2.4, 6, x + 0.6, 10 + (x > -8 ? a + 1 : 0));
    f.stroke();
  }
  f.fillStyle = css(K.skin);
  f.beginPath();
  f.ellipse(24.6, 11.4 + a * 0.15, 5.6, 5, 0.2, 0, 7);
  f.fill(); // the head, with the hat over the eyes
  if (K.santa) at(27, 13.4 + a * 0.15, -0.9, () => santa(K, T, 0));
  else at(24.4, 15 + a * 0.15, -0.22, () => hat(K));
}
function fire(c, T, K, a, y) {
  if (a < 0.02) return;
  const x = -FIRE,
    fl = 0.82 + 0.1 * Math.sin(T * 9.1) + 0.08 * Math.sin(T * 14.7 + 1.3);
  c.save();
  c.translate(0, y);
  c.globalAlpha = a;
  const q = c.createRadialGradient(x, 7, 0, x, 7, 62);
  q.addColorStop(0, `rgba(255,150,60,${0.42 * fl})`);
  q.addColorStop(0.35, `rgba(255,110,40,${0.14 * fl})`);
  q.addColorStop(1, 'rgba(255,90,30,0)');
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = q;
  c.fillRect(x - 64, 7, 128, 67);
  /* on the ground the glow lies flat, so it has faded out before the picture ends */
  c.save();
  c.translate(0, 7);
  c.scale(1, 0.5);
  c.translate(0, -7);
  c.fillRect(x - 64, 7 - 64, 128, 64);
  c.restore();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#1c0f0a';
  for (const [u, v] of [
    [-7, 0.32],
    [6, -0.36],
  ]) {
    c.save();
    c.translate(x + u * 0.3, 2);
    c.rotate(v);
    c.fillRect(-9, -1.3, 18, 2.7);
    c.restore();
  }
  for (const [u, s, o, col] of [
    [-2.6, 0.72, 1.1, '#ff7a1e'],
    [2.8, 0.62, 2.6, '#ff8a24'],
    [0, 1, 0, '#ffb347'],
    [0.2, 0.52, 0.7, '#ffe9a8'],
  ]) {
    const hgt = 13 * s * (fl + 0.16 * Math.sin(T * 11 + o * 5)),
      sx = Math.sin(T * 6 + o * 3) * 1.5;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x + u - 3.6 * s, 2);
    c.bezierCurveTo(x + u - 4.6 * s, hgt * 0.5, x + u - 0.8 + sx * 0.4, hgt * 0.6, x + u + sx, hgt + 2);
    c.bezierCurveTo(x + u + 1 + sx * 0.4, hgt * 0.6, x + u + 4.6 * s, hgt * 0.5, x + u + 3.6 * s, 2);
    c.closePath();
    c.fill();
  }
  for (let i = 0; i < 5; i++) {
    const u = (T * 0.33 + i * 0.2) % 1;
    c.fillStyle = `rgba(255,180,90,${(1 - u) * 0.9})`;
    c.fillRect(x + Math.sin(i * 7 + T * 1.4) * (2 + u * 7) + u * 4, 8 + u * 34, 1.1, 1.1);
  }
  steam(c, x + 1, 16, T * 0.7, 0.5, K, 2);
  c.restore();
}
function tent(K, T, wind) {
  const s = Math.sin(T * 2.1) * wind * 0.7,
    gl = 0.93 + 0.05 * Math.sin(T * 2.3) + 0.03 * Math.sin(T * 7.1),
    L = bl([1, 0.68, 0.3], [1, 0.55, 0.2], 0.2).map((x) => x * gl);
  f.strokeStyle = css(K.pole, 0.8);
  f.lineWidth = 0.7;
  for (const [a, b] of [
    [-30, -50],
    [31, 52],
  ]) {
    f.beginPath();
    f.moveTo(a * 0.98, 14);
    f.lineTo(b, 0);
    f.stroke();
  }
  path([
    [-41, 0],
    [-26, 18, -3, 47],
    [1, 48.5, 4, 47],
    [24 + s, 18, 42, 0],
  ]);
  const q = f.createRadialGradient(-2, 12, 2, -2, 14, 44);
  q.addColorStop(0, css(bl(L, [1, 1, 0.8], 0.4)));
  q.addColorStop(0.45, css(bl(L, K.tent, 0.35)));
  q.addColorStop(1, css(bl(K.tent, [0, 0, 0], 0.25)));
  f.fillStyle = q;
  f.fill();
  f.fillStyle = css(bl(K.tent, [0, 0, 0], 0.45), 0.85);
  path([
    [4, 47],
    [24 + s, 18, 42, 0],
    [22, 0],
    [15 + s * 0.6, 20, 4, 47],
  ]);
  f.fill(); // the side that faces away
  f.fillStyle = css([0.17, 0.09, 0.06], 0.86);
  f.beginPath();
  f.ellipse(-8, 15.5 + Math.sin(T * 1.1) * 0.4, 4.6, 5.2, 0, 0, 7);
  f.fill();
  path([
    [-17, 0],
    [-17, 10, -9, 11],
    [1, 11, 2, 3],
    [9, 4, 11, 0],
  ]);
  f.fill(); // the shadow of him in there
  f.strokeStyle = css(bl(K.tent, [0, 0, 0], 0.5), 0.8);
  f.lineWidth = 0.8;
  f.beginPath();
  f.moveTo(0, 47);
  f.quadraticCurveTo(1.5, 20, 0, 0);
  f.stroke();
}
/* colours: his own and those of the things, seen in the light of the day. K.far('#hex',m) gives any other colour the same light; m is how much it merges with the land */
export function palette(s, rain = 0) {
  const mid = bl(s.hor, s.top, 0.45),
    A = mid.map((x) => 0.13 + x * 0.8),
    far = (h, m = 0.2) =>
      bl(
        hx(h).map((x, i) => x * A[i]),
        s.land,
        m,
      ),
    K = {
      far,
      jacket: far('#4a4652'),
      trousers: far('#2f2f3a'),
      boots: far('#201d22'),
      hat: far('#3a333a'),
      skin: far('#d3a184', 0.12),
      hair: far('#3a2a24'),
      red: far('#e2452c', 0.05),
      yellow: bl(
        hx('#ffc21f').map((x, i) => x * Math.pow(A[i], 0.62)),
        s.land,
        0.04,
      ),
      umbrella: far('#7d2f33', 0.12),
      pole: far('#26222a'),
      white: far('#f4efe6', 0.05),
      backpack: far('#6b5a40'),
      pose: far('#5a6e8f'),
      gold: far('#e8b64a', 0.05),
      snow: hx('#eef3f8').map((x, i) => x * Math.pow(A[i], 0.55)),
      cloth: bl(
        hx('#d8232f').map((x, i) => x * Math.pow(A[i], 0.7)),
        s.land,
        0.03,
      ),
      tent: far('#c9743a', 0.06),
      light: s.glow,
      steam: bl(s.hor, [1, 1, 1], 0.4),
      wind: s.wind,
      rain,
      santa: s.santa,
    };
  {
    const v = (s.summer || 0) * 0.9;
    if (v > 0.05) {
      K.jacket = bl(K.jacket, far('#8c8470'), v);
      K.trousers = bl(K.trousers, far('#4c4a4a'), v);
      K.hat = bl(K.hat, far('#a08a5e'), v);
    }
  } /* in summer it is linen and a straw hat */
  K.land = s.land;
  K.hor = s.hor;
  K.top = s.top;
  K.glow = s.glow;
  K.wet = s.wet || 0;
  K.distant = (h, q = 0.5) =>
    bl(far(h, 0), bl(s.hor, s.glow, 0.25), q); /* distant: a thing far out in the haze, q 0-1 */
  return K;
}
/* the light from behind draws up the edge: that part of the figure which is not covered by an offset copy. Draws F and the rim light on g */
export function edgeLight(g, F, R, r, W2, H2, glow, S, dir = 0) {
  const edge = (dx, dy, a) => {
    r.setTransform(1, 0, 0, 1, 0, 0);
    r.globalCompositeOperation = 'source-over';
    r.clearRect(0, 0, W2, H2);
    r.drawImage(F, 0, 0);
    r.globalCompositeOperation = 'destination-out';
    r.drawImage(F, dx * SS, dy * SS);
    r.globalCompositeOperation = 'source-in';
    r.fillStyle = css(bl(glow, [1, 1, 1], 0.15), a);
    r.fillRect(0, 0, W2, H2);
    g.drawImage(R, 0, 0);
  };
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, W2, H2);
  g.drawImage(F, 0, 0);
  if (S < 0.02) return;
  const leftW = 1 - 0.5 * dir,
    rightW = 1 + 0.5 * dir;
  g.globalCompositeOperation = 'lighter';
  edge(-0.8, 0.4, 0.38 * S * rightW);
  edge(0.8, 0.4, 0.38 * S * leftW);
  edge(0, 1.1, 0.34 * S);
  g.globalCompositeOperation = 'source-over';
}
/* ---- draw ---- */
/* s: x,y (the screen's pixels), d, t, we, T, dt, wind, land, hor, top, glow, light (strength of the rim light), fade, atOnce, santa, growing */
export function draw(s) {
  if (!cv) return;
  if (!s.atOnce && s.fast && (trip ^= 1)) {
    saved += s.dt;
    return shift(s);
  }
  s = { ...s, dt: s.dt + saved };
  saved = 0;
  const T = s.T;
  // he walks over to right now on his own
  const A = s.act;
  if (X === null || s.atOnce) X = s.x;
  if (A) {
    X = A.abs ? A.abs[0] : s.x + A.x;
  }
  /* right of now there is no path: over there the land is only imagined, and at a loss it is a lake. When the day begins again he disappears there and is at his new place once the land has settled */
  if (s.atOnce || A || s.we) away = false;
  else if (X - s.now > 60) away = true;
  seen = s.atOnce ? 1 : clamp(seen + (away ? -s.dt : s.dt) * 3);
  if (away && seen === 0) {
    X = s.x;
    away = !s.settled;
  }
  const af = away ? 0 : s.x - X,
    asleep = (w.bed > 0.5 || w.tent > 0.5) && Math.abs(af) < 140;
  let goal = 0;
  if (A) {
    goal = A.walk ?? 0;
    ph = X * 0.115;
  } else if (Math.abs(af) > (walking > 0.05 ? 1 : 7) && !asleep) {
    goal = 1;
    const v = Math.min(260, 54 + Math.abs(af) * 0.55) * Math.sign(af);
    X = Math.abs(v * s.dt) > Math.abs(af) ? s.x : X + v * s.dt * smooth(0, 1, walking + 0.25);
    ph += Math.abs(v) * s.dt * 0.115;
  } else if (asleep && !A) X += af * Math.min(1, s.dt * 0.8);
  if (s.growing) {
    goal = 1;
    ph += s.dt * 7.6;
  }
  walking += clamp(goal - walking, -s.dt * 4, s.dt * 4);
  const ZERO = {
    hat: 1,
    rain: 0,
    umbrella: 0,
    flip: 0,
    cup: 0,
    cane: 0,
    inHand: 0,
    bed: 0,
    tent: 0,
    kite: 0,
    lantern: 0,
    flag: 0,
    snow: 0,
  };
  let [n, o] = choice(s.d, s.t, s.we, T, s.growing, s.special, s.santa || s.snow);
  if (s.choose && !s.we) {
    const z = s.choose(s.d, s.t, T);
    if (z) {
      n = z[0];
      o = { ...o, ...ZERO, ...z[1] };
    }
  }
  if (A) o = { ...ZERO, ...(A.pose ? { hat: 1 } : o), ...A.w };
  if (goal && !s.growing && !A) {
    o = { ...o, bed: 0, tent: 0, flag: 0, kite: 0, snow: 0 };
    if (s.d <= -1.6 && !s.santa) o = { ...o, hat: 0, rain: 1 };
  }
  const to = A?.pose ? pose(A.pose) : typeof n === 'object' ? pose(n) : n === 'walk' ? ST.stand : ST[n],
    k = s.atOnce ? 1 : 1 - Math.exp(-s.dt * (A?.k ?? 3.4));
  if (!p || s.atOnce) p = structuredClone(to);
  else mixInto(p, to, k);
  for (const i in o) w[i] += (o[i] - w[i]) * (s.atOnce ? 1 : 1 - Math.exp(-s.dt * (i === 'flip' ? 9 : 4)));
  if (s.atOnce) walking = s.growing ? 1 : A ? goal : 0;
  let q = structuredClone(p);
  if (walking > 0.01)
    mixInto(q, walk(A ? ph * (A.dir || 1) : ph, s.growing || A ? 1 : Math.sign(af) || 1), smooth(0, 1, walking));
  // breathing, shifting of weight and jumps for joy
  const aa = Math.sin(T * 1.6) * 0.35,
    vg = Math.sin(T * 0.31) * 0.8 * (1 - walking) * (1 - Math.abs(q.v));
  for (const i of ['neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR']) q[i][1] += aa;
  for (const i of ['neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR', 'hip'])
    q[i][0] += vg * (i === 'hip' ? 0.7 : 1);
  q.head[0] += Math.sin(T * 0.23 + 1) * 0.5;
  let hop = 0;
  if (n === 'cheer' && walking < 0.5 && !A) {
    const u = T % 3.4;
    hop = u < 1.3 ? Math.abs(Math.sin((u / 1.3) * Math.PI * 2)) * 7.5 : 0;
    const v = Math.sin(T * 5.2) * 2.4;
    q.handL[0] += v;
    q.handR[0] += v;
    q.elbowL[0] += v * 0.4;
    q.elbowR[0] += v * 0.4;
  }
  const K = palette(s, w.rain);
  outfit = s.outfit || null;
  if (outfit?.colours) Object.assign(K, outfit.colours(K, s));
  const glowLevel = s.glowLevel ?? s.light,
    rimDamp = mix(0.22, 1, smooth(0.05, 0.55, glowLevel)),
    S = clamp(s.light * 0.75, 0.05, 1) * rimDamp,
    sunDir = s.sunX === undefined ? 0 : clamp((s.sunX - X) / 420, -1, 1),
    leftW = 1 - 0.5 * sunDir,
    rightW = 1 + 0.5 * sunDir,
    sd = X > 1500 ? -1 : 1;
  for (const c of [f, r]) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W * SS, H * SS);
  }
  f.setTransform(SS, 0, 0, -SS, OX * SS, OY * SS);
  const op = clamp(1 - Math.max(w.bed, w.tent) * 1.6),
    ne = clamp(w.bed * 1.6 - 0.6),
    te = clamp(w.tent * 1.6 - 0.6);
  if (op > 0.01) {
    f.save();
    f.globalAlpha = 1;
    if (A) {
      f.translate(0, A.y);
      if (A.turn) f.rotate(A.turn);
      f.scale(A.scale * (A.dir || 1), A.scale);
    }
    f.translate(0, hop);
    const vv = { c: f, K, T, q, wind: s.wind, V };
    A?.before?.(vv);
    if (w.umbrella > 0.02 && q.v < -0.3) umbrella(q, K, T, s.wind);
    if (w.flag > 0.02) flag(K, T, s.wind);
    if (w.snow > 0.02) snowman(K);
    if (w.kite > 0.02) kite(q, K, T, sd);
    if (w.kite > 0.3 && sd < 0) f.scale(-1, 1);
    if (w.cane > 0.05 && walking < 0.6 && q.v < 0.3) {
      f.globalAlpha = clamp(w.cane);
      f.strokeStyle = css(K.pole);
      f.lineWidth = 1.5;
      f.lineCap = 'round';
      f.beginPath();
      f.moveTo(q.handR[0] + 0.4, q.handR[1] + 1.5);
      f.lineTo(q.handR[0] + 3.2, -0.5);
      f.stroke();
      f.globalAlpha = 1;
    }
    body(q, K, T, s.wind);
    if (w.inHand > 0.4 && !K.santa)
      at(q.handR[0] + 1.6, q.handR[1] + 3.4, -0.5 + Math.sin(T * 5.2) * 0.3, () => hat(K));
    if (w.cup > 0.05) cup(q, K, T);
    if (w.lantern > 0.02) lantern(q, K, T);
    if (w.umbrella > 0.02 && q.v >= -0.3) umbrella(q, K, T, s.wind);
    A?.after?.(vv);
    f.restore();
    if (op < 1) {
      f.save();
      f.setTransform(1, 0, 0, 1, 0, 0);
      f.globalCompositeOperation = 'destination-in';
      f.fillStyle = `rgba(0,0,0,${op})`;
      f.fillRect(0, 0, W * SS, H * SS);
      f.restore();
    }
  }
  /* the camp lies on the land as it is just there: the sleeping bag along the slope, the tent level on the lower side, the fire at its own height */
  const camp =
    ne > 0.01 || te > 0.01 ? campGround(s.y(X), (x) => s.landY(X + x)) : { turn: 0, bag: 0, tent: 0, fire: 0 };
  if (ne > 0.01) {
    f.save();
    f.globalAlpha = ne;
    f.translate(0, camp.bag);
    f.rotate(camp.turn);
    bed(K, T);
    f.restore();
  }
  if (te > 0.01) {
    f.save();
    f.globalAlpha = te;
    f.translate(0, camp.tent);
    tent(K, T, s.wind);
    f.restore();
  }
  // the light from behind draws up his edge: that part of the figure which is not covered by an offset copy
  const edge = (dx, dy, a) => {
    r.setTransform(1, 0, 0, 1, 0, 0);
    r.globalCompositeOperation = 'source-over';
    r.clearRect(0, 0, W * SS, H * SS);
    r.drawImage(F, 0, 0);
    r.globalCompositeOperation = 'destination-out';
    r.drawImage(F, dx * SS, dy * SS);
    r.globalCompositeOperation = 'source-in';
    r.fillStyle = css(bl(s.glow, [1, 1, 1], 0.15), a);
    r.fillRect(0, 0, W * SS, H * SS);
    g.drawImage(R, 0, 0);
  };
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, W * SS, H * SS);
  // shadow on the ground towards the viewer
  const onGround = !A || (A.ground && Math.abs(A.y) < 3),
    onSlope = () => {
      if (op > 0.5) return;
      g.translate(0, te > 0.5 ? camp.tent : camp.bag);
      if (te <= 0.5) g.rotate(camp.turn);
    };
  g.setTransform(SS, 0, 0, -SS, OX * SS, OY * SS);
  if (onGround) {
    const b = op > 0.5 ? 11 : te > 0.5 ? 44 : 36,
      q2 = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.save();
    onSlope();
    g.translate(0, 0.6);
    g.scale(op > 0.5 ? 21 : b * 1.25, op > 0.5 ? 3.1 : 4.2);
    const bd = s.bottom || s.land;
    q2.addColorStop(0, css(bl(bd, [0, 0, 0], 0.4), 0.5));
    q2.addColorStop(1, css(bd, 0));
    g.fillStyle = q2;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  if (ne > 0.02) fire(g, T, K, ne, camp.fire);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(F, 0, 0);
  g.globalCompositeOperation = 'lighter';
  edge(-0.8, 0.4, 0.34 * S * rightW);
  edge(0.8, 0.4, 0.34 * S * leftW);
  edge(-1.7, 0.8, 0.17 * S * rightW);
  edge(1.7, 0.8, 0.17 * S * leftW);
  edge(0, 1.1, 0.3 * S);
  if (w.lantern > 0.05) {
    g.setTransform(SS, 0, 0, -SS, OX * SS, OY * SS);
    const x = q.handR[0],
      y = q.handR[1] - 10,
      z = g.createRadialGradient(x, y, 1, x, y, 46);
    z.addColorStop(0, `rgba(255,196,110,${0.55 * w.lantern})`);
    z.addColorStop(0.3, `rgba(255,176,90,${0.18 * w.lantern})`);
    z.addColorStop(1, 'rgba(255,160,70,0)');
    g.fillStyle = z;
    g.fillRect(x - 46, y - 46, 92, 92);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  if (ne > 0.02) {
    /* the glow of the fire on the sleeping bag */ r.globalCompositeOperation = 'source-over';
    r.clearRect(0, 0, W * SS, H * SS);
    r.drawImage(F, 0, 0);
    r.globalCompositeOperation = 'source-in';
    const q3 = r.createRadialGradient(
        (OX - FIRE) * SS,
        (OY - 8 - camp.fire) * SS,
        0,
        (OX - FIRE) * SS,
        (OY - 8 - camp.fire) * SS,
        95 * SS,
      ),
      fl = 0.8 + 0.2 * Math.sin(T * 9.1);
    q3.addColorStop(0, `rgba(255,140,60,${0.75 * fl * ne})`);
    q3.addColorStop(1, 'rgba(255,110,40,0)');
    r.fillStyle = q3;
    r.fillRect(0, 0, W * SS, H * SS);
    g.drawImage(R, 0, 0);
  }
  g.globalCompositeOperation = 'source-over';
  g.setTransform(SS, 0, 0, -SS, OX * SS, OY * SS);
  if (w.cup > 0.4 && op > 0.5) steam(g, q.handR[0] + 1.4, q.handR[1] + 5, T, 0.75, K);
  // a few blades of grass in front of the boots tie him to the ground; in winter snow they stay short and frosted
  if (onGround && s.grass !== 0) {
    g.save();
    onSlope();
    g.lineCap = 'round';
    const snow = clamp(s.snowCover ?? 0),
      snowTone = bl(bl(s.hor, K.snow, 0.5), s.glow, 0.15 * S),
      br = op > 0.5 ? 13 : te > 0.5 ? 42 : 40;
    for (let i = 0; i < br * 1.5; i++) {
      const a = Math.sin(i * 127.1) * 43758.5453,
        z = a - Math.floor(a),
        x0 = -br + (i * 2) / 1.5 + z * 2.6 - 1,
        hh = (1.4 + 4.6 * z * z * z) * mix(1, 0.38, snow),
        b = (z - 0.5) * 2.6 + s.wind * (1.4 + 0.8 * Math.sin(T * 2.2 + i * 0.7)) * hh * 0.42,
        baseCol = bl(s.edge, s.glow, 0.3 + 0.55 * S * (1 - z * 0.6));
      g.strokeStyle = css(snow > 0.01 ? bl(baseCol, snowTone, snow * 0.82) : baseCol, mix(0.85, 0.68, snow));
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(x0, -1.6);
      g.quadraticCurveTo(x0, hh * 0.5, x0 + b, hh);
      g.stroke();
    }
    g.restore();
  }
  shift(s);
}
/* he is drawn every other frame, but follows the land in all of them */
let away = false,
  seen = 1,
  trip = 0,
  saved = 0;
const shift = (s) => {
  if (X === null) return;
  cv.style.transform = `translate(${(X - OX).toFixed(2)}px,${((s.act?.abs ? s.act.abs[1] : s.y(X)) - OY).toFixed(2)}px)`;
  cv.style.opacity = (s.fade * seen * (s.act?.sight ?? 1)).toFixed(3);
};
export const room = () => X;
/* a pose: a name from ST, or {basis:name, ...joints to be moved} */
export const pose = (p) =>
  typeof p === 'string' ? ST[p] || ST.stand : { ...(ST[p.basis] || ST.stand), ...p, basis: undefined };
export const V = {
  limb: (...a) => limb(...a),
  path: (...a) => path(...a),
  at: (...a) => at(...a),
  css,
  bl,
  hexRgb: hx,
  clamp,
  mix,
  smooth,
  rng,
  ST,
  pose,
  hat: (K) => hat(K),
  santa: (...a) => santa(...a),
  drawBoot: (...a) => drawBoot(...a),
  steam,
  body: (...a) => body(...a),
  man: (c, q, K, T, wind, sk = null) =>
    on(c, () => {
      const s0 = outfit;
      outfit = sk;
      body(pose(q), K, T, wind);
      outfit = s0;
    }),
};
