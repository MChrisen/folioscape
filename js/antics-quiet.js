// The quiet acts: the painter at the easel, the fisherman in the rain, the night at the telescope.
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
import { FIRE, campGround } from './memory-camp.js';
const { clamp, mix, smooth } = V,
  PI = Math.PI,
  I = smooth;
/* ---- the painter ---- the landscape on the canvas is the day's landscape, in the day's colours, and finally he paints himself into it */
const EX = 52,
  MX = 17,
  PAINT = (t) =>
    keyedNumber(t, [
      [9.4, 0],
      [17, 1],
      [18.6, 1],
      [25.4, 2],
      [27, 2],
      [32, 3],
      [38.6, 3],
      [43.6, 4],
      [47.6, 4],
      [49.8, 4.6],
      [51.6, 4.6],
      [52.6, 5],
    ]);
/* where on the canvas the brush is right now */
const BRUSH = (f, t) => {
  const u = f - Math.floor(f - 1e-6),
    b = R.LB,
    h = R.LH;
  if (f <= 1) {
    const n = u * 13,
      i = Math.min(12, Math.floor(n)),
      w = n - i;
    return [(i % 2 ? 1 - w : w) * b, h - 1.5 - (i + I(0.82, 1, w)) * 2.05];
  }
  if (f <= 2) {
    const n = u * 3,
      i = Math.min(2, Math.floor(n)),
      w = n - i;
    return [(i % 2 ? 1 - w : w) * b, h * (0.58 - 0.075 * (i + I(0.85, 1, w)))];
  }
  if (f <= 3) return [b * (0.5 + 0.46 * Math.sin(t * 3.1)), h * 0.36 * u * (0.8 + 0.2 * Math.sin(t * 5))];
  if (f <= 4) return [2 + u * b * 0.96, h * 0.44 + Math.abs(Math.sin(u * 19 * PI)) * 4];
  return [b * 0.6, h * 0.355 + 5 + Math.sin(t * 4) * 1.5];
};
export const painter = {
  id: 'painter',
  time: 73,
  can: (s) => free(s) && !s.night && s.dry && Math.abs(s.d) < 4,
  step(t, A, s) {
    const sd = s.x > 1500 ? -1 : 1,
      f = PAINT(t),
      g = route(t, [
        [5.2, 0],
        [6.4, MX],
        [33, MX],
        [34.2, -2],
        [37, -2],
        [38.2, MX],
        [53.4, MX],
        [55.2, -14],
        [61, -14],
        [62.6, MX],
        [66, MX],
        [67.4, 0],
      ]);
    const painter = [
      [9.2, 17.2],
      [18.6, 25.6],
      [27, 32.2],
      [38.6, 43.8],
      [47.6, 52.8],
    ].reduce((a, [x, y]) => Math.max(a, I(x, x + 0.5, t) * (1 - I(y, y + 0.5, t))), 0);
    const STAND = pose({ v: 0.35, lean: 0.03, lhx: 2, lhy: -13.5, elbowL: 0.8, rhx: 9, rhy: -19 }),
      DIP = pose({ v: 0.3, lean: 0.04, nod: 0.16, lhx: 3, lhy: -13, rhx: 6, rhy: -15 }),
      SE = pose({ v: 0.25, nod: -0.05, lhx: 2, lhy: -13.5, rhx: 10, rhy: -19 }),
      THUMB = pose({ v: 0.6, lean: 0.03, nod: 0.12, lhx: 2, lhy: -14, rhx: 20, rhy: 4 }),
      TO = (q) => pose({ v: 0.15, lean: -0.03, nod: q, lhx: 1, lhy: -13.5, rhx: 10, rhy: -21 }),
      PROUD = pose({ by: 41, lean: -0.05, nod: -0.05, lhx: -11, lhy: -24.5, rhx: 11, rhy: -24.5 });
    let p = keyframes(t, [
      [0, REST],
      [1, REST],
      [1.8, pose({ v: 0.4, lean: 0.08, RH: [2, 58] })],
      [2.6, pose({ v: 0.4, lean: 0.05, LH: [6, 56], RH: [14, 48] })],
      [4, pose({ v: 0.7, lean: 0.12, LH: [12, 54], RH: [20, 50] })],
      [4.8, pose({ ...SIDE, lean: 0.1, LH: [17, 50], RH: [21, 46] })],
      [6.6, pose({ ...SIDE, lean: 0.12, LH: [17, 56], RH: [19, 50] })],
      [7.6, STAND],
      [8.2, DIP],
      [9, DIP],
      [9.4, STAND],
      [17.4, STAND],
      [18, DIP],
      [18.6, STAND],
      [25.8, STAND],
      [26.4, DIP],
      [27, STAND],
      [32.6, STAND],
      [34.4, SE],
      [35, THUMB],
      [36.6, THUMB],
      [37.4, STAND],
      [43.8, STAND],
      [44.6, TO(0.14)],
      [45.6, TO(-0.12)],
      [46.6, DIP],
      [47.4, STAND],
      [50, STAND],
      [50.6, DIP],
      [51.2, STAND],
      [53, STAND],
      [55.4, TO(-0.08)],
      [56.6, TO(0.2)],
      [57.8, TO(-0.18)],
      [58.8, PROUD],
      [59.6, { ...PROUD, nod: 0.22 }],
      [60.1, { ...PROUD, nod: -0.02 }],
      [61, PROUD],
      [62.8, pose({ ...SIDE, lean: 0.12, LH: [17, 56], RH: [19, 50] })],
      [64, pose({ v: 0.7, lean: 0.12, LH: [12, 54], RH: [20, 50] })],
      [65.2, pose({ v: 0.4, lean: 0.05, LH: [6, 56], RH: [14, 48] })],
      [66, pose({ v: 0.4, lean: 0.08, RH: [2, 58] })],
      [67.4, REST],
    ]);
    p = walk(p, g, { arms: 0.0 });
    /* the brush hand follows the strokes */
    const [px, py] = BRUSH(Math.max(0.001, f), t),
      mx = EX - R.LB / 2 + px - g.x - 9,
      my = R.LY - 1 + py + 1.5;
    if (painter > 0) {
      const n = neckOf(p);
      p.rhx = mix(p.rhx, Math.min(20, mx) - n[0], painter);
      p.rhy = mix(p.rhy, my - n[1], painter);
      p.bx += clamp((mx - 14) * 0.18, -3, 5) * painter;
      p.lean += clamp((mx - 14) * 0.006, -0.05, 0.14) * painter;
      p.nod += clamp((my - 66) * 0.006, -0.1, 0.1) * painter;
      p.v = mix(p.v, 0.42, painter);
    }
    place(A, s, t, 73, { sd, x: g.x, p });
    const op = I(3, 5, t) * (1 - I(63.4, 65, t)),
      stat = t > 5.1 && t < 63.3,
      far =
        f <= 1
          ? '#7fa6c8'
          : f <= 2
            ? '#6f88a6'
            : f <= 3
              ? '#33506a'
              : f <= 4
                ? '#27405a'
                : f < 4.62
                  ? '#2a2c38'
                  : '#d23a28';
    /* folded up, it all hangs on his back */
    const carry = (t > 1.2 && t < 3.2) || (t > 64.6 && t < 67.2);
    if (carry) {
      const z = t < 4 ? I(1.8, 3.1, t) : 1 - I(64.7, 66, t),
        al = t < 4 ? I(1.3, 1.7, t) : 1 - I(66.5, 67.1, t);
      A[z < 0.12 ? 'before' : 'after'] = facing(sd, (v) => {
        v.c.globalAlpha = al;
        V.at(mix(0, EX - g.x, z) * 0.55, mix(6, 3, z), mix(0.22, 0, z), () => {
          R.easel(v.c, v.K, 0);
        });
        v.c.globalAlpha = 1;
      });
    } else if (t > 5.6 && t < 63) {
      const f0 = A.after;
      A.after = facing(sd, (v) => {
        const q = v.q,
          c = v.c,
          pa = I(7.3, 7.9, t) * (1 - I(60.4, 61, t)),
          pe = I(7.8, 8.2, t) * (1 - I(60.4, 61, t));
        c.globalAlpha = pa;
        V.at(q.handL[0] + 3.6, q.handL[1] + 1.4, 0.25, () => R.palette(c, v.K));
        c.globalAlpha = pe;
        V.at(q.handR[0] + 1, q.handR[1] + 0.5, mix(0.9, mix(0.1, -0.25, (my - 60) / 40), painter), () =>
          R.brush(c, v.K, far),
        );
        c.globalAlpha = 1;
      });
    }
    if (t > 3.05 && t < 64.7) {
      const X =
        s.x +
        sd *
          (t < 5
            ? mix(EX * 0.55, EX, I(3.05, 4.4, t))
            : t > 63.3
              ? mix(EX, EX * 0.55 + MX * 0.45, I(63.3, 64.6, t))
              : EX);
      A.thing('easel', {
        w: 80,
        h: 112,
        ox: 40,
        oy: 106,
        x: X,
        y: groundAt(s, X),
        behind: !0,
        key: stat && !(painter > 0) ? 's' + f.toFixed(2) : undefined,
        draw: (v) => {
          const c = v.c;
          R.easel(c, v.K, op);
          const la = I(4.6, 5.6, t) * (1 - I(62.4, 63.2, t));
          if (la > 0.01) {
            c.globalAlpha = la;
            R.canvas(c, v.K, f);
            c.globalAlpha = 1;
          }
          R.foot(v, 18 * op);
        },
      });
    }
  },
};
/* ---- the night ---- he gets up from the sleeping bag. x is measured from the camp, and the fire keeps burning */
const WAKE = 1.9,
  I0 = (a, b, t) => smooth(a, b, t);
