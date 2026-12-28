// Starship and Super Heavy as a small model in metres, measured from version 3: the ship is 52.1 m tall and 9 m wide, booster and ship 124.4 m.
// Angles are measured from the belly with the black tiles (0) around the body. The camera stands at an angle to the belly, so you see the tiles, the edge with the jagged rows and the shiny steel.
// All fields give [lit from the left, lit from the right, own light, coverage]. See relief.js.
import { clamp, mix, smooth, noise, inside } from './relief.js';
const G = (x, m, s) => Math.exp(-(((x - m) / s) ** 2)),
  RAD = Math.PI / 180;
export const R = 4.5,
  HEIGHT = 52.1,
  BOOST = 72.3;
const NL = 14.3,
  NEW = HEIGHT - NL,
  RO = (R * R + NL * NL) / (2 * R);
/* the nose: halfway between a pointed arch and an ellipse, like the real one */
const RT = Float32Array.from({ length: 2001 }, (_, i) => {
  const h = (i / 2000) * NL;
  return 0.52 * (Math.sqrt(RO * RO - h * h) + R - RO) + 0.48 * R * Math.sqrt(Math.max(0, 1 - (h / NL) ** 2));
});
export const radius = (y) => (y < NEW ? R : y >= HEIGHT ? 0 : RT[Math.min(2000, (((y - NEW) / NL) * 2000) | 0)]);
const VK = 64,
  CREST = VK * RAD,
  sk = Math.sin(CREST),
  ck = Math.cos(CREST);
const s1 = noise(3),
  s2 = noise(11),
  s3 = noise(29);
/* ---- steel: reflects land and sky in vertical strokes. Each ring is welded separately and bulges slightly ---- */
const TAB = (n, a, b, f) => {
  const T = Float32Array.from({ length: n + 1 }, (_, i) => f(a + ((b - a) * i) / n)),
    k = n / (b - a);
  return (x) => T[Math.max(0, Math.min(n, ((x - a) * k + 0.5) | 0))];
};
const STREAKS = TAB(
    1200,
    -1.2,
    1.2,
    (u) => 0.17 + 0.76 * G(u, -0.6, 0.17) + 0.3 * G(u, -0.22, 0.32) + 0.46 * G(u, 0.7, 0.1) + 0.14 * G(u, 0.93, 0.06),
  ),
  SEAM = TAB(200, 0, 1, (f) => 1 - 0.26 * G(f, 0.02, 0.035) + 0.06 * G(f, 0.1, 0.05)),
  TONE = TAB(80, 0, 80, (i) => 0.94 + 0.12 * s1(i * 5.1 + 9));
function steel(u, y, k) {
  const ring = Math.floor(y / 1.83),
    f = y / 1.83 - ring,
    b = (s2(u * 2.4 + ring * 1.3, y * 0.5) - 0.5) * 0.05 + (s1(ring * 3.7) - 0.5) * 0.03,
    q = SEAM(f) * TONE(ring) * k;
  return [clamp(STREAKS(u + b) * q), clamp(STREAKS(-u - b) * q)];
}
/* ---- tiles: hexagons of 30 cm. Each tile has its own tone, a few have been replaced and are a little lighter ---- */
const FL = 0.3,
  FR = FL * 0.866;
