// Terrain for the themes' plates: noise and small height maps, computed once in JavaScript the first time a theme is shown.
// The plate does not store colours but form: r = which side the surface faces (0 left, 1 right) · g = how light it is in itself · b = coverage. The shader adds the colours, so that the picture follows the light of the day.
import { rng, clamp, mix, smooth, hex } from '../math.js';
/* gradient noise, roughly -1 to 1 */
export function noise(seed) {
  const r = rng(seed),
    P = new Uint8Array(512),
    GX = new Float32Array(256),
    GY = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    P[i] = i;
    const a = r() * 6.2832;
    GX[i] = Math.cos(a) * 1.5;
    GY[i] = Math.sin(a) * 1.5;
  }
  for (let i = 255; i > 0; i--) {
    const j = (r() * (i + 1)) | 0,
      t = P[i];
    P[i] = P[j];
    P[j] = t;
  }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  return (x, y) => {
    x += 4096;
    y += 4096;
    const i = x | 0,
      j = y | 0,
      f = x - i,
      g = y - j,
      I = i & 255,
      J = j & 255,
      u = f * f * f * (f * (f * 6 - 15) + 10),
      v = g * g * g * (g * (g * 6 - 15) + 10),
      a = P[P[I] + J],
      b = P[P[I + 1] + J],
      c = P[P[I] + J + 1],
      d = P[P[I + 1] + J + 1],
      p = GX[a] * f + GY[a] * g,
      q = GX[b] * (f - 1) + GY[b] * g,
      s = GX[c] * f + GY[c] * (g - 1),
      t = GX[d] * (f - 1) + GY[d] * (g - 1),
      A = p + (q - p) * u,
      B = s + (t - s) * u;
    return A + (B - A) * v;
  };
}
/* alpine ridge: sharp crests, where each finer crest only grows on the coarser one */
export const crests = (n, x, y, o, g = 2.05, sharp = 1) => {
  let s = 0,
    a = 0.5,
    w = 1,
    f = 1;
  for (let i = 0; i < o; i++) {
    let r = 1 - Math.abs(n(x * f + i * 17.3, y * f - i * 9.1));
    r = sharp === 1 ? r * r : Math.pow(r, 2 * sharp);
    r *= w;
    w = Math.min(1, r * 1.9);
    s += r * a;
    a *= 0.5;
    f *= g;
  }
  return s;
};
export const fbm = (n, x, y, o) => {
  let s = 0,
    a = 0.5,
    f = 1;
  for (let i = 0; i < o; i++) {
    s += n(x * f + i * 7.7, y * f + i * 3.3) * a;
    a *= 0.5;
    f *= 2.03;
  }
  return s;
};
/* draws a height map seen slightly from above, from front to back, so that the near covers the far. Z: heights in pixels (n rows of W), lift(j): how much the row is lifted by the perspective,
   light(j,x,q): writes r and g into q · dh: spacing between the contour lines that are put into b (0 = none) */
export function profile(D, W, bottom, h, Z, n, op, light, dh = 0) {
  const top = new Float32Array(W).fill(-1),
    oL = new Float32Array(W),
    jL = new Int16Array(W).fill(-9),
    rL = new Float32Array(W),
    gL = new Float32Array(W),
    q = [0, 0],
    d = D.data;
  for (let j = 0; j < n; j++) {
    const o = op(j),
      R = j * W;
    for (let x = 0; x < W; x++) {
      const y = Z[R + x] + o,
        t = top[x];
      if (y <= t) continue;
      light(j, x, q);
      const r = q[0],
        g = q[1];
      let k = Math.max(0, Math.floor(t) + 1);
      const e = Math.min(h - 1, Math.floor(y)),
        sm = jL[x] === j - 1,
        o0 = oL[x],
        r0 = sm ? rL[x] : r,
        g0 = sm ? gL[x] : g;
      if (t >= 0 && k - 1 < h) {
        /* the edge is only partly covered: blend with what lies behind */ const i = ((bottom - (k - 1)) * W + x) * 4,
          m = t - Math.floor(t);
        d[i] = d[i] * m + r * (1 - m);
        d[i + 1] = d[i + 1] * m + g * (1 - m);
        d[i + 3] = 255;
      }
      for (; k <= e; k++) {
        const i = ((bottom - k) * W + x) * 4,
          f = sm ? Math.min(1, Math.max(0, (k - t) / (y - t))) : 1;
        d[i] = r0 + (r - r0) * f;
        d[i + 1] = g0 + (g - g0) * f;
        d[i + 3] = 255;
        if (dh) {
          const al = (k - (o0 + (o - o0) * f)) / dh,
            l = Math.round(al);
          d[i + 2] = l < 1 ? 0 : 255 * clamp(1.25 - Math.abs(al - l) * dh) * (l % 4 ? 0.55 : 1);
        }
      }
      if (e + 1 < h) {
        const i = ((bottom - e - 1) * W + x) * 4;
        d[i] = r;
        d[i + 1] = g;
        d[i + 2] = 0;
        d[i + 3] = (y - e) * 255;
      }
      top[x] = y;
      oL[x] = o;
      jL[x] = j;
      rL[x] = r;
      gL[x] = g;
    }
  }
  return top;
}
/* colours according to the day's result. step: [[result,{sky:[..],glow,..}],…] in ascending order. Everything glides between the steps */
const keyedNumber = (v) => (typeof v === 'string' ? hex(v) : v),
  blend = (a, b, f) => {
    if (typeof a === 'number') return a + (b - a) * f;
    if (Array.isArray(a) && typeof a[0] === 'string') return a.map((x, i) => blend(x, b[i], f));
    const A = keyedNumber(a),
      B = keyedNumber(b);
    return A.map((x, i) => Math.sqrt(mix(x * x, B[i] * B[i], f)));
  };
export function scale(step, d) {
  let n = step.length;
  if (d <= step[0][0]) return step[0][1];
  if (d >= step[n - 1][0]) return step[n - 1][1];
  let i = 0;
  while (d > step[i + 1][0]) i++;
  const [p, a] = step[i],
    [q, b] = step[i + 1],
    f = (d - p) / (q - p),
    r = {};
  for (const k in a) r[k] = k in b ? blend(a[k], b[k], f) : a[k];
  return r;
}
export { rng, clamp, mix, smooth, hex };
