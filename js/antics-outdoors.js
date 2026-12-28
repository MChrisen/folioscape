// He walks out of the picture and comes back with something: a stepladder, a balloon, a Christmas tree.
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
/* the trip out and home. sd: the side he goes out to, D: how far it is. The time after that is counted from when he is home again */
const OUT = 86,
  HOME = 74;
export const trip = (s, away = 4.5) => {
  const high = s.x > 900,
    D = (high ? 1920 - s.x : s.x) + 95,
    out = 1 + D / OUT + 0.7,
    home = out + away + Math.max(0, 3.5 - D / 60),
    T = home + D / HOME + 0.7;
  return { sd: high ? 1 : -1, D, out, home, T };
};
const onShaft = (p) => {
  const n = neckOf(p),
    c = Math.cos(p.ga),
    s = Math.sin(p.ga);
  if (p.nv > 0) {
    p.lhx = mix(p.lhx, p.gx + c * p.gn - n[0], p.nv);
    p.lhy = mix(p.lhy, p.gy + s * p.gn - n[1], p.nv);
  }
  if (p.nf > 0) {
    p.rhx = mix(p.rhx, p.gx + c * p.gf - n[0], p.nf);
    p.rhy = mix(p.rhy, p.gy + s * p.gf - n[1], p.nf);
  }
  return p;
};
/* ---- the ladder ---- he wants to see how the rest of the day will turn out. A little bird has the same idea */
const SX = -46,
  SH = 94; /* the ladder's place and height: he climbs it while looking away from the side he came from */