function tile(s, y) {
  const r = Math.round(y / FR),
    o = r & 1 ? 0.5 : 0,
    c = Math.round(s / FL - o);
  let br = r,
    bc = c + o,
    bd = 9;
  for (let j = -1; j < 2; j++) {
    const q = r + j,
      w = q & 1 ? 0.5 : 0,
      cc = Math.round(s / FL - w) + w,
      d = (s - cc * FL) ** 2 + (y - q * FR) ** 2;
    if (d < bd) {
      bd = d;
      br = q;
      bc = cc;
    }
  }
  return [bc * FL, br * FR, s1(bc * 7.31 + br * 3.17, br * 1.7), bd / (FL * FL * 0.25)];
}
/* the direction of the normal (angle from the camera, tilt upwards) gives the light on the matte black: a soft face and a sharp edge towards the glow */
function sort(a, op, t, k = 1) {
  const sn = Math.sin(a),
    cs = Math.max(0, Math.cos(a)),
    edge = Math.pow(1 - cs, 3.2),
    v = (s) =>
      0.036 +
      0.034 * t +
      (0.13 * Math.max(0, sn * s * 0.86 + 0.3 * op + cs * 0.18) + 0.5 * edge * smooth(0.1, 1, sn * s) + 0.05 * edge) *
        k *
        (0.88 + 0.24 * t);
  return [clamp(v(-1)), clamp(v(1))];
}
/* the tiles cover the belly a little more than halfway around, widen around the root of the forward flaps and close completely around the tip */
const limit = (y) => mix(mix(91, 112, G(y, 45.4, 3.1)), 190, smooth(47.6, 49.2, y));
/* ---- the flaps: hinged at the angle h, folded f degrees towards the back. P: the outline in (distance from the hinge, height) ---- */
const AFT = {
    h: 90,
    f: 38,
    P: [
      [-0.2, 12.7],
      [0.35, 12.5],
      [3.95, 7.2],
      [4.05, 6.7],
      [4.05, 0.8],
      [3.8, 0.45],
      [-0.2, 0.35],
    ],
    b: 1.2,
    t: 12.5,
    root: 14.8,
    rb: 0.78,
  },
  FORE = {
    h: 111,
    f: 22,
    P: [
      [-0.2, 48.3],
      [0.4, 48.0],
      [3.5, 45.1],
      [3.62, 44.7],
      [3.62, 43.1],
      [3.35, 42.8],
      [-0.2, 42.3],
    ],
    b: 42.3,
    t: 48.3,
    root: 49.0,
    rb: 0.62,
  };
for (const F of [AFT, FORE])
  F.sides = [1, -1].map((m) => {
    const h = F.h * RAD * m,
      d = (F.h + F.f) * RAD * m;
    return {
      sh: Math.sin(h - CREST),
      ch: Math.cos(h - CREST),
      sd: Math.sin(d - CREST),
      cd: Math.cos(d - CREST),
      nw: d - (m * Math.PI) / 2 - CREST,
      m,
    };
  });
