// The hunt, the hat and the stepladder.
import { V } from './man.js';
import {
  REST,
  SIDE,
  pose,
  skeleton,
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
const PROUD = pose({ by: 41, lean: -0.05, nod: -0.05, lhx: -11, lhy: -24.5, rhx: 11, rhy: -24.5 }),
  SHRUG = pose({ by: 41.3, nod: 0.14, lhx: -17.5, lhy: -10.5, rhx: 17.5, rhy: -10.5, elbowL: -1, elbowR: -1 });
/* the hands on something long that lies in p.gx,p.gy at the angle p.ga. gn, gf: where on it the two hands hold · nv, nf: how much they hold */
const onShaft = (p) => {
  const n = neckOf(p),
    c = Math.cos(p.ga),
    s = Math.sin(p.ga);
  if (p.nv > 0) {
    p.lhx = mix(p.lhx, p.gx + c * p.gn - n[0], p.nv);
    p.lhy = mix(p.lhy, p.gy + s * p.gn - 1 - n[1], p.nv);
  }
  if (p.nf > 0) {
    p.rhx = mix(p.rhx, p.gx + c * p.gf - n[0], p.nf);
    p.rhy = mix(p.rhy, p.gy + s * p.gf - 1 - n[1], p.nf);
  }
  return p;
};
/* ---- the hunt ---- */
const SHOT = 10.2,
  FX = 134,
  FS = 11.55;
/* the bird's path measured from his place: x and height above the land */
const birdsB = (t) => {
  if (t < SHOT) {
    const u = (t - 2.2) / (SHOT - 2.2);
    return [mix(-690, 72, u), 176 + 16 * Math.sin(u * 5.2) + 10 * Math.sin(u * 2.1), 0.06 * Math.cos(u * 5.2)];
  }
  if (t < FS) {
    const w = t - SHOT,
      h = 176 + 16 * Math.sin(5.2) + 10 * Math.sin(2.1),
      D = FS - SHOT,
      a = (2 * (h - 3 + 26 * D)) / (D * D);
    return [72 + (FX - 72) * (1 - (1 - w / D) ** 1.5), h + 26 * w - (a * w * w) / 2, -w * w * 2.1 - w * 0.6];
  }
  const w = t - FS,
    b =
      w < 0.42
        ? 17 * 4 * (w / 0.42) * (1 - w / 0.42)
        : w < 0.64
          ? 4 * 4 * ((w - 0.42) / 0.22) * (1 - (w - 0.42) / 0.22)
          : 0;
  return [FX + 9 * (1 - Math.exp(-w * 4)), b + 3, 0];
};
export const hunt = {
  id: 'hunt',
  time: 39,
  can: (s) => free(s) && !s.night && s.dry && s.d < 1.2 /* any higher and the bird would fly across the numbers */,
  step(t, A, s) {
    const sd = s.x > 1500 ? -1 : 1,
      g = route(t, [
        [12.6, 0],
        [14.9, FX - 26],
        [20, FX - 26],
        [20.6, FX - 36],
        [31, FX - 36],
        [34, 0],
      ]),
      b = birdsB(t);
    const G0 = { gx: 4, gy: 30, ga: 1.45, gn: 0, gf: 17, nv: 0, nf: 0 },
      STAND = { ...REST, ...G0 },
      UPRIGHT = { gx: 18, gy: 16.5, ga: 1.56, gf: 28, gn: 0, nv: 0, nf: 1 };
    const PULL = pose({ ...G0, v: 0.4, lean: 0.08, gx: 3, gy: 36, nv: 0.2, nf: 1, gf: 8 }),
      FORWARD = pose({ ...G0, v: 0.3, gx: 8, gy: 50, ga: 0.9, nv: 1, nf: 1 }),
      DOWN = pose({ ...SIDE, ...G0, by: 40.5, gx: 5, gy: 45, ga: -0.5, nv: 1, nf: 1 }),
      QUIET = pose({ ...SIDE, ...G0, ...UPRIGHT }),
      BAR = pose({ ...SIDE, ...G0, ...UPRIGHT, lean: 0.15, nod: 0.36, LH: [7, 52] }),
      OVER = pose({ ...SIDE, ...G0, ...UPRIGHT, by: 39.5, lean: -0.17, nod: 0.05, LH: [13, 56] });
    const LOOK_RUN = pose({
        ...SIDE,
        v: 0.8,
        ...G0,
        lean: 0.12,
        nod: 0.34,
        gx: 10,
        gy: 40,
        ga: 1.9,
        nv: 0,
        nf: 1,
        gf: 20,
        LH: [4, 54],
      }),
      SHOULDER = pose({ ...G0, v: 0.2, gx: 5, gy: 55, ga: 2.45, nv: 0, nf: 1, gf: 3 });
    let p = keyframes(t, [
      [0, STAND],
      [1.2, STAND],
      [1.9, pose({ ...G0, v: -0.75, nod: -0.12 })],
      [2.9, pose({ ...G0, v: -0.75, nod: -0.12 })],
      [3.6, PULL],
      [4.4, FORWARD],
      [5.2, FORWARD],
      [SHOT + 0.9, pose({ ...SIDE, ...G0, v: 0.7, nod: -0.1, gx: 4, gy: 56, ga: 0.75, nv: 1, nf: 1 })],
      [SHOT + 2, DOWN],
      [14.9, DOWN],
      [15.6, QUIET],
      [16.2, pose({ ...SIDE, ...G0, ...UPRIGHT, LH: [6, 79] })],
      [16.8, BAR],
      [20, BAR],
      [20.35, OVER, 'u'],
      [25, { ...OVER, nod: -0.18 }],
      [25.9, pose({ ...SIDE, ...G0, ...UPRIGHT, LH: [5, 80] })],
      [26.6, QUIET],
      [27.5, LOOK_RUN],
      [29.1, LOOK_RUN],
      [29.7, { ...SHRUG, ...G0, gx: 20, gy: 45, ga: 1.3, nf: 1, gf: 3 }],
      [30.5, { ...SHRUG, ...G0, gx: 20, gy: 45, ga: 1.3, nf: 1, gf: 3 }],
      [31.3, SHOULDER],
      [34.2, SHOULDER],
      [35.2, PULL],
      [36.2, STAND],
    ]);
    /* the aim follows the bird, a little ahead of it */
    const n = neckOf(p),
      m = t < SHOT ? birdsB(Math.min(SHOT, t + 0.14)) : birdsB(SHOT),
      sg = I(4.7, 5.7, t) * (1 - I(SHOT + 0.25, SHOT + 1, t));
    if (sg > 0) {
      const a = Math.atan2(m[1] - 60, m[0]),
        k = t > SHOT ? Math.exp(-(t - SHOT) * 5) * (1 - Math.exp(-(t - SHOT) * 60)) : 0,
        c = Math.cos(a),
        q = { ...p };
      q.v = clamp(c * 1.5, -1, 1);
      q.lean = c * 0.1 - k * 0.34 * (c >= 0 ? 1 : -1);
      q.nod = -c * 0.12;
      q.bx = -3.5 * c - k * 5;
      q.lfx = -7 - k * 2;
      q.rfx = 6;
      q.by = 40;
      const nn = neckOf(q);
      q.gx = nn[0] + c * (7 - k * 7);
      q.gy = nn[1] - 3 + Math.sin(a) * (7 - k * 7);
      q.ga = a + k * 0.42;
      q.gn = 0;
      q.gf = 15;
      q.nv = 1;
      q.nf = 1;
      p = blendPose(p, q, sg);
    }
    p = walk(p, g, { arms: 0 });
    onShaft(p);
    const hat = t > 8.4 && t < 28.2 && !s.christmas;
    place(A, s, t, 39, { sd, x: g.x, p, w: { hat: hat && t < 27.2 ? 0 : 1 } });
    const weapon = (v) => V.at(p.gx, p.gy, p.ga, () => R.rifle(v.c, v.K)),
      forward = t > 3.75 && t < 35;
    if (t > 2.9 && t < 36)
      (forward ? 'after' : 'before') &&
        (A[forward ? 'after' : 'before'] = facing(sd, (v) => {
          if (!forward) {
            v.c.globalAlpha = I(2.9, 3.2, t) * (1 - I(35.5, 36, t));
          }
          weapon(v);
          v.c.globalAlpha = 1;
        }));
    if (hat) {
      const f = A.after,
        hop = t > SHOT ? Math.max(0, 9 * Math.sin(clamp((t - SHOT - 0.03) / 0.42) * PI)) : 0,
        ih = I(16.1, 16.25, t) * (1 - I(25.75, 25.95, t));
      A.after = facing(sd, (v) => {
        if (ih < 0.5) R.hatOn(v.q, v.K, hop, hop * 0.02);
        if (forward) weapon(v);
        if (ih >= 0.5)
          V.at(
            v.q.handL[0] + 2.4,
            v.q.handL[1] + mix(3.4, -2.5, I(16.2, 16.8, t) * (1 - I(25.1, 25.8, t))),
            mix(0, -1.25, I(16.2, 16.8, t) * (1 - I(25.1, 25.8, t))),
            () => V.hat(v.K),
          );
      });
    }
    /* the bird: flies, falls, lies, thinks it over and goes on its way */
    if (t > 2.2 && t < 31) {
      let [x, y, r] = b,
        o = { beat: t * 13, fold: 0 };
      const equal = t > FS;
      if (t > SHOT && !equal) {
        r = -(t - SHOT) * 3.2;
        o = { beat: 1.2 + Math.sin(t * 9) * 0.5, fold: 0.35, peck: -1 };
      }
      if (equal) {
        const op = I(20, 20.5, t);
        r = mix(-PI, -2 * PI, op);
        y = b[1] + (op < 1 ? Math.sin(op * PI) * 5 + (1 - op) * 0.8 : 3.4 * 1);
        o = {
          beat: 0,
          fold: 1,
          legs: op > 0.5 ? 1 : 0.9,
          peck: t > 20.7 && t < 22.2 ? (Math.sin(t * 4) > 0 ? 1 : -0.6) : 0,
        };
        if (t < 20 && t > 18.7) o.legs = 0.9 + 0.25 * Math.max(0, Math.sin((t - 18.7) * 14));
        if (t > 21 && t < 21.6) r += 0.16 * Math.sin(t * 60);
        const leaving = clamp((t - 22.3) / 1.7);
        x += 26 * leaving;
        if (t > 22.3 && t < 24) {
          y += Math.abs(Math.sin(t * 11)) * 1.2;
          r += 0.07 * Math.sin(t * 11);
        }
        if (t > 24) {
          const w = t - 24;
          x += 30 * w + 17 * w * w;
          y += 34 * w + 5 * w * w;
          r = -2 * PI + 0.32 * Math.exp(-w * 0.5);
          o = { beat: t * 17, fold: 1 - I(0, 0.18, w) };
        }
      }
      const X = s.x + sd * x,
        fa = 1 - I(28, 30.5, t);
      A.thing('huntedBird', {
        w: 70,
        h: 70,
        ox: 35,
        oy: 35,
        x: X,
        y: groundAt(s, equal && t < 24 ? X : s.x + sd * (equal ? FX : 0)) - y,
        mirror: sd < 0,
        scale: t > 24 ? mix(1, 0.55, I(24.5, 30, t)) : 1,
        alpha: I(2.2, 2.8, t) * fa,
        draw: (v) => V.at(0, 0, r, () => R.bird(v.c, v.K, 0.92, o)),
      });
    }
    const w = t - SHOT;
    if (w > 0) {
      const h = birdsB(SHOT);
      if (w < 4.2) {
        const a = Math.atan2(h[1] - 60, h[0]),
          mx = mix(p.gx + Math.cos(p.ga) * 41, Math.cos(a) * 51 - 1, I(0.0, 0.12, w)),
          my = mix(p.gy + Math.sin(p.ga) * 41, 61 + Math.sin(a) * 49, I(0.0, 0.12, w));
        A.thing('powder', {
          w: 170,
          h: 150,
          ox: 60,
          oy: 100,
          x: s.x + sd * mx,
          y: groundAt(s, s.x) - my,
          mirror: sd < 0,
          edge: 0,
          draw: (v) => {
            const q = w / 4.2;
            V.at(0, 0, a, () => {
              R.smoke(v.c, V.bl(v.K.hor, [1, 1, 1], 0.55), q, 13, 1.15, 3);
              if (w < 0.09) {
                const c = v.c,
                  G = c.createRadialGradient(2, 0, 0, 2, 0, 15);
                G.addColorStop(0, 'rgba(255,236,190,.95)');
                G.addColorStop(0.3, 'rgba(255,190,110,.5)');
                G.addColorStop(1, 'rgba(255,160,80,0)');
                c.fillStyle = G;
                c.fillRect(-14, -16, 34, 32);
              }
            });
          },
        });
      }
      if (w < 9)
        A.thing('feather', {
          w: 170,
          h: 230,
          ox: 70,
          oy: 215,
          x: s.x + sd * h[0],
          y: groundAt(s, s.x),
          mirror: sd < 0,
          alpha: 1 - I(7.6, 9, w),
          draw: (v) => {
            for (let i = 0; i < 6; i++) {
              const f = R.tr(i, 3),
                u = w * (0.8 + 0.4 * f),
                x =
                  (16 + 30 * R.tr(i, 4)) * (1 - Math.exp(-u * 2.2)) +
                  sd * u * (3 + 3 * f) +
                  Math.sin(u * 2.1 + i * 1.7) * 8 * Math.min(1, u),
                y = Math.max(
                  1,
                  h[1] +
                    (R.tr(i, 5) - 0.3) * 22 * (1 - Math.exp(-u * 4)) -
                    u * (16 + 9 * f) +
                    Math.cos(u * 4.2 + i * 3.4) * 2.4,
                );
              V.at(x, y, Math.cos(u * 2.1 + i * 1.7) * 0.8, () => R.feather(v.c, v.K, 0.9 + 0.5 * f));
            }
          },
        });
    }
  },
};
/* ---- the wind takes the hat ---- the wind always blows to the right, so nothing is flipped here */
const HAT = (t) => {
  /* x, height, rotation */
  if (t < 3.9) return [0, 0, 0];
  if (t < 5.7) {
    const u = (t - 3.9) / 1.8;
    return [1 + 148 * u ** 1.25, 79 + Math.sin(u * PI) * 46 - 76 * u * u, -u * u * 9.2 - 0.3 * u];
  }
  if (t < 6.7) {
    const u = t - 5.7;
    return [
      149 + 22 * (1 - (1 - u) ** 2),
      2.4 + Math.abs(Math.sin(u * PI * 2)) * 6 * (1 - u),
      -9.5 - (1 - (1 - u) ** 2) * 3.07,
    ];
  }
  if (t < 9.15) return [171, 2.4, -4 * PI];
  if (t < 10.3) {
    const u = (t - 9.15) / 1.15;
    return [
      171 + 92 * (1 - (1 - u) ** 1.7),
      2.4 + Math.abs(Math.sin(u * PI * 1.5)) * 20 * (1 - u * 0.8),
      -4 * PI - ease('u', u) * 2 * PI,
    ];
  }
  if (t < 14.75) return [263, 2.4 + (t > 13.6 && t < 14.2 ? Math.abs(Math.sin((t - 13.6) * 10.4)) * 1.2 : 0), -6 * PI];
  const u = clamp((t - 14.75) / 4.3);
  return [
    263 +
      keyedNumber(t, [
        [14.75, 0],
        [15.7, 46, 'u'],
        [17.2, 66],
        [19.05, 53.5],
      ]),
    2.4 +
      keyedNumber(t, [
        [14.75, 0],
        [15.6, 74, 'u'],
        [16.6, 86],
        [19.05, 13, 'l'],
      ]) +
      Math.sin((t - 14.75) * 2.6) * 3 * (1 - u),
    -6 * PI + Math.sin((t - 14.75) * 2.6) * 0.4 * (1 - u) - 0.0,
  ];
};
export const theHat = {
  id: 'theHat',
  time: 37,
  demo: { result: -0.5, time: 'day' },
  can: (s) => free(s) && !s.night && !s.christmas && s.dry && s.d < 1.4 && s.x < 1500,
  step(t, A, s) {
    const g = route(t, [
        [4.9, 0],
        [7.7, 150, 0.5],
        [10.6, 150],
        [13.4, 236, 0.3],
        [14.2, 236],
        [14.75, 262, 0.1],
        [24.2, 262],
        [31.6, 0],
      ]),
      running = t < 9 ? 1 : 0,
      sneak = t > 10 && t < 14 ? 1 : 0;
    const HOLD = pose({ lean: 0.04, by: 40.4, RH: [5, 81], lfx: -7, rfx: 6 }),
      DROP = pose({ rhx: 9, rhy: -20 }),
      TAKE = pose({ by: 40, v: 0.4, lean: 0.1, LH: [3, 80], RH: [10, 82], nod: -0.1 }),
      PEG = pose({ ...SIDE, by: 39, lean: 0.26, LH: [22, 62], RH: [23, 58] }),
      STOOP = pose({ v: 1, bx: -8, by: 23, lean: 1.12, nod: -0.55, lfx: -9, rfx: 7, LH: [20, 7], RH: [22, 7] }),
      EMPTY = { ...STOOP, by: 25, lean: 1.0, LH: 0, RH: 0 },
      SNEAK = pose({ ...SIDE, by: 33, lean: 0.36, nod: -0.2, lhx: 13, lhy: -9, rhx: 16, rhy: -8 }),
      TENSE = pose({
        v: 1,
        bx: -7,
        by: 26,
        lean: 0.62,
        nod: -0.4,
        lfx: -7,
        rfx: 3,
        lhx: -9,
        lhy: -14,
        rhx: -6,
        rhy: -14,
      }),
      FLY = pose({
        v: 1,
        bx: -3,
        by: 31,
        lean: 1.3,
        nod: -0.75,
        lfx: -40,
        rfx: -36,
        lfy: 27,
        rfy: 35,
        lhx: 21,
        lhy: 4,
        rhx: 22,
        rhy: 1,
        hem: 9,
      }),
      FLAT = pose({
        v: 1,
        bx: 0,
        by: 6.4,
        lean: 1.5,
        nod: -0.35,
        lfx: -36,
        rfx: -33,
        lfy: 2,
        rfy: 3,
        lhx: 21,
        lhy: -5,
        rhx: 22,
        rhy: -4,
        hem: 3,
      }),
      LOOK_UP = pose({ ...FLAT, lean: 1.36, nod: -0.95 }),
      KNEE = pose({ v: 1, bx: 2, by: 17, lean: 0.35, nod: 0, lfx: -16, rfx: 10, LH: [17, 14], RH: [12, 24] }),
      WORTH = pose({ ...SIDE, LH: [5, 83] });
    delete EMPTY.LH;
    delete EMPTY.RH;
    let p = keyframes(t, [
      [0, REST],
      [0.9, REST],
      [1.5, HOLD],
      [2.8, HOLD],
      [3.5, DROP],
      [3.95, DROP],
      [4.3, TAKE, 'u'],
      [5, PEG],
      [7.7, SIDE],
      [8.6, STOOP],
      [9.15, STOOP],
      [9.7, EMPTY],
      [10.1, EMPTY],
      [10.7, SNEAK],
      [13.4, SNEAK],
      [13.9, TENSE],
      [14.2, TENSE],
      [14.46, FLY, 'u'],
      [14.72, FLY],
      [14.95, FLAT, 'i'],
      [16.6, FLAT],
      [17.1, LOOK_UP],
      [18.6, LOOK_UP],
      [19.05, FLAT],
      [19.35, { ...FLAT, by: 5.8, nod: -0.1 }],
      [20.2, FLAT],
      [21.4, KNEE],
      [22, KNEE],
      [23, pose({ ...SIDE, LH: [5, 82] })],
      [24.2, WORTH],
      [31.7, pose({ ...SIDE, v: 0.5, LH: [4, 82] })],
      [32.6, pose({ lean: -0.03, by: 40.4, LH: [-5, 81], lfx: -6, rfx: 6 })],
      [34, pose({ lean: -0.03, by: 40.4, LH: [-5, 81], lfx: -6, rfx: 6 })],
      [35, REST],
    ]);
    p = walk(p, g, { run: running, arms: t < 9 ? 1 : 0, lift: sneak ? 1.9 : 1, k: sneak ? 0.15 : undefined });
    if (t > 24 && t < 32) {
      const c = Math.cos(g.x * 0.115);
      p.rhx = mix(p.rhx, -8 * c - 1.8, g.a);
      p.rhy = mix(p.rhy, -23, g.a);
    }
    const spring = t > 14.2 && t < 14.95 ? Math.sin(clamp((t - 14.2) / 0.75) * PI) * 15 : 0,
      own = t > 2.4 && t < 36,
      [hx, hy, hr] = HAT(t),
      carried = t < 3.9 || t > 19.05;
    place(A, s, t, 37, { x: g.x, y: spring, p, w: { hat: own && t < 35 ? 0 : 1 } });
    if (own && carried)
      A.after = facing(1, (v) => {
        const u = I(19, 19.4, t);
        R.hatOn(
          v.q,
          v.K,
          t < 3.9 ? Math.max(0, Math.sin(t * 23)) * 1.1 * I(3.4, 3.8, t) : (1 - u) * 0,
          t < 3.9 ? -0.1 * I(3.4, 3.9, t) : 0,
        );
      });
    if (!carried) {
      const X = s.x + hx,
        at0 = groundAt(s, s.x) - 79.5,
        y = t < 5.7 ? mix(groundAt(s, s.x), groundAt(s, X), clamp((t - 3.9) / 1.8)) : groundAt(s, X);
      A.thing('hat', {
        w: 44,
        h: 44,
        ox: 22,
        oy: 22,
        x: X,
        y: y - hy - (t < 3.95 ? 0 : 0),
        draw: (v) => V.at(0, 0, hr, () => V.hat(v.K)),
      });
    }
  },
};

/* ---- the dance ---- a gramophone that has been lying behind the edge, and a hat as partner. The spring runs down in the middle of the waltz */
export const dance = {
  id: 'dance',
  time: 63,
  demo: { result: 1.6, time: 'day' },
  can: (s) => free(s) && !s.night && !s.christmas && s.dry && s.d > 0.35 && s.d < 4,
  step(t, A, s) {
    const sd = s.x > 1300 ? -1 : 1,
      PL = 27,
      GX = 37 + PL,
      W = 1 / 1.95; /* PL: where he stands when he tends it */
    /* the music in bars: it grinds to a halt when the spring has run down, and goes too fast when he has wound it up again */
    const M =
        t < 8
          ? 0
          : t < 30
            ? W * (t - 8)
            : t < 36
              ? W * (22 + (t - 30) - (t - 30) ** 2 / 12)
              : t < 42.2
                ? W * 25
                : t < 49.4
                  ? W * (25 + 1.62 * (t - 42.2 - 0.4 * (1 - Math.exp(-(t - 42.2) / 0.4))))
                  : W * (25 + 1.62 * 6.8),
      m = M - W * 10.4,
      D = 2 * PI;
    const CEILING = pose({ v: 1, bx: -5, by: 24, lean: 0.92, nod: -0.2, lfx: -8, rfx: 7, LH: [21, 4], RH: [24, 3] }),
      OP = pose({ v: 1, bx: -4, by: 27, lean: 0.62, nod: -0.2, lfx: -8, rfx: 7, LH: [25, 18], RH: [26, 12] }),
      so = t < 9 ? clamp((t - 4.7) / 2.5) * 5.5 * D : clamp((t - 40.2) / 1.5) * 4.5 * D,
      swing = [GX - PL - 17.4, 8 + Math.sin(so) * 3.6],
      SV = pose({
        v: 1,
        bx: -6,
        by: 25,
        lean: 0.66 + 0.03 * Math.sin(so),
        nod: -0.1,
        lfx: -9,
        rfx: 6,
        LH: [GX - PL - 10, 18],
        RH: swing,
      }),
      NEEDLE = pose({
        v: 1,
        bx: -4,
        by: 28,
        lean: 0.66,
        nod: -0.05,
        lfx: -8,
        rfx: 7,
        LH: [19, 24],
        RH: [GX - PL - 6, 20],
      });
    const LISTEN = pose({ v: 0.55, lean: 0.02, nod: 0.1, lhx: -6, lhy: -22 }),
      BEAT = pose({
        ...LISTEN,
        by: 41 - 1.1 * Math.max(0, Math.sin(M * 3 * PI)),
        nod: 0.08 + 0.05 * Math.sin(M * 3 * PI),
        rfy: 1.6 + 2.6 * Math.max(0, Math.sin(M * 3 * PI)),
        rhy: -20 - 1.6 * Math.max(0, Math.sin(M * 3 * PI)),
      }),
      ROCK = pose({
        v: 0.18 * Math.sin(m * PI),
        bx: 3.4 * Math.sin(M * PI),
        by: 40.2 - 1.4 * Math.cos(M * D),
        lean: -0.06 * Math.sin(M * PI),
        nod: 0.08 * Math.sin(M * PI),
        lhx: -13 - 3 * Math.sin(M * PI),
        lhy: -13,
        rhx: 13 - 3 * Math.sin(M * PI),
        rhy: -13,
      });
    /* the waltz: he turns from side to side in long arcs, up on his toes on two and three */
    const v = Math.sin((m * PI) / 1.5 - 1.2),
      a = Math.abs(v),
      r = v < 0 ? -1 : 1,
      bs = Math.sin(m * D),
      VALS = pose({
        v,
        bx: 1.2 * v,
        by: 39.8 - 2.3 * Math.cos(m * D),
        lean: 0.05 * v + 0.05 * Math.cos((m * PI) / 1.5),
        nod: -0.05 * v,
        lfx: -4.6 * (1 - a * 0.4) + 6.5 * bs * (0.35 + 0.65 * a),
        lfy: 1.6 + 5 * Math.max(0, Math.cos(m * D)),
        rfx: 4.8 * (1 - a * 0.4) - 6.5 * bs * (0.35 + 0.65 * a),
        rfy: 1.6 + 5 * Math.max(0, -Math.cos(m * D)),
        lhx: mix(-6, 14 * r, a),
        lhy: mix(-14, -9, a),
        rhx: mix(6, 18.5 * r, a),
        rhy: mix(-9, -1.5, a),
        hem: 13.5,
      });
    const HAT_WAVE = pose({ ...SIDE, v: 0.7, RH: [8, 77] }),
      GREET = pose({ v: 0.9, bx: -3, by: 38.5, lean: 0.62, nod: 0.12, RH: [20, 42], lhx: -7, lhy: -14 }),
      TAKE = pose({ ...SIDE, v: 0.8, RH: [19, 64], LH: [14, 54] }),
      DIVE = pose({
        v: 1,
        bx: -3,
        by: 34,
        lean: 0.52,
        nod: 0.1,
        lfx: -15,
        lfy: 3,
        rfx: 9,
        LH: [19, 42],
        RH: [27, 45],
        hem: 14,
      });
    let p = keyframes(t, [
      [0, REST],
      [0.9, SIDE],
      [1.5, SIDE],
      [2.2, CEILING],
      [2.6, CEILING],
      [4, OP],
      [4.6, SV],
      [7.3, SV],
      [7.9, NEEDLE],
      [8.4, NEEDLE],
      [8.9, SIDE],
      [9.5, LISTEN],
      [10.1, BEAT],
      [13, BEAT],
      [13.8, ROCK],
      [16, ROCK],
      [16.7, HAT_WAVE],
      [17, HAT_WAVE],
      [17.7, GREET],
      [18.3, GREET],
      [18.9, TAKE],
      [19.8, VALS],
      [37.2, VALS],
      [37.9, pose({ ...TAKE, nod: 0.22 })],
      [38.7, pose({ ...TAKE, nod: 0.22 })],
      [39.4, pose({ ...SIDE, RH: [13, 52] })],
      [40.1, SV],
      [41.8, SV],
      [42.5, TAKE],
      [43.1, VALS],
      [48.7, VALS],
      [49.5, DIVE],
      [51.4, DIVE],
      [52.3, TAKE],
      [53, GREET],
      [53.5, GREET],
      [54.2, HAT_WAVE],
      [54.6, HAT_WAVE],
      [55.1, SIDE],
      [55.8, NEEDLE],
      [56.3, NEEDLE],
      [56.8, OP],
      [57.2, OP],
      [58.7, CEILING],
      [59, CEILING],
      [59.7, SIDE],
      [60.6, SIDE],
      [61.4, REST],
    ]);
    const dx = (x) => -30 * (1 - Math.cos((x * PI) / 3.2)) * 0.5,
      g =
        t < 19.2
          ? route(
              t,
              [
                [1, 0],
                [1.9, PL],
                [8.6, PL],
                [9.8, -8],
              ],
              0.35,
            )
          : t < 38
            ? { x: mix(-8, dx(m), I(19.2, 21, t)), a: 0, dir: 1 }
            : null,
      x37 = dx(W * (25 - 10.4)),
      g2 =
        t >= 38
          ? route(
              t,
              [
                [38.3, x37],
                [39.8, PL],
                [41.8, PL],
                [42.8, -12],
                [54.5, -12],
                [55.6, PL],
                [59.2, PL],
                [60.4, 0],
              ],
              0.35,
            )
          : null,
      xd = t > 42.7 ? -12 * Math.sin(clamp((t - 42.7) / 6.8) * PI) * 1 : 0,
      x = g ? g.x : g2.x + xd;
    p = walk(p, g2 || g, { arms: t < 10 || t > 54.5 ? 1 : 0 });
    const hatH = t >= 15.6 && t < 55.6;
    place(A, s, t, 62, { sd, x, p, w: { hat: hatH && t < 54.6 ? 0 : 1 } });
    /* the hat in his hand. When he turns his back, it is in front of him and hidden */
    if (hatH) {
      const front = t < 19.5 || Math.abs(p.v) > 0.45 || t > 49;
      const f = facing(sd, (w) => {
        const q = w.q,
          h = q.handR,
          z = I(16.85, 17.15, t) * (1 - I(54.15, 54.45, t)),
          b = I(18.4, 19.2, t) * (1 - I(52.4, 53, t)),
          r2 = q.v < 0 ? -1 : 1,
          vh = Math.atan2(q.head[0] - q.neck[0], q.head[1] - q.neck[1]);
        V.at(
          mix(q.head[0] + Math.sin(vh) * 2.9, h[0] + 2.4 * r2, z),
          mix(q.head[1] + 2.9, h[1] + 1.2, z),
          mix(-vh * 0.7, mix(-0.35, -0.18 * r2 + 0.12 * Math.sin(m * D), b), z),
          () => V.hat(w.K),
        );
      });
      A[front ? 'after' : 'before'] = f;
    }
    /* the gramophone is lifted up behind the edge and put back again */
    const down = 1 - I(2.5, 3.9, t) + I(57.1, 58.7, t),
      X = s.x + sd * GX;
    if (t > 2.4 && t < 58.8) {
      const play = t > 8.1 && t < 56,
        quiet = t < 4.6 || (t > 7.3 && t < 8.1) || (t > 36.1 && t < 40) || t > 56.1;
      A.thing('gramophone', {
        w: 110,
        h: 80,
        ox: 55,
        oy: 70,
        x: X,
        y: groundAt(s, X) + down * 66,
        mirror: sd < 0,
        clip: down > 0.004,
        behind: true,
        key: quiet && down < 0.004 ? 'g' + (t > 30) : undefined,
        draw: (w) => {
          V.at(0, 0, 0, () => {
            const k = play ? 1 + 0.012 * Math.sin(M * D * 6) * (t > 36 && t < 42.2 ? 0 : 1) : 1;
            w.c.save();
            w.c.scale(1, k);
            R.gramophone(w.c, w.K, M * 17, so);
            w.c.restore();
          });
          if (down < 0.004) R.foot(w, 15);
        },
      });
    }
  },
};

/* ---- the paper plane ---- he folds it, throws it, and looks after it for a long time. It has come home again */
const TRACK = [
  [0, 21, 73],
  [1, 112, 86],
  [2.2, 226, 80],
  [3.4, 330, 66],
  [4.3, 392, 82],
  [5.1, 408, 124],
  [5.9, 366, 158],
  [7.1, 262, 154],
  [8.6, 136, 132],
  [10, 48, 108],
  [11, 5, 90.5],
];
const track = (u) => {
  const K = TRACK,
    n = K.length;
  let i = 0;
  while (i < n - 2 && u >= K[i + 1][0]) i++;
  const h = K[i + 1][0] - K[i][0],
    x = clamp((u - K[i][0]) / h),
    T = (j, k) => {
      const a = K[Math.max(0, j - 1)],
        b = K[Math.min(n - 1, j + 1)];
      return ((b[k] - a[k]) / (b[0] - a[0])) * h;
    },
    H = (k) => {
      const x2 = x * x,
        x3 = x2 * x;
      return (
        (2 * x3 - 3 * x2 + 1) * K[i][k] +
        (x3 - 2 * x2 + x) * T(i, k) +
        (3 * x2 - 2 * x3) * K[i + 1][k] +
        (x3 - x2) * T(i + 1, k)
      );
    };
  return [H(1), H(2)];
};
/* roll: 1 right way up, -1 on its back */
const paper = (c, K, z = 1, roll = 1) => {
  const l = V.css(K.white),
    m = V.css(V.bl(K.white, K.jacket, 0.34)),
    n = V.css(V.bl(K.white, K.jacket, 0.55));
  c.save();
  c.scale(z, z * (Math.abs(roll) < 0.12 ? 0.12 * (roll < 0 ? -1 : 1) : roll));
  c.fillStyle = n;
  V.path([
    [-9, -0.4],
    [11, 0],
    [-6.4, -4],
  ]);
  c.fill();
  c.fillStyle = m;
  V.path([
    [-10, 1.2],
    [11, 0],
    [-8.8, -0.8],
  ]);
  c.fill();
  c.fillStyle = l;
  V.path([
    [-9.4, 4.2],
    [11, 0],
    [-9.4, -0.2],
  ]);
  c.fill();
  c.strokeStyle = m;
  c.lineWidth = 0.5;
  c.beginPath();
  c.moveTo(-9.2, 1.6);
  c.lineTo(11, 0);
  c.stroke();
  c.restore();
};
export const paperPlane = {
  id: 'paperPlane',
  time: 38,
  can: (s) => free(s, true) && s.dry && !s.night && !s.christmas && Math.abs(s.d) < 3.6,
  step(t, A, s) {
    const sd = s.x + 430 > 1890 ? -1 : 1,
      CAST = 9.6,
      HOME = CAST + 11,
      y0 = groundAt(s, s.x),
      ceiling = clamp((y0 - 300) / 165, 0.5, 1);
    const f = Math.sin(t * 5.4),
      FOLD = pose({
        ...SIDE,
        v: 0.85,
        lean: 0.07,
        nod: 0.26,
        LH: [11, 56 + 0.9 * f],
        RH: [14 + 1.4 * f, 56 - 0.6 * f],
      }),
      HOLD = pose({ ...SIDE, lean: 0.03, nod: 0.05, RH: [18, 66] }),
      AIM = pose({ ...SIDE, lean: 0.02, nod: -0.02, RH: [17, 74], lhx: 4, lhy: -21 }),
      BEHIND = pose({
        ...SIDE,
        bx: -3,
        by: 39.5,
        lean: -0.2,
        nod: 0.1,
        lfx: -7,
        rfx: 6,
        RH: [-12, 74],
        lhx: 14,
        lhy: -10,
      }),
      FORWARD = pose({
        ...SIDE,
        bx: 4,
        by: 40,
        lean: 0.24,
        nod: -0.1,
        lfx: -9,
        lfy: 3.4,
        rfx: 8,
        RH: [25, 71],
        lhx: -10,
        lhy: -18,
      }),
      AFTER = pose({ ...SIDE, lean: 0.08, nod: -0.05 }),
      SHADE = pose({ ...SIDE, lean: 0.12, nod: -0.02, RH: [10, 79], elbowR: -1 }),
      SCOUT = pose({ ...SHADE, v: 0.4, lean: 0.03, nod: -0.12 }),
      SCRATCH = pose({ v: 0.3, nod: 0.05, rhx: 7.5, rhy: 8.5 }),
      OP = pose({ v: 0.35, lean: -0.04, nod: -0.16, rhx: 9, rhy: 21 }),
      SE = pose({ ...SIDE, v: 0.8, lean: 0.04, nod: 0.22, RH: [16, 58] }),
      SHRUG = pose({
        ...SIDE,
        v: 0.3,
        by: 41.3,
        nod: 0.12,
        lhx: -17,
        lhy: -10.5,
        rhx: 17,
        rhy: -10.5,
        elbowL: -1,
        elbowR: -1,
      });
    const p = keyframes(t, [
      [0, REST],
      [0.9, SIDE],
      [1.8, FOLD],
      [5.6, FOLD],
      [6.4, HOLD],
      [7, AIM],
      [7.4, pose({ ...AIM, RH: [13, 74] })],
      [7.8, AIM],
      [8.2, pose({ ...AIM, RH: [13, 74] })],
      [8.5, AIM],
      [9.2, BEHIND],
      [9.38, BEHIND],
      [CAST + 0.06, FORWARD, 'i'],
      [CAST + 0.5, FORWARD],
      [CAST + 1.5, AFTER],
      [CAST + 4.4, AFTER],
      [CAST + 5.4, SHADE],
      [CAST + 11.02, SHADE],
      [CAST + 11.18, { ...SHADE, by: 39.6, nod: 0.04 }, 'u'],
      [CAST + 11.6, SHADE],
      [CAST + 13, SHADE],
      [CAST + 13.8, SCOUT],
      [CAST + 15.4, SCOUT],
      [CAST + 16.2, SCRATCH],
      [CAST + 16.5, { ...SCRATCH, rhy: 10 }],
      [CAST + 16.8, SCRATCH],
      [CAST + 17.1, { ...SCRATCH, rhy: 10 }],
      [CAST + 17.6, SCRATCH],
      [CAST + 18.3, OP],
      [CAST + 18.9, OP],
      [CAST + 19.9, SE],
      [CAST + 22, SE],
      [CAST + 22.6, { ...SHRUG, rhx: 14, rhy: -8 }],
      [CAST + 23.4, { ...SHRUG, rhx: 14, rhy: -8 }],
      [CAST + 24.4, pose({ ...SIDE, v: 0.6, RH: [3, 56] })],
      [CAST + 25.2, pose({ ...SIDE, v: 0.6, RH: [3, 56] })],
      [CAST + 26.4, REST],
    ]);
    place(A, s, t, 38, { sd, p });
    const u = t - CAST;
    if (u < 0) {
      if (t > 1.7)
        A.after = facing(sd, (v) => {
          const h = v.q.handR,
            z = I(2, 5.6, t);
          v.c.globalAlpha = I(1.7, 2.2, t);
          V.at(h[0] + mix(0, 2, z), h[1] + mix(1, 1.4, z), mix(0, t > 8.6 ? 0.1 : 0.04, z), () => {
            if (z < 0.999) {
              /* the sheet becomes a plane, fold by fold */ v.c.fillStyle = V.css(v.K.white);
              const w = mix(6.5, 8.6, z),
                b = mix(7.6, 2.2, Math.min(1, z * 1.3));
              V.path([
                [-w, b],
                [mix(w, 10, z), mix(b, 0, z)],
                [mix(w, 10, z), mix(-b, 0, z)],
                [-w, -b * 0.6],
              ]);
              v.c.fill();
              if (z > 0.3) {
                v.c.fillStyle = V.css(V.bl(v.K.white, v.K.jacket, 0.34));
                V.path([
                  [-w, 0],
                  [mix(w, 10, z), 0],
                  [-w * 0.8, -b],
                ]);
                v.c.fill();
              }
            } else paper(v.c, v.K, 0.92);
          });
          v.c.globalAlpha = 1;
        });
    } else if (u < 11) {
      const [x, y] = track(u),
        [x1, y1] = track(u + 0.05),
        [xa, ya] = track(Math.max(0, u - 0.05)),
        h = (q) => 72 + (q - 72) * (q > 92 ? mix(ceiling, 1, I(8.6, 10.8, u) * (u > 7 ? 1 : 0)) : 1),
        X = s.x + sd * x,
        roll = 1 - 2 * I(5.5, 6.5, u);
      A.thing('paperPlane', {
        w: 60,
        h: 60,
        ox: 30,
        oy: 30,
        x: X,
        y: y0 - h(y),
        mirror: sd < 0,
        draw: (v) =>
          V.at(0, 0, Math.atan2(h(y1) - h(ya), x1 - xa) + 0.05 * Math.sin(u * 3.1), () => paper(v.c, v.K, 1, roll)),
      });
    } else if (u < 24.9)
      A.after = facing(sd, (v) => {
        /* it has landed on the hat. He feels a little tap, but is still searching out there */ const q = v.q,
          h = q.handR,
          vh = Math.atan2(q.head[0] - q.neck[0], q.head[1] - q.neck[1]),
          z = I(18.5, 18.8, u),
          teeter = Math.sin((u - 11) * 16) * 0.16 * Math.exp(-(u - 11) * 4);
        v.c.globalAlpha = 1 - I(24.3, 24.7, u);
        V.at(
          mix(q.head[0] + Math.sin(vh) * 13 + 1, h[0] + 1.5, z),
          mix(q.head[1] + Math.cos(vh) * 12.4, h[1] + 1.4, z),
          mix(0.1 - vh * 0.7 + teeter, 0.12, z),
          () => {
            const r = u < 18.8 ? -1 : mix(-1, 1, I(19, 19.8, u));
            v.c.scale(Math.abs(r) < 0.12 ? 0.12 : r, 1);
            paper(v.c, v.K, 0.92);
          },
        );
        v.c.globalAlpha = 1;
      });
  },
};