const stepP = (n) => {
  const f = n / 6,
    a = 23.2;
  return [-a * (1 - f) - 1.5 * f, SH * f];
};
export const ladder = {
  id: 'ladder',
  time: 78,
  can: (s) => free(s) && !s.night && s.dry && Math.abs(s.d) < 4 && (s.x > 1000 || s.d < 1.6),
  step(t, A, s) {
    const q0 = trip(s),
      { D } = q0,
      inward = -q0.sd,
      u = t - q0.T,
      TIME = q0.T + 41,
      sd = inward; /* in the act's own direction he comes from the left and looks to the right */
    const X0 = -SX,
      foot = X0 - 25; /* the ladder stands in front of him */
    const g =
      t < q0.home
        ? route(t, [
            [1, 0],
            [q0.out, -D],
          ])
        : route(t, [
            [q0.home, -D],
            [q0.T, 0],
            [q0.T + 3.2, 0],
            [q0.T + 4.4, foot + 0.5],
            [q0.T + 30.6, foot + 0.5],
            [q0.T + 31.6, foot - 8],
            [q0.T + 35.8, foot - 8],
            [q0.T + 38, 0],
          ]);
    const CARRY = pose({ ...SIDE, nod: 0.02, LH: [13, 66], RH: [-9, 60] }),
      JERK = Math.max(0, Math.sin(g.x * 0.23)) * 1.2 * g.a;
    /* the climb: eight moves, hand and foot alternate. h: how high his feet have got */
    const op = keyedNumber(u, [
        [4.6, 0],
        [5.6, 1],
        [6.6, 2],
        [7.6, 3],
        [8.6, 4],
        [9.6, 5],
        [10.8, 6],
        [24, 6],
        [25, 5],
        [25.9, 4],
        [26.8, 3],
        [27.7, 2],
        [28.6, 1],
        [29.6, 0],
      ]),
      on = u > 4.6 && u < 29.6,
      n = Math.floor(op + 1e-6),
      fr = op - n,
      A0 = stepP(n),
      A1 = stepP(Math.min(6, n + 1)),
      lf = ease('s', fr),
      arc = Math.sin(fr * PI) * 5;
    const BLOB = pose({ ...SIDE, lean: 0.16, nod: -0.12 }),
      ABOVE = pose({ v: 0.35, lean: -0.02, by: 41, lhx: -10, lhy: -24, rhx: 10, rhy: -24, lfx: -4, rfx: 4.4 }),
      SHADE = pose({ ...SIDE, lean: 0.05, nod: 0.02, LH: [8.5, 79], lfx: -4, rfx: 4.4, elbowL: -1 }),
      LOOK = pose({ ...SIDE, lean: 0.07, nod: 0.03, LH: [14, 75.5], RH: [24, 75.5], lfx: -4, rfx: 4.4 }),
      FORWARD = pose({ ...SIDE, bx: -2.5, lean: 0.24, nod: -0.13, LH: [17, 73], RH: [27, 73], lfx: -4, rfx: 4.4 }),
      AWAY = pose({ ...SIDE, bx: -1, by: 39.5, lean: -0.24, nod: -0.05, LH: [4, 64], RH: [13, 69], lfx: -4, rfx: 4.4 }),
      WAVE = pose({ v: 0.6, bx: -1, by: 39.5, lean: -0.18, lhx: -19, lhy: 4, rhx: 19, rhy: 1, lfx: -4, rfx: 4.4 });
    let p;
    if (t < q0.out + 1)
      p = keyframes(t, [
        [0, REST],
        [1, REST],
        [1.8, SIDE],
      ]);
    else if (u < 0) p = { ...CARRY };
    else
      p = keyframes(u, [
        [0, CARRY],
        [0.5, pose({ ...CARRY, by: 38, lean: 0.1 })],
        [1.3, pose({ ...SIDE, by: 39, lean: 0.1, LH: [21, 66], RH: [17, 46] })],
        [2.4, pose({ ...SIDE, lean: 0.16, LH: [21, 58], RH: [20, 48] })],
        [3.3, SIDE],
        [4.4, BLOB],
        [10.4, BLOB],
        [11.2, ABOVE],
        [12.3, ABOVE],
        [12.8, SHADE],
        [14.4, SHADE],
        [15.1, LOOK],
        [17.6, LOOK],
        [18.6, FORWARD],
        [20.3, FORWARD],
        [20.65, AWAY, 'u'],
        [21, { ...WAVE, lean: -0.26, bx: -3 }, 'u'],
        [21.5, { ...WAVE, lean: 0.2, bx: 2, lhx: -18, lhy: -3, rhx: 18, rhy: 5 }],
        [22, { ...WAVE, lean: -0.12, lhy: 3, rhy: -2 }],
        [22.6, { ...WAVE, lean: 0.05, lhx: -15, lhy: -12, rhx: 15, rhy: -12 }],
        [23.3, ABOVE],
        [24.1, BLOB],
        [29.6, BLOB],
        [30.4, pose({ ...SIDE, v: 0.8 })],
        [31.8, pose({ ...SIDE, lean: 0.08, bx: -2, LH: [18, 62], RH: [19, 54] })],
        [32.5, pose({ ...SIDE, lean: 0.3, bx: 3, LH: [24, 60], RH: [24, 53], lfx: -9, rfx: 7 }), 'u'],
        [33.4, pose({ ...SIDE, lean: 0.12, lhx: 8, lhy: -16 })],
        [34.4, pose({ ...SIDE, by: 41, lhx: 7, lhy: -20, rhx: 7, rhy: -20 })],
        [34.7, pose({ ...SIDE, by: 41, lhx: 9, lhy: -16, rhx: 6, rhy: -19 })],
        [34.95, pose({ ...SIDE, by: 41, lhx: 6, lhy: -21, rhx: 9, rhy: -16 })],
        [35.2, pose({ ...SIDE, by: 41, lhx: 9, lhy: -16, rhx: 6, rhy: -19 })],
        [36, SIDE],
        [38.2, REST],
      ]);
    let y = 0;
    if (on) {
      const teeter = u > 10.8 && u < 24 ? 0 : 1,
        F0 = [A0[0] - foot - 26 + 1, A0[1]],
        vertical = mix(A0[1], A1[1], lf);
      y = vertical;
      const dx = mix(A0[0], A1[0], lf) + X0 - foot - 1.5,
        z = I(4.6, 5.2, u) * (1 - I(29, 29.6, u));
      p.bx += dx * 1 * z - 2 * teeter * z;
      p.lfx += dx * z;
      p.rfx += dx * z;
      if (teeter) {
        const h = n % 2,
          rest = mix(A0[1], A1[1], fr) - vertical;
        /* one leg is on the step above while the other follows */ const up1 = ease('s', clamp(fr * 1.9)),
          up2 = ease('s', clamp(fr * 1.9 - 0.9)),
          a = [
            A0[1] + (A1[1] - A0[1]) * up1 - vertical + Math.sin(clamp(fr * 1.9) * PI) * 4,
            A0[1] + (A1[1] - A0[1]) * up2 - vertical + Math.sin(clamp(fr * 1.9 - 0.9) * PI) * 4,
          ],
          b = [mix(A0[0], A1[0], up1), mix(A0[0], A1[0], up2)].map((x) => x + X0 - foot + 1);
        const [k1, k2] = h ? ['rf', 'lf'] : ['lf', 'rf'];
        p[k1 + 'y'] = mix(p[k1 + 'y'], 1.6 + a[0], z);
        p[k2 + 'y'] = mix(p[k2 + 'y'], 1.6 + a[1], z);
        p[k1 + 'x'] = mix(p[k1 + 'x'], b[0] + (h ? 1 : -1), z);
        p[k2 + 'x'] = mix(p[k2 + 'x'], b[1] + (h ? -1 : 1), z);
        /* the hands grip the edge of the ladder higher up */ const m = neckOf(p),
          grip = (k) => {
            const H = Math.min(SH + 4 + Math.max(0, vertical - 52), vertical + 52 + k * 5),
              f = H / SH;
            return [-23.2 * (1 - Math.min(1, f)) - 1.5 + X0 - foot, H - vertical];
          },
          w1 = grip(Math.sin(op * PI) * 1),
          w2 = grip(-Math.sin(op * PI) * 1),
          zz = z * (1 - I(5.2, 6, op));
        p.lhx = mix(p.lhx, w1[0] - m[0], zz);
        p.lhy = mix(p.lhy, w1[1] - m[1], zz);
        p.rhx = mix(p.rhx, w2[0] - m[0], zz);
        p.rhy = mix(p.rhy, w2[1] - m[1], zz);
      }
    }
    const wobble = u > 20.6 && u < 23.2 ? Math.sin((u - 20.6) * 7) * 0.055 * Math.exp(-(u - 20.6) * 0.9) : 0;
    if (on)
      y = Math.max(
        0,
        y + (groundAt(s, s.x + sd * g.x) - groundAt(s, s.x + sd * X0)) * I(4.6, 5.8, u) * (1 - I(28.4, 29.6, u)),
      ); /* the steps follow the foot of the ladder, not his own */
    p = walk(p, g, { arms: t < q0.out + 1 || u > 35 ? 1 : 0 });
    place(A, s, t, TIME, { sd, x: g.x + (on ? wobble * -90 : 0), y, p });
    A.ground = y < 2;
    if (g.x < -D + 2) A.sight = 0;
    /* the ladder: on his shoulder, raised, and finally tipped over behind the edge */
    if (t > q0.home && u < 1.35)
      A[u < 0.2 ? 'before' : 'after'] = facing(sd, (v) => {
        const r = I(0.1, 1.3, u),
          q = v.q;
        V.at(
          mix(1, X0 - g.x - 0.5, r),
          mix(q.neck[1] - 1 + JERK, 0, r),
          mix(0.07 + 0.02 * Math.sin(g.x * 0.23), PI / 2, r),
          () => V.at(mix(-46, 0, r), mix(-2, 0, r), -PI / 2, () => R.ladder(v.c, v.K, 0, SH)),
        );
      });
    if (u >= 1.35 && u < 36.5) {
      const b = clamp((u - 32.3) / 1.25),
        topple = b * b * 1.52,
        X = s.x + sd * X0,
        down = I(33.3, 34.1, u) * 30;
      A.thing('ladder', {
        w: 250,
        h: 190,
        ox: 125,
        oy: 130,
        x: X,
        y: groundAt(s, X) + down,
        behind: true,
        clip: u > 32.2,
        mirror: sd < 0,
        alpha: 1 - I(35.4, 36.2, u),
        key: u < 3.4 || u > 32 || wobble || (u > 20 && u < 23.4) ? undefined : 's',
        draw: (v) =>
          V.at(23 * (wobble > 0 ? -1 : 1), 0, wobble, () =>
            V.at(-23 * (wobble > 0 ? -1 : 1), 0, 0, () =>
              V.at(23 * (b > 0 ? 1 : 0), 0, -topple, () =>
                V.at(-23 * (b > 0 ? 1 : 0), 0, 0, () => {
                  R.ladder(v.c, v.K, I(1.5, 2.6, u), SH);
                  if (b <= 0) R.foot(v, 24);
                }),
              ),
            ),
          ),
      });
    }
    /* the telescope is pulled out in three clicks */
    if (u > 13.6 && u < 24.4) {
      const out = (I(14.7, 14.85, u) + I(15.2, 15.35, u) + I(15.7, 15.85, u)) / 3,
        al = I(13.8, 14.3, u) * (1 - I(23.6, 24.2, u)),
        f = A.after;
      A.after = facing(sd, (v) => {
        const q = v.q,
          z = I(14.4, 15, u) * (1 - I(20.35, 20.7, u)),
          a = 0.02 + 0.05 * Math.sin(u * 0.9) * z;
        v.c.globalAlpha = al;
        V.at(mix(q.handL[0] - 7, q.head[0] + 4.6, z), mix(q.handL[1] + 1, q.head[1] + 0.6, z), mix(-0.5, a, z), () =>
          R.binoculars(v.c, v.K, out * (1 - I(22.8, 23.6, u))),
        );
        v.c.globalAlpha = 1;
      });
    }
    /* the little bird sits down at the tip of the telescope and looks in */
    const B = [17.4, 19.2, 20.9, 24.6];
    if (u > B[0] && u < B[3]) {
      const a = clamp((u - B[0]) / (B[1] - B[0])),
        sit = u >= B[1] && u < B[2],
        w = u - B[2],
        m = [36, SH + 77.5],
        bx =
          u < B[2] ? m[0] + 150 * (1 - a) ** 1.5 + (sit ? -3 + 0.6 * Math.sin(u * 2) : 0) : m[0] + w * 62 + w * w * 22,
        by = u < B[2] ? m[1] + 70 * (1 - a) ** 1.4 - 10 * Math.sin(a * PI) : m[1] + w * 30 + w * w * 6,
        X = s.x + sd * (X0 - 1.5 + bx);
      A.thing('smallBird', {
        w: 60,
        h: 60,
        ox: 30,
        oy: 30,
        x: X,
        y: groundAt(s, s.x + sd * X0) - by - 3.2,
        mirror: (u < B[2] ? -sd : sd) < 0,
        alpha: I(B[0], B[0] + 0.6, u) * (1 - I(B[3] - 1.2, B[3], u)),
        draw: (v) =>
          V.at(0, 0, sit ? 0.05 : -0.12, () =>
            R.bird(v.c, v.K, 0.52, {
              and: 0,
              fold: u < B[2] ? I(B[1] - 0.15, B[1] + 0.1, u) : 1 - I(0, 0.12, w),
              beat: u * (u < B[1] ? 17 : 24),
              legs: sit ? 0.7 : 0,
              peck: sit ? (Math.sin(u * 6) > 0.3 ? -1.6 : 0.3) : 0,
              colour: '#5b4a3c',
              head: '#4a3a30',
              belly: '#b98a5a',
            }),
          ),
      });
    }
  },
};
/* ---- the balloon ---- he comes home with a red balloon, and it takes him up to see the view */
const hover = (u) => [
  keyedNumber(u, [
    [3.1, 0],
    [3.7, 7, 'u'],
    [4.35, 0, 'i'],
    [5.4, 0],
    [6.6, 14],
    [9.5, 62],
    [13.5, 116],
    [17.5, 128],
    [21, 114],
    [26, 48],
    [29.3, 7],
    [30.2, 0],
    [30.7, 4.6, 'u'],
    [31.2, 0, 'i'],
  ]),
  keyedNumber(u, [
    [5.4, 0],
    [13, 40],
    [18.5, 64],
    [25, 26],
    [30, 0],
  ]),
];
export const balloon = {
  id: 'balloon',
  time: 80,
  can: (s) => free(s) && !s.night && s.dry && s.d > -0.6 && s.d < (s.x > 1000 ? 4 : 1.3),
  step(t, A, s) {
    const q0 = trip(s, 5),
      { D } = q0,
      sd = -q0.sd,
      u = t - q0.T,
      TIME = q0.T + 43,
      g =
        t < q0.home
          ? route(t, [
              [1, 0],
              [q0.out, -D],
            ])
          : route(t, [
              [q0.home, -D],
              [q0.T, 0],
            ]);
    const HOLD = pose({ ...SIDE, RH: [9, 79] }),
      UP = pose({ v: 0.35, lean: -0.02, nod: -0.12, RH: [8, 86], rhy: 20 }),
      TIPTOE = pose({ ...UP, by: 45, lfy: 4.8, rfy: 5.2, RH: [8, 93], lhx: -15, lhy: -15 }),
      HANG = pose({
        v: 0.45,
        bx: -1.5,
        by: 42,
        lean: 0.05,
        nod: -0.06,
        lfx: -6,
        lfy: 2,
        rfx: 4,
        rfy: 4.6,
        RH: [9.5, 89],
        lhx: -10,
        lhy: -21,
      });
    let p =
      t < q0.out + 1
        ? keyframes(t, [
            [0, REST],
            [1, REST],
            [1.8, SIDE],
          ])
        : keyframes(u, [
            [-0.6, HOLD],
            [0.6, pose({ v: 0.5, RH: [9, 80], nod: -0.16 })],
            [2.2, UP],
            [3, TIPTOE],
            [3.4, { ...HANG, lhx: -19, lhy: -4, lfx: -9 }, 'u'],
            [4.35, TIPTOE],
            [4.7, pose({ ...UP, by: 37, RH: [9, 83], lhx: -12, lhy: -19 })],
            [5.4, TIPTOE],
            [6.6, { ...HANG, lhx: -19, lhy: -6 }],
            [8.4, HANG],
            [13.2, HANG],
            [14, { ...HANG, lhx: -3, lhy: 11 }],
            [14.7, { ...HANG, lhx: -21, lhy: 3, nod: 0.05 }],
            [17.6, { ...HANG, lhx: -20, lhy: 5, nod: 0.05 }],
            [18.4, { ...HANG, lhx: -3, lhy: 11 }],
            [19.2, HANG],
            [28.4, HANG],
            [30.1, TIPTOE],
            [30.7, TIPTOE],
            [31.3, pose({ ...UP, by: 36, RH: [9, 82], lhx: -13, lhy: -18 })],
            [32.2, UP],
            [33.4, UP],
            [33.7, { ...UP, rhy: 22, nod: -0.24 }],
            [34.6, pose({ v: 0.25, lean: -0.06, nod: -0.28, rhx: 13, rhy: 6 })],
            [36, pose({ v: 0.2, lean: -0.06, nod: -0.32 })],
            [38.4, pose({ v: 0.2, lean: -0.06, nod: -0.34, lhx: -3, lhy: 12 })],
            [39.2, pose({ v: 0.15, lean: -0.06, nod: -0.3, lhx: -19, lhy: 4 })],
            [40.4, pose({ v: 0.15, lean: -0.04, nod: -0.2, lhx: -3, lhy: 11 })],
            [41.3, REST],
          ]);
    /* never so high that the balloon reaches up into the texts */ const ceiling = clamp(
        (groundAt(s, s.x) - (s.x < 1000 ? 365 : s.x > 1400 ? (s.special === 'visitor' ? 345 : 275) : 60) - 150) / 128,
        0.4,
        1,
      ),
      [y0, dx] = u > 0 ? hover(u) : [0, 0],
      y = y0 > 7.01 ? 7 + (y0 - 7) * ceiling : y0,
      air = I(1, 9, y);
    if (air > 0) {
      const f = u * 2.1;
      p.lfx += (Math.sin(f) * 6.5 - 1) * air;
      p.rfx += -Math.sin(f) * 6.5 * air;
      p.lfy += (1.8 + 2.6 * Math.max(0, Math.cos(f))) * air - 1.6 * air;
      p.rfy += (1.8 + 2.6 * Math.max(0, -Math.cos(f))) * air - 1.6 * air;
      p.lean += 0.035 * Math.sin(u * 1.3) * air;
    }
    p = walk(p, g, { arms: t < q0.out + 1 ? 1 : 0 });
    if (t > q0.out + 1 && g.a > 0) {
      p.lhx = mix(p.lhx, -9 * Math.cos(g.x * 0.115) + 1.8, g.a);
      p.lhy = mix(p.lhy, -23, g.a);
    }
    const own = u > 12 && u < 43 && !s.christmas;
    place(A, s, t, TIME, { sd, x: g.x + dx, y, p, w: { hat: own && u < 41.3 ? 0 : 1 } });
    if (g.x < -D + 2) A.sight = 0;
    A.ground = y < 2;
    /* he raises his hat up there, and once more to the balloon */
    if (own) {
      const h1 = Math.min(1, I(14, 14.15, u) * (1 - I(18.25, 18.4, u)) + I(38.4, 38.55, u) * (1 - I(40.25, 40.4, u)));
      A.after = facing(sd, (v) =>
        h1 < 0.5
          ? R.hatOn(v.q, v.K)
          : V.at(v.q.handL[0] - 1.6, v.q.handL[1] + 2.6, 0.42 + 0.1 * Math.sin(u * 5), () => V.hat(v.K)),
      );
    }
    /* the balloon */
    if (t > q0.home - 0.5 && u < 62) {
      const loose = 33.5,
        q = skeleton(p),
        hx = q.handR[0] + g.x + dx,
        hy = q.handR[1] + y,
        T = s.T,
        sv = Math.sin(t * 1.1) * 5 + Math.sin(t * 0.63 + 1) * 4,
        op = (v) => {
          const L = 72;
          return [hx - g.a * 22 + sv * 0.8 + 2, hy + L - g.a * 4 + Math.sin(t * 1.7) * 1.2];
        };
      let [bx, by] = op();
      const w = u - loose;
      if (w > 0) {
        bx += sd * (w * 9 + w * w * 1.5);
        by += w * 15 + w * w * 2.5;
      }
      const yg = groundAt(s, s.x + sd * (g.x + dx)),
        X = s.x + sd * bx;
      A.thing('balloon', {
        w: 120,
        h: 150,
        ox: 60,
        oy: 34,
        x: X,
        y: yg - by,
        mirror: sd < 0,
        scale: w > 0 ? mix(1, 0.42, clamp(w / 13)) : 1,
        alpha: w > 0 ? 1 - I(8.5, 12.5, w) : 1,
        draw: (v) => {
          const c = v.c,
            ex = w > 0 ? Math.sin(w * 2.1) * 3 - sd * 4 * Math.min(1, w) : hx - bx,
            ey = w > 0 ? -68 : hy - by;
          c.strokeStyle = V.css(v.K.white, 0.72);
          c.lineWidth = 0.75;
          c.beginPath();
          c.moveTo(0, -20);
          if (w > 0) c.bezierCurveTo(Math.sin(w * 2.3) * 4, -34, Math.sin(w * 2.3 + 1.4) * 6, -52, ex, ey);
          else c.quadraticCurveTo(ex * 0.35 + Math.sin(t * 2.1) * 2.5, ey * 0.55 - 6, ex, ey);
          c.stroke();
          V.at(0, 0, -0.1 * Math.sin(t * 1.1) - (w > 0 ? sd * 0.1 : -g.a * 0.18), () => R.balloon(c, v.K, 14.5));
        },
      });
    }
  },
};
/* ---- the Christmas tree ---- only in December */
const GX = -62,
  GH = 134;