function flap(F, q, x, y) {
  if (y < F.P[F.P.length - 1][1] - 0.2 || y > F.t + 0.5) return null;
  const r = radius(y),
    a = (x - r * q.sh) / q.sd;
  if (Math.abs(q.sd) < 0.03 || a < -0.2 || a > 4.2 || !inside(F.P, a, y)) return null;
  const z = r * q.ch + a * q.cd,
    belly = Math.cos(q.nw) > 0,
    edge = !inside(F.P, a + 0.2, y + 0.1) || !inside(F.P, a, y + 0.22) || !inside(F.P, a + 0.05, y - 0.2);
  if (edge) {
    const e = belly ? 0.2 : 0.42;
    return [z, [e + 0.18 * (q.sd < 0), e + 0.18 * (q.sd > 0), 0, 1]];
  } /* the leading edge is shiny and catches the light */
  if (belly) {
    const t = tile(a + q.m * 9, y)[2],
      v = sort(q.nw, 0.06, t, 1.35);
    return [z, [v[0] + 0.02, v[1] + 0.02, 0, 1]];
  }
  const n = q.nw + Math.PI,
    k = 0.8 + 0.16 * G((a * 1.1) % 1, 0.5, 0.2) - 0.12 * G((y / 1.6) % 1, 0.02, 0.05),
    v = (s) => clamp((0.2 + 0.42 * Math.max(0, Math.sin(n) * s) + 0.16 * Math.cos(n)) * k);
  return [z, [v(-1), v(1), 0, 1]];
}
/* the round root that covers the hinge */
function root(F, q, x, y) {
  if (y < F.b - 0.9 || y > F.root) return null;
  const r = radius(y) - 0.12,
    w = F.rb * smooth(F.root, F.root - 2.2, y) * smooth(F.b - 0.9, F.b, y),
    d = (x - r * q.sh) / Math.max(w, 0.01);
  if (Math.abs(d) >= 1) return null;
  const z = r * q.ch + w * Math.sqrt(1 - d * d);
  return [z, [...sort(Math.asin(d), 0.05, tile(x * 1.3 + 5, y)[2], 1.25), 0, 1]];
}
/* ---- the ship. legs: on Mars it stands on short legs ---- */
export function ship(x, y, legs = true) {
  if (y > HEIGHT) return null;
  if (y < 0) {
    if (!legs || y < -1.7) return null;
    for (const b of [-3.6, -1.3, 1.5, 3.7])
      if (Math.abs(x - b * (1 - 0.1 * y)) < 0.34 - 0.1 * y || (y < -1.45 && Math.abs(x - b * 1.15) < 0.95))
        return [0.13, 0.13, 0, 1];
    return Math.abs(x) < 3.7 && y > -0.6 ? [0.03, 0.03, 0, 1] : null;
  }
  let bz = -99,
    C = null;
  const place = (q) => {
    if (q && q[0] > bz) {
      bz = q[0];
      C = q[1];
    }
  };
  const r = radius(y);
  if (Math.abs(x) < r) {
    const u = x / r,
      a = Math.asin(u),
      th = a / RAD + VK,
      op = y > NEW ? smooth(NEW, HEIGHT, y) * 0.9 : 0,
      f = tile((a + CREST) * R, y),
      tg = f[0] / R / RAD,
      g = limit(f[1]) + (s3(Math.floor(f[1] / 1.05) * 2.3) - 0.5) * 3.2;
    bz = r * Math.cos(a);
    const room = th < 200 && tg < g; /* the far side of the belly is never seen: the left edge is at -26 degrees */
    if (room) {
      const ring = 1 - 0.16 * G((y / 1.83) % 1, 0.02, 0.05),
        ny = f[2] > 0.965 ? 1.35 : 1,
        v = sort(a, op, clamp(f[2] * ny), 1);
      const fu = f[3] > 0.86 ? 0.8 : 1;
      C = [v[0] * ring * fu * ny, v[1] * ring * fu * ny, 0, 1];
    } else {
      const v = steel(u, y, y > NEW ? 1.08 : 1),
        mk = smooth(g + 7, g, th);
      /* right next to the tiles the steel lies in the shadow of the edge */ let k = mix(1, 0.55, mk);
      if (y < 1.5) k *= 0.72;
      /* the cargo bay hatch on the back */ if (Math.abs(y - 31.6) < 1.5 && th > 112 && th < 146)
        k *= Math.abs(y - 31.6) > 1.32 || th < 113.4 || th > 144.6 ? 0.55 : 0.92;
      C = [v[0] * k, v[1] * k, 0, 1];
    }
    if (y < 0.9) {
      C = [C[0] * 0.5, C[1] * 0.5, C[2], 1];
    }
  }
  for (const F of [AFT, FORE])
    for (const q of F.sides) {
      place(flap(F, q, x, y));
      place(root(F, q, x, y));
    }
  if (C && legs && y < 20)
    C[2] = 0.34 * Math.exp(-y / 5); /* the work light at the foot, which is switched on at night */
  return C;
}
/* ---- booster and ship as they lift off from Earth: the booster is bare steel all the way around, with three grid fins and four long fins at the bottom ---- */
export function stack(x, y) {
  if (y >= BOOST) return ship(x, y - BOOST, false);
  if (y < -0.2) return null;
  const u = x / R;
  /* the grid fins */ for (const g of [-1, 1])
    if (Math.abs(y - (BOOST - 4.6)) < 0.42 && x * g > R - 0.1 && x * g < R + 4.3) {
      const l = (x * g * 2.2) % 1;
      return l < 0.24 ? [0.1, 0.1, 0, 1] : [0.24, 0.24, 0, 1];
    }
  if (Math.abs(u) < 1) {
    if (y > BOOST - 1.9) {
      const t =
        Math.abs(((((x * 0.62 + (y - BOOST) * 0.5) % 1) + 1) % 1) - 0.5) < 0.16 ||
        Math.abs(((((x * 0.62 - (y - BOOST) * 0.5) % 1) + 1) % 1) - 0.5) < 0.16;
      return t ? [0.34, 0.34, 0, 1] : [0.05, 0.05, 0, 1];
    } /* the grid where the ship's engines ignite */
    if (y < 2.2) {
      const s = 0.1 + 0.12 * G(u, -0.5, 0.2),
        t = 0.1 + 0.12 * G(u, 0.5, 0.2);
      return [s, t, 0, 1];
    }
    const v = steel(u, y + 3, 0.93);
    let k = 1;
    for (const w of [-0.3, 0.36]) if (Math.abs(u - w) < 0.05) k = u < w ? 1.22 : 0.72;
    return [clamp(v[0] * k), clamp(v[1] * k), 0, 1];
  }
  /* the long fins along the sides */ if (y > 1.8 && y < 24) {
    const w = 0.75 * smooth(24, 21.5, y);
    if (Math.abs(x) < R + w) return x < 0 ? [0.55, 0.1, 0, 1] : [0.1, 0.55, 0, 1];
  }
  return null;
}