/* for the first and the last seconds he lies in the engine's own sleeping bag. Between them the camp is drawn here */
const toBed = (A, s, t, time) => {
  if (t > WAKE && t < time - 1.3) return false;
  A.abs = [s.x, groundAt(s, s.x)];
  A.w = { bed: 1, hat: 1 };
  A.k = 20;
  if (t >= time - 1.3) {
    A.pose = skeleton(EQUAL);
    A.w.hat = 0;
    lyingHat(A, 1);
    warm(A, { x: 0 });
  }
  return true;
};
/* when he lies down, he has the hat over his eyes, just as in the sleeping bag. z: 1 lying, 0 on the head */
const lyingHat = (A, z, on = 0) => {
  A.w = { ...A.w, hat: on };
  const f = A.after;
  A.after = (v) => {
    f?.(v);
    const q = v.q,
      vh = Math.atan2(q.head[0] - q.neck[0], q.head[1] - q.neck[1]);
    V.at(
      mix(q.head[0] + Math.sin(vh) * 2.9, q.head[0] - 0.6, z),
      mix(q.head[1] + 2.9, q.head[1] + 3.6, z),
      mix(-vh * 0.7, -0.22, z),
      () => V.hat(v.K),
    );
  };
};
const camp = (A, s, t, time, body) => {
  const a = I0(WAKE, WAKE + 0.25, t) * (1 - I0(time - 1.15, time - 0.6, t));
  if (a <= 0) return;
  const X = s.x,
    y = groundAt(s, X),
    slope = campGround(y, (x) => s.groundY(X + x)),
    along = ({ c }) => {
      c.translate(0, slope.bag);
      c.rotate(slope.turn);
    };
  /* as long as he lies down, he lies the way the ground does */
  A.y += slope.bag * body;
  A.turn = slope.turn * body;
  A.thing('nightFire', {
    w: 140,
    h: 110,
    ox: 70,
    oy: 80,
    x: X - FIRE,
    y: y - slope.fire,
    edge: 0,
    alpha: a,
    behind: true,
    draw: (v) => R.fire(v.c, v.T, v.K, 1),
  });
  A.thing('camp', {
    w: 90,
    h: 60,
    ox: 45,
    oy: 40,
    x: X,
    y,
    behind: true,
    key: (body <= 0) + 'l' + Math.floor(s.T * 9),
    alpha: a,
    draw: (v) => {
      along(v);
      R.camp(v.c, v.K, v.T, 0);
      if (body <= 0) R.pose(v.c, v.K, v.T, 0);
      R.glow(v.c, v.T, -58, 1);
      if (body <= 0) R.foot(v, 34);
    },
  });
  if (body > 0)
    A.thing('sleepingBag', {
      w: 100,
      h: 60,
      ox: 50,
      oy: 40,
      x: X,
      y,
      alpha: a,
      draw: (v) => {
        along(v);
        R.pose(v.c, v.K, v.T, body);
        R.glow(v.c, v.T, -58, 1);
        R.foot(v, 36);
      },
    });
};
/* the warm light of the fire on himself when he is close to it */
const warm = (A, g) => {
  const f = A.after;
  A.after = (v) => {
    f?.(v);
    /* the scarf does not hang down through the ground when he lies down */ if (v.q.neck[1] < 34)
      v.c.clearRect(-70, -40, 140, 39.4);
    R.glow(v.c, v.T, -58 - g.x, 0.34);
  };
};
const EQUAL = pose({
    v: -1,
    bx: -7,
    by: 4.4,
    lean: 1.44,
    nod: -0.02,
    LH: [0, 9],
    RH: [-3, 8],
    lfx: -40,
    rfx: -39,
    lfy: 3,
    rfy: 4,
    hem: 3,
  }),
  SIT0 = pose({
    v: -1,
    bx: -4,
    by: 7,
    lean: 0.1,
    nod: -0.05,
    LH: [-15, 9],
    RH: [-17, 9],
    lfx: -38,
    rfx: -37,
    lfy: 2.6,
    rfy: 3,
    hem: 3,
  }),
  STRETCH = pose({ ...SIT0, lean: 0.2, nod: 0.24, LH: [2, 58], RH: [-8, 60] }),
  KNEEL = pose({ v: -0.6, bx: 0, by: 20, lean: -0.3, lfx: -9, rfx: 9, LH: [-12, 20], RH: [6, 22] });
