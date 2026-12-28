// Anthropic's plate: fine paper with fibres, torn edges, a wet watercolour surface, and dandelion clocks and seeds drawn in high detail.
// paper: r = light and shade in the surface · g = fibres · b = the runs of the watercolour. edge: three independent tears per row. planter: lightness and coverage
import { noise, fbm, clamp, smooth, rng } from './relief-fine.js';
export const W = 2048,
  H = 1024,
  PAPER = 600,
  EDGE = [604, 620, 636, 652],
  SP = [672, 340]; /* SP: the plants' row and size */
export function draw(c) {
  const D = c.createImageData(W, H),
    d = D.data,
    n = noise(17),
    m = noise(29),
    r = rng(3);
  /* fibres: short, soft threads in all directions */
  const F = new Float32Array(W * PAPER);
  for (let i = 0; i < 9000; i++) {
    let x = r() * W,
      y = r() * PAPER,
      a = r() * 6.283,
      l = 8 + r() * r() * 46,
      k = (r() - 0.5) * 0.12,
      s = (r() < 0.5 ? -1 : 1) * (0.1 + 0.25 * r());
    for (let j = 0; j < l; j++) {
      const X = x | 0,
        Y = y | 0;
      if (X >= 0 && X < W - 1 && Y >= 0 && Y < PAPER - 1) {
        const f = x - X,
          g = y - Y,
          q = s * Math.sin((j / l) * 3.14);
        F[Y * W + X] += q * (1 - f) * (1 - g);
        F[Y * W + X + 1] += q * f * (1 - g);
        F[Y * W + W + X] += q * (1 - f) * g;
        F[Y * W + W + X + 1] += q * f * g;
      }
      x += Math.cos(a);
      y += Math.sin(a);
      a += k;
    }
  }
  const Z = new Float32Array(W * PAPER);
  for (let i = 0; i < Z.length; i++) {
    const x = i % W,
      y = (i / W) | 0;
    Z[i] = F[i] * 0.9 + n(x * 0.21, y * 0.21) * 0.34 + m(x * 0.47, y * 0.47) * 0.22 + (r() - 0.5) * 0.22;
  }
  for (let y = 0; y < PAPER; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x,
        p = i * 4,
        dx = Z[x < W - 1 ? i + 1 : i] - Z[x ? i - 1 : i],
        dy = Z[y < PAPER - 1 ? i + W : i] - Z[y ? i - W : i];
      d[p] = 128 + 255 * clamp((dx * 0.45 + dy * 0.55) * 0.32, -0.5, 0.5);
      d[p + 1] = 128 + 110 * clamp(F[i], -1, 1);
      d[p + 3] = 255;
    }
  /* watercolour: the paint gathers at the edge of each wet patch. Computed coarsely and spread out */
  {
    const w = 512,
      h = 150,
      A = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const X = x / 90,
          Y = y / 60,
          q =
            fbm(n, X * 0.8 + fbm(m, X * 1.6, Y * 1.6, 3) * 0.9, Y * 0.8 + fbm(m, X * 1.6 + 9, Y * 1.6, 3) * 0.9, 4) *
            1.7,
          e = q - 0.16;
        /* the edge where the water stopped: abrupt outwards, soft inwards */ A[y * w + x] = clamp(
          0.5 + q * 0.36 + (e > 0 ? -0.2 * Math.exp(-e * 9) : -0.02 * Math.exp(e * 40)),
        );
      }
    for (let y = 0; y < PAPER; y++)
      for (let x = 0; x < W; x++) {
        const X = x / 4,
          Y = y / 4,
          i = Math.min(w - 2, X | 0),
          j = Math.min(h - 2, Y | 0),
          f = X - i,
          g = Y - j,
          a = A[j * w + i],
          b = A[j * w + i + 1],
          e = A[j * w + w + i],
          k = A[j * w + w + i + 1];
        d[(y * W + x) * 4 + 2] = 255 * ((a + (b - a) * f) * (1 - g) + (e + (k - e) * f) * g);
      }
  }
  /* tears: large bays, small notches and loose fibres */
  for (let q = 0; q < 4; q++) {
    const v = [0, 1, 2].map((k) => {
      const s = noise(40 + q * 7 + k);
      return Float32Array.from({ length: W }, (_, x) =>
        q > 1
          ? /* the shape of the hills: large, calm arcs with a peak here and there */ clamp(
              0.5 + s(x / 430, 2) * 0.52 + (0.5 - Math.abs(s(x / 210, 6))) * 0.34 - 0.08 + s(x / 90, 4) * 0.12,
            )
          : clamp(0.5 + s(x / 95, 1) * 0.34 + s(x / 31, 5) * 0.2 + s(x / 11, 9) * 0.13 + s(x / 4.2, 13) * 0.09),
      );
    });
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < W; x++) {
        const p = ((EDGE[q] + y - 2) * W + x) * 4;
        for (let k = 0; k < 3; k++) d[p + k] = 255 * v[k][x];
        d[p + 3] = 255;
      }
  }
  c.putImageData(D, 0, 0);
  /* ---- dandelion clocks ---- each seed is a stalk with a parachute of hairs, set on a ball. filled: how large a share of the seeds is left */
  const s = SP[1],
    light = (l, a) => `rgba(${l},${l},${l},${a})`;
  c.lineCap = 'round';
  const head = (X, filled, seed) => {
    const q = rng(seed),
      cx = X + s / 2,
      cy = SP[0] + s / 2,
      R = s * 0.4,
      n = 190,
      G = [];
    for (let i = 0; i < n; i++) {
      const z = 1 - (2 * (i + 0.5)) / n,
        a = i * 2.39996,
        k = Math.sqrt(1 - z * z);
      G.push([Math.cos(a) * k, Math.sin(a) * k, z]);
    }
    G.sort((a, b) => a[2] - b[2]);
    const wind = q() * 0.6 - 0.3;
    for (const [x, y, z] of G) {
      if (y > 0.86 || q() > filled + (x * 0.5 + wind) * (filled < 1 ? 0.7 : 0)) continue;
      const t = 0.5 + 0.5 * z,
        L = R * (0.74 + q() * 0.05),
        px = cx + x * L,
        py = cy + y * L,
        al = 0.3 + 0.45 * t;
      c.strokeStyle = light(190, al * 0.62);
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(cx + x * R * 0.17, cy + y * R * 0.17);
      c.lineTo(px, py);
      c.stroke();
      c.strokeStyle = light(120, al);
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(cx + x * R * 0.13, cy + y * R * 0.13);
      c.lineTo(cx + x * R * 0.28, cy + y * R * 0.28);
      c.stroke();
      /* the parachute is at right angles to the stalk */ const l = Math.hypot(x, y) || 1,
        ux = -y / l,
        uy = x / l,
        vx = (x * z) / l,
        vy = (y * z) / l,
        hr = R * 0.27;
      c.strokeStyle = light(255, al * 0.6);
      c.lineWidth = 0.95;
      for (let h = 0; h < 15; h++) {
        const b = (h / 15) * 6.283 + q() * 0.2,
          co = Math.cos(b) * hr,
          si = Math.sin(b) * hr,
          k = 0.1 * R * (0.7 + q() * 0.6);
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px + ux * co + vx * si + x * k, py + uy * co + vy * si + y * k);
        c.stroke();
      }
    }
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R * 0.19);
    g.addColorStop(0, light(66, 1));
    g.addColorStop(0.7, light(78, 0.95));
    g.addColorStop(1, light(90, 0));
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, R * 0.19, 0, 7);
    c.fill();
  };
  head(0, 1, 1);
  head(s, 0.6, 8);
  head(2 * s, 0.07, 4);
  /* two seeds in free flight, seen a little from the side */
  for (const [i, sway] of [
    [0, 0.3],
    [1, 0.16],
  ]) {
    const q = rng(20 + i),
      x = 3 * s + 192 * i + 96,
      y = SP[0] + 70,
      R = 74;
    c.strokeStyle = light(200, 0.8);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 4, y + 50, x + 1, y + 88);
    c.stroke();
    c.strokeStyle = light(70, 1);
    c.lineWidth = 6.5;
    c.beginPath();
    c.moveTo(x + 1, y + 88);
    c.lineTo(x, y + 108);
    c.stroke();
    for (let h = 0; h < 46; h++) {
      const b = (h / 46) * 6.283,
        co = Math.cos(b) * R * (0.86 + q() * 0.2),
        si = Math.sin(b) * R * sway,
        o = -R * (0.4 + 0.12 * q());
      c.strokeStyle = light(255, 0.45 + 0.25 * Math.sin(b));
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + co * 0.45, y + o * 0.35 + si * 0.4, x + co, y + o + si);
      c.stroke();
      for (let k = 0; k < 5; k++) {
        const u = 0.45 + 0.12 * k,
          X = x + co * u,
          Y = y + (o + si) * u;
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(X, Y);
        c.lineTo(X + (q() - 0.5) * 13, Y - 3 - q() * 8);
        c.stroke();
      }
    }
  }
}
