// By the water: the swim out to the horizon, and the fisherman in the rain.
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
/* ---- the swim ---- he hangs his clothes on a stick exactly where the day has got to, hops down the soil layers, swims around the point and out to the horizon.
   The water is only seen on days a little below zero, when the land to the right lies low */
const HOP = [
    [11.2, 30],
    [13.1, 122],
    [15, 226],
    [16.9, 330],
  ],
  AIR = 0.62,
  DIVE = [18.6, 398]; /* time and x for each hop */
const WATER_Y = 877;
export const swim = {
  id: 'swim',
  time: 119,
  demo: { result: -1, time: 'day' },
  can: (s) =>
    free(s) && !s.night && !s.christmas && s.t !== 'evening' && s.d < -0.55 && s.d > -1.29 && s.x > 600 && s.x < 1400,
  step(t, A, s) {
    const X = (x) => s.x + x,
      out = DIVE[0] + 3.4 + (2010 - X(470)) / 66,
      F0 = out + 1.6,
      FV = 26,
      B0 = F0 + FV + 17,
      BV = 21,
      H0 = B0 + BV,
      TIME = H0 + 16.4; /* out: swum out of the picture · F0: surfaces far off · B0: the boat comes · H0: ashore */
    const land = 0.5 * (groundAt(s, X(92)) + groundAt(s, X(110)));
    if (t > TIME - 1.2) {
      place(A, s, t, TIME, { x: 0, p: REST });
      if (t < TIME - 0.3)
        A.thing('laundry', {
          w: 70,
          h: 96,
          ox: 30,
          oy: 88,
          x: X(0),
          y: groundAt(s, X(0)),
          alpha: 1 - I(TIME - 1.2, TIME - 0.4, t),
          draw: (v) =>
            R.line(
              v.c,
              [
                [0, -1.5],
                [0.6, 64],
              ],
              V.css(v.K.pole),
              1.9,
            ),
        });
      return;
    }
    /* where he is when on land. First by the stick, then down the layers */
    const layer = (i) => (i < 0 ? (x) => groundAt(s, x) : (x) => s.layerY(x, 2 - i)),
      W = t < H0 ? null : t - H0;
    let g =
        t < H0
          ? route(t, [
              [1.2, 0],
              [2.4, 26],
              [10.2, 26],
            ])
          : route(W, [
              [1.7, 70],
              [3.5, 26],
              [11, 26],
              [12.1, 0],
            ]),
      p,
      y = 0,
      abs = null,
      sk = 1;
    const DOWN = pose({
        v: 1,
        bx: -3,
        by: 28,
        lean: 0.45,
        nod: -0.2,
        lfx: -6,
        rfx: 5,
        lhx: -15,
        lhy: -6,
        rhx: 13,
        rhy: -13,
      }),
      TENSE = pose({ v: 1, bx: -5, by: 29, lean: 0.55, nod: -0.25, lhx: -15, lhy: -13, rhx: -12, rhy: -14 }),
      HOVER = pose({
        v: 1,
        by: 40,
        lean: 0.12,
        nod: 0.05,
        lfx: -10,
        lfy: 9,
        rfx: 12,
        rfy: 10,
        lhx: -16,
        lhy: 5,
        rhx: 17,
        rhy: 4,
      }),
      TO = pose({ ...SIDE, v: -1, lhx: -1.5, rhx: -4 });
    if (t < HOP[0][0] - 0.5) {
      const KN = pose({ v: 0, by: 24, lean: 0, lfx: -7, rfx: 7, lhx: -21, lhy: -3, rhx: 21, rhy: -3 }),
        UP = pose({ v: 0, by: 42.5, lfx: -7, rfx: 7, lfy: 2.6, rfy: 2.6, lhx: -9, lhy: 18, rhx: 9, rhy: 18 }),
        MID = pose({ v: 0, lfx: -6, rfx: 6, lhx: -19, lhy: -3.5, rhx: 19, rhy: -3.5 });
      p = keyframes(t, [
        [0, REST],
        [1.2, REST],
        [2.6, TO],
        [3, pose({ ...TO, LH: [-21, 60], RH: [-19, 50] })],
        [3.5, pose({ v: -0.4, lean: 0.02, lhx: -13, lhy: -8, rhx: 12, rhy: -9 })],
        [4, pose({ v: -0.6, by: 40, lean: 0.04, lhx: -15, lhy: -14, rhx: 3, rhy: -20 })],
        [4.7, pose({ ...TO, lean: -0.06, LH: [-20, 60], RH: [-17, 58] })],
        [5.1, pose({ ...TO, LH: [-3, 67], RH: [-2, 65] })],
        [5.7, pose({ ...TO, LH: [-20, 62], RH: [-15, 60] })],
        [6.2, pose({ ...TO, LH: [-4, 78] })],
        [6.8, pose({ ...TO, LH: [-20, 69] })],
        [7.3, MID],
        [7.9, KN],
        [8.5, UP],
        [9.1, KN],
        [9.7, UP],
        [10.2, pose({ ...SIDE, v: 0.6 })],
        [10.7, pose({ ...SIDE, lean: 0.1, nod: 0.12 })],
      ]);
      p = walk(p, g);
      const ns = (x) => [X(x), groundAt(s, X(x))];
      abs = ns(g.x);
    } else if (t < DIVE[0] + 0.1) {
      /* the hops down: run-up, wind-up, float, landing */
      let i = 0;
      while (i < 3 && t >= HOP[i + 1][0]) i++;
      const [t0, x0] = HOP[i],
        a = i < 3 ? HOP[i + 1] : DIVE,
        u = (t - t0) / AIR,
        from = layer(i - 1),
        to = i < 3 ? layer(i) : () => WATER_Y,
        land1 = x0 + 46 + (i === 3 ? 22 : 0);
      if (t < t0) {
        p = keyframes(t, [
          [t0 - 0.5, pose({ ...SIDE, lean: 0.1, nod: 0.12 })],
          [t0 - 0.12, TENSE],
          [t0, TENSE],
        ]);
        abs = [X(26 + 4 * I(t0 - 0.5, t0 - 0.1, t)), groundAt(s, X(28))];
      } else if (i === 3) {
        /* the dive */ const w = clamp((t - t0) / (DIVE[0] - t0)),
          q = ease('l', w);
        const x = mix(x0, DIVE[1], q),
          y0 = from(X(x0));
        abs = [X(x), mix(y0, WATER_Y + 34, q * q * 1.0) - 74 * 4 * q * (1 - q) * 0.62];
        p = keyframes(w, [
          [0, TENSE],
          [
            0.16,
            pose({ v: 1, bx: 0, by: 42, lean: 0.4, lfx: -9, rfx: -6, lfy: 4, lhx: 14, lhy: 14, rhx: 15, rhy: 15 }),
            'u',
          ],
          [
            0.55,
            pose({
              v: 1,
              bx: 0,
              by: 36,
              lean: 1.35,
              nod: 0.15,
              lfx: -32,
              rfx: -31,
              lfy: 33,
              rfy: 36,
              lhx: 19,
              lhy: 7,
              rhx: 20,
              rhy: 6,
            }),
          ],
          [
            1,
            pose({
              v: 1,
              bx: 0,
              by: 36,
              lean: 2.35,
              nod: 0.1,
              lfx: -22,
              rfx: -20,
              lfy: 60,
              rfy: 62,
              lhx: 14,
              lhy: -15,
              rhx: 15,
              rhy: -14,
              hem: 4,
            }),
          ],
        ]);
        sk = 1 + 0.06 * i;
      } else if (u < 1) {
        const x = mix(x0, land1, u),
          y0 = from(X(x0)),
          y1 = to(X(land1));
        abs = [X(x), mix(y0, y1, u * u * 0.92 + u * 0.08) - 15 * 4 * u * (1 - u)];
        p = keyframes(u, [
          [0, TENSE],
          [0.3, HOVER, 'u'],
          [0.8, pose({ ...HOVER, lfy: 3, rfy: 5, lfx: -4, rfx: 7 })],
          [1, DOWN],
        ]);
        sk = 1 + 0.06 * (i + u);
      } else {
        const x1 = a[1],
          r = route(
            t,
            [
              [t0 + AIR + 0.12, land1],
              [a[0] - 0.18, x1],
            ],
            0.3,
          );
        abs = [X(r.x), to(X(r.x)) + 2];
        p = keyframes(t, [
          [t0 + AIR, DOWN],
          [t0 + AIR + 0.4, pose({ ...SIDE, lean: 0.14 })],
          [a[0] - 0.32, pose({ ...SIDE, lean: 0.14 })],
          [a[0] - 0.02, TENSE],
        ]);
        p = walk(p, r, { run: 0.55 });
        sk = 1 + 0.06 * (i + 1);
      }
    } else if (W !== null) {
      /* ashore again: over the edge, up to the stick and into his clothes */
      p = keyframes(W, [
        [0, pose({ ...SIDE, v: -0.7 })],
        [0.5, pose({ v: -1, by: 33, lean: -0.3, bx: 2, lfx: -6, rfx: 6, lhx: -10, lhy: -12, rhx: -12, rhy: -15 })],
        [
          1.1,
          pose({ v: -1, by: 38, lean: -0.22, bx: -2, lfx: -11, rfx: 6, lfy: 9, lhx: -12, lhy: -14, rhx: 8, rhy: -16 }),
        ],
        [1.7, TO],
        [3.4, TO],
        [3.8, pose({ v: -0.5, by: 36, lean: -0.1, nod: -0.3, lhx: -6, lhy: 3, rhx: 3, rhy: 4 })],
        [4.6, pose({ v: -0.5, by: 36, lean: 0.08, nod: 0.35, lhx: -6, lhy: 3, rhx: 3, rhy: 4 })],
        [5.1, TO],
        [5.6, pose({ ...TO, LH: [-20, 69] })],
        [6.2, pose({ ...TO, LH: [-4, 80] })],
        [6.8, pose({ ...TO, LH: [-20, 60], RH: [-17, 58] })],
        [7.6, pose({ v: -0.5, by: 40.5, lhx: -16, lhy: -6, rhx: 14, rhy: -9 })],
        [8.4, pose({ v: -0.4, lhx: -6, lhy: -16, rhx: 5, rhy: -17 })],
        [9, pose({ v: -0.4, lhx: -5, lhy: -9, rhx: 5, rhy: -10 })],
        [9.8, TO],
        [10.3, TO],
        [10.9, pose({ ...TO, LH: [-16, 48] })],
        [12.1, pose({ v: -0.3, LH: [-9, 48] })],
      ]);
      if (W < 1.7) {
        const u = clamp((W - 0.35) / 1.35);
        g = { x: mix(94, 70, ease('s', u)), a: 0, dir: -1 };
        y = Math.sin(clamp((W - 0.5) / 0.9) * PI) * 9;
        abs = [X(g.x), groundAt(s, X(g.x)) - y + (1 - I(0.3, 0.9, W)) * 11];
      } else {
        p = walk(p, g);
        abs = [X(g.x), groundAt(s, X(g.x))];
      }
    }
    /* the clothes on himself or on the stick: coat, scarf, hat */
    const [f1, t1, h1] =
        W === null
          ? [I(3.9, 4.7, t), t > 5.35 ? 1 : 0, t > 6.75 ? 1 : 0]
          : [W < 6.95 ? 1 : 0, W < 6.95 ? 1 : 0, W < 5.65 ? 1 : 0],
      bar = W === null ? t > 3.55 : W < 7.8,
      without = W === null ? t > 5.0 : false;
    if (p) {
      const q = skeleton(p);
      A.abs = abs;
      A.ground = !!abs && (t < HOP[0][0] || (W !== null && W > 1.2));
      A.k = mix(3.6, 34, I(0.2, 1.4, t));
      if (!bar && !without) {
        A.pose = q;
        const hh = W === null ? t < 6.15 : true;
        A.w = { hat: W > 10 ? 1 : 0 };
        A.scale = 1;
        if (hh && !(W > 10.8)) A.after = facing(1, (v) => R.hatOn(v.q, v.K));
      } else {
        A.sight = 0;
        A.pose = q;
        A.w = { hat: 0 };
        const hatHead = W === null ? t < 6.15 : W > 6.2,
          inHand = W === null ? t >= 6.15 && t < 6.76 : W >= 5.65 && W <= 6.2,
          dive = t >= HOP[3][0] && W === null;
        A.thing(W === null ? 'swimmer' : 'swimAshore', {
          w: 190,
          h: 170,
          ox: 95,
          oy: 135,
          x: abs[0],
          y: abs[1],
          scale: sk,
          clip: W !== null && W < 0.95,
          draw: (v) => {
            const c = v.c;
            c.save();
            if (dive) {
              c.beginPath();
              c.rect(-95, (abs[1] - WATER_Y) / sk, 190, 200);
              c.clip();
            }
            const at = Math.sin(v.T * 1.6) * 0.3;
            for (const k of ['neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR']) q[k][1] += at;
            if (bar) R.swimBody(c, q, v.K);
            else V.man(c, q, v.K, v.T, v.wind, { withoutScarf: true, colours: null });
            /* the coat on its way off or on */ const fz =
              W === null ? I(3.55, 3.75, t) * (1 - I(4.6, 4.7, t)) : I(6.9, 6.95, W) * (1 - I(7.75, 7.85, W));
            if (fz > 0) {
              const m = W === null ? I(3.7, 4.6, t) : 1 - I(6.95, 7.7, W);
              c.globalAlpha = fz;
              V.at(mix(0, -abs[0] + X(0), m), mix(0, 0, m), Math.sin(m * PI) * 0.25, () => {
                coat(c, v.K);
                if (W !== null) {
                  c.fillStyle = V.css(v.K.red);
                  V.limb([-3.6, 66], [4, 66.4], 2.5, 2.5);
                  R.line(
                    c,
                    [
                      [2, 65],
                      [5, 58],
                      [7, 49],
                      [8.4, 41],
                    ],
                    V.css(v.K.red),
                    3.4,
                  );
                }
              });
              c.globalAlpha = 1;
            }
            if (without && t < 5.7) {
              const h = q.handL;
              V.at(h[0], h[1], 0, () => {
                R.line(
                  c,
                  [
                    [0, 0],
                    [1, -9],
                    [3 + 2 * v.wind, -20],
                  ],
                  V.css(v.K.red),
                  3.3,
                );
              });
            }
            if (hatHead) R.hatOn(q, v.K);
            if (inHand) V.at(q.handL[0], q.handL[1] + 3, 0.1, () => V.hat(v.K));
            if (sk > 1) {
              /* further down the light is weaker */ c.globalCompositeOperation = 'source-atop';
              c.fillStyle = V.css(v.K.land, (sk - 1) * 0.8);
              c.fillRect(-95, -60, 190, 240);
              c.globalCompositeOperation = 'source-over';
            }
            c.restore();
          },
        });
      }
      if (t < 2.7 || (W !== null && W > 10.7)) {
        const f = A.after;
        A.after = facing(1, (v) => {
          f?.(v);
          const z = t < 2.7 ? I(0.5, 1.2, t) : 1,
            q = v.q,
            u = t < 2.7 ? I(1.2, 2.5, t) : 1 - I(10.7, 11.4, W);
          v.c.globalAlpha = z;
          const gx = g.x;
          R.line(
            v.c,
            [
              [mix(q.handR[0] + 3, -gx, u), -1.5],
              [mix(q.handR[0] + 1, -gx + 0.6, u), 64],
            ],
            V.css(v.K.pole),
            1.9,
          );
          v.c.globalAlpha = 1;
        });
      }
    } else {
      A.sight = 0;
      A.abs = [X(0), groundAt(s, X(0))];
      A.pose = 'stand';
    }
    if (t >= 2.6 && (W === null || W < 10.8)) {
      const st0 = f1 > 0.99 && t1 && h1;
      A.thing('laundry', {
        w: 70,
        h: 96,
        ox: 30,
        oy: 88,
        x: X(0),
        y: groundAt(s, X(0)),
        key: st0 ? 't' + Math.floor(s.T * 14) : undefined,
        draw: (v) => {
          R.clothesline(v.c, v.K, v.T, v.wind, W === null ? (t > 4.62 ? 1 : 0) : f1, t1, h1);
          R.foot(v, 7);
        },
      });
    }
    /* the splash, and then he does the crawl out of the picture to the right */
    const pl = t - DIVE[0] + 0.12;
    if (pl > 0 && pl < 4)
      A.thing('splash', {
        w: 190,
        h: 110,
        ox: 95,
        oy: 86,
        x: X(DIVE[1] + 10),
        y: WATER_Y,
        edge: 0,
        draw: (v) => {
          R.rings(v.c, v.K, pl, 66, 0.8, 4, 0.15);
          R.drops(v.c, v.K, pl, 26, 132, 58, 230, 2);
        },
      });
    const S0 = DIVE[0] + 2.3;
    if (t > S0 && t < out + 0.6) {
      const u = t - S0,
        x = X(446 + (u < 1.1 ? u * 8 : 8.8 + (u - 1.1) * 66)),
        op = I(0, 0.5, u);
      A.thing('crawl', {
        w: 150,
        h: 60,
        ox: 100,
        oy: 44,
        x,
        y: WATER_Y,
        scale: 1.12,
        alpha: op,
        edge: 0.35,
        draw: (v) => {
          const c = v.c;
          if (u < 1.1) {
            c.save();
            c.beginPath();
            c.rect(-60, 0, 120, 60);
            c.clip();
            c.fillStyle = V.css(v.K.skin);
            c.beginPath();
            c.ellipse(4, mix(-5, 3, op) + Math.sin(u * 5) * 0.6, 5, 5.4, 0, 0, 7);
            c.fill();
            c.fillStyle = V.css(v.K.hair);
            c.beginPath();
            c.ellipse(3, mix(-4, 4.4, op) + Math.sin(u * 5) * 0.6, 4.9, 5, 0, 0, 7);
            c.fill();
            c.restore();
            R.rings(c, v.K, u + 0.2, 26, 0.8, 2, 0.18);
            /* he blows a little spout */ if (u > 0.35)
              for (let i = 0; i < 7; i++) {
                const w = (u - 0.35) * 1.5 - i * 0.07;
                if (w < 0 || w > 0.8) continue;
                c.fillStyle = V.css(V.bl(v.K.hor, [1, 1, 1], 0.6), 0.9);
                c.beginPath();
                c.ellipse(8 + w * 19, 6 + w * 32 - w * w * 50, 0.9, 1.1, 0, 0, 7);
                c.fill();
              }
          } else R.swimmer(c, v.K, (u - 1.1) * 4.1);
        },
      });
    }
    /* far out: he follows the perspective towards the horizon and disappears */
    const u = t - F0;
    if (u > 0 && u < FV) {
      const z = 1 / (1 + u * 0.3),
        h = s.horY,
        y1 = Math.min(groundAt(s, 1900) - 26, h + 66),
        yy = h + 1.2 + (y1 - h) * z,
        xf = X(330) + (2000 - X(330)) * Math.min(1, 0.3 + 0.7 * z) - u * 2;
      A.thing('distant', {
        w: 150,
        h: 60,
        ox: 75,
        oy: 40,
        x: xf,
        y: yy,
        scale: clamp((yy - h) / 62, 0.05, 1),
        mirror: true,
        clip: true,
        alpha: I(0, 0.6, u) * (1 - I(FV - 8, FV, u)) * mix(0.62, 1, z),
        edge: 0.2,
        draw: (v) => R.swimmer(v.c, v.K, u * 3.7),
      });
    }
    /* while he is away, a gull tries on the hat */
    const m0 = F0 + FV - 3;
    if (t > m0 && t < m0 + 17) {
      const w = t - m0,
        a = clamp(w / 2.8),
        down = w >= 2.8 && w < 13.6,
        b = Math.max(0, w - 13.6),
        mx = w < 2.8 ? 260 * (1 - a) ** 1.5 : -b * 52 - b * b * 10,
        my = 73 + (w < 2.8 ? 96 * (1 - a) ** 1.3 - 8 * Math.sin(a * PI) : b * 34 + b * b * 3);
      A.thing('gull', {
        w: 70,
        h: 66,
        ox: 35,
        oy: 33,
        x: X(mx),
        y: groundAt(s, X(0)) - my - 3,
        mirror: true,
        alpha: I(0, 0.7, w) * (1 - I(2.2, 3.3, b)),
        draw: (v) =>
          V.at(0, 0, down ? 0.04 : 0.12, () =>
            R.bird(v.c, v.K, 0.74, {
              and: 0,
              fold: w < 2.8 ? I(2.62, 2.9, w) : 1 - I(0, 0.13, b),
              beat: w * (w < 2.8 ? 9.5 : 12),
              legs: down ? 0.9 : 0,
              peck: down ? (Math.sin(w * 2.3) > 0.55 ? -1.5 : 0.5) : 0,
              colour: '#a9b0b8',
              head: '#eceae4',
              belly: '#f2f0ea',
            }),
          ),
      });
    }
    /* and then he comes sailing in. The boat just barely makes it ashore */
    const bu = t - B0;
    if ((bu > 0 && W === null) || (W !== null && W < 9)) {
      const h = s.horY,
        rest = W === null ? BV - bu : 0,
        z = 1 / (1 + rest * rest * 0.03 + rest * 0.1),
        yl = land + 2,
        yy = h + 1.4 + (yl - h) * z,
        xb = mix(Math.min(1840, X(520)), X(104), Math.pow(z, 0.8)),
        sight = W === null ? 0 : Math.max(0, W - 1.6),
        depth = sight * sight * 2.6 + sight * 4,
        heel = sight > 0 ? -0.1 * I(0, 2.4, sight) - 0.05 * I(2, 5, sight) : 0,
        sk2 = clamp((yy - h) / (yl - h), 0.02, 1),
        sway = Math.sin(t * 1.5) * 0.028;
      A.thing('boat', {
        w: 160,
        h: 160,
        ox: 88,
        oy: 126,
        x: xb,
        y: yy + depth + Math.sin(t * 1.9) * 1.2 * z,
        scale: sk2,
        clip: true,
        alpha: I(0, 5, W === null ? bu : 9) * (W === null ? mix(0.7, 1, z) : 1),
        edge: 0.5,
        draw: (v) =>
          V.at(0, 0, sway + heel, () => {
            const c = v.c;
            R.boat(c, v.K, v.T, 'behind');
            if (W === null) {
              const q = skeleton(
                pose({
                  v: -0.6,
                  lean: -0.02,
                  nod: 0.02,
                  by: 40,
                  lfx: -7,
                  rfx: 4,
                  RH: [9, 62],
                  LH: rest > 5 ? [-7.5, 78] : [-13, 52],
                  elbowL: rest > 5 ? -1 : 1,
                }),
              );
              c.save();
              c.translate(-9, 2.5);
              R.swimBody(c, q, v.K);
              c.restore();
            }
            R.boat(c, v.K, v.T, 'for');
          }),
      });
      if (W !== null && W > 4)
        A.thing('bubbles', {
          w: 90,
          h: 40,
          ox: 45,
          oy: 30,
          x: X(108),
          y: land + 1,
          clip: true,
          edge: 0,
          draw: (v) => {
            for (let i = 0; i < 7; i++) {
              const w = W - 4 - i * 0.55;
              if (w < 0 || w > 1.6) continue;
              v.c.strokeStyle = V.css(V.bl(v.K.hor, [1, 1, 1], 0.6), 0.7 * (1 - w / 1.6));
              v.c.lineWidth = 0.8;
              v.c.beginPath();
              v.c.arc((R.tr(i, 8) - 0.5) * 36, 2 + w * 9, 1 + 1.6 * R.tr(i, 9), 0, 7);
              v.c.stroke();
            }
          },
        });
    }
  },
};
const coat = (c, K) => {
  const J = K.jacket,
    m = V.bl(J, [0, 0, 0], 0.26);
  c.fillStyle = V.css(m);
  V.path([
    [-7.2, 63],
    [-10.6, 58, -11, 50],
    [-11, 44, -9.6, 39],
    [-7.4, 38.4],
    [-5.6, 50],
    [-4, 61],
  ]);
  c.fill();
  c.fillStyle = V.css(J);
  V.path([
    [-8, 64],
    [-3, 67, 0, 66.5],
    [4, 67, 8.4, 64],
    [9.2, 50, 8.8, 40],
    [9.4, 32, 10, 28.5],
    [1, 27, -9, 28.6],
    [-8.8, 46, -8, 64],
  ]);
  c.fill();
  V.path([
    [8, 63.6],
    [10.8, 58, 11.2, 50],
    [11.4, 43, 10, 39],
    [7.8, 39],
    [6.4, 50],
    [5, 61],
  ]);
  c.fill();
};
/* ---- the fisherman ---- in the rain, with the umbrella in one hand and the rod in the other */
export const fisher = {
  id: 'fisher',
  time: 71,
  demo: { result: -2.5, time: 'day' },
  can: (s) => free(s) && !s.night && !s.christmas && s.t !== 'evening' && s.d <= -1.62 && s.d > -3.5 && s.x < 1500,
  step(t, A, s) {
    const X = (x) => s.x + x,
      y0 = groundAt(s, s.x),
      h = s.horY,
      BITE = 26.4,
      OP = 33.2,
      CAST = 43.2,
      END = 71;
    /* the sinker and the float: a place in the water behind the edge, to the right of him */
    const fx = 172,
      vy = Math.min(groundAt(s, X(fx)), groundAt(s, X(fx + 34))) - 24,
      fy = y0 - Math.min(vy, mix(h, y0, 0.8)),
      nibble =
        t > 21 && t < BITE
          ? Math.max(0, Math.sin((t - 21) * 7)) * I(21, 21.2, t) * (1 - I(21.9, 22.1, t)) * 4 +
            Math.max(0, Math.sin((t - 23.6) * 7)) * I(23.6, 23.8, t) * (1 - I(24.9, 25.1, t)) * 5.5 +
            I(25.9, 26.1, t) * 12
          : 0;
    const fight = I(BITE, BITE + 0.5, t) * (1 - I(OP - 0.3, OP, t)),
      jerk = fight * (0.55 + 0.3 * Math.sin(t * 3.1) + 0.15 * Math.sin(t * 7.3));
    const g = route(
      t,
      [
        [27.4, 0],
        [28.2, 13, 0.2],
        [29.2, 13],
        [30, 25, 0.2],
        [31, 25],
        [32.4, 8, 0.4],
        [52.4, 8],
        [53.3, 0, 0.3],
      ],
      0.3,
    );
    const R0 = pose({ ...SIDE, RH: [4.5, 62.5] }),
      GRIP = pose({ v: 1, bx: -6, by: 25, lean: 0.92, nod: -0.4, lfx: -8, rfx: 7, LH: [17, 9], RH: [10, 60] }),
      BEHIND = pose({ ...SIDE, v: 0.8, lean: -0.14, nod: 0.1, LH: [-8, 66], RH: [4.5, 62.5], bx: -2 }),
      FORWARD = pose({ ...SIDE, lean: 0.16, LH: [19, 56], RH: [3.5, 62.5] }),
      WAIT = pose({ ...SIDE, v: 0.85, LH: [13.5, 48.5], RH: [4.5, 62.5] }),
      MOD = pose({ ...SIDE, by: 35, bx: -9, lean: -0.2, nod: 0.12, lfx: -6, rfx: 12, LH: [12, 53], RH: [-6, 61] }),
      SE = pose({ ...SIDE, v: 0.9, lean: -0.03, nod: 0.1, LH: [13, 54], RH: [4, 62.5] }),
      DOWN = pose({ v: 1, bx: -6, by: 25, lean: 0.92, nod: -0.4, lfx: -8, rfx: 7, LH: [17, 9], RH: [10, 60] });
    let p = keyframes(t, [
      [0, pose({ RH: [9.8, 62.8] })],
      [1.2, R0],
      [2.3, GRIP],
      [2.9, GRIP],
      [4.1, WAIT],
      [5.4, BEHIND],
      [5.7, BEHIND],
      [6.02, FORWARD, 'i'],
      [7, WAIT],
      [11, WAIT],
      [11.8, pose({ ...WAIT, by: 43, lfy: 3.4, rfy: 3.4 })],
      [12.5, pose({ ...WAIT, by: 40.4, lean: -0.02 })],
      [13.3, pose({ ...WAIT, by: 43, lfy: 3.4, rfy: 3.4 })],
      [14, WAIT],
      [16.4, WAIT],
      [17.4, pose({ ...WAIT, nod: -0.42, lean: -0.04 })],
      [19.2, pose({ ...WAIT, nod: -0.42, lean: -0.04 })],
      [20.2, WAIT],
      [21.5, pose({ ...WAIT, nod: 0.12 })],
      [24, pose({ ...WAIT, lean: 0.12, nod: 0.12, by: 39 })],
      [25.8, pose({ ...WAIT, lean: 0.14, nod: 0.14, by: 38 })],
      [BITE + 0.25, MOD, 'u'],
      [OP - 0.5, MOD],
      [OP, pose({ ...SIDE, by: 38.5, bx: -4, lean: -0.26, lfx: -9, LH: [3, 72], RH: [-5, 61] }), 'u'],
      [OP + 1.4, SE],
      [37, SE],
      [37.8, pose({ ...SE, nod: 0.26, lean: 0.03 })],
      [39, pose({ ...SE, nod: 0.26, lean: 0.03 })],
      [39.8, pose({ ...SE, nod: -0.02 })],
      [41.6, pose({ ...SE, nod: -0.02 })],
      [42.5, BEHIND],
      [42.8, BEHIND],
      [CAST, FORWARD, 'i'],
      [44.4, WAIT],
      [46, pose({ ...WAIT, nod: 0.2, by: 39.6 })],
      [47.4, pose({ ...WAIT, nod: 0.2, by: 39.6 })],
      [48.4, DOWN],
      [49, DOWN],
      [50.2, pose({ ...SIDE, RH: [4.5, 62.5] })],
      [52.2, pose({ v: 0.0, RH: [9.8, 62.8] })],
      [54, pose({ v: -0.5, RH: [7, 62.5], lean: 0.02 })],
      [63.6, pose({ v: -0.5, RH: [7, 62.5], lean: 0.02, nod: 0.05 })],
      [64.6, pose({ v: 0.5, RH: [8, 62.8] })],
      [67.4, pose({ v: 0.6, nod: 0.08, RH: [8, 62.8] })],
      [69, pose({ RH: [9.8, 62.8] })],
    ]);
    p = walk(p, g, { arms: 0 });
    if (fight > 0) {
      p.bx -= jerk * 3;
      p.lean -= jerk * 0.08;
      p.by -= jerk * 1.5;
    }
    place(A, s, t, END, { x: g.x, p, w: { hat: 0, rain: 1, umbrella: 1 } });
    /* the rod bends with the line */
    const ga = keyedNumber(t, [
        [2.6, 0.12],
        [4.1, 1.02],
        [5.4, 2.35],
        [5.7, 2.4],
        [6.02, 0.5, 'i'],
        [6.5, 0.62],
        [7.2, 0.74],
        [BITE, 0.7],
        [BITE + 0.3, 1.35, 'u'],
        [OP - 0.4, 1.25],
        [OP, 1.75, 'u'],
        [OP + 1.2, 1.12],
        [41.6, 1.1],
        [42.5, 2.3],
        [42.8, 2.36],
        [CAST, 0.5, 'i'],
        [CAST + 0.5, 0.62],
        [44.4, 0.8],
        [47.4, 0.8],
        [48.4, 0.1],
        [49, 0.0],
      ]),
      bend =
        fight * (0.9 + 0.45 * jerk) +
        I(OP, OP + 0.4, t) * (1 - I(CAST - 0.7, CAST - 0.4, t)) * 0.32 +
        (t > 5.7 && t < 6.5 ? -Math.sin(((t - 5.7) / 0.8) * PI) * 0.5 : 0) +
        (t > 42.8 && t < 43.6 ? -Math.sin(((t - 42.8) / 0.8) * PI) * 0.4 : 0),
      L = 72,
      holding = t > 2.75 && t < 48.8;
    const top = (q) => {
      let x = q.handL[0],
        y = q.handL[1],
        a = ga;
      for (let i = 0; i < 8; i++) {
        x += (Math.cos(a) * L) / 8;
        y += (Math.sin(a) * L) / 8;
        a -= bend * (i / 7) ** 1.3 * 0.3;
      }
      return [x, y];
    };
    const q = skeleton(p),
      tp = top(q),
      Y = (x) => x; /* in his own measurements */
    /* the boot: up out of the water, dangles, and out again */
    const onHook = t >= OP - 0.35 && t < CAST + 1.15,
      sv = Math.sin((t - OP) * 3) * 0.55 * Math.exp(-Math.max(0, t - OP - 0.9) * 0.34) + 0.05 * Math.sin(t * 1.7),
      Ls = mix(8, 46, I(OP - 0.2, OP + 0.8, t)),
      hx = tp[0] + Math.sin(sv) * Ls,
      hy = tp[1] - Math.cos(sv) * Ls,
      o = [fx - g.x, fy],
      op = clamp((t - OP + 0.35) / 0.75),
      out = clamp((t - CAST) / 1.15),
      bx = t < CAST ? mix(o[0], hx, ease('s', op)) : mix(hx, fx + 40 - g.x, out),
      by =
        t < CAST
          ? mix(o[1], hy, ease('s', op)) + 26 * 4 * op * (1 - op) * 0.5
          : mix(hy, fy + 4, out * out) + 92 * out * (1 - out);
    if (holding)
      A.before = facing(1, (v) => {
        const c = v.c,
          qq = v.q;
        c.globalAlpha = I(2.75, 2.9, t) * (1 - I(48.6, 48.8, t));
        const P = [[qq.handL[0] - Math.cos(ga) * 13, qq.handL[1] - Math.sin(ga) * 13]];
        let x = qq.handL[0],
          y = qq.handL[1],
          a = ga;
        P.push([x, y]);
        for (let i = 0; i < 8; i++) {
          x += (Math.cos(a) * L) / 8;
          y += (Math.sin(a) * L) / 8;
          a -= bend * (i / 7) ** 1.3 * 0.3;
          P.push([x, y]);
        }
        for (let i = 0; i < P.length - 1; i++)
          R.line(c, [P[i], P[i + 1]], V.css(v.K.far(i < 1 ? '#8a6a45' : '#5a4632', 0.1)), 2.3 - 0.2 * i);
        c.fillStyle = V.css(v.K.far('#8f959c', 0.08));
        c.beginPath();
        c.arc(qq.handL[0] - 2, qq.handL[1] - 3, 2.3, 0, 7);
        c.fill();
        c.globalAlpha = 1;
      });
    /* line, float, boot and rings */
    if (holding && t > 3.6) {
      const c1 = clamp((t - 5.92) / 0.95),
        air = t > 5.92 && t < 6.87,
        water = t >= 6.87 && t < OP - 0.35,
        E =
          t <= 5.92
            ? [tp[0] + 1.5 + Math.sin(t * 3) * 3 * I(4, 5, t) - 8 * I(5, 5.4, t), tp[1] - 17]
            : air
              ? [mix(tp[0], o[0], ease('u', c1)), mix(tp[1], o[1], c1 * c1) + 34 * 4 * c1 * (1 - c1) * 0.6]
              : water
                ? [o[0] + fight * (Math.sin(t * 2.1) * 13 + Math.sin(t * 4.7) * 4), o[1] - nibble * 0.6]
                : onHook
                  ? [bx, by]
                  : [fx + 40 - g.x, fy + 4];
      A.thing('fishingLine', {
        w: 300,
        h: 200,
        ox: 40,
        oy: 165,
        x: X(g.x),
        y: groundAt(s, X(g.x)),
        edge: 0.25,
        clip: water,
        draw: (v) => {
          const c = v.c,
            K = v.K;
          const slack = water && !fight ? 26 : air ? -14 : onHook && t > CAST ? -10 : 0;
          c.strokeStyle = V.css(K.white, 0.62);
          c.lineWidth = 0.65;
          if (t < CAST + 1.2) {
            c.beginPath();
            c.moveTo(...tp);
            c.quadraticCurveTo(mix(tp[0], E[0], 0.45), mix(tp[1], E[1], 0.45) - slack, E[0], E[1]);
            c.stroke();
          }
          if (t < OP - 0.3) {
            const d = water ? fight * 9 + nibble : 0;
            c.save();
            c.translate(E[0], E[1]);
            if (water) {
              c.beginPath();
              c.rect(-20, -0.2, 40, 30);
              c.clip();
              c.translate(0, -d + 0.7 * Math.sin(t * 2.2));
            }
            V.at(0, 0, water ? 0.12 * Math.sin(t * 1.7) : 0, () => {
              c.fillStyle = V.css(K.red);
              c.beginPath();
              c.ellipse(0, 2.1, 2.1, 2.5, 0, 0, PI);
              c.fill();
              c.fillStyle = V.css(K.white);
              c.beginPath();
              c.ellipse(0, 2.1, 2.1, 2.5, 0, PI, 0);
              c.fill();
              R.line(
                c,
                [
                  [0, 4.4],
                  [0, 7.6],
                ],
                V.css(K.white),
                0.8,
              );
            });
            c.restore();
          }
        },
      });
      if (onHook)
        A.thing('boot', {
          w: 70,
          h: 100,
          ox: 35,
          oy: 20,
          x: X(g.x + bx),
          y: groundAt(s, X(g.x)) - by,
          draw: (v) => {
            const c = v.c,
              K = v.K,
              a = t < CAST ? sv * 0.8 : -(t - CAST) * 5.5;
            V.at(0, 0, a, () => {
              c.fillStyle = V.css(K.far('#4b3a2c', 0.08));
              V.path([
                [-3.6, 0],
                [3.4, -0.4],
                [3.6, -10],
                [4, -13.4, 8.4, -14.4],
                [11.6, -15.4, 11.4, -19],
                [-3.4, -19],
                [-4.2, -9, -3.6, 0],
              ]);
              c.fill();
              c.fillStyle = V.css(K.far('#7b6248', 0.06));
              V.path([
                [-3.8, 0.8],
                [3.7, 0.4],
                [3.8, -2.4],
                [-3.9, -2],
              ]);
              c.fill();
              c.fillStyle = V.css(K.far('#1c1714', 0.08));
              c.fillRect(-3.6, -20.6, 15.2, 2);
              c.fillRect(-3.6, -22, 4.4, 1.6);
              R.line(
                c,
                [
                  [-1.4, -16],
                  [2.6, -14.4],
                ],
                V.css(K.far('#7b6248', 0.06), 0.7),
                0.7,
              );
              /* a green frond of seaweed */ R.line(
                c,
                [
                  [2.4, 0],
                  [5, -5],
                  [4.4, -12],
                ],
                V.css(K.far('#4f6b45', 0.08)),
                1.3,
              );
            });
            /* the water runs out of it */ if (t < 41 && t > OP - 0.2)
              for (let i = 0; i < 16; i++) {
                const u = (t * 1.7 + i / 16) % 1,
                  m = 1 - I(OP + 1, OP + 6, t) * 0.8;
                if (R.tr(i, 2) > m) continue;
                c.fillStyle = V.css(V.bl(K.hor, [1, 1, 1], 0.5), 0.75 * (1 - u));
                c.beginPath();
                c.ellipse(1 + 8 * R.tr(i, 3) + Math.sin(sv) * 18 * u, -20 - u * u * 52 - u * 8, 0.6, 1.5, 0, 0, 7);
                c.fill();
              }
          },
        });
    }
    /* rings where the float lies, and the splash when the boot flies out again */
    const rg = [
      [6.87, 0.55, 14],
      [21.2, 0.4, 11],
      [23.8, 0.45, 13],
      [26, 0.7, 20],
      [OP - 0.35, 1, 30],
      [CAST + 1.15, 1, 34],
    ]
      .filter(([a]) => t > a && t < a + 3.6)
      .at(-1);
    if (rg || fight > 0) {
      const [a, al, r] = rg || [0, 0, 0],
        xx = t > CAST + 1 ? fx + 40 : fx + (fight ? Math.sin(t * 2.1) * 13 + Math.sin(t * 4.7) * 4 : 0);
      A.thing('ripples', {
        w: 110,
        h: 80,
        ox: 55,
        oy: 66,
        x: X(xx),
        y: y0 - fy + (fight ? groundAt(s, X(g.x)) - y0 : 0) - (t > CAST + 1 ? 4 : 0),
        edge: 0,
        clip: true,
        draw: (v) => {
          if (rg) {
            R.rings(v.c, v.K, t - a, r, al, 3, 0.2);
            if (al > 0.6) R.drops(v.c, v.K, t - a, 14, al * 70, 30, 200, 4);
          }
          if (fight > 0.05) {
            for (let i = 0; i < 2; i++) R.rings(v.c, v.K, ((t * 1.1 + i * 0.5) % 1) * 1.6, 17, 0.6 * fight, 1, 0.2);
            R.drops(v.c, v.K, ((t * 1.9) % 1) * 0.5, 6, 46, 40, 240, Math.floor(t * 1.9));
          }
        },
      });
    }
    /* he has packed up and turned his back. Then it comes */
    const w = t - 51.6;
    if (w > 0 && w < 13) {
      const X2 = X(300),
        yv = h + (Math.min(groundAt(s, X2), y0 + 20) - h) * 0.4;
      A.thing('whale', {
        w: 250,
        h: 120,
        ox: 125,
        oy: 86,
        x: X2,
        y: yv,
        clip: true,
        edge: 0.45,
        draw: (v) => {
          const c = v.c,
            K = v.K,
            F = K.distant('#2b3a48', 0.2),
            G = K.distant('#5a6c7c', 0.3),
            light = V.bl(K.hor, [1, 1, 1], 0.45);
          c.save();
          c.beginPath();
          c.rect(-125, 0, 250, 90);
          c.clip();
          const a = clamp(w / 5.2);
          if (a < 1) {
            /* the back rolls past */ const op = Math.sin(a * PI),
              x0 = mix(-34, 30, a);
            const g = c.createLinearGradient(0, 17, 0, 0);
            g.addColorStop(0, V.css(G));
            g.addColorStop(1, V.css(F));
            c.fillStyle = g;
            const H = 15 * op - 1;
            V.path([
              [x0 - 54, -3],
              [x0 - 34, H * 0.86, x0 - 4, H],
              [x0 + 30, H * 0.92, x0 + 58, -3],
            ]);
            c.fill();
            V.path([
              [x0 - 18, H * 0.9],
              [x0 - 20, H + 4.6 * op, x0 - 25, H + 5 * op],
              [x0 - 22, H * 0.95, x0 - 27, H * 0.8],
            ]);
            c.fill();
            const b = w - 1.1;
            if (b > 0 && b < 2.6)
              for (let i = 0; i < 9; i++) {
                const r = (2 + 7 * b) * (0.5 + R.tr(i, 3) * 0.7),
                  yy = H * 0.8 + 32 * (1 - Math.exp(-b * 3)) * (0.25 + 0.75 * R.tr(i, 4)),
                  xx = x0 + 34 + (R.tr(i, 5) - 0.3) * 12 * b + b * b * 2,
                  al = 0.42 * (1 - b / 2.6),
                  gr = c.createRadialGradient(xx, yy, 0, xx, yy, r);
                gr.addColorStop(0, V.css(light, al));
                gr.addColorStop(1, V.css(light, 0));
                c.fillStyle = gr;
                c.fillRect(xx - r, yy - r, r * 2, r * 2);
              }
          }
          const d = clamp((w - 4.7) / 5);
          if (d > 0 && d < 1) {
            /* and the tail lifts and slides down */ const op = Math.sin(Math.pow(d, 0.85) * PI),
              y1 = mix(-30, 24, op),
              hl = mix(-0.5, 0.42, d);
            V.at(18, y1, hl, () => {
              const g = c.createLinearGradient(0, 12, 0, -30);
              g.addColorStop(0, V.css(G));
              g.addColorStop(0.6, V.css(F));
              c.fillStyle = g;
              V.path([
                [-3.6, -34],
                [-2.6, -12, -2, -2],
                [-10, 4, -27, 7.6],
                [-22, 13, -10, 12],
                [-3, 11.4, 0, 7.4],
                [3, 11.4, 10, 12],
                [22, 13, 27, 7.6],
                [10, 4, 2, -2],
                [2.6, -12, 3.6, -34],
              ]);
              c.fill();
            });
            if (d > 0.25)
              for (let i = 0; i < 12; i++) {
                const u = (w * 1.4 + i / 12) % 1;
                c.fillStyle = V.css(light, 0.6 * (1 - u) * op);
                c.fillRect(18 + (R.tr(i, 6) - 0.5) * 50, Math.max(0, y1 + 6 - u * u * 34), 0.9, 2.2);
              }
          }
          c.restore(); /* the water around it: short, soft glints, not whole rings */
          const x1 = mix(-24, 20, clamp(w / 6)),
            st1 = Math.min(1, w / 1.2) * (1 - I(8.5, 12.6, w));
          for (let i = 0; i < 26; i++) {
            const f = R.tr(i, 7) * 2 - 1,
              r = 1 + w * 0.09,
              x = x1 + f * 82 * r * 0.62,
              yy = -1.5 - R.tr(i, 8) * 6 * r - 0.4 * Math.sin(w * 2 + i),
              l = (5 + 13 * R.tr(i, 9)) * (1 - 0.5 * Math.abs(f));
            R.line(
              c,
              [
                [x - l, yy],
                [x, yy - 0.5],
                [x + l, yy],
              ],
              V.css(i % 3 ? light : F, (i % 3 ? 0.42 : 0.3) * st1 * (1 - Math.abs(f) ** 3)),
              0.6 + 0.5 * R.tr(i, 10),
            );
          }
        },
      });
    }
  },
};
