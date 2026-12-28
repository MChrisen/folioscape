// He builds: a stone cairn, and a swing in a tree he has planted himself.
import { V } from './man.js';
import {
  REST,
  SIDE,
  pose,
  skeleton,
  mirrored,
  neckOf,
  keyframes,
  keyedNumber,
  blendPose,
  route,
  walk,
  groundAt,
  place,
  facing,
  ease,
  free,
} from './figure.js';
import * as R from './props.js';
const { clamp, mix, smooth } = V,
  PI = Math.PI,
  I = smooth;
/* the hands around a thing held in p.sx,p.sy (measured from the feet) */
const around = (p, b, h, q = 1) => {
  if (q <= 0) return p;
  const n = neckOf(p),
    f = (k, v) => (p[k] = mix(p[k], v, q));
  f('lhx', p.sx - b * 0.2 - n[0]);
  f('lhy', p.sy - h * 0.34 - n[1]);
  f('rhx', p.sx + b * 0.26 - n[0]);
  f('rhy', p.sy - h * 0.4 - n[1]);
  return p;
};
/* ---- the cairn ---- */
const STONE = [
    [47, 28],
    [37, 19],
    [29, 17],
    [22, 13],
    [14, 10],
  ],
  XV = 48,
  XH = -86,
  TOP = [];
STONE.reduce((y, [, h], i) => {
  TOP[i] = y + h / 2;
  return y + h - 1.6;
}, -2.5);
/* for each stone: walks back, bends down, has it in his arms, is there, has laid it */
const WALKING = [
  null,
  [13, 15.6, 17.6, 21, 22.9],
  [23.1, 25.5, 27, 30, 31.8],
  [32, 34.2, 35.4, 38.2, 39.9],
  [40.1, 42.2, 43.2, 46.6, 49.4],
];
const STOOP = pose({
    v: 1,
    bx: -9,
    by: 21,
    lean: 1.22,
    nod: -0.5,
    lfx: -8,
    rfx: 7,
    sx: 17,
    sy: 3,
    LH: [13, 7],
    RH: [21, 7],
  }),
  CORRECT = pose({ ...SIDE, sx: 12, sy: 40 });
