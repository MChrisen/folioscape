// SpaceX: the plate with the ship, the mesas, the domes and the rocks. See relief.js about the colour channels.
import { clamp, mix, smooth, rng, field, noise } from './relief.js';
import { ship, stack } from './ship.js';
export const W = 2048,
  H = 1024;
const G = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
/* ---- mesas and crater rims: a small landscape of heights, seen in true perspective, column by column from near to far ---- */
const BW = 1024,
  BH = 272,
  n1 = noise(21),
  n2 = noise(37),
  n3 = noise(53);
const fb = (x, z) => n2(x, z) * 0.56 + n2(x * 2.1 + 7, z * 2.1) * 0.27 + n3(x * 4.3, z * 4.3 + 5) * 0.17;
/* the mesas: position across (-.5 to .5), distance, half width, height and how much of the height is vertical cliff. The last one in each group is far away */
const MESAS = [
  [-0.375, 150, 15, 13.4, 0.5],
  [-0.285, 196, 11, 10.6, 0.55],
  [-0.165, 300, 30, 10.2, 0.42],
  [0.435, 142, 15, 14.6, 0.52],
  [0.335, 205, 9, 10.4, 0.6],
  [0.27, 330, 26, 10.4, 0.4],
  [-0.02, 430, 44, 8.6, 0.3],
  [-0.47, 260, 24, 12.6, 0.45],
];
const F = 1650,
  HK = 3.2,
  WATER = 92;
const DENSE = MESAS.map(([k, Z, r, H, kl]) => [k * Z * 1.25, Z, 1 / r, 1 / (r * 1.25), H, kl]);
function height(x, z) {
  let h = 0,
    g = 9,
    f = 0;
  for (const [cx, Z, a, b, H, kl] of DENSE) {
    const dx = (x - cx) * a,
      dz = (z - Z) * b;
    let q = dx * dx + dz * dz;
    if (q > 6.2) continue;
    if (g === 9) {
      g = fb(x * 0.11, z * 0.11) - 0.5;
      f = n3(x * 0.55, z * 0.55) - 0.5;
    }
    q = Math.sqrt(q) + g * 0.62 + f * 0.07;
    const keyedNumber = Math.pow(smooth(2.15, 0.74, q), 1.55) * (1 - kl),
      mid = smooth(0.94, 0.9, q) * 0.1,
      top = smooth(0.8, 0.735, q) * (kl - 0.1);
    h = Math.max(h, H * (keyedNumber + mid + top) + top * g * 1.3);
  }
  return g === 9 ? 0 : h + (n2(x * 0.05 + 2, z * 0.05) - 0.5) * 1.5 + f * 0.3;
}
function mountains(c) {
  const im = c.createImageData(BW, BH),
    D = im.data;
  for (let i = 0; i < BW; i++) {
    const sk = (i + 0.5) / BW - 0.5;
    let bottom = 0,
      P = null;
    for (let z = 88; z < 520 && bottom < BH; z *= 1.0066) {
      const x = sk * z * 1.25,
        h = height(x, z),
        y = Math.min(BH, WATER + ((h - HK) / z) * F);
      if (y <= bottom) {
        P = null;
        continue;
      }
      const e = 0.6,
        dx = (height(x + e, z) - height(x - e, z)) / (2 * e),
        dz = (height(x, z + e) - h) / e,
        l = 1 / Math.hypot(dx, 1, dz),
        steep = smooth(0.7, 2.4, Math.hypot(dx, dz)),
        layer = steep * ((n3(4.2, h * 1.9 + n1(x * 0.02) * 1.2) - 0.5) * 0.34 + (n3(9.7, h * 5) - 0.5) * 0.14),
        grain = (n3(x * 1.3, z * 1.3) - 0.5) * 0.08,
        v = (s) => clamp(0.36 + 0.46 * (-dx * l * s) + 0.2 * l + layer + grain - 0.12 * steep);
      const N = [v(-1) * 255, v(1) * 255, smooth(110, 420, z) * 255, 255 * smooth(0.8, 3.6, h)];
      P = P || N;
      const b0 = bottom;
      for (let k = Math.floor(b0); k < y; k++) {
        const o = ((BH - 1 - k) * BW + i) * 4,
          f = clamp((k + 0.5 - b0) / Math.max(1, y - b0)),
          d = Math.min(1, y - k) - Math.max(0, b0 - k),
          A = D[o + 3];
        for (let j = 0; j < 4; j++) {
          const w = P[j] + (N[j] - P[j]) * f;
          if (j < 3) D[o + j] = k < b0 ? D[o + j] * (b0 - k) + w * (1 - b0 + k) : w;
          else D[o + 3] = Math.min(255, (k < b0 ? A : 0) + w * d);
        }
      }
      bottom = y;
      P = N;
    }
  }
  c.putImageData(im, 0, 0);
}
/* ---- the rocks in front: angular, with facets and shadow towards the viewer ---- */
function stone(c, x, y, w, h, r) {
  const n = 7 + Math.floor(r() * 3),
    P = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.55,
      k = 0.8 + 0.26 * r();
    P.push([x + Math.cos(a) * w * k, y - h * 0.42 - Math.sin(a) * h * 0.62 * k * (Math.sin(a) < 0 ? 0.62 : 1)]);
  }
  const cx = x + (r() - 0.5) * w * 0.5,
    cy = y - h * (0.52 + 0.22 * r());
  const s = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  s.addColorStop(0, 'rgba(0,0,0,.42)');
  s.addColorStop(1, 'rgba(0,0,0,0)');
  c.save();
  c.translate(x, y - h * 0.02);
  c.scale(w * 1.5, h * 0.34);
  c.fillStyle = s;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
  for (let i = 0; i < n; i++) {
    const A = P[i],
      B = P[(i + 1) % n],
      mx = (A[0] + B[0]) / 2 - cx,
      my = cy - (A[1] + B[1]) / 2,
      l = Math.hypot(mx / w, my / h) || 1,
      nx = mx / w / l,
      ny = my / h / l,
      j = (r() - 0.5) * 0.1,
      V = (q) =>
        Math.round(255 * clamp(0.34 + 0.38 * Math.max(0, q * nx) + 0.4 * Math.max(0, ny) - 0.2 * Math.max(0, -ny) + j));
    c.fillStyle = c.strokeStyle = `rgb(${V(-1)},${V(1)},0)`;
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(...A);
    c.lineTo(...B);
    c.closePath();
    c.fill();
    c.stroke();
  }
}
export const STONE = { y: 0, h: 192, edge: 44 },
  MESA = { y: 200, h: 272 },
  ROCKET = { x: 0, y: 476, w: 212, h: 546, m: 10.05 },
  STACK = { x: 230, y: 476, w: 66, h: 410, m: 3.25 },
  DOME = { x: 230, y: 900, w: 520, h: 120 };
