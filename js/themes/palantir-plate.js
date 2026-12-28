// Palantir's plate: five mountain ranges, the fog in the valleys seen in perspective and a piece of terrain seen from above. It is all form, not colour (see relief.js):
// r = the side the surface faces · g = how light it is · b = contour lines · alpha = coverage
import { noise, crests, fbm, profile, clamp, mix, smooth } from './relief-fine.js';
export const W = 2048,
  KH = [100, 114, 216, 226, 246],
  KZ = [96, 110, 160, 220, 240],
  KB = KH.map((_, i) => KH.slice(0, i + 1).reduce((a, b) => a + b, 0)),
  SEA = [KB[4], 400],
  LAND = [KB[4] + 400, 340],
  H = KB[4] + 740;
/* the ranges, farthest first. f: peaks across the width, m: how much is mountain and not just fog, s: seed */
const CHAIN = [
  { f: 17, m: 0.16, s: 11 },
  { f: 13, m: 0.1, s: 23 },
  { f: 8.5, m: 0.06, s: 35 },
  { f: 6, m: 0.1, s: 59 },
  { f: 4.6, m: 0.02, s: 74 },
];
export const MAST = {
  chain: 2,
  u: 0.255,
}; /* where the radar mast stands: range and position across the width (0-1 on the screen) */
export let mast = [0, 0]; /* the foot of the mast on the plate: column and height above the bottom of the range */
export function draw(c) {
  const D = c.createImageData(W, H),
    d = D.data;
  let my = 0;
  CHAIN.forEach((k, i) => {
    const n = noise(k.s),
      h = KZ[i],
      N = [80, 90, 120, 150, 170][i],
      Z = new Float32Array(N * W),
      dz = (h * 2.4) / N,
      F = k.f / W;
    const mass = new Float32Array(W);
    for (let x = 0; x < W; x++)
      mass[x] = smooth(-0.42, 0.5, n(x * F * 0.42, 3.7) * 0.9 + n(x * F * 1.1, 9.2) * 0.35 + k.m);
    for (let j = 0; j < N; j++) {
      const z = j / (N - 1),
        e = 1 - Math.pow(Math.abs(z - 0.55) / 0.55, 1.8),
        Y = z * dz * N * F;
      for (let x = 0; x < W; x++) {
        const X = x * F,
          wx = X + n(X * 1.3 + 3, Y * 1.3) * 0.22,
          wy = Y + n(X * 1.3 + 9, Y * 1.3 + 5) * 0.22,
          r = crests(n, wx, wy, i < 2 ? 5 : 6, 2.07),
          m = mass[x];
        Z[j * W + x] = h * (e * (m * (0.14 + 0.8 * r) + 0.06 * (m - 0.6)) - 0.1);
      }
    }
    const top = profile(
      D,
      W,
      KB[i] - 1,
      KH[i],
      Z,
      N,
      (j) => (j / N) * h * 0.34,
      (j, x, q) => {
        const R = j * W,
          x0 = x ? x - 1 : 0,
          x1 = x < W - 1 ? x + 1 : x,
          j0 = j ? j - 1 : 0,
          j1 = j < N - 1 ? j + 1 : j,
          dx = (Z[R + x1] - Z[R + x0]) / (x1 - x0),
          dy = (Z[j1 * W + x] - Z[j0 * W + x]) / ((j1 - j0) * dz),
          l = 1 / Math.sqrt(1 + dx * dx + dy * dy),
          hh = clamp(Z[R + x] / h);
        q[0] = 128 - 127 * clamp(dx * l * 1.25, -1, 1);
        q[1] = 255 * clamp(0.06 + 0.62 * l * l + 0.34 * hh - 0.2 * clamp(dy * l, -0.5, 1));
      },
      [7, 8, 10, 12, 14][i],
    );
    if (i === MAST.chain) {
      let x0 = Math.round((MAST.u * 0.9375 + 0.03) * W),
        b = x0;
      for (let x = x0 - 90; x < x0 + 90; x++) if (top[x] > top[b]) b = x;
      mast = [b, top[b]];
      my = KB[i] - 1 - top[b];
    }
  });
  /* the fog in the valleys: round pillows in several sizes. The camera stands one unit above them */
  {
    const n = noise(7),
      N = 300,
      Z = new Float32Array(N * W),
      K = new Float32Array(N * W),
      F = SEA[1],
      zs = [];
    for (let j = 0; j < N; j++) zs.push(Math.exp(Math.log(1.02) + ((Math.log(170) - Math.log(1.02)) * j) / (N - 1)));
    for (let j = 0; j < N; j++) {
      const z = zs[j],
        px = (z * 5.12) / W,
        o2 = 1 - smooth(0.05, 0.35, px * 7),
        o3 = 1 - smooth(0.02, 0.12, px * 7);
      for (let x = 0; x < W; x++) {
        const X = (x / W - 0.5) * z * 5.12,
          wx = X + n(X * 0.35, z * 0.35 + 4) * 0.8,
          wz = z * 0.8 + n(X * 0.35 + 7, z * 0.35) * 0.8;
        let b = Math.abs(n(wx * 0.55, wz * 0.55));
        b =
          b * 0.62 +
          0.3 * Math.abs(n(wx * 1.35 + 5, wz * 1.35)) +
          (o2 > 0.01 ? 0.17 * o2 * Math.abs(n(wx * 3.1, wz * 3.1 + 8)) : 0) +
          (o3 > 0.01 ? 0.085 * o3 * Math.abs(n(wx * 7.3 + 2, wz * 7.3)) : 0);
        const s = n(X * 0.13 + 2, z * 0.13) * 0.5 + 0.5;
        b = Math.pow(b, 0.8);
        Z[j * W + x] = b * mix(0.35, 1.05, s) * 0.38;
        K[j * W + x] = b * (0.55 + 0.45 * s);
      }
    }
    const top = new Float32Array(W).fill(-1),
      jl = new Int16Array(W).fill(-9),
      rl = new Float32Array(W),
      gl = new Float32Array(W),
      bottom = SEA[0] + SEA[1] - 1;
    for (let j = 0; j < N; j++) {
      const z = zs[j],
        R = j * W;
      for (let x = 0; x < W; x++) {
        const y = SEA[1] - (F * (1 - Z[R + x])) / z,
          t = top[x];
        if (y <= t) continue;
        const x0 = x ? x - 1 : 0,
          x1 = x < W - 1 ? x + 1 : x,
          j0 = j ? j - 1 : 0,
          j1 = j < N - 1 ? j + 1 : j,
          ux = (z * 5.12) / W,
          dx = (Z[R + x1] - Z[R + x0]) / ((x1 - x0) * ux),
          dz = (Z[j1 * W + x] - Z[j0 * W + x]) / (zs[j1] - zs[j0]),
          f = 1 - smooth(8, 60, z);
        const nx = clamp(-dx * 0.9 * f, -1, 1),
          r = 128 + 127 * nx,
          g = 255 * clamp(0.28 + 0.72 * K[R + x] - 0.45 * clamp(dz, -1, 1) * f),
          sm = jl[x] >= j - 2,
          r0 = sm ? rl[x] : r,
          g0 = sm ? gl[x] : g;
        let k = Math.max(0, Math.floor(t) + 1),
          e = Math.min(SEA[1] - 1, Math.floor(y));
        for (; k <= e; k++) {
          const i = ((bottom - k) * W + x) * 4,
            q = sm ? Math.max(0, (k - t) / (y - t)) : 1;
          d[i] = r0 + (r - r0) * q;
          d[i + 1] = g0 + (g - g0) * q;
          d[i + 2] = 0;
          d[i + 3] = 255;
        }
        top[x] = y;
        jl[x] = j;
        rl[x] = r;
        gl[x] = g;
      }
    }
  }
  /* the terrain seen from above, like a map: shading and contour lines, every fifth one more distinct */
  {
    const n = noise(91),
      h = LAND[1],
      Z = new Float32Array(h * W),
      S = new Float32Array(h * W);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < W; x++) {
        const X = x / 270,
          Y = y / 200,
          wx = X + n(X * 0.9, Y * 0.9) * 0.45,
          wy = Y + X * 0.15 + n(X * 0.9 + 5, Y * 0.9 + 2) * 0.45;
        Z[y * W + x] = crests(n, wx * 0.9, wy * 0.9, 3, 2.1) * 96 + fbm(n, X * 4, Y * 4, 3) * 10 + Y * 18;
        S[y * W + x] =
          Z[y * W + x] * 0.62 + crests(n, wx * 3.3 + 4, wy * 2.6, 5, 2.1) * 44 + fbm(n, X * 34, Y * 30, 2) * 2.2;
      }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < W; x++) {
        const R = y * W + x,
          df = (Z) => [
            (Z[y * W + Math.min(W - 1, x + 1)] - Z[y * W + Math.max(0, x - 1)]) / 2,
            (Z[Math.min(h - 1, y + 1) * W + x] - Z[Math.max(0, y - 1) * W + x]) / 2,
          ],
          g2 = Math.hypot(...df(Z)),
          [dx, dy] = df(S),
          l = 1 / Math.sqrt(1 + dx * dx + dy * dy),
          i = ((LAND[0] + y) * W + x) * 4,
          al = Z[R] / 7,
          m = Math.round(al);
        d[i] = 128 - 127 * clamp(dx * l * 1.1, -1, 1);
        d[i + 1] = 255 * clamp(0.5 + 0.48 * dy * l);
        d[i + 2] =
          255 * clamp(1.2 - (Math.abs(al - m) * 7) / Math.max(g2, 0.12)) * (m % 5 ? 0.5 : 1) * smooth(0.03, 0.16, g2);
        d[i + 3] = 255;
      }
  }
  c.putImageData(D, 0, 0);
  /* the radar mast on the ridge: lattice mast, dome and a whip antenna. The colour is only dark or light, the light comes from the shader */
  {
    const x = mast[0],
      y = my,
      s = 0.7;
    c.save();
    c.translate(x, y + 4);
    c.scale(s, -s);
    c.strokeStyle = c.fillStyle = 'rgb(128,24,0)';
    c.lineWidth = 1.5;
    const lin = (...p) => {
      c.beginPath();
      p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q)));
      c.stroke();
    };
    lin([-6, 0], [-2.2, 58]);
    lin([6, 0], [2.2, 58]);
    c.lineWidth = 0.9;
    for (let i = 0; i < 7; i++) {
      const a = i * 8.2,
        b = a + 8.2,
        w = (q) => 6 - (3.8 * q) / 58;
      lin([-w(a), a], [w(b), b]);
      lin([w(a), a], [-w(b), b]);
    }
    c.fillRect(-5, 57, 10, 2);
    c.lineWidth = 1.1;
    lin([3, 58], [3, 84]);
    lin([-3.4, 58], [-3.4, 70]);
    c.fillStyle = 'rgb(150,86,0)';
    c.beginPath();
    c.ellipse(-16, 9, 11, 11, 0, 0, 7);
    c.fill();
    c.fillStyle = 'rgb(128,20,0)';
    c.fillRect(-26, -3, 20, 6);
    c.fillStyle = 'rgb(140,50,0)';
    c.beginPath();
    c.ellipse(3.8, 46, 4.6, 5.2, 0, 0, 7);
    c.fill();
    c.restore();
  }
}