const HOLD = [
  null,
  { by: 37.5, bx: -3, lean: -0.17, nod: 0.12, sx: 13, sy: 41 },
  { by: 39, bx: -1, lean: 0.1, nod: 0.22, sx: 9, sy: 66 },
  { by: 40.5, lean: -0.03, nod: 0.03, sx: 9.5, sy: 46 },
  { by: 41, lean: 0.0, nod: 0.06, sx: 13, sy: 47 },
];
const LAY = [
  null,
  { by: 35, bx: -3, lean: 0.42, nod: -0.05 },
  { by: 38.5, lean: 0.32, nod: 0 },
  { by: 41, lean: 0.2, nod: -0.05 },
  { by: 43.5, lean: 0.17, nod: -0.1, lfy: 4, rfy: 4.4 },
];
const ROUTE = [
  [1, 0],
  [3, XH],
  [5.4, XH],
  [7.4, -52],
  [8, -52],
  [9.9, -14],
  [10.5, -14],
  [12.4, 18],
  [13, 18],
];
for (let i = 1; i < 5; i++) {
  const [a, b, c, d, e] = WALKING[i];
  ROUTE.push([a, 18], [b, XH], [c, XH], [d, 26], [e, 26]);
}
ROUTE.push([49.8, 26], [52, -6], [63.6, -6], [66.2, 0]);
/* a stone in free fall: hits the ground, bounces twice and rolls out */
const G = 520;
function fall(u, h, vx, r) {
  if (u <= 0) return [0, 0, 0];
  const T1 = Math.sqrt((2 * h) / G),
    v1 = 0.34 * G * T1,
    T2 = (2 * v1) / G,
    v2 = 0.3 * v1,
    T3 = (2 * v2) / G,
    out = (w, v) => (v * (1 - Math.exp(-2 * w))) / 2;
  let y, x;
  if (u < T1) {
    y = (-G * u * u) / 2;
    x = vx * u;
  } else {
    x = vx * T1 + out(u - T1, vx * 0.8);
    const w = u - T1;
    y = -h + (w < T2 ? v1 * w - (G * w * w) / 2 : w < T2 + T3 ? v2 * (w - T2) - (G * (w - T2) ** 2) / 2 : 0);
  }
  const X = vx * T1 + vx * 0.4,
    n = Math.max(1, Math.round(Math.abs(X) / r / PI));
  return [x, y, -n * PI * Math.sign(vx) * ease('u', Math.min(1, u / (T1 + T2 + T3 + 0.9)))];
}
const TEAR = 60.4;
export const cairn = {
  id: 'cairn',
  time: 71,
  can: (s) => free(s) && !s.night && s.dry && Math.abs(s.d) < 4,
  step(t, A, s) {
    const sd = s.x > 1150 ? -1 : 1,
      g = route(t, ROUTE),
      K = [
        [0, REST],
        [2.9, SIDE],
        [3.9, STOOP],
        [4.9, pose({ v: 1, bx: -8, by: 24, lean: 0.95, nod: -0.3, lfx: -10, rfx: 3, LH: [20, 12], RH: [25, 17] })],
      ];
    const PUSH = pose({ v: 1, bx: -6, by: 34.5, lean: 0.72, nod: -0.35, lfx: -12, rfx: 2, LH: [21, 25], RH: [25, 30] }),
      BREATHE = pose({ v: 0.8, bx: -4, by: 37, lean: 0.34, nod: -0.1, LH: [17, 29], RH: [8, 66] });
    K.push([5.5, PUSH], [7.3, PUSH], [7.7, BREATHE], [8, PUSH], [12.3, PUSH], [13, pose({ ...SIDE, v: 0.4 })]);
    let carry = -1,
      q = 0;
    for (let i = 1; i < 5; i++) {
      const [a, b, c, d, e] = WALKING[i],
        H = pose({ ...SIDE, ...HOLD[i] }),
        L = pose({ ...SIDE, ...LAY[i], sx: XV - 26, sy: TOP[i] + 2.5 });
      K.push(
        [a + 0.2, SIDE],
        [b - 0.1, SIDE],
        [b + (c - b) * 0.5, STOOP],
        [b + (c - b) * 0.62, STOOP],
        [c, H, i < 3 ? 's' : 'f'],
        [d - 0.3, H],
        [mix(d, e, 0.55), L],
        [mix(d, e, 0.72), { ...L, sy: TOP[i] }],
        [e, pose({ ...SIDE, sx: XV - 26, sy: TOP[i] })],
      );
      if (t >= b + (c - b) * 0.6 && t < mix(d, e, 0.74)) carry = i;
      if (t > b && t < e) q = I(b, b + (c - b) * 0.5, t) * (1 - I(mix(d, e, 0.74), mix(d, e, 0.95), t));
    }
    /* admires it, holds his breath when the bird lands, and shrugs */
    const PROUD = pose({ by: 41, lean: -0.05, nod: -0.05, lhx: -11, lhy: -24.5, rhx: 11, rhy: -24.5 }),
      STOP = pose({ by: 40, lean: -0.03, v: 0.55, LH: [14, 58], RH: [20, 60], lfx: -6, rfx: 6 }),
      SHRUG = pose({ by: 41.3, nod: 0.14, lhx: -17.5, lhy: -10.5, rhx: 17.5, rhy: -10.5, elbowL: -1, elbowR: -1 });
    K.push(
      [50.1, pose({ ...SIDE, v: 0.6 })],
      [52.4, PROUD],
      [54.6, PROUD],
      [55.2, STOP, 'u'],
      [58, STOP],
      [58.9, PROUD],
      [60.2, { ...REST, v: -0.5 }],
      [60.55, pose({ ...REST, by: 39, v: -0.2, lhx: -10, rhx: 10, lhy: -22, rhy: -22 })],
      [61.6, REST],
      [62.4, SHRUG],
      [63, SHRUG],
      [63.7, REST],
    );
    let p = keyframes(t, K);
    const push = t > 5 && t < 13;
    p = walk(p, g, { arms: t > 5 && t < 12.6 ? 0 : 1 - q, k: push ? 0.14 : 0.115, lift: push ? 0.6 : 1 });
    if (q > 0) around(p, ...STONE[Math.max(1, carry > 0 ? carry : WALKING.findIndex((w) => w && t < w[4]))], q);
    if (carry === 4) {
      const u = (t - 43.4) / 0.8,
        n = Math.floor(u);
      if (t > 43.4 && t < 46.6 && n < 4) {
        p.sy += 24 * 4 * (u - n) * (1 - u + n);
        p.rhy = mix(p.rhy, -20 + 3 * Math.sin(u * PI), 1);
      }
    }
    place(A, s, t, 71, { sd, x: g.x, p });
    if (carry > 0) A.before = facing(sd, (v) => V.at(p.sx, p.sy, 0, () => R.stone(v.c, v.K, ...STONE[carry], carry)));
    /* what lies on the land */
    const laid = t < 5 ? 0 : 1 + WALKING.filter((w) => w && t >= mix(w[3], w[4], 0.74)).length,
      roll = t < 12.6,
      fallen = t > TEAR - 0.4,
      X =
        s.x +
        sd *
          (roll
            ? keyedNumber(t, [
                [5.2, -58],
                [7.4, -22],
                [8, -22],
                [9.9, 16],
                [10.5, 16],
                [12.4, XV],
              ])
            : XV),
      alf = 1 - I(65, 70, t);
    if (t > 3)
      A.thing('cairnBeingBuilt', {
        w: 240,
        h: 150,
        ox: 120,
        oy: 120,
        x: X,
        y: groundAt(s, X) + (roll ? (1 - I(3.6, 5.2, t)) * 31 : 0),
        mirror: sd < 0,
        alpha: alf,
        clip: t < 5.4,
        key: roll || (fallen && t < 65) ? undefined : laid + 'v' + fallen,
        draw: (v) => {
          const { c, K } = v;
          if (roll) {
            const [b, h] = STONE[0],
              a =
                -keyedNumber(t, [
                  [5.2, 0],
                  [7.4, 0.3],
                  [8, 0.3],
                  [9.9, 0.66],
                  [10.5, 0.66],
                  [12.4, 1],
                ]) *
                  PI +
                (t < 5.2 ? 0.1 * Math.sin((t - 3.6) * 7) * I(3.6, 4.2, t) : 0),
              H = Math.hypot((b / 2) * Math.sin(a), (h / 2) * Math.cos(a));
            V.at(0, H - 2.5, a, () => R.stone(c, K, b, h, 0));
            R.foot(v, b * 0.4);
            return;
          }
          const u = t - TEAR;
          for (let i = 0; i < laid; i++) {
            const [b, h] = STONE[i],
              ti = [9, 0.42, 0.26, 0.12, 0][i],
              vx = [0, 46, -58, 74, -88][i];
            let [x, y, r] = i && fallen ? fall(u - ti, TOP[i] - h / 2 + 2, vx, b * 0.42) : [0, 0, 0];
            const teeter =
              i && fallen ? Math.sin(clamp((u + 0.4) / (ti + 0.4)) * PI * 0.5) * (vx > 0 ? -1 : 1) * 0.1 : 0;
            const op =
              i && fallen && u > ti
                ? (Math.hypot((b / 2) * Math.sin(r), (h / 2) * Math.cos(r)) - h / 2) * clamp(-y / (TOP[i] - h / 2 + 2))
                : 0;
            r += teeter;
            V.at(x + (i ? (R.tr(i, 5) - 0.5) * 3.4 : 0), TOP[i] + y + op, r, () => R.stone(c, K, b, h, i));
          }
          R.foot(v, 22);
        },
      });
    /* the bird: lands on the top, looks around and takes off */
    const F = [53, 55.2, 57.8, 60.3];
    if (t > F[0] && t < F[3]) {
      const a = I(F[0], F[1], t),
        b = clamp((t - F[2]) / (F[3] - F[2])),
        top = TOP[4] + 5,
        sit = t > F[1] && t < F[2],
        bx = t < F[2] ? mix(-250, 0, 1 - (1 - clamp((t - F[0]) / (F[1] - F[0]))) ** 1.6) : b * b * 230 + 60 * b,
        by = t < F[2] ? mix(120, 0, a) + 18 * Math.sin(clamp((t - F[0]) / (F[1] - F[0])) * PI) : 90 * b + 50 * b * b;
      A.thing('smallBird', {
        w: 60,
        h: 60,
        ox: 30,
        oy: 30,
        x: s.x + sd * (XV + bx),
        y: groundAt(s, s.x + sd * XV) - top - by - 2.6,
        mirror: sd < 0,
        alpha: I(F[0], F[0] + 0.5, t) * (1 - I(F[3] - 0.5, F[3], t)),
        draw: (v) =>
          V.at(0, 0, sit ? 0.12 + 0.06 * Math.sin(t * 9) * (t % 1.3 < 0.4 ? 1 : 0) : t < F[2] ? -0.1 : 0.25, () =>
            R.bird(v.c, v.K, 0.52, {
              and: 0,
              fold: I(F[1] - 0.15, F[1] + 0.1, t) * (1 - I(F[2] - 0.1, F[2] + 0.05, t)),
              beat: t * (t < F[1] ? 17 : 22),
              legs: sit ? 0.8 : 0,
              peck: sit ? (Math.sin(t * 5) > 0.6 ? -1.4 : 0.4) : 0,
              colour: '#5b4a3c',
              head: '#4a3a30',
              belly: '#b98a5a',
            }),
          ),
      });
    }
  },
};