export const parts = [
  (c) => {
    /* rocks: small and scattered at the edge, a few bigger ones further down. There are clusters and empty stretches */
    const r = rng(1207),
      L = [];
    for (let i = 0; i < 430; i++) {
      const x = r() * W,
        fl = n1(x * 0.013 + 4) * 0.6 + n1(x * 0.041 + 9) * 0.4,
        d = Math.pow(r(), 1.5);
      if (fl < 0.52 + 0.16 * r()) continue;
      const pose = mix(1.7, 6.0, d) * (0.4 + 1.5 * Math.pow(r(), 4));
      L.push([x, STONE.edge + 1.5 + d * 128, pose * (1 + 0.5 * r()), pose * (0.75 + 0.35 * r())]);
    }
    for (const [x, w, h] of [
      [410, 15, 15],
      [436, 7, 6],
      [664, 10, 9],
      [1236, 8, 8],
      [1258, 17, 14],
      [1610, 12, 13],
      [1634, 6, 5],
      [1770, 21, 17],
    ])
      L.push([x, STONE.edge + 2, w, h]);
    L.sort((a, b) => a[1] - b[1]);
    for (const [x, y, w, h] of L) stone(c, x, y, w, h, r);
  },
  (c) => {
    const k = document.createElement('canvas');
    k.width = BW;
    k.height = BH;
    const g = k.getContext('2d');
    mountains(g);
    c.imageSmoothingQuality = 'high';
    c.drawImage(k, 0, MESA.y, W, MESA.h);
  },
  (c) =>
    field(c, ROCKET.x, ROCKET.y, ROCKET.w, ROCKET.h, 2, (i, j) =>
      ship((i - ROCKET.w / 2) / ROCKET.m, (ROCKET.h - 3 - j) / ROCKET.m - 1.7),
    ),
  (c) =>
    field(c, STACK.x, STACK.y, STACK.w, STACK.h, 3, (i, j) =>
      stack((i - STACK.w / 2) / STACK.m, (STACK.h - 2 - j) / STACK.m),
    ),
  (c) => {
    /* habitat domes: three low domes with a passage between. Blue is the light in the windows */
    const K = [
      [120, 66],
      [232, 46],
      [330, 58],
    ];
    field(c, DOME.x, DOME.y, DOME.w, DOME.h, 2, (x, j) => {
      const y = DOME.h - 4 - j;
      for (const [cx, R] of K) {
        const X = (x - cx) / R,
          Y = y / (R * 0.72);
        if (y >= 0 && X * X + Y * Y < 1) {
          const nz = Math.sqrt(1 - X * X - Y * Y),
            v = (s) => clamp(0.2 + 0.46 * Math.max(0, -X * s * 0.9 + Y * 0.35) + 0.16 * Y),
            rib = G((Math.atan2(X, nz) / 0.52 + 0.5) % 1, 0.5, 0.03) * 0.1,
            d =
              Math.abs(X) < 0.16 && Y < 0.42
                ? 1
                : Y > 0.16 && Y < 0.26 && Math.abs(X) < 0.86 && Math.abs(((((X * 5) % 1) + 1) % 1) - 0.5) < 0.27
                  ? 0.7
                  : 0;
          return [v(1) - rib, v(-1) - rib, d, 1];
        }
      }
      for (const [a, b] of [
        [120, 232],
        [232, 330],
        [330, 440],
      ])
        if (x > a && x < b && y >= 0 && y < 13) return [0.22 + 0.02 * y, 0.22 + 0.02 * y, 0, 1];
      if (x > 428 && x < 470 && y >= 0 && y < 27)
        return [x < 436 ? 0.42 : 0.24, x > 462 ? 0.42 : 0.24, x > 444 && x < 454 && y < 16 ? 1 : 0, 1];
      return null;
    });
  },
];
export const draw = (c) => parts.forEach((f) => f(c));
