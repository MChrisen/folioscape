// Help for the themes' plates. A plate does not store colours but light: red = lit from the left, green = lit from the right, blue = the object's own (light, glass), alpha = coverage.
// This way the same drawing can stand in any glow: the shader picks the side according to where the day's light is and colours it with the colours of the sky.
import { clamp, mix, smooth, rng } from '../gl.js';
export { clamp, mix, smooth, rng };
/* fn(x,y) in cells from the top left corner gives [r,g,b,a] 0-1 or null. n: samples per axis, so that the edges are soft */
export function field(c, x0, y0, w, h, n, fn) {
  const im = c.createImageData(w, h),
    D = im.data;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let v = 0; v < n; v++)
        for (let u = 0; u < n; u++) {
          const q = fn(i + (u + 0.5) / n, j + (v + 0.5) / n);
          if (q) {
            r += q[0] * q[3];
            g += q[1] * q[3];
            b += q[2] * q[3];
            a += q[3];
          }
        }
      if (a > 0) {
        const o = (j * w + i) * 4;
        D[o] = (r / a) * 255;
        D[o + 1] = (g / a) * 255;
        D[o + 2] = (b / a) * 255;
        D[o + 3] = (a / (n * n)) * 255;
      }
    }
  const k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  k.getContext('2d').putImageData(im, 0, 0);
  c.drawImage(k, x0, y0);
}
/* smooth noise in one and two directions, the same every time */
export function noise(s) {
  const r = rng(s),
    T = Float32Array.from({ length: 4096 }, () => r()),
    q = (i, j) => T[(i * 73 + j * 179 + ((i * j) & 31) * 7) & 4095];
  return (x, y = 0) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j,
      a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v);
    return mix(mix(q(i, j), q(i + 1, j), a), mix(q(i, j + 1), q(i + 1, j + 1), a), b);
  };
}
export const inside = (P, x, y) => {
  let s = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [a, b] = P[i],
      [c, d] = P[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) s = !s;
  }
  return s;
};