/* ---- the swing ---- he plants an acorn, gives it a sip from the hip flask, and the tree grows up in half a minute */
const turn = (q, [px, py], v) => {
  const c = Math.cos(v),
    s = Math.sin(v),
    r = {};
  for (const k in q)
    r[k] = Array.isArray(q[k])
      ? [px + (q[k][0] - px) * c - (q[k][1] - py) * s, py + (q[k][0] - px) * s + (q[k][1] - py) * c]
      : q[k];
  return r;
};
const mixQ = (a, b, q) => {
  const r = {};
  for (const k in a) r[k] = Array.isArray(a[k]) ? a[k].map((x, i) => mix(x, b[k][i], q)) : mix(a[k], b[k], q);
  return r;
};
const XT = 158,
  XG = XT - 64,
  YG = R.TOP_BRANCH - 9.5,
  STRING = 80;
const grow = (t) =>
  keyedNumber(t, [
    [16.4, 0],
    [19.6, 0.1, 'u'],
    [21, 0.13],
    [25, 0.4],
    [26.2, 0.46],
    [31, 0.8],
    [32.2, 0.84],
    [37.4, 1],
  ]);
const wave = (t) => {
  const a = keyedNumber(t, [
    [47.6, 0],
    [49.2, 0.1],
    [58, 0.5],
    [66, 0.5],
    [73.4, 0.03],
    [74.4, 0],
  ]);
  return a * Math.sin((t - 47.6) * 2.18);
};
export const swing = {
  id: 'swing',
  time: 93,
  can: (s) => free(s) && !s.night && !s.christmas && s.dry && s.d < 4,
  step(t, A, s) {
    const sd = s.x > 1150 ? -1 : 1,
      g = route(t, [
        [1, 0],
        [3.7, XT - 24],
        [9.4, XT - 24],
        [10.4, XT - 42],
        [20.6, XT - 42],
        [22.4, XT - 70],
        [25.6, XT - 70],
        [27.6, XT - 98],
        [38.2, XT - 98],
        [40, XG - 9],
        [74.8, XG - 9],
        [76.2, XT - 15],
        [79.4, XT - 15],
        [84, 0],
      ]);
    const KNEE = pose({ v: 1, bx: -6, by: 17, lean: 0.55, nod: 0.05, lfx: -13, rfx: 5, LH: [17, 10], RH: [20, 9] }),
      gr = Math.sin(t * 8) * I(4.8, 5, t) * (1 - I(6.2, 6.5, t)),
      LOOK = pose({ ...SIDE, by: 39, lean: 0.22, nod: -0.1, lhx: -2, lhy: -22, rhx: 2, rhy: -22 }),
      OP = pose({ ...SIDE, v: 0.75, lean: -0.1, nod: -0.34 }),
      HAT = pose({ ...OP, lean: -0.14, nod: -0.4, RH: [-1, 83], elbowL: 1 });
    const POUR = pose({ ...SIDE, by: 37, lean: 0.34, nod: 0.1, LH: [21, 40], RH: [4, 44] }),
      SIP = pose({ v: 0.85, lean: -0.12, nod: -0.42, LH: [7, 72], RH: [4, 43] }),
      SITTING = pose({ v: -1, bx: 1, by: 30, lean: 0.05, lfx: -13, rfx: -10, LH: [0, 55], RH: [0, 57] });
    let p = keyframes(t, [
      [0, REST],
      [3.7, SIDE],
      [4.7, KNEE],
      [6.4, KNEE],
      [7, { ...KNEE, lhx: KNEE.lhx - 22, lhy: KNEE.lhy + 7 }],
      [7.6, KNEE],
      [8.5, KNEE],
      [9.4, SIDE],
      [10.6, LOOK],
      [11.6, pose({ ...SIDE, nod: 0.18 })],
      [12.3, pose({ ...SIDE, LH: [3, 52] })],
      [13.1, POUR],
      [14.7, POUR],
      [15.4, SIP],
      [16.4, SIP],
      [17.1, pose({ ...SIDE, LH: [3, 52] })],
      [17.8, LOOK],
      [20.4, LOOK],
      [22.6, OP],
      [26, OP],
      [27.8, HAT],
      [33, HAT],
      [34.4, pose({ v: 0.35, lean: -0.05, nod: -0.2, lhx: -11, lhy: -24.5, rhx: 11, rhy: -24.5 })],
      [38, pose({ v: 0.35, lean: -0.05, nod: -0.2, lhx: -11, lhy: -24.5, rhx: 11, rhy: -24.5 })],
      [40, SIDE],
      [40.7, pose({ ...SIDE, by: 38, lean: 0.16, LH: [-4, 30], RH: [6, 40] })],
      [41.2, pose({ ...SIDE, by: 43, lfy: 3.4, rfy: 3.4, lean: -0.12, nod: -0.4, LH: [12, 86], RH: [8, 80] }), 'u'],
      [42.2, pose({ ...SIDE, nod: -0.3, LH: [9, 72], RH: [9, 64] })],
      [43.2, pose({ v: 1, bx: -4, by: 26, lean: 0.42, lfx: -8, rfx: 6, LH: [7, 34], RH: [13, 34] })],
      [45.1, pose({ v: 1, bx: -4, by: 26, lean: 0.42, lfx: -8, rfx: 6, LH: [7, 34], RH: [13, 34] })],
      [45.9, pose({ ...SIDE, by: 37, lean: -0.05, LH: [9, 64], RH: [9, 56] })],
      [46.3, pose({ ...SIDE, by: 34, lean: -0.08, LH: [9, 58], RH: [9, 50] })],
      [46.8, pose({ ...SIDE, v: 0.2 })],
      [74.8, pose({ ...SIDE, v: -0.3 })],
      [76.4, SIDE],
      [77.1, pose({ ...SIDE, lean: 0.05, nod: -0.15, LH: [14, 62] })],
      [77.5, pose({ ...SIDE, lean: 0.05, nod: -0.15, LH: [11, 65] })],
      [77.8, pose({ ...SIDE, lean: 0.06, nod: -0.15, LH: [14, 62] })],
      [78.1, pose({ ...SIDE, lean: 0.05, nod: -0.15, LH: [11, 64] })],
      [78.4, pose({ ...SIDE, lean: 0.06, nod: -0.15, LH: [14, 62] })],
      [79.2, SIDE],
      [84.6, REST],
    ]);
    if (t > 4.7 && t < 6.5) {
      p.lhx += gr * 4;
      p.rhx -= gr * 4;
      p.lhy += Math.max(0, gr) * 2;
    }
    if (t > 7.6 && t < 8.5) p.lhy += 2.4 * Math.abs(Math.sin(t * 9));
    p = walk(p, g, { arms: 1 - 0.7 * I(25.6, 26.6, t) * (1 - I(28.4, 29.4, t)) });
    const on = I(46.9, 47.9, t) * (1 - I(73.9, 74.7, t)),
      th = wave(t),
      dive = (t > 41.4 && t < 47 ? Math.max(0, Math.sin(clamp((t - 45.7) / 1) * PI)) * 2.2 : 0) + on * 2.4;
    place(A, s, t, 93, { sd, x: g.x, p });
    if (on > 0) {
      /* on the swing: the pose is calculated in the swing's own direction and rotated around the branch. The legs are stretched on the way forward and pulled in on the way back */
      const fr = (t - 47.6) * 2.18,
        amp = keyedNumber(t, [
          [48, 0],
          [56, 1],
          [66, 1],
          [72.5, 0.12],
        ]),
        e = 0.5 - 0.5 * Math.cos(fr - 0.35) * amp - (1 - amp) * 0.25,
        /* the tree may stand a little higher or lower than he does */ op =
          groundAt(s, s.x + sd * g.x) - groundAt(s, s.x + sd * XT),
        y0 = YG - STRING - dive + 4.6 + op,
        b = pose({
          v: -1,
          bx: 0.5,
          by: y0,
          lean: mix(-0.1, 0.34, e) * amp + 0.03,
          nod: mix(0.05, -0.12, e) * amp,
          lfx: mix(-7, -31, e),
          rfx: mix(-4, -29, e),
          lfy: mix(y0 - 22, y0 - 5, e),
          rfy: mix(y0 - 23, y0 - 8, e),
          hem: 6,
          LH: [-0.4, y0 + 25],
          RH: [0.4, y0 + 27],
        });
      let q = turn(skeleton(b), [0, YG - dive + op], th);
      const to = skeleton(p),
        X = XG - g.x;
      for (const k in q) if (Array.isArray(q[k])) q[k] = [q[k][0] + X, q[k][1]];
      q = mixQ(to, q, on);
      A.pose = sd < 0 ? mirrored(q) : q;
      A.ground = on < 0.4;
    }
    const x0 = s.x + sd * XT,
      y0 = groundAt(s, x0),
      gr2 = grow(t),
      ef = clamp((t - 77.5) / 10.5),
      al = 1 - I(87.5, 91.8, t);
    if (t > 16.3)
      A.thing('tree', {
        w: 250,
        h: 226,
        ox: 125,
        oy: 212,
        x: x0,
        y: y0,
        behind: true,
        mirror: sd < 0,
        alpha: al,
        key: t < 38.5 || t > 77 ? 'g' + Math.floor(t * 14) : 's' + Math.floor(s.T * 5),
        draw: (v) => {
          R.tree(v.c, v.K, gr2, v.T, v.wind, ef);
          R.foot(v, 4 + 12 * gr2);
        },
      });
    if (t > 79)
      A.thing('leafFall', {
        w: 290,
        h: 230,
        ox: 120,
        oy: 215,
        x: x0,
        y: y0,
        alpha: 1 - I(90.5, 92.5, t),
        draw: (v) => R.leafFall(v.c, v.K, t - 77.5, 10.5, v.T),
      });
    /* the rope and the board */
    if (t > 40.9 && al > 0) {
      const cast = clamp((t - 41.05) / 0.75),
        bind = t < 45.6,
        yb = yBr(t),
        X = s.x + sd * XG;
      A.thing('swing', {
        w: 170,
        h: 130,
        ox: 85,
        oy: 118,
        x: X,
        y: groundAt(s, X),
        behind: true,
        mirror: sd < 0,
        alpha: al,
        draw: (v) => {
          const { c, K } = v,
            rope = V.css(K.far('#b59f78', 0.08)),
            ty = YG - dive + (groundAt(s, X) - y0);
          if (t < 43) {
            /* he throws the rope up over the branch */ const h = A.pose.handL,
              u = cast,
              x1 = -9 + 12,
              top = mix(72, ty + 1.5, ease('u', u));
            R.line(
              c,
              Array.from({ length: 12 }, (_, i) => {
                const f = i / 11;
                return [
                  mix(x1, 2.4, f) + Math.sin(f * PI) * (1 - u) * 14 + Math.sin(f * 9 + t * 12) * (1 - u) * 3,
                  mix(68, top, f),
                ];
              }),
              rope,
              1.1,
            );
            if (u > 0.6) {
              const w = I(0.6, 1, u) * I(41.6, 42.5, t);
              R.line(
                c,
                Array.from({ length: 10 }, (_, i) => {
                  const f = i / 9;
                  return [
                    -1.8 - Math.sin(f * 7 + t * 6) * 2.4 * (1 - w),
                    mix(ty + 1.5, ty - (ty - 26) * Math.max(0.12, w), f),
                  ];
                }),
                rope,
                1.1,
              );
            }
            return;
          }
          V.at(0, ty, th, () => {
            const n = -STRING;
            R.line(
              c,
              [
                [2.4, 1.6],
                [2.2, n + yb],
              ],
              bl2(K, rope),
              1.05,
            );
            R.line(
              c,
              [
                [-2.4, 1.6],
                [-2.2, n + yb],
              ],
              rope,
              1.15,
            );
            const g2 = c.createLinearGradient(0, n + yb + 1.4, 0, n + yb - 2);
            g2.addColorStop(0, css2(K, '#b98d5c'));
            g2.addColorStop(1, css2(K, '#5d4430'));
            c.fillStyle = g2;
            c.beginPath();
            c.roundRect(-9.5, n + yb - 1.8, 19, 3.2, 0.9);
            c.fill();
            c.fillStyle = rope;
            c.beginPath();
            c.arc(-2.4, ty > 0 ? 1.6 : 0, 1.7, 0, 7);
            c.fill();
          });
        },
      });
    }
    /* the acorn and the hip flask */
    A.after = facing(sd, (v) => {
      const { c, K, q } = v;
      if (t > 6.8 && t < 7.7) {
        c.fillStyle = css2(K, '#a4703a');
        c.beginPath();
        c.ellipse(q.handL[0] + 1.4, q.handL[1] - 1.6, 1.9, 2.5, 0.2, 0, 7);
        c.fill();
        c.fillStyle = css2(K, '#5a4028');
        c.beginPath();
        c.ellipse(q.handL[0] + 1.4, q.handL[1] - 0.1, 2.2, 1.2, 0.2, 0, 7);
        c.fill();
      }
      const f = I(12, 12.4, t) * (1 - I(16.7, 17.1, t));
      if (f > 0.02) {
        const a = t < 14.9 ? -2.0 * I(12.9, 13.4, t) * (1 - I(14.6, 14.9, t)) : 0,
          b = I(15, 15.4, t) * (1 - I(16.2, 16.6, t)) * 2.2;
        c.globalAlpha = f;
        V.at(q.handL[0] + 1, q.handL[1] + 1, a + b, () => {
          const g2 = c.createLinearGradient(-3, 0, 3.4, 0);
          g2.addColorStop(0, css2(K, '#8d949c'));
          g2.addColorStop(0.4, css2(K, '#eef1f4'));
          g2.addColorStop(1, css2(K, '#767d86'));
          c.fillStyle = g2;
          c.beginPath();
          c.roundRect(-3, -3, 6.2, 8.4, 1.4);
          c.fill();
          c.fillRect(-1, 5.2, 2.2, 2);
        });
        c.globalAlpha = 1;
        if (t > 13.4 && t < 14.8)
          for (let i = 0; i < 5; i++) {
            const u = (t * 2.1 + i / 5) % 1;
            c.fillStyle = css2(K, '#d9c08a', 0.9 * (1 - u * 0.4));
            c.beginPath();
            c.ellipse(q.handL[0] + 7.5 + u * 2.4, (q.handL[1] - 1) * (1 - u * u), 0.7, 1.3, 0, 0, 7);
            c.fill();
          }
      }
    });
  },
};
const css2 = (K, h, a = 1) => V.css(K.far(h, 0.08), a),
  bl2 = (K) => V.css(V.bl(K.far('#b59f78', 0.08), [0, 0, 0], 0.3)),
  yBr = (t) => 0;
