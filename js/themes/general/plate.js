// Drawing tools for the pictures of the general earnings day. As on the other plates nothing is stored as colour, only as light:
// red = how lit it is from the left, green = from the right, blue = its own light (windows, lamps, warm water), alpha = cover. The shader adds the day's colours.
// Everything stands on the line y = 0 with y upwards and x = 0 in the middle.
import { clamp, mix, smooth, rng } from '../../math.js';
import { noise, fbm } from '../relief-fine.js';
export { clamp, mix, smooth, rng, noise, fbm };
export const PW = 1600,
  PH = 480,
  BASE = 80; /* size of a plate, and how much of it lies below the ground line */
export const tone = (l, r = l, b = 0, a = 1) => `rgba(${[l, r, b].map((x) => Math.round(255 * clamp(x))).join()},${a})`;
export function path(c, p, close = true) {
  c.beginPath();
  p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
  if (close) c.closePath();
}
export const poly = (c, p, f) => {
  path(c, p);
  c.fillStyle = f;
  c.fill();
};
/* a box with its lit edges: both sides catch a little light, the front is in shade because the light stands behind */
export function box(c, x, y, w, h, v = 0.2, rim = 0.45, e = Math.min(2.2, w * 0.18)) {
  c.fillStyle = tone(v);
  c.fillRect(x, y, w, h);
  if (rim <= 0) return;
  c.fillStyle = tone(v + rim, v * 0.8);
  c.fillRect(x, y, e, h);
  c.fillStyle = tone(v * 0.8, v + rim);
  c.fillRect(x + w - e, y, e, h);
}
/* a strut or post, round: dark in the middle and lit along the side that faces the light */
export function strut(c, x0, y0, x1, y1, w, v = 0.14, rim = 0.6) {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1;
  let nx = -(y1 - y0) / l,
    ny = (x1 - x0) / l;
  if (nx > 0) {
    nx = -nx;
    ny = -ny;
  }
  const ln = (o, b, f) => {
    c.strokeStyle = f;
    c.lineWidth = b;
    c.beginPath();
    c.moveTo(x0 + nx * o, y0 + ny * o);
    c.lineTo(x1 + nx * o, y1 + ny * o);
    c.stroke();
  };
  ln(0, w, tone(v));
  if (w > 1.6) {
    const k = Math.abs(nx);
    ln(w * 0.36, w * 0.28, tone(v + rim * k, v * 0.8));
    ln(-w * 0.36, w * 0.28, tone(v * 0.8, v + rim * k));
  }
}
export const lamp = (c, x, y, r, s = 1) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r * 3.2);
  g.addColorStop(0, tone(0.3, 0.3, 1, s));
  g.addColorStop(0.28, tone(0.2, 0.2, 1, 0.75 * s));
  g.addColorStop(1, tone(0.1, 0.1, 1, 0));
  c.fillStyle = g;
  c.fillRect(x - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4);
};
/* a landscape of heights seen in true perspective, column by column from near to far.
   o: {x0,x1 the plate's columns, z0,z1 distances, f focal length, eye height of the eye, h(x,z) height, 0 or less is nothing · light(x,z,h,n): [extra tone, own light]} */
export function terrain(
  c,
  { x0 = -PW / 2, x1 = PW / 2, z0, z1, f, eye, h, step = 1.005, light, px = 1, cover = 0.25, ground, wall },
) {
  const w = Math.round((x1 - x0) / px),
    im = c.createImageData(w, PH - BASE),
    D = im.data,
    R = PH - BASE,
    y0 = (-eye / z0) * f;
  for (let i = 0; i < w; i++) {
    const sx = (x0 + (i + 0.5) * px) / f;
    let top = 0,
      P = null,
      Hp = 0;
    for (let z = z0; z < z1; z *= step) {
      const x = sx * z;
      let H = h(x, z),
        gr = 0;
      if (H <= 0.002) {
        gr = ground ? ground(x, z) : 0;
        if (!gr) {
          P = null;
          Hp = 0;
          top = Math.max(top, (-eye / z) * f - y0);
          continue;
        }
        H = 0;
      }
      const y = Math.min(R, ((H - eye) / z) * f - y0),
        jump = H - Hp;
      Hp = H;
      if (y <= top) {
        P = null;
        continue;
      }
      if (wall && jump > 0.5) {
        /* an upright face: lit row by row, from its real height */ for (let k = Math.floor(top); k < y; k++) {
          const o = ((R - 1 - k) * w + i) * 4,
            [a, b, own] = wall(x, z, ((k + 0.5 + y0) * z) / f + eye, H, jump),
            d = Math.min(1, y - k) - Math.max(0, top - k),
            q = k < top ? top - k : 0,
            V = [clamp(a) * 255, clamp(b) * 255, own * 255];
          for (let j = 0; j < 3; j++) D[o + j] = D[o + j] * q + V[j] * (1 - q);
          D[o + 3] = Math.min(255, (k < top ? D[o + 3] : 0) + 255 * d);
        }
        top = y;
        P = null;
        continue;
      }
      const e = ((z * px) / f) * 0.8,
        dx = (h(x + e, z) - h(x - e, z)) / (2 * e),
        dz = (h(x, z + e) - H) / e,
        l = 1 / Math.hypot(dx, 1, dz),
        [t, own] = light ? light(x, z, H, { dx, dz, l }) : [0, 0],
        v = (s) => clamp(0.3 + 0.52 * (-dx * l * s) + 0.3 * l + t);
      const N = [
        v(-1) * 255,
        v(1) * 255,
        own * 255,
        255 * (gr || Math.max(ground ? ground(x, z) : 0, smooth(0, cover, H))),
      ];
      P = P || N;
      const b0 = top;
      for (let k = Math.floor(b0); k < y; k++) {
        const o = ((R - 1 - k) * w + i) * 4,
          q = clamp((k + 0.5 - b0) / Math.max(1, y - b0)),
          d = Math.min(1, y - k) - Math.max(0, b0 - k),
          A = D[o + 3];
        for (let j = 0; j < 4; j++) {
          const g = P[j] + (N[j] - P[j]) * q;
          if (j < 3) D[o + j] = k < b0 ? D[o + j] * (b0 - k) + g * (1 - b0 + k) : g;
          else D[o + 3] = Math.min(255, (k < b0 ? A : 0) + g * d);
        }
      }
      top = y;
      P = N;
    }
  }
  const k = new OffscreenCanvas(w, R);
  k.getContext('2d').putImageData(im, 0, 0);
  c.save();
  c.imageSmoothingQuality = 'high';
  c.scale(1, -1);
  c.drawImage(k, x0, -R, w * px, R);
  c.restore();
}
