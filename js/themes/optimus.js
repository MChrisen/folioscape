// Optimus: matte silver and black, a smooth dark face panel and human proportions. He is drawn from the same joints as the man and wears his red scarf.
import { V } from '../man.js';
import { limb, across, scarf as drawScarf } from './figure.js';
const { clamp, mix, css, bl } = V,
  H = V.hexRgb,
  mid = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u)];
/* o: c,K,T,q,wind,V · dir: which way he looks when standing · scarf: the scarf */
export function optimus({ c, K, T, q, wind }, dir = 1, scarf = true) {
  const side = clamp(Math.abs(q.v) / 0.6),
    s = q.v < -0.3 ? -1 : q.v > 0.3 ? 1 : dir,
    D = K.far('#cfd3d8', 0.06),
    D2 = K.far('#8d939c', 0.1),
    M = K.far('#1b1d23', 0.1),
    back = Math.atan2(q.neck[0] - q.hip[0], q.neck[1] - q.hip[1]),
    L = Math.hypot(q.neck[0] - q.hip[0], q.neck[1] - q.hip[1]);
  const ball = (p, r, f) => {
    const g = c.createRadialGradient(p[0] - r * 0.3, p[1] + r * 0.35, r * 0.1, p[0], p[1], r);
    g.addColorStop(0, css(bl(f, [1, 1, 1], 0.22)));
    g.addColorStop(1, css(bl(f, [0, 0, 0], 0.3)));
    c.fillStyle = g;
    c.beginPath();
    c.arc(p[0], p[1], r, 0, 7);
    c.fill();
  };
  const arm = (a, b, h, behind) => {
    const f = behind ? bl(D, [0, 0, 0], 0.3) : D;
    limb(c, a, b, 2.3, 2.1, M, 0.12);
    limb(c, mid(a, b, 0.1), mid(a, b, 0.8), 3.1, 2.5, f, 0.3);
    ball(a, 3.5, f);
    ball(b, 2.15, M);
    limb(c, mid(b, h, 0.16), mid(b, h, 0.88), 2.75, 1.8, f, 0.3);
    const e = Math.atan2(h[1] - b[1], h[0] - b[0]),
      k = [h[0] + Math.cos(e) * 1.4, h[1] + Math.sin(e) * 1.4];
    c.fillStyle = css(behind ? bl(M, [0, 0, 0], 0.2) : M);
    V.limb(h, k, 1.75, 1.75);
    c.strokeStyle = c.fillStyle;
    c.lineCap = 'round';
    c.lineWidth = 1.05;
    c.beginPath();
    for (const v of [-0.42, -0.12, 0.18]) {
      c.moveTo(k[0], k[1]);
      c.lineTo(k[0] + Math.cos(e + v) * 4.1, k[1] + Math.sin(e + v) * 4.1);
    }
    c.moveTo(h[0], h[1]);
    c.lineTo(h[0] + Math.cos(e + 1.0 * s) * 3.1, h[1] + Math.sin(e + 1.0 * s) * 3.1);
    c.stroke();
  };
  const legs = (h, k, f, behind) => {
    const g = behind ? bl(D, [0, 0, 0], 0.28) : D,
      a = [f[0], f[1] + 4.6];
    limb(c, h, k, 3.4, 2.5, M, 0.12);
    limb(c, k, a, 2.5, 1.7, M, 0.12);
    limb(c, mid(h, k, 0.08), mid(h, k, 0.8), 4.35, 3.1, g, 0.3);
    ball(k, 2.75, M);
    limb(c, mid(k, a, 0.17), mid(k, a, 0.84), 3.2, 2.05, g, 0.3);
    const r = side > 0.3 ? s : (f[0] < q.hip[0] ? -1 : 1) * 0.42,
      R = Math.sign(r),
      b = 4.4 + 2.6 * Math.abs(r);
    c.fillStyle = css(behind ? bl(M, [0, 0, 0], 0.2) : bl(M, D2, 0.1));
    V.path([
      [f[0] - 2.7 * R, f[1] + 3.6],
      [f[0] + 2.2 * R, f[1] + 3.8],
      [f[0] + 3 * R, f[1] + 1.6, f[0] + (b - 0.8) * R, f[1] + 0.7],
      [f[0] + (b + 0.6) * R, f[1] - 1.6, f[0] + (b - 1) * R, f[1] - 1.7],
      [f[0] - 3.2 * R, f[1] - 1.7],
    ]);
    c.fill();
  };
  const b = 3.5 * (1 - side),
    hv = [q.hip[0] - b, q.hip[1] - 1],
    hh = [q.hip[0] + b, q.hip[1] - 1];
  if (side > 0.3) arm(q.shoulderR, q.elbowR, q.handR, 1);
  legs(hh, q.kneeR, q.footR, side > 0.3);
  legs(hv, q.kneeL, q.footL, 0);
  V.at(q.hip[0], q.hip[1], -back, () => {
    const w = mix(7.7, 5.6, side),
      h = mix(5.7, 4.9, side),
      t = mix(4.5, 4.1, side);
    /* pelvis, the narrow black waist and the chest plate */
    c.fillStyle = across(c, h, M, 0.16, 0.3);
    V.path([
      [-h, -0.5],
      [-h - 0.2, 4, -t, 6.4],
      [-t, L - 11],
      [t, L - 11],
      [t, 6.4],
      [h + 0.2, 4, h, -0.5],
      [0, -5.4, -h, -0.5],
    ]);
    c.fill();
    c.fillStyle = across(c, h, D2, 0.24, 0.4);
    V.path([
      [-h, 0.2],
      [-h + 0.2, 4.4, -h + 1.4, 5],
      [h - 1.4, 5],
      [h - 0.2, 4.4, h, 0.2],
      [0, -3.4, -h, 0.2],
    ]);
    c.fill();
    c.strokeStyle = css(bl(M, D2, 0.45), 0.7);
    c.lineWidth = 0.6;
    c.beginPath();
    for (const y of [7.4, 9.2]) {
      c.moveTo(-t + 0.4, y);
      c.quadraticCurveTo(0, y - 0.9, t - 0.4, y);
    }
    c.stroke();
    c.fillStyle = across(c, w, D, 0.32, 0.4);
    V.path([
      [-t - 0.5, L - 14.6],
      [-w - 0.3, L - 8, -w + 0.5, L - 2.8],
      [-w + 2.2, L - 0.6, -2.6, L - 0.2],
      [2.6, L - 0.2],
      [w - 2.2, L - 0.6, w - 0.5, L - 2.8],
      [w + 0.3, L - 8, t + 0.5, L - 14.6],
      [0, L - 16.8, -t - 0.5, L - 14.6],
    ]);
    c.fill();
    c.strokeStyle = css(bl(D, [0, 0, 0], 0.55), 0.75);
    c.lineWidth = 0.6;
    const m = mix(0.9, 2.4, side) * s;
    c.beginPath();
    c.moveTo(m * 0.6, L - 1);
    c.quadraticCurveTo(m * 1.5, L - 9, m * 0.8, L - 15.4);
    c.moveTo(-w + 1, L - 6.4);
    c.quadraticCurveTo(0, L - 9.6, w - 1, L - 6.4);
    c.stroke();
  });
  arm(q.shoulderL, q.elbowL, q.handL, 0);
  if (side <= 0.3) arm(q.shoulderR, q.elbowR, q.handR, 0);
  const vh = Math.atan2(q.head[0] - q.neck[0], q.head[1] - q.neck[1]);
  limb(c, [q.neck[0], q.neck[1] - 1], mid(q.neck, q.head, 0.8), 3.1, 2.5, M, 0.15);
  c.fillStyle = css(bl(D2, M, 0.35));
  V.limb([q.neck[0] - 3.1, q.neck[1] - 0.6], [q.neck[0] + 3.1, q.neck[1] - 0.6], 1.2, 1.2);
  V.at(q.head[0], q.head[1] + 0.2, -vh * 0.7, () => {
    const g = c.createRadialGradient(-s * 1.4, 3, 0.6, 0, 0, 7.2);
    g.addColorStop(0, css(bl(D, [1, 1, 1], 0.35)));
    g.addColorStop(0.55, css(D));
    g.addColorStop(1, css(bl(D, [0, 0, 0], 0.42)));
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 0.1, mix(5.5, 5.9, side), 6.9, 0, 0, 7);
    c.fill();
    /* the face is a single black pane of glass. The sky and the glow show faintly in it */
    const x = mix(0.8, 2.5, side) * s,
      a = mix(4.6, 3.6, side);
    c.save();
    c.beginPath();
    c.ellipse(x, -0.35, a, 6.25, 0, 0, 7);
    c.clip();
    const l = c.createLinearGradient(0, 6, 0, -6.4);
    l.addColorStop(0, css(bl(M, K.top, 0.42)));
    l.addColorStop(0.45, css(bl(bl(M, [0, 0, 0], 0.5), K.hor, 0.18)));
    l.addColorStop(0.53, css(bl(bl(M, [0, 0, 0], 0.5), K.glow, 0.24)));
    l.addColorStop(0.6, css(bl(M, [0, 0, 0], 0.62)));
    l.addColorStop(1, css(bl(M, [0, 0, 0], 0.5)));
    c.fillStyle = l;
    c.fillRect(x - 6, -7, 12, 14);
    const z = c.createLinearGradient(x - a, 0, x + a, 0);
    z.addColorStop(0, 'rgba(0,0,0,.45)');
    z.addColorStop(0.5, 'rgba(0,0,0,0)');
    z.addColorStop(1, 'rgba(0,0,0,.45)');
    c.fillStyle = z;
    c.fillRect(x - 6, -7, 12, 14);
    c.strokeStyle = 'rgba(255,255,255,.42)';
    c.lineWidth = 0.9;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(x, -0.2, a * 0.72, s > 0 ? 0.5 : Math.PI - 1.45, s > 0 ? 1.45 : Math.PI - 0.5);
    c.stroke();
    c.restore();
  });
  if (scarf) drawScarf(c, K, T, Math.max(wind, 0.12), q.neck[0], q.neck[1] + 0.6, 3.3, side > 0.3 ? -s : 1);
}
