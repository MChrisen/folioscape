// The things in the man's acts. Everything is drawn with y upwards and in the light of the day (K). The edge of light from the rim light comes by itself.
import { V } from './man.js';
import { rng } from './gl.js';
const { clamp, mix, smooth, css, bl, limb, path, at } = V,
  PI = Math.PI,
  BLACK = [0, 0, 0],
  WHITE = [1, 1, 1];
export const tr = (i, n = 0) => {
  const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/* blades and a bit of shadow at the foot, so things stand on the land and not on top of it */
export function foot(v, b, x = 0, n = 1) {
  const { c, K, T, wind } = v;
  c.lineCap = 'round';
  for (let i = 0; i < b * 1.3 * n; i++) {
    const z = tr(i, x + 3),
      x0 = x - b + (i * 2) / (1.3 * n) + z * 2.4 - 1,
      h = 1.4 + 4.4 * z * z * z,
      s = (z - 0.5) * 2.4 + wind * (1.2 + 0.7 * Math.sin(T * 2.2 + i * 0.7)) * h * 0.4;
    c.strokeStyle = css(bl(K.land, K.glow, 0.22 + 0.3 * (1 - z)), 0.85);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x0, -2);
    c.quadraticCurveTo(x0, h * 0.5, x0 + s, h);
    c.stroke();
  }
}
export function line(c, q, f, b) {
  c.strokeStyle = f;
  c.lineWidth = b;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  q.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.stroke();
}
/* ---- stones ---- an uneven, lying stone: light back, dark bottom, small breaks and a little lichen */
const FORM = [];
const form = (i) => (FORM[i] ??= Array.from({ length: 13 }, (_, k) => 0.86 + 0.22 * tr(i * 13 + k, 2)));
export function stone(c, K, b, h, i = 0) {
  const F = form(i),
    n = F.length,
    P = F.map((r, k) => {
      const a = (k / n) * 2 * PI + 0.2,
        co = Math.cos(a),
        si = Math.sin(a),
        e = si < 0 ? 0.62 : 0.8;
      return [
        ((Math.sign(co) * Math.abs(co) ** 0.8 * b) / 2) * r * (si < -0.3 ? 0.94 : 1),
        ((Math.sign(si) * Math.abs(si) ** e * h) / 2) * mix(r, 1, 0.55),
      ];
    });
  const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
    s = m(P[n - 1], P[0]);
  const way = () => {
    c.beginPath();
    c.moveTo(...s);
    P.forEach((p, k) => c.quadraticCurveTo(...p, ...m(p, P[(k + 1) % n])));
    c.closePath();
  };
  const light = bl(K.far('#c2bcb0', 0.06), K.glow, 0.12),
    mid = K.far('#7d7a78', 0.16),
    dark = bl(K.far('#45454b', 0.25), BLACK, 0.18),
    g = c.createLinearGradient(-b * 0.12, h * 0.52, b * 0.1, -h * 0.5);
  g.addColorStop(0, css(light));
  g.addColorStop(0.2, css(bl(light, mid, 0.55)));
  g.addColorStop(0.52, css(mid));
  g.addColorStop(1, css(dark));
  way();
  c.fillStyle = g;
  c.fill();
  c.save();
  way();
  c.clip();
  /* fracture surfaces: broad, faint strokes along the stone */
  for (let k = 0; k < 4 + b * 0.12; k++) {
    const x = (tr(k, i) - 0.5) * b * 0.9,
      y = (tr(k, i + 9) - 0.5) * h * 0.9,
      r = (0.14 + 0.2 * tr(k, i + 4)) * b,
      v = (tr(k, i + 5) - 0.5) * 0.7;
    c.fillStyle = css(tr(k, i + 6) < 0.5 ? dark : light, 0.13);
    c.beginPath();
    c.moveTo(x - r, y);
    c.lineTo(x - r * 0.2, y + h * 0.1 + v * 3);
    c.lineTo(x + r, y + v * 4);
    c.lineTo(x + r * 0.3, y - h * 0.09);
    c.closePath();
    c.fill();
  }
  for (let k = 0; k < b * 0.7; k++) {
    c.fillStyle = css(k % 2 ? dark : light, 0.28);
    const z = 0.35 + 0.5 * tr(k, i + 31);
    c.fillRect((tr(k, i + 32) - 0.5) * b, (tr(k, i + 33) - 0.5) * h, z * 1.5, z);
  }
  c.fillStyle = css(K.far('#9c9a58', 0.12), 0.38);
  for (let k = 0; k < b * 0.15; k++) {
    c.beginPath();
    c.ellipse(
      (tr(k, i + 21) - 0.62) * b * 0.8,
      h * (0.24 + 0.18 * tr(k, i + 22)),
      1 + 2 * tr(k, i + 23),
      0.6 + 0.6 * tr(k, i + 24),
      0,
      0,
      7,
    );
    c.fill();
  }
  if (b > 14) {
    const e = i % 2 ? -1 : 1,
      q = (tr(i, 40) - 0.5) * b * 0.5;
    line(
      c,
      [
        [q - e * b * 0.1, h * 0.42],
        [q - e * b * 0.01, h * 0.14],
        [q - e * b * 0.06, -h * 0.05],
        [q + e * b * 0.02, -h * 0.3],
      ],
      css(dark, 0.45),
      0.6,
    );
  }
  c.restore();
}
/* ---- birds ---- seen from the side, flying to the right. beat: phase of the wing beat, fold: 1 = the wings lie close to the body */
export function bird(
  c,
  K,
  z = 1,
  { beat = 0, fold = 0, colour = '#4b4238', head = '#23423a', belly = '#9c8f7c', legs = 0, peck = 0, and = 1 } = {},
) {
  const F = K.far(colour, 0.12),
    D = bl(F, BLACK, 0.32),
    B = K.far(belly, 0.12),
    H = K.far(head, 0.1);
  c.save();
  c.scale(z, z);
  const wing = (m, far) => {
    if (fold > 0.95 && m) return;
    const a = Math.sin(beat),
      op = mix(a, -0.15, fold),
      L = mix(1, 0.35, fold),
      x = -1,
      y = 2.2,
      kx = x - 2.5 - 1.5 * Math.max(0, -a),
      ky = y + 9.5 * op * L,
      tx = x - 9 - 2 * a,
      ty = y + (16 * op - 3.5 * Math.cos(beat)) * L;
    c.fillStyle = css(far);
    path([
      [x + 4.5, y - 0.4],
      [kx + 7, ky + 0.8, kx + 2, ky + 1.2],
      [kx - 2, ky + 1.6, tx, ty],
      [tx - 1, ty - 2.6 * Math.sign(op || 1), kx - 4, mix(ky, y, 0.35)],
      [x - 7, y - 0.5, x - 4.5, y - 1.6],
    ]);
    c.fill();
  };
  if (fold < 0.95) wing(1, D);
  if (legs > 0) {
    c.strokeStyle = css(K.far('#b5793a', 0.1));
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-0.5, -2.5);
    c.lineTo(-0.2, -2.5 - 4 * legs);
    c.lineTo(1.2, -2.5 - 4 * legs);
    c.moveTo(1.2, -2.5);
    c.lineTo(1.6, -2.5 - 4 * legs);
    c.lineTo(3, -2.5 - 4 * legs);
    c.stroke();
  }
  c.fillStyle = css(D);
  path([
    [-7, 0.8],
    [-14, 2.4],
    [-13.4, -0.2],
    [-6.5, -1.4],
  ]);
  c.fill(); /* the tail */
  const g = c.createLinearGradient(0, 4, 0, -3.6);
  g.addColorStop(0, css(F));
  g.addColorStop(0.55, css(F));
  g.addColorStop(1, css(B));
  c.fillStyle = g;
  path([
    [-9, 0.8],
    [-5, 4.4, 1, 3.6],
    [5, 3.2, 7, 3.4 + peck * 0.6],
    [8.6, 2.4, 7.4, 1.2],
    [4, -3.6, -2, -3.2],
    [-6, -2.6, -9, 0.8],
  ]);
  c.fill();
  if (and) {
    c.fillStyle = css(H);
    limb([5.6, 2.4], [9.4, 4.4 + peck], 1.9, 1.6);
    c.beginPath();
    c.ellipse(11.2, 5.1 + peck, 2.4, 1.95, 0.1, 0, 7);
    c.fill();
    c.fillStyle = css(K.far('#c99a3a', 0.08));
    path([
      [12.9, 5.9 + peck],
      [15, 5.2 + peck, 17, 4.9 + peck],
      [15.2, 4 + peck, 13, 4.2 + peck],
    ]);
    c.fill();
    c.fillStyle = css(K.white, 0.8);
    limb([6.4, 2.5], [7.2, 3.7], 0.45, 0.45);
  } else {
    c.fillStyle = css(H);
    c.beginPath();
    c.arc(8, 4.4 + peck, 2.7, 0, 7);
    c.fill();
    c.fillStyle = css(K.far('#3a3230'));
    path([
      [10.3, 5 + peck],
      [13.2, 4.2 + peck],
      [10.4, 3.6 + peck],
    ]);
    c.fill();
  }
  c.fillStyle = css(K.far('#14100f'));
  c.beginPath();
  c.arc(and ? 11.8 : 8.8, (and ? 5.7 : 5) + peck, 0.45, 0, 7);
  c.fill();
  if (fold < 0.95) wing(0, bl(F, B, 0.12));
  else {
    c.fillStyle = css(bl(F, BLACK, 0.14));
    path([
      [4, 2.6],
      [0, 4.2, -9, 1.4],
      [-12, 0.4],
      [-6, -1.6, 1, -1.2],
      [4.4, 0, 4, 2.6],
    ]);
    c.fill();
  }
  c.restore();
}
/* a feather drifting down */
export function feather(c, K, z = 1) {
  c.fillStyle = css(K.far('#8a7d6a', 0.1));
  path([
    [-4 * z, 0],
    [-1 * z, 1.7 * z, 4.4 * z, 0.5 * z],
    [1 * z, -1.5 * z, -4 * z, 0],
  ]);
  c.fill();
  line(
    c,
    [
      [-5.4 * z, -0.2],
      [3.4 * z, 0.3 * z],
    ],
    css(K.white, 0.55),
    0.4,
  );
}
/* ---- smoke ---- soft cloud of puffs */
export function smoke(c, f, u, n = 7, z = 1, fr = 0) {
  for (let i = 0; i < n; i++) {
    const a = tr(i, fr),
      r = (2.6 + 9 * Math.sqrt(u) * (0.5 + a)) * z,
      x = (3 + (20 * (1 - Math.exp(-u * 22)) + 16 * u) * (0.15 + tr(i, fr + 1))) * z,
      y = (tr(i, fr + 2) - 0.5) * (7 * (1 - Math.exp(-u * 18)) + 12 * u) * z + u * u * 9 * z,
      al = 0.5 * (1 - smooth(0.15, 1, u)) * (1 - 0.4 * a);
    if (al < 0.01) continue;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(f, al));
    g.addColorStop(0.55, css(f, al * 0.5));
    g.addColorStop(1, css(f, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

/* ---- the tree ---- grows from a sprout. g: 0-1 how far it has got, ef: 0-1 autumn and leaf fall */
const BRANCH = [];
{
  const r = rng(41),
    grow = (far, f, v, l, b, depth) => {
      const F = BRANCH[far],
        o = {
          far,
          f,
          v,
          l,
          b,
          depth,
          curved: (r() - 0.5) * (depth === 1 ? 0.9 : 0.6),
          t0: F ? F.t0 + F.d * (0.3 + 0.55 * f) : 0,
          d: [0.52, 0.4, 0.3, 0.22][depth],
        };
      BRANCH.push(o);
      return BRANCH.length - 1;
    },
    g = PI / 180;
  const S = grow(-1, 0, 87 * g, 104, 5.6, 0);
  BRANCH[S].curved = 0.1;
  const B = grow(S, 0.955, 171 * g, 92, 3.7, 1);
  BRANCH[B].curved = -0.16; /* the strong branch for the swing */
  const L1 = [
    [0.58, 24, 50, 2.1],
    [0.7, 152, 42, 1.9],
    [0.78, 40, 60, 2.4],
    [0.9, 63, 62, 2.4],
    [1, 88, 60, 2.7],
    [1, 115, 62, 2.5],
    [0.88, 137, 58, 2.2],
  ].map(([f, v, l, b]) => grow(S, f, v * g, l, b, 1));
  const L2 = [];
  for (const i of [B, ...L1])
    for (const f of i === B ? [0.42, 0.6, 0.78, 0.93] : [0.42, 0.62, 0.82, 1]) {
      const o = BRANCH[i],
        side = r() < 0.5 ? -1 : 1;
      L2.push(
        grow(
          i,
          f,
          i === B ? (95 + r() * 62) * g : o.v + side * (0.32 + 0.5 * r()) * (f === 1 ? 0.4 : 1) + (PI / 2 - o.v) * 0.22,
          (i === B ? 17 : 26) + r() * 13,
          1.35,
          2,
        ),
      );
    }
  for (const i of L2)
    for (const f of [0.45, 0.75, 1]) {
      const o = BRANCH[i];
      grow(i, f, o.v + (r() - 0.5) * 1.7, 10 + r() * 10, 0.62, 3);
    }
  const end = Math.max(...BRANCH.map((o) => o.t0 + o.d));
  for (const o of BRANCH) {
    o.t0 /= end;
    o.d /= end;
  }
}
const LEAF = [];
{
  const r = rng(77);
  BRANCH.forEach((o, i) => {
    const n = o.depth === 3 ? 20 : o.depth === 2 ? 10 : 0;
    for (let k = 0; k < n; k++) {
      const a = r() * 6.3,
        d = Math.sqrt(r()) * (o.depth === 3 ? 11 : 8.5),
        dy = Math.sin(a) * d * 0.8 + 1.5;
      LEAF.push({
        i,
        f: 0.2 + 0.9 * r(),
        dx: Math.cos(a) * d,
        dy,
        r: 1.25 + 1.35 * r(),
        v: r() * 3.1,
        tone: clamp(0.42 + dy * 0.045 + (r() - 0.5) * 0.62),
        fall: r(),
        phase: r() * 6.3,
      });
    }
  });
}
/* the leaves are collected into ten colours, so the whole crown is ten brush strokes for the machine. a: autumn 0-1 */
const TONER = 5,
  LEAVES = [
    ['#22372e', '#5d3c20'],
    ['#33502f', '#865622'],
    ['#4c6b38', '#b0742c'],
    ['#6d8a45', '#cd9640'],
    ['#9aac60', '#e6bd66'],
  ];
export const TOP_BRANCH = 118;
export function tree(c, K, g, T = 0, wind = 0.3, ef = 0) {
  const E = [],
    sv = (x, y) =>
      Math.sin(T * 0.9 + x * 0.02) * wind * y * y * 0.00011 +
      Math.sin(T * 2.3 + x * 0.06 + y * 0.04) * wind * y * 0.0035,
    bark = K.far('#5d4c3e', 0.16),
    mb = bl(bark, BLACK, 0.36);
  BRANCH.forEach((o, i) => {
    const q = smooth(0, 1, clamp((g - o.t0) / o.d)),
      F = E[o.far];
    if (q <= 0.001 || (o.far >= 0 && !F)) {
      E[i] = null;
      return;
    }
    const [x, y] = F ? F.p(Math.min(o.f, 1)) : [0, -3],
      l = o.l * q,
      v = o.v,
      n = [-Math.sin(v), Math.cos(v)],
      k = o.curved * l * 0.45,
      mx = x + Math.cos(v) * l * 0.5 + n[0] * k,
      my = y + Math.sin(v) * l * 0.5 + n[1] * k,
      ex = x + Math.cos(v) * l,
      ey = y + Math.sin(v) * l,
      p = (f) => {
        const a = (1 - f) * (1 - f),
          b = 2 * f * (1 - f),
          d = f * f,
          X = a * x + b * mx + d * ex,
          Y = a * y + b * my + d * ey;
        return [X, Y];
      };
    E[i] = { p, q, b: o.b * (0.16 + 0.84 * q) * (0.35 + 0.65 * Math.min(1, g * 1.15)) };
  });
  const away = (b) => 1 - smooth(b.fall * 0.75 + 0.18, b.fall * 0.75 + 0.25, ef);
  /* the branches */
  c.save();
  c.beginPath();
  c.rect(-130, -2.6, 260, 240);
  c.clip();
  for (let i = BRANCH.length; i--;) {
    const e = E[i],
      o = BRANCH[i];
    if (!e) continue;
    const n = [7, 7, 2, 1][o.depth],
      w = [0.56, 0.8, 0.6, 0.4][o.depth];
    for (let k = 0; k < n; k++) {
      const a = e.p(k / n),
        b = e.p((k + 1) / n);
      a[0] += sv(a[0], a[1]);
      b[0] += sv(b[0], b[1]);
      const ra = Math.max(0.3, e.b * (1 - (w * k) / n)),
        rb = Math.max(0.28, e.b * (1 - (w * (k + 1)) / n));
      if (o.depth > 1) line(c, [a, b], css(mb), ra * 1.7);
      else {
        c.fillStyle = css(mb);
        limb(a, b, ra, rb);
      }
    }
  }
  if (E[0]) {
    const e = E[0];
    for (let j = 0; j < 4; j++) {
      const q = [];
      for (let k = 0; k <= 6; k++) {
        const f = k / 7 + 0.03 * j,
          a = e.p(f);
        q.push([a[0] + sv(...a) - e.b * (0.55 - 0.34 * j) * (1 - 0.5 * f) + Math.sin(k * 2.1 + j) * 0.4, a[1]]);
      }
      line(c, q, css(bl(bark, K.glow, 0.1 + 0.06 * (j % 2)), 0.5), 0.9 * Math.min(1, g * 1.4));
    }
    if (g > 0.55) {
      c.fillStyle = css(mb);
      const u = I2(g);
      for (const [a, b] of [
        [-1, 1],
        [1, 1],
        [-0.4, 0.7],
      ]) {
        path([
          [a * 3 * u, 6 * u],
          [a * 6 * u, 1.5 * u, a * 12 * u * b, -2.4],
          [a * 2 * u, -3],
        ]);
        c.fill();
      }
    }
  }
  /* the sapling */
  if (g < 0.3 && E[0]) {
    const [x, y] = E[0].p(1),
      z = smooth(0, 0.05, g) * (1 - smooth(0.18, 0.3, g));
    for (const m of [-1, 1]) {
      c.fillStyle = css(K.far(m < 0 ? '#6f9a3e' : '#8db552', 0.05));
      V.at(x + sv(x, y), y, m * 0.5 + 0.12 * Math.sin(T * 1.3), () => {
        path([
          [0, 0],
          [m * 3 * z, 5 * z, m * 9.5 * z, 4.2 * z],
          [m * 6 * z, -1 * z, 0, 0],
        ]);
        c.fill();
      });
    }
  }
  c.restore();
  /* the young tree's leaves on the trunk itself, until the crown takes over */
  if (E[0] && g > 0.1 && g < 0.66) {
    const z = smooth(0.12, 0.2, g) * (1 - smooth(0.46, 0.64, g));
    for (let i = 0; i < 22; i++) {
      const f = 0.42 + (0.58 * i) / 21,
        [x, y] = E[0].p(f),
        m = i % 2 ? 1 : -1,
        q = z * smooth(0, 0.12, g * 1.3 - 0.35 * (1 - f));
      if (q < 0.05) continue;
      c.fillStyle = css(K.far(LEAVES[1 + (i % 4)][0], 0.1));
      V.at(x + sv(x, y), y, 0.55 + 0.5 * tr(i, 7) + Math.sin(T * 2 + i) * wind * 0.2, () => {
        const l = (6 + 6 * tr(i, 8)) * q;
        c.beginPath();
        c.ellipse(m * l * 0.8, m * l * 0.3, l * 0.62, l * 0.3, m * 0.2, 0, 7);
        c.fill();
      });
    }
  }
  /* the foliage: small leaves, darkest innermost and lowest, lightest against the sky */
  for (let t = 0; t < TONER; t++)
    for (let h = 0; h < 2; h++) {
      c.fillStyle = css(
        bl(
          K.far(LEAVES[t][0], 0.19 - 0.03 * t),
          K.far(LEAVES[t][1], 0.13 - 0.02 * t),
          h ? smooth(0.02, 0.45, ef) : smooth(0.12, 0.62, ef),
        ),
        0.95,
      );
      c.beginPath();
      for (const b of LEAF) {
        if (Math.min(TONER - 1, Math.floor(b.tone * TONER)) !== t || b.phase > 3.15 !== !!h) continue;
        const e = E[b.i];
        if (!e || e.q < 0.25) continue;
        const w = smooth(0.25, 1, e.q) * away(b);
        if (w < 0.05) continue;
        const [x0, y0] = e.p(Math.min(1, b.f)),
          x = x0 + b.dx * w + sv(x0, y0) * 1.25 + Math.sin(T * 2.7 + b.phase) * wind * 0.6,
          y = y0 + b.dy * w,
          R = b.r * (0.4 + 0.6 * w),
          v = b.v + Math.sin(T * 2.1 + b.phase) * wind * 0.25;
        c.moveTo(x + R * 1.35 * Math.cos(v), y + R * 1.35 * Math.sin(v));
        c.ellipse(x, y, R * 1.35, R * 0.78, v, 0, 7);
      }
      c.fill();
    }
}
const I2 = (g) => smooth(0.5, 1, g);
/* leaves in the air when the tree lets them go. u: seconds since the leaf fall began, d: how long ef takes to reach 1 */
export function leafFall(c, K, u, d, T) {
  for (const b of LEAF) {
    if (b.phase > 0.42) continue;
    const w = u - (b.fall * 0.75 + 0.18) * d;
    if (w < 0 || w > 7) continue;
    const o = BRANCH[b.i],
      y0 = 58 + 128 * tr(b.i, 3) * (0.5 + 0.5 * o.f),
      x0 = (tr(b.i, 4) - 0.55) * 140,
      y = y0 - w * (17 + 9 * b.f) + Math.sin(w * 2.4 + b.phase) * 4;
    if (y < -2) continue;
    const x = x0 + w * (16 + 14 * b.tone) + Math.sin(w * 2.4 + b.phase + 1.5) * 7;
    c.fillStyle = css(K.far(b.phase < 0.2 ? '#d99a3c' : '#b9702c', 0.06), Math.min(1, w * 3) * (1 - smooth(5.5, 7, w)));
    c.beginPath();
    c.ellipse(
      x,
      y,
      2.5,
      Math.max(0.4, 1.5 * Math.abs(Math.sin(w * 3.1 + b.phase))),
      Math.sin(w * 2.4 + b.phase) * 0.8,
      0,
      7,
    );
    c.fill();
  }
}

/* ---- the hat on the head, drawn here instead of in man.js, when it has to be able to take off ---- */
export const hatOn = (q, K, dy = 0, dv = 0, dx = 0) => {
  const vh = Math.atan2(q.head[0] - q.neck[0], q.head[1] - q.neck[1]);
  at(q.head[0] + dx + Math.sin(vh) * 2.9, q.head[1] + 2.9 + dy, -vh * 0.7 + dv, () => V.hat(K));
};
/* ---- the hunting gun ---- two barrels, stock of walnut. The grip at (0,0), the barrel along x */
export function rifle(c, K) {
  const tr1 = K.far('#6b4426', 0.1),
    tr2 = bl(tr1, BLACK, 0.4),
    pose = K.far('#3a3d45', 0.1),
    st2 = K.far('#8b919c', 0.08);
  const g = c.createLinearGradient(0, 3, 0, -5);
  g.addColorStop(0, css(bl(tr1, K.glow, 0.18)));
  g.addColorStop(1, css(tr2));
  c.fillStyle = g;
  path([
    [2, 1.5],
    [-2, 1.7, -4, 0.4],
    [-9, 0.6, -15, -0.6],
    [-15.8, -3, -15.2, -5.6],
    [-9, -4.4, -4.6, -2.6],
    [-1, -2, 2, -1.2],
  ]);
  c.fill();
  path([
    [5, 0.4],
    [16, 0.2],
    [17.4, -0.6],
    [16, -1.7],
    [5, -1.6],
  ]);
  c.fill();
  c.fillStyle = css(pose);
  c.fillRect(0, -0.7, 41, 2.3);
  c.fillStyle = css(st2, 0.8);
  c.fillRect(3, 1, 38, 0.55);
  c.fillStyle = css(pose);
  c.fillRect(-1, -1.4, 6, 3);
  line(
    c,
    [
      [1.2, -1.2],
      [2, -3],
      [3.6, -3],
      [4, -1.4],
    ],
    css(pose),
    0.6,
  );
  c.fillRect(39.8, 1.4, 0.8, 0.9);
}
/* the telescope: three tubes of brass. u: 0-1 how far it is pulled out. The eye at (0,0) */
export function binoculars(c, K, u) {
  const g = (a, b) => {
      const q = c.createLinearGradient(0, b, 0, -b);
      q.addColorStop(0, css(K.far('#f3d58a', 0.04)));
      q.addColorStop(0.45, css(K.far('#b98c3e', 0.06)));
      q.addColorStop(1, css(K.far('#5c431c', 0.1)));
      return q;
    },
    l = [9, 9 + 9 * clamp(u * 3), 18 + 9 * clamp(u * 3 - 1) + 0 * u];
  let x = 0;
  const L = [8, 8 * clamp(u * 2) + 1.5, 9 * clamp(u * 2 - 1) + 1.5];
  for (let i = 0; i < 3; i++) {
    const b = 1.25 + 0.55 * i;
    c.fillStyle = g(0, b);
    c.fillRect(x, -b, L[i] + 0.4, b * 2);
    x += L[i];
    c.fillStyle = css(K.far('#6d4f22', 0.08));
    c.fillRect(x - 0.9, -b - 0.35, 1.3, b * 2 + 0.7);
  }
  return x;
}
/* the stepladder. open 0-1, h: the height. The foot at (0,0), the steps face towards -x */
export function ladder(c, K, open, h = 94) {
  const a = 22 * open + 1.2,
    far = K.far('#a88256', 0.1),
    m = bl(far, BLACK, 0.38),
    l = bl(far, K.glow, 0.16);
  line(
    c,
    [
      [a, 0],
      [1.5, h - 1],
    ],
    css(m),
    2.1,
  );
  for (let i = 1; i < 4; i++) {
    const f = i / 4.6;
    line(
      c,
      [
        [a * (1 - f) + 0.6, h * f],
        [a * (1 - f) - 1.6, h * f],
      ],
      css(m),
      1.1,
    );
  }
  line(
    c,
    [
      [-a + 3, 1],
      [1, h],
    ],
    css(m),
    2,
  );
  line(
    c,
    [
      [-a, 0],
      [-1.5, h],
    ],
    css(far),
    2.4,
  );
  line(
    c,
    [
      [-a - 0.5, 0],
      [-2, h],
    ],
    css(l),
    0.7,
  );
  for (let i = 1; i <= 5; i++) {
    const f = i / 6,
      x = -a * (1 - f) - 1.5 * f;
    c.fillStyle = css(m);
    c.fillRect(x - 2, h * f - 2.4, 7.5, 1.6);
    c.fillStyle = css(l);
    c.fillRect(x - 2.4, h * f - 1, 8.2, 1.5);
  }
  c.fillStyle = css(far);
  c.beginPath();
  c.roundRect(-7, h - 0.6, 14.5, 2.8, 0.8);
  c.fill();
  c.fillStyle = css(l);
  c.fillRect(-6.8, h + 1.3, 14, 0.8);
  if (open > 0.3)
    line(
      c,
      [
        [-a * 0.55, h * 0.42],
        [a * 0.55, h * 0.42],
      ],
      css(K.pole, 0.7),
      0.7,
    );
}
/* ---- the balloon ---- the light shines through it. The middle at (0,0) */
export function balloon(c, K, r = 15) {
  const R0 = K.cloth,
    g = c.createRadialGradient(-r * 0.32, r * 0.42, r * 0.1, 0, 0, r * 1.35);
  g.addColorStop(0, css(bl(R0, K.glow, 0.62)));
  g.addColorStop(0.28, css(bl(R0, K.glow, 0.2)));
  g.addColorStop(0.7, css(R0));
  g.addColorStop(1, css(bl(R0, BLACK, 0.42)));
  c.fillStyle = g;
  path(
    [
      [0, r * 1.12],
      [r * 0.98, r * 1.12, r * 1.12, 0.05 * r],
      [r * 1.1, -r * 0.72, r * 0.16, -r * 1.22],
      [-r * 0.16, -r * 1.22],
      [-r * 1.1, -r * 0.72, -r * 1.12, 0.05 * r],
      [-r * 0.98, r * 1.12, 0, r * 1.12],
    ].map((q) => q),
  );
  c.fill();
  c.fillStyle = css(bl(R0, BLACK, 0.3));
  path([
    [-1.3, -r * 1.2],
    [1.3, -r * 1.2],
    [2.4, -r * 1.2 - 2.8],
    [-2.4, -r * 1.2 - 2.8],
  ]);
  c.fill();
  c.fillStyle = css(WHITE, 0.34);
  c.beginPath();
  c.ellipse(-r * 0.42, r * 0.5, r * 0.13, r * 0.27, -0.55, 0, 7);
  c.fill();
}
/* ---- the spruce ---- h high, the foot at (0,0). br: how far the branches are unfolded, 0-1 */
export function spruce(c, K, h, br = 1) {
  const bark = K.far('#4a3a2e', 0.15),
    W = 0.36 + 0.64 * br;
  c.fillStyle = css(bark);
  path([
    [-3.2, -3],
    [-1.6, h * 0.5],
    [1.6, h * 0.5],
    [3.2, -3],
  ]);
  c.fill();
  const F = [K.far('#182b2b', 0.2), K.far('#20393a', 0.16), K.far('#2f5147', 0.12), K.far('#4a6f58', 0.08)],
    S = bl(K.snow, K.jacket, 0.12),
    S2 = bl(K.snow, K.jacket, 0.42),
    n = 17;
  for (let l = 0; l < n; l++) {
    const f = l / (n - 1),
      y = h * (0.085 + 0.885 * Math.pow(f, 0.95)),
      b = (h * 0.265 * Math.pow(1 - f, 0.82) + 1.6) * (0.88 + 0.26 * tr(l, 70)),
      k = Math.round(12 + 20 * (1 - f)),
      h0 = h * 0.05 * (1 - 0.5 * f);
    for (let t = 0; t < 4; t++) {
      c.strokeStyle = css(F[t], 0.96);
      c.lineWidth = (2.1 - 0.38 * t) * (1 - 0.4 * f);
      c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i < k; i++) {
        if (t === 3 && tr(i + l * 5, 71) < 0.45) continue;
        const z = tr(i + l * 37, t),
          u = clamp(((i + 0.5 + (z - 0.5) * 1.5) / k) * 2 - 1, -1, 1),
          lg = (1 - 0.1 * t) * (0.72 + 0.42 * tr(i + l * 11, 7)),
          x1 = u * b * lg * W,
          y1 = y - h0 * (0.5 + 1.5 * Math.abs(u) ** 1.5) * (0.7 + 0.6 * z) * mix(-0.8, 1, br) + t * 0.8,
          y0 = y + h0 * 0.9;
        c.moveTo(x1 * 0.22, y0);
        c.bezierCurveTo(x1 * 0.55, y0 - 0.5, x1 * 0.8, y1 + h0 * 0.5, x1, y1);
      }
      c.stroke();
    }
    /* snow in small dabs at the tips of the branches, mostly on one side */
    for (let i = 0; i < k * 0.75; i++) {
      const z = tr(i + l * 19, 4),
        u = tr(i + l * 23, 5) * 2 - 1;
      if (z > 0.62 - 0.16 * u) continue;
      const x = u * b * 0.92 * W,
        yy = y - h0 * (0.35 + 1.3 * Math.abs(u) ** 1.5) * mix(-0.8, 1, br) + 2.4 + 1.2 * tr(i, l + 9),
        d = (1.2 + 2.6 * tr(i, l + 6)) * (1 - 0.4 * f);
      c.strokeStyle = css(z < 0.22 ? S : S2, 0.9);
      c.lineWidth = (0.9 + 1.1 * tr(i, l + 7)) * (1 - 0.3 * f);
      c.beginPath();
      c.moveTo(x - d * 0.5, yy + 0.3);
      c.quadraticCurveTo(x, yy + 0.8, x + Math.sign(u) * d, yy - 0.9);
      c.stroke();
    }
  }
  line(
    c,
    [
      [0, h * 0.93],
      [0, h * 1.0],
    ],
    css(F[1]),
    1.3,
  );
}
/* the lights on the tree: warm points in a garland. n: how many are lit */
export const SPRUCE_LIGHTS = Array.from({ length: 19 }, (_, i) => {
  const f = 0.1 + (0.8 * i) / 18,
    b = 0.235 * Math.pow(1 - f, 0.86) + 0.012;
  return [Math.sin(i * 2.05 + 0.6) * b * 0.86, f];
});
export function glint(c, x, y, a, r = 8) {
  if (a < 0.02) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,238,196,${a})`);
  g.addColorStop(0.16, `rgba(255,208,130,${0.8 * a})`);
  g.addColorStop(0.42, `rgba(255,168,84,${0.22 * a})`);
  g.addColorStop(1, 'rgba(255,140,60,0)');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
/* ---- the easel ---- open: the legs are spread. The picture is 54×39 and shows the landscape he stands in. f: 0-5 how far he has got */
export const LB = 54,
  LH = 39,
  LY = 48;
export function easel(c, K, open) {
  const tr1 = K.far('#a37b4c', 0.1),
    m = bl(tr1, BLACK, 0.36),
    a = 19 * open + 1.5;
  line(
    c,
    [
      [2, 70],
      [6 + 9 * open, -1],
    ],
    css(m),
    1.8,
  );
  line(
    c,
    [
      [-0.8, 72],
      [-a, -1],
    ],
    css(tr1),
    2.1,
  );
  line(
    c,
    [
      [0.8, 72],
      [a, -1],
    ],
    css(tr1),
    2.1,
  );
  line(
    c,
    [
      [0, LY - 3],
      [0, LY + LH + 6],
    ],
    css(m),
    1.8,
  );
  c.fillStyle = css(tr1);
  c.fillRect(-15 * open - 2, LY - 3.4, 30 * open + 4, 2.6);
  if (open > 0.5)
    line(
      c,
      [
        [-a * 0.55, 30],
        [a * 0.55, 30],
      ],
      css(m),
      1.2,
    );
}
export function canvas(c, K, f) {
  const b = LB,
    h = LH;
  c.save();
  c.translate(-b / 2, LY - 1);
  c.fillStyle = css(bl(K.white, K.jacket, 0.5));
  c.fillRect(-1.2, -1, b + 2.4, h + 2.2);
  c.fillStyle = css(bl(bl(K.white, WHITE, 0.25), K.glow, 0.3));
  c.fillRect(0, 0, b, h);
  c.beginPath();
  c.rect(0, 0, b, h);
  c.clip();
  /* the sky: broad, horizontal strokes back and forth, from the top down */
  const pose = (i, n, q) => clamp(q * n - i),
    pencil = (y) => {
      const u = clamp((y / h - 0.42) / 0.58);
      return bl(bl(K.hor, K.glow, 0.3), K.top, Math.pow(u, 0.8));
    };
  for (let i = 0; i < 13; i++) {
    const q = pose(i, 13, clamp(f));
    if (q <= 0) continue;
    const y = h - 0.4 - i * 2.05,
      hu = tr(i, 31) * 2;
    c.strokeStyle = css(bl(pencil(y), WHITE, (tr(i, 33) - 0.5) * 0.1 + 0.04), 0.94);
    c.lineWidth = 3.3;
    c.lineCap = 'round';
    const X = (x) => (i % 2 ? b - x : x);
    c.beginPath();
    c.moveTo(X(-2), y + (tr(i, 34) - 0.5) * 0.6);
    c.quadraticCurveTo(X(b * 0.5 * q), y + hu - 1, X((b + 3) * q - 1), y + (tr(i, 35) - 0.5));
    c.stroke();
  }
  /* the glow */ if (f > 0.7) {
    const a = smooth(0.7, 1.1, f),
      x = b * 0.6,
      g = c.createRadialGradient(x, h * 0.44, 1, x, h * 0.44, 20);
    g.addColorStop(0, css(bl(K.glow, WHITE, 0.3), 0.75 * a));
    g.addColorStop(1, css(K.glow, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, b, h);
  }
  /* the ranges */ for (let l = 0; l < 3; l++) {
    const q = clamp((f - 1) * 3 - l);
    if (q <= 0) continue;
    const y = (x) => h * (0.6 - 0.075 * l) + Math.sin(x * 0.13 + l * 2.2) * 2.1 + Math.sin(x * 0.31 + l) * 0.8;
    c.fillStyle = css(K.distant(['#7f93ac', '#5d7899', '#3f5f86'][l], [0.62, 0.44, 0.24][l]));
    const x0 = l % 2 ? b * (1 - q) - 1 : -1,
      x1 = l % 2 ? b + 1 : b * q + 1;
    c.beginPath();
    c.moveTo(x0, h * 0.36);
    for (let x = x0; x <= x1; x += 2) c.lineTo(x, y(x));
    c.lineTo(x1, h * 0.36);
    c.fill();
  }
  /* the spruces */ if (f > 3)
    for (let i = 0; i < 19; i++) {
      if (i / 19 > f - 3) break;
      const x = 2 + i * 2.8 + tr(i, 51) * 1.6,
        H = 2.6 + 3.2 * tr(i, 52);
      c.fillStyle = css(K.distant('#2f4c6c', 0.12));
      c.beginPath();
      c.moveTo(x - 1.1, h * 0.38);
      c.lineTo(x, h * 0.4 + H);
      c.lineTo(x + 1.1, h * 0.38);
      c.fill();
    }
  /* the land with the light edge */ const ql = clamp(f - 2);
  if (ql > 0) {
    const y = (x) => h * 0.355 + Math.sin(x * 0.075 + 0.6) * 2.4 + x * 0.035;
    c.fillStyle = css(bl(K.land, K.hor, 0.1));
    c.beginPath();
    c.moveTo(-1, -1);
    for (let x = -1; x <= b + 1; x += 2) c.lineTo(x, Math.min(y(x), h * 0.4 * ql * 1.15));
    c.lineTo(b + 1, -1);
    c.fill();
    if (ql > 0.9)
      line(
        c,
        Array.from({ length: 28 }, (_, i) => [i * 2, y(i * 2)]),
        css(bl(K.glow, WHITE, 0.25), 0.85 * smooth(0.9, 1, ql)),
        0.9,
      );
    for (let i = 0; i < 7; i++) {
      if (i / 7 > ql) break;
      c.strokeStyle = css(bl(K.land, i % 2 ? K.hor : BLACK, 0.16), 0.6);
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(tr(i, 61) * b * 0.4, i * 1.8);
      c.lineTo(b * (0.5 + 0.5 * tr(i, 62)), i * 1.8 + 0.6);
      c.stroke();
    }
    /* and finally the man himself, with a dab of red */ const m = clamp(f - 4);
    if (m > 0) {
      const x = b * 0.6,
        yy = y(x);
      c.fillStyle = css(K.jacket);
      c.globalAlpha = smooth(0, 0.35, m);
      c.fillRect(x - 0.9, yy - 0.3, 1.8, 5);
      c.beginPath();
      c.arc(x, yy + 5.4, 0.95, 0, 7);
      c.fill();
      c.fillRect(x - 1.6, yy + 5.9, 3.2, 0.6);
      c.fillRect(x - 0.9, yy + 6.3, 1.8, 1);
      c.globalAlpha = 1;
      if (m > 0.7) {
        c.fillStyle = css(bl(K.red, WHITE, 0.14));
        c.fillRect(x - 1.2, yy + 3.9, 2.7, 1.15);
        c.fillRect(x + 0.4, yy + 2, 1.1, 2.4);
      }
    }
  }
  c.restore();
}
export function palette(c, K) {
  c.fillStyle = css(K.far('#a9794a', 0.06));
  c.beginPath();
  c.ellipse(0, 0, 7.6, 5, -0.2, 0, 7);
  c.fill();
  ['#e8e2d6', '#3c6ea8', '#d8a24a', '#c3402e', '#2c4a5e'].forEach((f, i) => {
    c.fillStyle = css(K.far(f, 0.02));
    c.beginPath();
    c.ellipse(-4.2 + i * 2, 1.8 - Math.abs(i - 2) * 0.9, 1.05, 0.85, 0, 0, 7);
    c.fill();
  });
}
export function brush(c, K, f = '#c3402e') {
  line(
    c,
    [
      [-7, 0],
      [6, 0],
    ],
    css(K.far('#c79a5e', 0.06)),
    0.95,
  );
  c.fillStyle = css(K.far('#9aa0a8', 0.06));
  c.fillRect(5.4, -0.75, 2.4, 1.5);
  c.fillStyle = css(K.far(f, 0.03));
  path([
    [7.6, 0.85],
    [10, 0.9, 11.4, 0],
    [10, -0.9, 7.6, -0.85],
  ]);
  c.fill();
}
/* the star for the top: straw and gold */
export function star(c, z, v) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, z);
  g.addColorStop(0, 'rgba(255,250,228,1)');
  g.addColorStop(0.5, 'rgba(255,222,150,.95)');
  g.addColorStop(1, 'rgba(240,180,96,.9)');
  c.save();
  c.rotate(v);
  c.fillStyle = g;
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? z * 0.26 : i % 4 ? z * 0.62 : z,
      b = PI / 2 + (i * PI) / 8;
    c.lineTo(Math.cos(b) * r, Math.sin(b) * r);
  }
  c.closePath();
  c.fill();
  c.restore();
}

/* ---- the swimsuit ---- the same skeleton as in man.js, but in an old-fashioned striped suit with bare arms and shins */
export function swimBody(c, q, K, wet = 0) {
  const s = q.v < -0.3 ? -1 : 1,
    a = Math.abs(q.v),
    D = K.far('#28405f', 0.1),
    L = K.far('#d9d6cc', 0.06),
    H = bl(K.skin, BLACK, 0.06),
    H2 = bl(K.skin, BLACK, 0.26),
    h1 = [q.hip[0] - 3.2 * (1 - a), q.hip[1] - 1],
    h2 = [q.hip[0] + 3.2 * (1 - a), q.hip[1] - 1],
    mid = (p, r, f) => [p[0] + (r[0] - p[0]) * f, p[1] + (r[1] - p[1]) * f];
  const legs = (h, k, f, m) => {
      c.fillStyle = css(m ? H2 : H);
      limb(k, [f[0], f[1] + 2.4], 2.8, 1.9);
      limb(mid(h, k, 0.6), k, 3.2, 2.8);
      const d = a > 0.3 ? s : Math.sign(f[0] - q.hip[0]) || 1;
      limb([f[0] - 1 * d, f[1]], [f[0] + 4.2 * d, f[1] - 0.4], 1.7, 1.1);
      c.fillStyle = css(m ? bl(D, BLACK, 0.25) : D);
      limb(h, mid(h, k, 0.72), 4.3, 3.7);
    },
    arm = (S, e, h, m) => {
      c.fillStyle = css(m ? H2 : H);
      limb(S, e, 2.9, 2.3);
      limb(e, h, 2.3, 1.7);
      limb(h, mid(e, h, 1.14), 1.8, 1.5);
      c.fillStyle = css(m ? bl(D, BLACK, 0.25) : D);
      limb(S, mid(S, e, 0.34), 3.3, 3);
    };
  if (a > 0.3) arm(q.shoulderR, q.elbowR, q.handR, 1);
  legs(h2, q.kneeR, q.footR, 1);
  legs(h1, q.kneeL, q.footL, 0);
  const br = mid(q.neck, q.hip, 0.22);
  c.fillStyle = css(D);
  const body = () => {
    limb(br, [q.hip[0], q.hip[1] + 1], mix(7, 5.8, a), mix(6.3, 5.6, a));
    limb(q.shoulderL, q.shoulderR, 3.2, 3.2);
  };
  body();
  /* stripes across the back */ const n = 6,
    vx = q.hip[0] - br[0],
    vy = q.hip[1] - br[1],
    l = Math.hypot(vx, vy) || 1,
    nx = -vy / l,
    grow = vx / l;
  c.strokeStyle = css(L, 0.92);
  c.lineCap = 'butt';
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1),
      x = br[0] + vx * (f * 1.18 - 0.02),
      y = br[1] + vy * (f * 1.18 - 0.02),
      w = mix(mix(6.6, 5.4, a), mix(6, 5.2, a), f) * (i === 0 ? 0.9 : 1);
    c.lineWidth = 1.35;
    c.beginPath();
    c.moveTo(x - nx * w, y - grow * w);
    c.quadraticCurveTo(x + (vx / l) * 0.9, y + (vy / l) * 0.9, x + nx * w, y + grow * w);
    c.stroke();
  }
  arm(q.shoulderL, q.elbowL, q.handL, 0);
  if (a <= 0.3) arm(q.shoulderR, q.elbowR, q.handR, 0);
  const vh = Math.atan2(q.head[0] - q.neck[0], q.head[1] - q.neck[1]);
  c.fillStyle = css(H);
  limb(q.neck, q.head, 2.6, 2.6);
  V.at(q.head[0], q.head[1], -vh * 0.7, () => {
    c.fillStyle = css(a > 0.3 ? H : K.hair);
    c.beginPath();
    c.ellipse(0, 0, 5.3, 6.1, 0, 0, 7);
    c.fill();
    if (a > 0.3) {
      c.beginPath();
      c.arc(5.2 * s, -0.4, 1.15, 0, 7);
      c.fill();
      c.fillStyle = css(K.hair);
      c.beginPath();
      c.ellipse(-1.5 * s, 0.8, 4.6, 5.6, 0, 0, 7);
      c.fill();
    } else {
      c.fillStyle = css(H);
      for (const e of [-5.2, 5.2]) {
        c.beginPath();
        c.ellipse(e, -0.6, 1.1, 1.7, 0, 0, 7);
        c.fill();
      }
    }
  });
}
/* the clothes on a stick while he is away. f, t, h: coat, scarf and hat have been hung up (0-1). The wind tugs at them */
export function clothesline(c, K, T, wind, fr, to, ha) {
  line(
    c,
    [
      [0, -1.5],
      [0.6, 64],
    ],
    css(K.pole),
    1.9,
  );
  /* a branch with a fork, not a cross */ line(
    c,
    [
      [0.4, 47],
      [3.6, 53],
      [8.4, 60.5],
    ],
    css(K.pole),
    1.5,
  );
  line(
    c,
    [
      [0.5, 53],
      [-3, 57.5],
      [-6.6, 61],
    ],
    css(K.pole),
    1.3,
  );
  const s = Math.sin(T * 1.3) * 0.9 + Math.sin(T * 2.9) * 0.6 * wind + wind * 3;
  if (fr > 0.02) {
    c.globalAlpha = clamp(fr * 3);
    const J = K.jacket,
      m = bl(J, BLACK, 0.26);
    c.fillStyle = css(m);
    path([
      [-7.2, 56],
      [-9.6, 52, -10.4, 44],
      [-11, 37, -9.6 + s * 0.3, 32],
      [-7.4 + s * 0.3, 31.4],
      [-6, 42],
      [-4, 54],
    ]);
    c.fill();
    const g = c.createLinearGradient(-9, 0, 9, 0);
    g.addColorStop(0, css(bl(J, BLACK, 0.1)));
    g.addColorStop(0.6, css(J));
    g.addColorStop(1, css(bl(J, BLACK, 0.2)));
    c.fillStyle = g;
    path([
      [-8, 57],
      [-3, 60.4, 0, 60],
      [4, 60.4, 8.6, 57.6],
      [9.4, 46, 9 + s * 0.4, 34],
      [9.2 + s, 22, 10 + s * 1.4, 17],
      [1 + s, 15.4, -8.6 + s * 0.9, 17.4],
      [-8.8, 34, -8, 57],
    ]);
    c.fill();
    path([
      [8, 57.4],
      [10.6, 52, 11.2, 45],
      [11.8 + s * 0.2, 37, 10.2 + s * 0.4, 32],
      [8 + s * 0.4, 32],
      [6.4, 44],
      [5, 54],
    ]);
    c.fill();
    c.strokeStyle = css(m, 0.9);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(0.3, 58);
    c.quadraticCurveTo(1 + s * 0.3, 36, 1.4 + s, 16.6);
    c.stroke();
    c.globalAlpha = 1;
  }
  if (to > 0.02) {
    c.globalAlpha = clamp(to * 3);
    c.fillStyle = css(K.red);
    limb([-3.6, 59.6], [4, 60], 2.4, 2.4);
    const A = [];
    for (let i = 0; i < 10; i++)
      A.push([
        2 + i * (0.5 + wind * 1.6) + Math.sin(T * (2.6 + wind * 3) - i * 0.8) * i * 0.16,
        59 - i * 2.6 * (1 - wind * 0.35),
      ]);
    line(c, A, css(K.red), 3.4);
    c.globalAlpha = 1;
  }
  if (ha > 0.5) V.at(0.7, 64.4, -0.1 + 0.03 * Math.sin(T * 1.9) * wind, () => V.hat(K));
}
/* ---- the water ---- rings seen at an angle. u: seconds since the splash, r: how big they get */
export function rings(c, K, u, r, a = 1, n = 3, fl = 0.17) {
  for (let i = 0; i < n; i++) {
    const w = u - i * 0.42;
    if (w <= 0) continue;
    const R = r * (1 - Math.exp(-w * 0.85)),
      al = a * Math.exp(-w * 0.9) * 0.7;
    if (al < 0.01) continue;
    c.strokeStyle = css(bl(K.hor, WHITE, 0.45), al);
    c.lineWidth = 1.1;
    c.beginPath();
    c.ellipse(0, 0, R, R * fl, 0, 0, 7);
    c.stroke();
  }
}
export function drops(c, K, u, n, h, b, g = 230, fr = 0) {
  c.fillStyle = css(bl(K.hor, WHITE, 0.6), 0.85);
  for (let i = 0; i < n; i++) {
    const v = h * (0.45 + 0.75 * tr(i, fr)),
      x = (tr(i, fr + 1) - 0.5) * b,
      y = v * u - (g * u * u) / 2;
    if (y < 0 || u <= 0) continue;
    c.beginPath();
    c.ellipse(x * u * 1.6, y, 0.7 + 0.9 * tr(i, fr + 2), 1.1 + 1 * tr(i, fr + 3), 0, 0, 7);
    c.fill();
  }
}
/* a swimmer doing the crawl, seen from the side, heading right. The waterline is y=0 */
export function swimmer(c, K, f) {
  const H = bl(K.skin, BLACK, 0.08),
    D = K.far('#28405f', 0.1),
    light = bl(K.hor, WHITE, 0.5),
    roll = Math.sin(f);
  c.fillStyle = css(D);
  c.beginPath();
  c.ellipse(-13, -0.6, 12, 2.6 + 0.5 * roll, 0.03, 0, PI);
  c.fill();
  const arm = (p, m) => {
    const a = p % (2 * PI),
      S = [-4, 1.6];
    if (Math.sin(a) <= -0.12) return;
    const e = [S[0] + Math.cos(PI - a) * 10.4, S[1] + Math.sin(a) * 8.8],
      v = PI - a - 0.75 - 0.25 * Math.sin(a),
      h = [e[0] + Math.cos(v) * 10, e[1] + Math.sin(v) * 9];
    c.fillStyle = css(m ? bl(H, BLACK, 0.24) : H);
    limb(S, e, 2.6, 2.1);
    limb(e, h, 2.1, 1.6);
  };
  c.save();
  c.beginPath();
  c.rect(-60, 0, 120, 60);
  c.clip();
  arm(f + PI, 1);
  c.fillStyle = css(H);
  c.beginPath();
  c.ellipse(4.4, 2.6 + 0.5 * roll, 5, 5.2, -0.25, 0, 7);
  c.fill();
  c.fillStyle = css(K.hair);
  c.beginPath();
  c.ellipse(3, 3.8 + 0.5 * roll, 4.8, 5, -0.25, 0, 7);
  c.fill();
  arm(f, 0);
  for (let i = 0; i < 11; i++) {
    const u = (f * 0.55 + i / 11) % 1,
      z = Math.floor(f * 0.55 + i / 11) * 11 + i;
    c.fillStyle = css(light, 0.75 * (1 - u));
    c.beginPath();
    c.ellipse(
      -28 - 9 * tr(z, 3) - u * 4,
      u * (1 - u) * 4 * (3 + 7 * tr(z, 4)),
      0.45 + 0.55 * tr(z, 5),
      0.6 + 0.5 * tr(z, 6),
      0,
      0,
      7,
    );
    c.fill();
  }
  c.restore();
  for (const [x0, l, y, a] of [
    [10, -36, -0.5, 0.6],
    [6, -62, -2, 0.38],
    [-4, -80, -3.8, 0.22],
  ]) {
    const g = c.createLinearGradient(x0, 0, x0 + l, 0);
    g.addColorStop(0, css(light, 0));
    g.addColorStop(0.2, css(light, a));
    g.addColorStop(1, css(light, 0));
    line(
      c,
      [
        [x0, y],
        [x0 + l * 0.3, y - 0.7 + 0.3 * roll],
        [x0 + l * 0.65, y + 0.2 - 0.2 * roll],
        [x0 + l, y - 0.4],
      ],
      g,
      0.8,
    );
  }
}
/* ---- the little boat ---- sails left or right. The waterline is y=0. the man is drawn by the caller between 'behind' and 'front' */
export function boat(c, K, T, part) {
  const tr1 = K.far('#8a5f3c', 0.1),
    m = bl(tr1, BLACK, 0.42),
    l = bl(tr1, K.glow, 0.25);
  if (part === 'behind') {
    line(
      c,
      [
        [8, 4],
        [9.6, 112],
      ],
      css(m),
      2.2,
    );
    const b = Math.sin(T * 0.8) * 1.6;
    const g = c.createLinearGradient(-44, 20, 14, 90);
    g.addColorStop(0, css(bl(K.white, K.glow, 0.45)));
    g.addColorStop(1, css(bl(K.white, K.jacket, 0.22)));
    c.fillStyle = g;
    path([
      [7.4, 24],
      [7.6 + b * 0.2, 70, 8.6, 108],
      [-10 + b, 88, -30, 58],
      [-38 + b, 40, -44, 25],
      [-18, 20 + b * 0.4, 7.4, 24],
    ]);
    c.fill();
    c.strokeStyle = css(bl(K.white, K.jacket, 0.55), 0.7);
    c.lineWidth = 0.6;
    for (const f of [0.28, 0.52, 0.76]) {
      c.beginPath();
      c.moveTo(7.8, 24 + 84 * f);
      c.quadraticCurveTo(-16 + b, 22 + 78 * f, mix(-42, 2, f), 25 + 78 * f);
      c.stroke();
    }
    /* a patch on the sail */ c.fillStyle = css(bl(K.far('#b06a4a', 0.05), K.white, 0.25), 0.9);
    path([
      [-14, 44],
      [-4, 45],
      [-4.6, 55],
      [-13.6, 54],
    ]);
    c.fill();
    line(
      c,
      [
        [8, 23],
        [-45, 24.4],
      ],
      css(m),
      1.7,
    );
    c.fillStyle = css(bl(m, BLACK, 0.2));
    path([
      [-46, 10],
      [0, 5, 50, 13],
      [44, 4],
      [-40, 3],
    ]);
    c.fill();
    c.fillStyle = css(K.red);
    path([
      [9.7, 112],
      [9.7, 107.5],
      [-1 - 3 * Math.sin(T * 3.3), 108.6 + 1.5 * Math.sin(T * 2.7)],
    ]);
    c.fill();
    return;
  }
  const g = c.createLinearGradient(0, 12, 0, -5);
  g.addColorStop(0, css(l));
  g.addColorStop(0.25, css(tr1));
  g.addColorStop(1, css(m));
  c.fillStyle = g;
  path([
    [-47, 11],
    [-20, 7, 10, 8],
    [36, 9.6, 53, 16],
    [48, 3, 38, -4],
    [0, -6, -38, -4],
    [-45, 2, -47, 11],
  ]);
  c.fill();
  for (const y of [4.4, 0.4])
    line(
      c,
      Array.from({ length: 9 }, (_, i) => {
        const u = i / 8;
        return [mix(-45, 48 - (4 - y) * 1.6, u), y + 3.8 * (2 * u - 1) ** 2 * (u > 0.5 ? 1.1 : 0.7)];
      }),
      css(m, 0.6),
      0.6,
    );
  line(
    c,
    [
      [-47, 11],
      [-20, 8],
      [10, 8.6],
      [36, 10.6],
      [53, 16],
    ],
    css(l),
    1.3,
  );
  c.fillStyle = css(bl(K.land, K.hor, 0.25), 0.35);
  c.beginPath();
  c.ellipse(0, -5, 46, 2.4, 0, 0, 7);
  c.fill();
  for (let i = 0; i < 7; i++) {
    const x = (tr(i, 81) - 0.5) * 90,
      w = 10 + 20 * tr(i, 82);
    line(
      c,
      [
        [x - w / 2 + Math.sin(T * 1.1 + i) * 3, -6.5 - i * 1.5],
        [x + w / 2 + Math.sin(T * 1.1 + i) * 3, -6.5 - i * 1.5],
      ],
      css(i % 2 ? bl(K.hor, WHITE, 0.5) : m, 0.34),
      1,
    );
  }
}
/* ---- the campfire ---- the same one he sleeps beside. a: strength */
export function fire(c, T, K, a) {
  const fl = 0.82 + 0.1 * Math.sin(T * 9.1) + 0.08 * Math.sin(T * 14.7 + 1.3);
  c.save();
  c.globalAlpha = a;
  const q = c.createRadialGradient(0, 7, 0, 0, 7, 62);
  q.addColorStop(0, `rgba(255,150,60,${0.42 * fl})`);
  q.addColorStop(0.35, `rgba(255,110,40,${0.14 * fl})`);
  q.addColorStop(1, 'rgba(255,90,30,0)');
  c.fillStyle = q;
  c.fillRect(-64, -26, 128, 100);
  c.fillStyle = '#1c0f0a';
  for (const [u, v] of [
    [-7, 0.32],
    [6, -0.36],
  ]) {
    c.save();
    c.translate(u * 0.3, 2);
    c.rotate(v);
    c.fillRect(-9, -1.3, 18, 2.7);
    c.restore();
  }
  for (const [u, s, o, col] of [
    [-2.6, 0.72, 1.1, '#ff7a1e'],
    [2.8, 0.62, 2.6, '#ff8a24'],
    [0, 1, 0, '#ffb347'],
    [0.2, 0.52, 0.7, '#ffe9a8'],
  ]) {
    const h = 13 * s * (fl + 0.16 * Math.sin(T * 11 + o * 5)),
      sx = Math.sin(T * 6 + o * 3) * 1.5;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(u - 3.6 * s, 2);
    c.bezierCurveTo(u - 4.6 * s, h * 0.5, u - 0.8 + sx * 0.4, h * 0.6, u + sx, h + 2);
    c.bezierCurveTo(u + 1 + sx * 0.4, h * 0.6, u + 4.6 * s, h * 0.5, u + 3.6 * s, 2);
    c.closePath();
    c.fill();
  }
  for (let i = 0; i < 5; i++) {
    const u = (T * 0.33 + i * 0.2) % 1;
    c.fillStyle = `rgba(255,180,90,${(1 - u) * 0.9})`;
    c.fillRect(Math.sin(i * 7 + T * 1.4) * (2 + u * 7) + u * 4, 8 + u * 34, 1.1, 1.1);
  }
  V.steam(c, 1, 16, T * 0.7, 0.5, K, 2);
  c.restore();
}
/* the camp without him: mat, rucksack and sleeping bag. body 0-1: whether he is lying in it */
export function camp(c, K, T, body) {
  const a = Math.sin(T * 1.15) * 0.75 * body,
    n = body;
  c.fillStyle = css(bl(K.jacket, BLACK, 0.2));
  path([
    [-34, 0],
    [-35, 2.4, -32, 2.8],
    [33, 2.8],
    [35, 0],
  ]);
  c.fill();
  c.fillStyle = css(K.backpack);
  path([
    [25, 1],
    [23, 13, 28, 16],
    [37, 17, 39, 9],
    [40, 2, 38, 0],
  ]);
  c.fill();
}
export function pose(c, K, T, n) {
  const a = Math.sin(T * 1.15) * 0.75 * n,
    m = (h, l) => mix(l, h, n);
  c.fillStyle = css(K.pose);
  path([
    [-33, 1.5],
    [m(-41, -37), m(7, 5), m(-35, -32), m(10.8, 6)],
    [-26, m(13.5, 7.4), -20, m(10.8, 6)],
    [-10, m(8.6, 4.6) + a * 0.4, -2, m(11.2, 6.2) + a],
    [8, m(15.4, 7.8) + a, 16, m(12, 6.4) + a * 0.6],
    [22, m(10, 7), 23, m(5, 4)],
    [23, 1.6, 20, 1.2],
  ]);
  c.fill();
  c.strokeStyle = css(bl(K.pose, BLACK, 0.4), 0.6);
  c.lineWidth = 0.7;
  for (const x of [-24, -13, -2, 9]) {
    c.beginPath();
    c.moveTo(x, 2);
    c.quadraticCurveTo(x + 2.4, m(6, 4), x + 0.6, m(10, 5.4) + (x > -8 ? a + m(1, 0) : 0));
    c.stroke();
  }
  if (n < 0.5) {
    c.fillStyle = css(bl(K.pose, WHITE, 0.16), 1 - 2 * n);
    path([
      [6, 3],
      [11, 8.4, 19, 6.6],
      [24, 5, 22, 2.4],
      [14, 4.4, 6, 3],
    ]);
    c.fill();
  }
}
/* the fire's glow on what has already been drawn. x: where the fire is, a: strength */
export function glow(c, T, x, a) {
  const fl = 0.8 + 0.2 * Math.sin(T * 9.1),
    g = c.createRadialGradient(x, 8, 0, x, 8, 95);
  g.addColorStop(0, `rgba(255,168,112,${0.8 * fl * a})`);
  g.addColorStop(1, 'rgba(255,130,70,0)');
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = g;
  c.fillRect(x - 95, -40, 190, 200);
  c.restore();
}
/* ---- the telescope ---- on three legs. a: angle of the tube, legs 0-1. The pivot is at (0,46) */
export const KH = 66;
export function telescope(c, K, a, legs) {
  const H = KH,
    tr1 = K.far('#a0724c', 0.08),
    m = bl(tr1, BLACK, 0.42),
    b = 16 * legs + 1.6;
  line(
    c,
    [
      [1, H - 1],
      [7 * legs + 1, -1],
    ],
    css(m),
    1.8,
  );
  line(
    c,
    [
      [-0.6, H],
      [-b, -1],
    ],
    css(tr1),
    2.1,
  );
  line(
    c,
    [
      [0.6, H],
      [b, -1],
    ],
    css(tr1),
    2.1,
  );
  if (legs > 0.4)
    line(
      c,
      [
        [-b * 0.52, H * 0.47],
        [b * 0.52, H * 0.47],
      ],
      css(m),
      0.9,
    );
  c.fillStyle = css(K.pole);
  c.fillRect(-2.2, H - 2.4, 4.4, 4);
  at(0, H + 2.5, a, () => {
    const g = c.createLinearGradient(0, 3.4, 0, -3.4);
    g.addColorStop(0, css(bl(K.far('#ffc98e', 0.02), WHITE, 0.18)));
    g.addColorStop(0.4, css(K.far('#d2935a', 0.04)));
    g.addColorStop(1, css(K.far('#5c3a22', 0.06)));
    c.fillStyle = g;
    c.fillRect(-19, -2.5, 44, 5);
    c.fillRect(24, -3.3, 7, 6.6);
    c.fillRect(-24, -1.6, 6, 3.2);
    c.fillRect(-27.4, -1.1, 4, 2.2);
    c.fillStyle = css(K.far('#6e4628', 0.06));
    for (const x of [-19, -4, 5, 23.4]) c.fillRect(x, -2.9, 1.2, 5.8);
    c.fillStyle = css(K.far('#cfe0ea', 0), 0.8);
    c.fillRect(30.4, -2.7, 0.8, 5.4);
  });
}
/* a shooting star: the head at (0,0), the tail trailing back to the left and up */
export function shot(c, l, a) {
  const g = c.createLinearGradient(-l, 0, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.75, `rgba(225,238,255,${0.45 * a})`);
  g.addColorStop(1, `rgba(255,255,255,${a})`);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-l, 0);
  c.lineTo(-2, -1.15);
  c.arc(0, 0, 1.25, -PI / 2, PI / 2);
  c.closePath();
  c.fill();
  glint2(c, a);
}
const glint2 = (c, a) => {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 7);
  g.addColorStop(0, `rgba(255,255,255,${0.7 * a})`);
  g.addColorStop(1, 'rgba(190,215,255,0)');
  c.fillStyle = g;
  c.fillRect(-7, -7, 14, 14);
};
/* a firefly */
export function firefly(c, x, y, a) {
  if (a < 0.02) return;
  const g = c.createRadialGradient(x, y, 0, x, y, 8);
  g.addColorStop(0, `rgba(246,255,196,${a})`);
  g.addColorStop(0.14, `rgba(214,246,120,${0.85 * a})`);
  g.addColorStop(0.4, `rgba(150,214,80,${0.22 * a})`);
  g.addColorStop(1, 'rgba(110,190,70,0)');
  c.fillStyle = g;
  c.fillRect(x - 8, y - 8, 16, 16);
}
/* ---- the gramophone ---- on its crate. v: phase of the record and the crank */
export function gramophone(c, K, v, sv = 0) {
  const tr1 = K.far('#7c4f2e', 0.08),
    m = bl(tr1, BLACK, 0.4),
    l = bl(tr1, K.glow, 0.22);
  c.fillStyle = css(m);
  c.fillRect(-13, -1.5, 26, 3);
  const g = c.createLinearGradient(0, 16, 0, 0);
  g.addColorStop(0, css(l));
  g.addColorStop(0.2, css(tr1));
  g.addColorStop(1, css(m));
  c.fillStyle = g;
  c.fillRect(-12, 0, 24, 15);
  c.fillStyle = css(l);
  c.fillRect(-13, 14.4, 26, 1.6);
  c.fillStyle = css(m, 0.7);
  c.fillRect(-9, 3.5, 18, 7.6);
  c.fillStyle = css(tr1);
  c.fillRect(-8, 4.4, 16, 5.8);
  c.fillStyle = css(K.far('#17161a', 0.03));
  c.beginPath();
  c.ellipse(-1, 17.4, 10.5, 1.7, 0, 0, 7);
  c.fill();
  c.strokeStyle = css(WHITE, 0.28);
  c.lineWidth = 0.5;
  c.beginPath();
  c.ellipse(-1, 17.4, 7, 1.05, 0, v, v + 1.1);
  c.stroke();
  c.beginPath();
  c.ellipse(-1, 17.4, 7, 1.05, 0, v + PI, v + PI + 1.1);
  c.stroke();
  /* the crank is at the end that faces him */ const hx = -15.4 + Math.cos(sv) * 0.9,
    hy = 8 + Math.sin(sv) * 3.6;
  line(
    c,
    [
      [-12, 8],
      [-15, 8],
      [hx, hy],
      [hx - 2.6, hy],
    ],
    css(K.pole),
    1.3,
  );
  /* the horn: a big brass bell with folds */ const G = c.createLinearGradient(-30, 58, 6, 26);
  G.addColorStop(0, css(bl(K.far('#ffe09a', 0.02), WHITE, 0.12)));
  G.addColorStop(0.45, css(K.far('#c8923c', 0.04)));
  G.addColorStop(1, css(K.far('#6a4718', 0.08)));
  c.fillStyle = G;
  line(
    c,
    [
      [6, 18],
      [10.6, 24],
      [9.6, 31],
    ],
    css(K.far('#a87a34', 0.06)),
    2.6,
  );
  path([
    [7.6, 29],
    [4, 36, -6, 40],
    [-19, 43, -29, 58],
    [-33, 52, -33.6, 43],
    [-33, 33, -25, 24.6],
    [-17, 31, -6, 31.6],
    [4, 31.6, 11.4, 30],
  ]);
  c.fill();
  c.fillStyle = css(K.far('#54380f', 0.08));
  at(-29.4, 41.2, -0.24, () => {
    c.beginPath();
    c.ellipse(0, 0, 4.6, 17.2, 0, 0, 7);
    c.fill();
    c.strokeStyle = css(bl(K.far('#ffe09a', 0.02), WHITE, 0.25));
    c.lineWidth = 1.3;
    c.stroke();
    const q = c.createLinearGradient(-4, 12, 4, -10);
    q.addColorStop(0, css(K.far('#c8923c', 0.05), 0.85));
    q.addColorStop(1, css(K.far('#3a260a', 0.05), 0.2));
    c.fillStyle = q;
    c.beginPath();
    c.ellipse(0.6, -1, 2.8, 13.6, 0, 0, 7);
    c.fill();
  });
  c.strokeStyle = css(K.far('#7a5420', 0.06), 0.6);
  c.lineWidth = 0.6;
  for (const f of [-0.6, -0.1, 0.42]) {
    c.beginPath();
    c.moveTo(5, 31 + f * 2 + 2);
    c.quadraticCurveTo(-10, 36 + f * 5, -26, 41 + f * 22);
    c.stroke();
  }
}