export const christmasTree = {
  id: 'christmasTree',
  time: 81,
  demo: { result: 0.7, time: 'evening', special: 'december' },
  can: (s) => !s.theme && !!s.december && !s.night && s.d > -3.5 && s.d < (s.x > 1000 ? 4 : 2.4),
  step(t, A, s) {
    const q0 = trip(s, 5),
      { D } = q0,
      sd = -q0.sd,
      u = t - q0.T,
      TIME = q0.T + 46,
      g =
        t < q0.home
          ? route(t, [
              [1, 0],
              [q0.out, -D],
            ])
          : route(t, [
              [q0.home, -D],
              [q0.T, -22],
              [q0.T + 8.4, -22],
              [q0.T + 9.4, -32],
              [q0.T + 16.2, -32],
              [q0.T + 19.2, -102],
              [q0.T + 23.6, -102],
              [q0.T + 28, 0],
            ]);
    const PULL = pose({ ...SIDE, lean: 0.24, nod: -0.08, LH: [7, 62], RH: [2, 66], bx: -1 }),
      TAKE = pose({ v: -1, bx: 2, by: 36, lean: -0.25, lfx: -7, rfx: 9, LH: [-15, 40], RH: [-18, 34] }),
      HEAVE = pose({ v: -1, bx: 7, by: 35, lean: 0.22, nod: -0.1, lfx: -6, rfx: 9, LH: [-9, 56], RH: [-11, 50] }),
      FLIP = pose({ ...SIDE, v: -1, lean: -0.02, lhx: -2, rhx: -3 }),
      HA = (h, x = -17) =>
        pose({
          v: -1,
          lean: -0.05 - (h > 70 ? 0.03 : 0),
          nod: h > 70 ? 0.18 : 0,
          by: h > 80 ? 43 : h < 40 ? 30 : 41,
          LH: [x, h],
          RH: [x + 4, h - 7],
          lfx: -4,
          rfx: 4,
        });
    const HB = (h, x = 17) => {
        const q = HA(h, -x);
        return { ...q, v: 1, lean: -q.lean, nod: -q.nod, lhx: -q.lhx, rhx: -q.rhx, lfx: -4, rfx: 4 };
      },
      ENJOY = pose({ v: -0.3, lean: 0.03, nod: 0.1, lhx: -3, lhy: -24, rhx: 3, rhy: -24, elbowL: 1, elbowR: 1 });
    let p =
      t < q0.out + 1
        ? keyframes(t, [
            [0, REST],
            [1, REST],
            [1.8, SIDE],
          ])
        : keyframes(u, [
            [-0.4, PULL],
            [0.5, PULL],
            [1.4, TAKE],
            [2, TAKE],
            [3.6, HEAVE, 's'],
            [4.3, FLIP],
            [8.4, FLIP],
            [9.6, HA(34)],
            [10.2, HA(30)],
            [10.9, HA(52)],
            [11.4, HA(49)],
            [12.2, HA(66)],
            [12.7, HA(63)],
            [13.6, HA(82)],
            [14.3, HA(80)],
            [15.2, FLIP],
            [16.2, FLIP],
            [19.2, SIDE],
            [19.8, HB(76)],
            [20.5, HB(73)],
            [21.2, pose({ ...SIDE, RH: [4, 44] })],
            [21.8, pose({ ...SIDE, by: 36, lean: -0.18, nod: -0.3, LH: [-12, 46], RH: [4, 44] })],
            [22.12, pose({ ...SIDE, by: 43.5, lean: 0.1, nod: -0.34, LH: [15, 86], RH: [4, 44], lfy: 3.5 }), 'i'],
            [23.2, pose({ ...SIDE, nod: -0.36, LH: [10, 82], lean: -0.06 })],
            [23.9, SIDE],
            [28, SIDE],
            [29.2, ENJOY],
            [40, ENJOY],
            [41.4, pose({ v: -0.2, nod: 0.05, RH: [7, 82] })],
            [42.2, pose({ v: -0.2, nod: 0.12, RH: [7, 80] })],
            [43.4, REST],
          ]);
    p = walk(p, g, { arms: t < q0.out + 1 || (u > 9 && u < 9.4) || (u > 16 && u < 19) || u > 24 ? 1 : 0 });
    place(A, s, t, TIME, { sd, x: g.x, p });
    if (g.x < -D + 2) A.sight = 0;
    A.ground = true;
    const alf = 1 - I(37, 42, u),
      X0 = s.x + sd * GX;
    if (t > q0.home && alf > 0) {
      const loose = I(0.7, 1.7, u),
        rise = keyedNumber(u, [
          [1.9, 0],
          [3.7, 1],
          [4.1, 0.965],
          [4.5, 1.01],
          [4.9, 1],
        ]),
        sl = Math.sin(g.x * 0.115 * 2) * 1.3 * g.a,
        q = skeleton(p),
        bx = mix(g.x + q.neck[0] + 1, GX, loose),
        by = mix(q.neck[1] - 1 + sl * 0.5, 0, loose) + 11 * loose * (1 - rise),
        L = GH * 0.97,
        vv = mix(PI + Math.asin(clamp((by - 9) / L, -0.9, 0.9)), PI - 0.01, loose),
        a = mix(vv, PI / 2, rise),
        X = s.x + sd * bx,
        br = I(3.9, 5.6, u) * (1 + 0.05 * Math.sin((u - 4) * 9) * Math.exp(-(u - 4) * 1.6) * (u > 4 ? 1 : 0));
      A.thing('christmasTree', {
        w: 340,
        h: 180,
        ox: 170,
        oy: 158,
        x: X,
        y: groundAt(s, X),
        behind: true,
        mirror: sd < 0,
        alpha: alf,
        key: u >= 6 ? 'g' : undefined,
        draw: (v) => {
          V.at(0, by, a - PI / 2, () => R.spruce(v.c, v.K, GH, br));
          if (u > 4) R.foot(v, 16);
        },
      });
    }
    /* the lights come on one by one as he hangs them up, and the star is tossed into place */
    if (u > 9.5 && alf > 0) {
      const n = keyedNumber(u, [
          [9.6, 0],
          [10.3, 3],
          [10.9, 3],
          [11.5, 6],
          [12.2, 6],
          [12.8, 9],
          [13.6, 9],
          [14.4, 13],
          [19.8, 13],
          [20.6, 19],
        ]),
        k = clamp((u - 22.05) / 1.05),
        sat = u > 23.1,
        ss = [mix(-102 + 15, GX, k), mix(84, GH * 1.012, k) + 58 * 4 * k * (1 - k) * 0.62],
        T = t;
      A.thing('christmasLights', {
        w: 200,
        h: 240,
        ox: 100,
        oy: 215,
        x: X0,
        y: groundAt(s, X0),
        edge: 0,
        behind: true,
        mirror: sd < 0,
        alpha: alf,
        draw: (v) => {
          const c = v.c;
          c.globalCompositeOperation = 'lighter';
          const h = clamp(n / 19) * (0.9 + 0.05 * Math.sin(T * 1.7));
          c.save();
          c.scale(1, 0.16);
          const g2 = c.createRadialGradient(0, -8, 0, 0, -8, 82);
          g2.addColorStop(0, `rgba(255,176,90,${0.34 * h})`);
          g2.addColorStop(1, 'rgba(255,150,60,0)');
          c.fillStyle = g2;
          c.fillRect(-90, -90, 180, 180);
          c.restore();
          R.SPRUCE_LIGHTS.forEach(([x, f], i) => {
            const a = clamp(n - i) * (0.8 + 0.2 * Math.sin(T * (1.1 + R.tr(i, 2)) + i * 2));
            R.glint(c, x * GH, GH * (0.055 + 0.9 * f), a, 8.5);
          });
          if (u > 21.3) {
            const a = I(21.3, 21.7, u),
              [x, y] =
                u < 22.05 ? [-102 - GX + skeleton(p).handL[0] + 2, skeleton(p).handL[1] + 3] : [ss[0] - GX, ss[1]];
            R.glint(c, x, y, 0.75 * a, sat ? 20 : 11);
            c.globalCompositeOperation = 'source-over';
            c.save();
            c.translate(x, y);
            R.star(c, (sat ? 7.4 : 5.6) + 0.3 * Math.sin(T * 1.9), sat ? 0 : -u * 7);
            c.restore();
          }
        },
      });
    }
  },
};
