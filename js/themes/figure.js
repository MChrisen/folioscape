// Shared brushes for the themes' figures: limbs with volume and his red scarf.
import { V } from '../man.js';
const { css, bl, clamp, mix } = V;
/* a limb that is round: dark at the edges and light a little to the right of the middle. light: how shiny it is */
export function limb(c, a, b, ra, rb, f, light = 0.25, dark = 0.42) {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    l = Math.hypot(x, y) || 1,
    g = x * 0 + (-y / l < 0 ? -1 : 1),
    nx = (-y / l) * g,
    ny = (x / l) * g,
    r = Math.max(ra, rb),
    mx = (a[0] + b[0]) / 2,
    my = (a[1] + b[1]) / 2,
    G = c.createLinearGradient(mx - nx * r, my - ny * r, mx + nx * r, my + ny * r);
  G.addColorStop(0, css(bl(f, [0, 0, 0], dark)));
  G.addColorStop(0.4, css(f));
  G.addColorStop(0.62, css(bl(f, [1, 1, 1], light)));
  G.addColorStop(1, css(bl(f, [0, 0, 0], dark * 0.7)));
  c.fillStyle = G;
  V.limb(a, b, ra, rb);
}
export const across = (c, b, f, light = 0.22, dark = 0.42) => {
  const G = c.createLinearGradient(-b, 0, b, 0);
  G.addColorStop(0, css(bl(f, [0, 0, 0], dark)));
  G.addColorStop(0.38, css(f));
  G.addColorStop(0.62, css(bl(f, [1, 1, 1], light)));
  G.addColorStop(1, css(bl(f, [0, 0, 0], dark * 0.75)));
  return G;
};
/* the scarf: a couple of loops and an end that flutters, exactly like the man's own */
export function scarf(c, K, T, wind, x0, y0, b, sd = 1) {
  c.fillStyle = css(K.red);
  V.limb([x0 - b, y0], [x0 + b, y0 + 0.2], 2.4, 2.4);
  c.fillStyle = css(bl(K.red, [0, 0, 0], 0.28));
  V.limb([x0 - b * 0.8, y0 - 1.5], [x0 + b * 0.7, y0 - 1.7], 1, 1);
  const n = 9,
    A = [];
  let x = x0 + sd * b * 0.45,
    y = y0 - 0.6,
    vv = mix(-1.45, -0.12, clamp(wind * 1.05));
  for (let i = 0; i < n; i++) {
    A.push([x, y]);
    const q = vv + Math.sin(T * (3.2 + wind * 4) - i * 0.85) * (0.1 + 0.3 * clamp(wind * 1.3)) * (i / n + 0.25);
    x += sd * Math.cos(q) * 2.5;
    y += Math.sin(q) * 2.5;
  }
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [w, f] of [
    [3.5, K.red],
    [1.1, bl(K.red, [1, 1, 1], 0.16)],
  ]) {
    c.strokeStyle = css(f);
    c.lineWidth = w;
    c.beginPath();
    A.forEach((a, i) => (i ? c.lineTo(...a) : c.moveTo(...a)));
    c.stroke();
  }
}
/* colour steps: {t:[[d,{…}],…]} glides linearly between the stops */
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
  L = (x) => (x / 255) ** 2.2,
  U = (x) =>
    Math.round(255 * clamp(x) ** (1 / 2.2))
      .toString(16)
      .padStart(2, '0');
const mod = (a, b, f) =>
  Array.isArray(a)
    ? a.map((x, i) => mod(x, b[i], f))
    : typeof a === 'number'
      ? a + (b - a) * f
      : '#' +
        hx(a)
          .map((x, i) => U(L(x) + (L(hx(b)[i]) - L(x)) * f))
          .join('');
export function step(S, d) {
  let a = S[0];
  if (d <= a[0]) return a[1];
  for (const b of S.slice(1)) {
    if (d <= b[0]) {
      const f = (d - a[0]) / (b[0] - a[0]),
        r = {};
      for (const k in b[1]) r[k] = mod(a[1][k], b[1][k], f);
      return r;
    }
    a = b;
  }
  return a[1];
}