const op = [
    [0, EQUAL],
    [2.5, EQUAL],
    [3.9, SIT0],
    [4.6, STRETCH],
    [5.4, STRETCH],
    [6, SIT0],
    [6.8, KNEEL],
    [7.6, REST],
  ],
  down = (t0) => [
    [t0, REST],
    [t0 + 1, KNEEL],
    [t0 + 2, SIT0],
    [t0 + 2.7, SIT0],
    [t0 + 4.2, EQUAL],
    [t0 + 6, EQUAL],
  ];
const canAtNight = (s) => !s.theme && !s.special && s.night && s.d > -1.55 && s.d < 3.1 && !s.christmas && s.x < 1200;
/* the shooting stars fall while he looks through the telescope. Never otherwise. Only when he gives up and sits down does he get one to see */
const FALL = [
  [21.2, 1010, 150, 250, 96, 0.72, 0.95],
  [31.4, 1120, 96, 300, 122, 0.85, 1],
  [32.3, 1250, 170, 190, 80, 0.6, 0.8],
  [50.6, 985, 110, 440, 215, 1, 2.5],
  [55.4, 1180, 120, 200, 90, 0.55, 0.8],
  [58.6, 1000, 300, 230, 70, 0.6, 0.9],
];
export const stars = (A, F, t) => {
  for (const [i, [t0, x, y, dx, dy, a, d]] of F.entries()) {
    const u = (t - t0) / d;
    if (u <= 0 || u >= 1) continue;
    const X = x + dx * u,
      Y = y + dy * u - (i === 3 ? 70 * 4 * u * (1 - u) * 0.5 : 0),
      v = Math.atan2(-(dy - (i === 3 ? 140 * (1 - 2 * u) : 0)), dx),
      l = Math.min(1, u * 5) * (d > 2 ? 170 : 105) * (1 - I(0.7, 1, u) * 0.6);
    A.thing('shootingStar' + (i % 2), {
      w: 200,
      h: 140,
      ox: 170,
      oy: 70,
      x: X,
      y: Y,
      edge: 0,
      alpha: a * Math.sin(Math.min(1, u * 1.05) * PI) ** 0.6,
      draw: (v2) => V.at(0, 0, v, () => R.shot(v2.c, l, 1)),
    });
  }
};
export const stargazing = (() => {
  const TX = 104,
    TIME = 80;
  return {
    id: 'stargazing',
    time: TIME,
    demo: { time: 'night', result: 0.7 },
    can: canAtNight,
    step(t, A, s) {
      const g = route(t, [
        [7.6, 0],
        [8.4, 24],
        [10.4, 24],
        [12.2, TX - 26],
        [14.4, TX - 26],
        [15.4, TX - 44],
        [62, TX - 44],
        [63, TX - 26],
        [65.4, TX - 26],
        [67.4, 24],
        [69, 24],
        [69.8, 0],
      ]);
      if (t > 14 && t < 16) g.dir = 1;
      const FETCH = pose({
          v: 0.9,
          bx: -5,
          by: 23,
          lean: 0.85,
          nod: -0.2,
          lfx: -8,
          rfx: 6,
          LH: [13, 12],
          RH: [15, 12],
        }),
        CARRY = pose({ ...SIDE, LH: [9, 46], RH: [13, 40] }),
        POSE = pose({ ...SIDE, by: 36, lean: 0.2, LH: [23, 52], RH: [21, 38] }),
        EYE = pose({ v: 1, bx: -7, by: 28, lean: 0.75, nod: -0.27, lfx: -10, rfx: 6, LH: [27, 55], RH: [25, 47] }),
        SCREW = pose({ ...EYE, RH: [31, 60] }),
        LOOK = pose({ v: 0.25, lean: -0.1, nod: -0.18, lhx: -3, lhy: -23, rhx: 5, rhy: -22 }),
        SCRATCH = pose({ v: 0.25, lean: -0.04, nod: 0.1, rhx: 4, rhy: 9 }),
        SIT = pose({
          v: 1,
          bx: 0,
          by: 7,
          lean: -0.36,
          nod: -0.34,
          LH: [-20, 3.2],
          RH: [-14, 3.2],
          lfx: 33,
          lfy: 2.6,
          rfx: 24,
          rfy: 1.8,
          hem: 5,
        }),
        PEG = pose({ ...SIT, lean: -0.3, RH: [20, 46] }),
        HAT = pose({ ...SIT, lean: -0.28, LH: [-4, 50] });
      let p = keyframes(t, [
        ...op,
        [8.2, SIDE],
        [9, FETCH],
        [9.7, FETCH],
        [10.5, CARRY],
        [12.2, CARRY],
        [13.2, POSE],
        [14.6, POSE],
        [15.6, EYE],
        [17.4, EYE],
        [17.9, SCREW],
        [19.2, SCREW],
        [19.8, EYE],
        [23.4, EYE],
        [24.4, LOOK],
        [27.2, LOOK],
        [28.2, EYE],
        [34.6, EYE],
        [35.6, LOOK],
        [38, LOOK],
        [38.8, SCRATCH],
        [39.3, pose({ ...SCRATCH, rhx: 6, rhy: 11 })],
        [39.8, SCRATCH],
        [40.3, pose({ ...SCRATCH, rhx: 6, rhy: 11 })],
        [41, SCRATCH],
        [42, LOOK],
        [45.4, pose({ ...SIDE, v: 0.8 })],
        [46.6, pose({ v: 1, bx: -3, by: 24, lean: 0.25, lfx: -4, rfx: 10, LH: [-12, 14], RH: [8, 26] })],
        [47.8, SIT],
        [50.9, SIT],
        [51.5, PEG, 'u'],
        [53.2, PEG],
        [54.2, SIT],
        [60, SIT],
        [60.9, pose({ v: 1, bx: -3, by: 24, lean: 0.25, lfx: -4, rfx: 10, LH: [-12, 14], RH: [8, 26] })],
        [61.8, SIDE],
        [63.2, POSE],
        [64.4, POSE],
        [65.2, CARRY],
        [67.4, CARRY],
        [68, FETCH],
        [68.6, FETCH],
        [69.4, SIDE],
        [70, REST],
        ...down(70.2).slice(1),
      ]);
      p = walk(p, g, { arms: (t > 10 && t < 13) || (t > 65 && t < 68) ? 0 : 1 });
      const bed = toBed(A, s, t, TIME);
      if (!bed) {
        place(A, s, t, TIME + 9, { x: g.x, p });
        A.ground = t > 6.4 && t < 71.4;
      }
      camp(A, s, t, TIME, (1 - I(2.5, 3.8, t)) * (t < 40 ? 1 : 0) + I(72.6, 74.4, t));
      /* the telescope: carried folded, set up and slowly follows the sky */
      const out = I(12.8, 14, t) * (1 - I(63.4, 64.6, t)),
        v0 =
          0.5 +
          keyedNumber(t, [
            [17.6, 0],
            [19.4, -0.1],
            [28, -0.1],
            [31, 0.05],
            [62.6, 0.05],
            [63.6, 0],
          ]);
      if ((t > 9.4 && t < 12.9) || (t > 64.6 && t < 68.3)) {
        const f = t < 12.9 ? I(12.1, 12.9, t) : 1 - I(64.6, 65.3, t),
          al = I(9.4, 9.7, t) * (1 - I(68, 68.3, t));
        A.after = facing(1, (v) => {
          v.c.globalAlpha = al;
          V.at(
            mix(v.q.handL[0] - 3, TX - g.x, f),
            mix(Math.max(0, v.q.handL[1] - 40), 0, f),
            mix(-0.5, 0, f) * (1 - f * 0.0),
            () => R.telescope(v.c, v.K, mix(1.42, v0, f), 0),
          );
          v.c.globalAlpha = 1;
        });
      } else if (t >= 12.9 && t <= 64.6)
        A.thing('telescope', {
          w: 90,
          h: 110,
          ox: 45,
          oy: 100,
          x: s.x + TX,
          y: groundAt(s, s.x + TX),
          behind: true,
          key: t < 14.1 || (t > 17.5 && t < 19.5) || (t > 28 && t < 31.1) || t > 62.5 ? undefined : 'k' + v0.toFixed(3),
          draw: (v) => {
            R.telescope(v.c, v.K, v0, out);
            R.foot(v, 17);
          },
        });
      const lz = (1 - I(2.6, 3.7, t)) * (t < 40 ? 1 : 0) + I(73.2, 74.4, t);
      if (!bed && (t < 4.8 || t > 72)) lyingHat(A, lz, +(t > 3.7 && t < 9));
      if (!bed && (t < 12 || t > 66)) warm(A, g);
      stars(A, FALL, t);
    },
  };
})();
/* ---- the fireflies ---- he catches one in his hat, looks, and lets it go. Then all the others come */
export const fireflies = (() => {
  const TIME = 66,
    FX = 128,
    N = 26;
  const flightOf = (i, t) => {
    /* each fly drifts in its own long arc over the grass */ const a = R.tr(i, 1),
      b = R.tr(i, 2),
      f = R.tr(i, 3) * 6.3;
    return [
      40 + a * 330 + Math.sin(t * 0.23 + f) * 34 + Math.sin(t * 0.61 + f * 2) * 12,
      12 + b * 72 + Math.sin(t * 0.37 + f * 1.7) * 13 + Math.sin(t * 0.9 + f) * 4,
      Math.pow(0.5 + 0.5 * Math.sin(t * (0.9 + 0.5 * a) + f * 3), 1.6),
    ];
  };
  return {
    id: 'fireflies',
    time: TIME,
    demo: { time: 'night', result: 0.7 },
    can: canAtNight,
    step(t, A, s) {
      const g = route(t, [
          [11, 0],
          [15.6, FX - 36],
          [17.4, FX - 36],
          [18.4, FX - 27, 0.3],
          [42, FX - 27],
          [47.4, 0],
        ]),
        sneak = t > 10.8 && t < 18.6;
      const SER = pose({ v: 0.6, lean: 0.03, nod: 0.04 }),
        SNEAK = pose({ ...SIDE, by: 34, lean: 0.32, nod: -0.2, LH: [17, 50], RH: [13, 44] }),
        RAISE = pose({ ...SIDE, by: 39, lean: -0.02, LH: [9, 84], RH: [8, 46] }),
        CATCH = pose({ v: 1, bx: -3, by: 27, lean: 0.72, nod: -0.25, lfx: -9, rfx: 8, LH: [24, 22], RH: [20, 18] }),
        LOOK = pose({ ...SIDE, by: 40, lean: 0.12, nod: 0.22, LH: [12, 52], RH: [14, 48] }),
        DROP = pose({ ...SIDE, lean: -0.03, nod: -0.14, LH: [14, 60], RH: [15, 55] }),
        ENJOY = pose({ v: 0.35, lean: -0.08, nod: -0.18, lhx: -3, lhy: -23, rhx: 8, rhy: -19 });
      let p = keyframes(t, [
        ...op,
        [8.4, SER],
        [10.6, SER],
        [11.4, SNEAK],
        [17.2, SNEAK],
        [18.3, RAISE],
        [18.8, RAISE],
        [19.15, CATCH, 'i'],
        [21, CATCH],
        [22.4, LOOK],
        [23.6, pose({ ...LOOK, nod: 0.3, lean: 0.2 })],
        [25.8, pose({ ...LOOK, nod: 0.3, lean: 0.2 })],
        [26.4, LOOK],
        [27.4, LOOK],
        [28.6, DROP],
        [32, DROP],
        [33.4, ENJOY],
        [41, ENJOY],
        [42, SIDE],
        [47.6, SIDE],
        [48.6, ENJOY],
        [52, ENJOY],
        [53.4, REST],
        [55.6, REST],
        ...down(55.6).slice(1),
      ]);
      p = walk(p, g, { arms: sneak ? 0 : 1, k: sneak ? 0.15 : undefined, lift: sneak ? 1.9 : 1 });
      const bed = toBed(A, s, t, TIME);
      if (!bed) {
        place(A, s, t, TIME + 9, { x: g.x, p, w: { hat: t > 9.3 && t < 36 ? 0 : 1 } });
        A.ground = t > 6.4 && t < 56.8;
      }
      camp(A, s, t, TIME, (1 - I(2.5, 3.8, t)) * (t < 40 ? 1 : 0) + I(58, 59.8, t));
      /* the hat: off the head, over the fly, in his hands with the light inside, on again */
      const light = t > 19.2 && t < 30 ? 0.75 + 0.25 * Math.sin(t * 2.3) : 0;
      if (t > 9.3 && t < 37)
        A.after = facing(1, (v) => {
          const q = v.q,
            c = v.c;
          if (t < 17.7 || t > 33.2) {
            R.hatOn(q, v.K);
            return;
          }
          const vd =
            t < 19
              ? mix(0, 0.3, I(17.7, 18.3, t))
              : t < 21.2
                ? 0.35 * (1 - I(19, 19.2, t))
                : t < 22.6
                  ? PI * I(21.4, 22.5, t)
                  : t < 32.4
                    ? PI
                    : PI * (1 - I(32.4, 33.2, t));
          const h = q.handL,
            up = t >= 21.2 && t < 32.8;
          if (light > 0) {
            const z = I(21.3, 22.4, t) * (1 - I(28.4, 29.6, t)),
              x = h[0] + 2,
              y = h[1] + (up ? 5 : -2),
              g2 = c.createRadialGradient(x, y, 0, x, y, 34);
            g2.addColorStop(0, `rgba(214,246,130,${0.42 * light * z})`);
            g2.addColorStop(0.4, `rgba(170,226,90,${0.14 * light * z})`);
            g2.addColorStop(1, 'rgba(120,200,70,0)');
            c.fillStyle = g2;
            c.fillRect(x - 34, y - 34, 68, 68);
          }
          V.at(
            mix(h[0] + 2, q.head[0], I(32.8, 33.2, t)),
            mix(h[1] + (up ? 3 : 1), q.head[1] + 3, I(32.8, 33.2, t)),
            vd,
            () => V.hat(v.K),
          );
        });
      const lz = (1 - I(2.6, 3.7, t)) * (t < 40 ? 1 : 0) + I(58.6, 59.8, t);
      if (!bed && (t < 4.8 || t > 57.4)) lyingHat(A, lz, +(t > 3.7 && t < 9));
      if (!bed && (t < 13 || t > 44)) warm(A, g);
      /* the swarm lies on two canvases: one behind him, the other in front */
      const strength = I(5, 9, t) * (1 - I(54, 60, t)),
        many = 1 + I(29.5, 36, t) * 1,
        out = clamp((t - 28.6) / 6);
      for (const part of [0, 1])
        A.thing('fireflies' + part, {
          w: 440,
          h: 210,
          ox: 20,
          oy: 190,
          x: s.x,
          y: groundAt(s, s.x + 150),
          edge: 0,
          behind: !part,
          draw: (v) => {
            const c = v.c;
            for (let i = 1; i < N; i++) {
              if (i % 2 !== part) continue;
              const lit = i < 11 ? 1 : clamp((t - 29.5 - (i - 11) * 0.42) / 2);
              if (lit <= 0) continue;
              const [x, y, a] = flightOf(i, t),
                rising = out > 0 ? I(30, 40, t) * 46 * R.tr(i, 6) : 0;
              R.firefly(c, x, y + rising - (1 - lit) * 20, a * strength * lit * 0.95);
            }
            if (part === 1 && (t < 19.25 || t > 28.9)) {
              let x,
                y,
                a = 0.55 + 0.45 * Math.sin(t * 2.3);
              if (t < 19.25) {
                const w = I(10, 15, t);
                const [x0, y0] = flightOf(3, t);
                x = mix(x0, FX + 0.0, w) + Math.sin(t * 1.3) * 3 * (1 - I(17, 18.5, t));
                y = mix(y0, 26, w) + Math.sin(t * 1.9) * 2.4;
                a = mix(a, 0.95, w);
              } else {
                const w = t - 28.9;
                x = FX - 27 + 16 + Math.sin(w * 1.5) * (4 + 4 * w) + w * 5;
                y = 66 + w * 11 + w * w * 0.6;
                a = clamp(w * 3) * (0.7 + 0.3 * Math.sin(t * 2.3));
              }
              R.firefly(c, x, y, a * I(6, 9, t) * (1 - I(38, 42, t)));
            }
          },
        });
    },
  };
})();
