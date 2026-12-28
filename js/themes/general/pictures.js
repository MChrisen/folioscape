// The pictures of the general earnings day, one per kind of company. See plate.js for how light is stored.
import {
  PW,
  PH,
  BASE,
  tone,
  path,
  poly,
  box,
  strut,
  lamp,
  terrain,
  clamp,
  mix,
  smooth,
  rng,
  noise,
  fbm,
} from './plate.js';
const PI = Math.PI;
/* ---- harbour: ship-to-shore cranes and a loaded container ship ---- */
function crane(c, x, s, up, al) {
  c.save();
  c.translate(x, 0);
  c.scale(s, s);
  c.globalAlpha = al;
  c.lineCap = 'butt';
  const S = (...a) => strut(c, ...a);
  for (const d of [7, 0]) {
    const v = d ? 0.24 : 0.13,
      w = d ? 0.78 : 1;
    c.save();
    c.translate(d, d * 0.35); /* the far frame, then the near one */
    S(-26, 0, -26, 96, 5 * w, v);
    S(26, 0, 26, 96, 5 * w, v);
    S(-26, 34, 26, 34, 4 * w, v);
    S(-26, 96, 26, 96, 4.6 * w, v);
    S(-26, 36, 20, 94, 2.6 * w, v);
    S(26, 96, 12, 152, 3.6 * w, v);
    S(-8, 96, 12, 152, 2.8 * w, v);
    c.restore();
  }
  S(-62, 92, 30, 92, 6.4, 0.13);
  /* the back boom with the machine house */ box(c, -60, 95, 26, 15, 0.2, 0.4);
  box(c, -12, 95, 11, 9, 0.24, 0.4);
  if (up) {
    S(30, 92, 66, 176, 5.6, 0.13);
    S(12, 152, 52, 144, 1.6, 0.2);
    S(12, 152, 64, 172, 1.5, 0.2);
  } else {
    S(30, 92, 150, 92, 5.8, 0.13);
    S(12, 152, 92, 95, 1.7, 0.2);
    S(12, 152, 146, 95, 1.7, 0.2);
    const t = up === 0 ? 78 : 112;
    box(c, t - 6, 83, 12, 6, 0.16, 0.4);
    strut(c, t - 3, 83, t - 3, 52, 0.9, 0.2);
    strut(c, t + 3, 83, t + 3, 52, 0.9, 0.2);
    box(c, t - 10, 45, 20, 7, 0.34, 0.3);
  }
  S(12, 152, -56, 96, 1.6, 0.2);
  for (const [a, b] of [
    [-26, 3],
    [26, 3],
    [12, 154],
    [-20, 89],
    [8, 89],
  ])
    lamp(c, a, b, 1.5, 0.9);
  for (const a of [44, 74, 104, 134]) if (!up) lamp(c, a, 88, 1.1, 0.7);
  c.restore();
}
function harbour(c) {
  const r = rng(41);
  c.lineJoin = 'round';
  /* far sheds and stacks along the quay */
  c.globalAlpha = 0.55;
  for (let x = -640; x < 560;) {
    const w = 34 + r() * 80;
    if (r() < 0.72) box(c, x, 0, w, 9 + r() * 17, 0.3 + 0.08 * r(), 0.18);
    x += w + 3 + r() * 24;
  }
  c.globalAlpha = 1;
  crane(c, 520, 0.62, 1, 0.55);
  crane(c, 420, 0.66, 0, 0.6);
  crane(c, -470, 1.02, 1, 0.88);
  crane(c, -270, 1.12, 0, 0.94);
  crane(c, -40, 1.16, 0, 1);
  crane(c, 215, 1.12, 1, 0.96);
  /* quay */ box(c, -700, 0, 1340, 6, 0.17, 0.0);
  c.fillStyle = tone(0.4);
  c.fillRect(-700, 5.2, 1340, 1);
  for (let x = -690; x < 640; x += 26) lamp(c, x, 8, 0.8, 0.5);
  /* the ship: a long hull, bays of containers with the bridge aft */
  const X = -330,
    L = 640;
  for (let i = 0; i < 25; i++) {
    const x = X + 34 + i * 21.4;
    if (i >= 5 && i <= 6) continue;
    const n = i < 5 ? 3 : i > 21 ? 5 - (i - 21) : 4 + Math.floor(r() * 2.4);
    for (let k = 0; k < n; k++) {
      const v = 0.16 + 0.17 * r();
      c.fillStyle = tone(v, v * (0.9 + 0.2 * r()));
      c.fillRect(x, 30 + k * 7.6, 20, 7.1);
      c.fillStyle = tone(v + 0.16);
      c.fillRect(x, 36.4 + k * 7.6, 20, 0.7);
    }
    c.fillStyle = tone(0.5, 0.1, 0, 0.55);
    c.fillRect(x, 30, 1, n * 7.6);
    c.fillStyle = tone(0.1, 0.5, 0, 0.55);
    c.fillRect(x + 19, 30, 1, n * 7.6);
  }
  box(c, X + 142, 28, 36, 62, 0.42, 0.3);
  box(c, X + 134, 90, 52, 8, 0.36, 0.35);
  box(c, X + 150, 98, 16, 8, 0.3, 0.3);
  strut(c, X + 158, 106, X + 158, 124, 1.6);
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 6; i++)
      if (r() < 0.72) {
        c.fillStyle = tone(0.2, 0.2, 1, 0.9);
        c.fillRect(X + 146 + i * 5, 36 + j * 7, 2.4, 2.4);
      }
  c.fillStyle = tone(0.3, 0.3, 1, 0.9);
  c.fillRect(X + 137, 93, 46, 2);
  c.beginPath();
  c.moveTo(X - 4, 31);
  c.lineTo(X + 8, 4);
  c.quadraticCurveTo(X + 10, -2, X + 18, -2);
  c.lineTo(X + L - 26, -2);
  c.quadraticCurveTo(X + L - 6, 2, X + L + 16, 38);
  c.lineTo(X + L - 22, 33);
  c.lineTo(X + L - 60, 30);
  c.closePath();
  const g = c.createLinearGradient(0, 32, 0, -2);
  g.addColorStop(0, tone(0.24));
  g.addColorStop(0.7, tone(0.12));
  g.addColorStop(1, tone(0.08));
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = tone(0.6);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(X - 4, 31);
  c.lineTo(X + L - 60, 30.6);
  c.lineTo(X + L - 22, 33.4);
  c.lineTo(X + L + 16, 38);
  c.stroke();
  lamp(c, X + L + 6, 42, 1.4, 0.9);
}
/* ---- wind: tall white turbines far apart. The blades are drawn by the shader, so they can turn ---- */
/* x, height of the hub, how clear it is in the haze. The nearest are the tallest */
export const WIND = [
  [-430, 232, 1],
  [-120, 190, 0.86],
  [175, 252, 1],
  [395, 150, 0.66],
  [-610, 128, 0.56],
  [-262, 112, 0.48],
  [545, 104, 0.46],
  [30, 96, 0.42],
];
function wind(c) {
  for (const [x, h, a] of WIND.slice().sort((a, b) => a[1] - b[1])) {
    const s = h / 230;
    c.globalAlpha = a;
    const w0 = 4.6 * s,
      w1 = 2.5 * s; /* tower: a slim cone, lit along the side */
    const g = c.createLinearGradient(x - w0, 0, x + w0, 0);
    g.addColorStop(0, tone(0.98, 0.34));
    g.addColorStop(0.42, tone(0.46, 0.46));
    g.addColorStop(0.58, tone(0.46, 0.46));
    g.addColorStop(1, tone(0.34, 0.98));
    poly(
      c,
      [
        [x - w0, -2],
        [x - w1, h],
        [x + w1, h],
        [x + w0, -2],
      ],
      g,
    );
    c.fillStyle = tone(0.62);
    c.beginPath();
    c.ellipse(x, h + 1.2 * s, 5.2 * s, 3.8 * s, 0, 0, 7);
    c.fill();
    c.fillStyle = tone(0.92);
    c.beginPath();
    c.ellipse(x, h + 3 * s, 4 * s, 1.4 * s, 0, 0, 7);
    c.fill();
    lamp(c, x, h + 6 * s, 1.5 * s, 0.9);
    c.fillStyle = tone(0.24);
    c.beginPath();
    c.ellipse(x, -0.5, 11 * s, 2 * s, 0, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
}
/* ---- chips: basalt. Nature's own hexagons: a cliff of slim columns, broken off step by step, over a black mirror ---- */
function basalt(c) {
  const n = noise(5),
    r = rng(19),
    R = 5.2,
    DX = R * 1.5,
    DY = R * 1.732,
    K = 0.26,
    cols = [];
  /* the skyline falls in uneven steps from the high cliff to single stumps in the water */
  const S = [
    [-610, -575, 10],
    [-575, -520, 30],
    [-520, -470, 58],
    [-470, -392, 84],
    [-392, -300, 128],
    [-300, -190, 152],
    [-190, -96, 166],
    [-96, -20, 140],
    [-20, 52, 104],
    [52, 100, 72],
    [100, 170, 88],
    [170, 236, 96],
    [236, 300, 60],
    [300, 352, 40],
    [352, 430, 22],
    [430, 500, 11],
    [520, 556, 16],
    [590, 612, 7],
  ];
  const crest = (x) => {
    const u = x + 9 * n(x * 0.03, 3);
    for (const [a, b, H] of S) if (u >= a && u < b) return H * (1 + 0.05 * n(x * 0.05, 8) + (0.05 * (u - a)) / (b - a));
    return 0;
  };
  const massif = (x, z) => {
    const e = 22 * n(x * 0.012, 5) + 8 * n(x * 0.05, 11),
      d = z + e,
      k = d < 16 ? 0 : d < 34 ? 1 : d < 56 ? 2 : 3,
      b = crest(x + [34, -22, 16, 0][k]);
    return b * [0.1, 0.3 + 0.1 * n(x * 0.02, 21), 0.62 + 0.12 * n(x * 0.016, 1), 1][k];
  };
  for (let i = -84; i <= 84; i++)
    for (let j = 0; j < 13; j++) {
      const x = i * DX,
        z = j * DY + (i & 1 ? DY / 2 : 0),
        m = massif(x, z);
      if (m < 1.2) continue;
      const h = Math.max(
        2,
        m * (1 + 0.03 * n(x * 0.06, z * 0.05)) + (r() < 0.12 ? -m * 0.12 * r() : 0) + 2.4 * (r() - 0.5),
      );
      cols.push([x + 0.5 * (r() - 0.5), z, h, r(), n(x * 0.02, z * 0.03)]);
    }
  cols.sort((a, b) => b[1] - a[1]);
  for (const [x, z, h, q, w] of cols) {
    const y = z * K,
      T = y + h,
      ry = R * 0.866 * K,
      air = z * 0.0008,
      v = 0.04 + 0.07 * q + 0.05 * w + air,
      face = (a, b, ya, yb, l, rr) => {
        const g = c.createLinearGradient(0, T, 0, T - Math.max(h, 46));
        g.addColorStop(0, tone(l * 1.25, rr * 1.25));
        g.addColorStop(1, tone(l * 0.55, rr * 0.55));
        poly(
          c,
          [
            [x + a, -3],
            [x + b, -3],
            [x + b, T + yb],
            [x + a, T + ya],
          ],
          g,
        );
      };
    face(-R - 0.2, -R / 2, 0, -ry, v + 0.26, v * 0.75);
    face(R / 2, R + 0.2, -ry, 0, v * 0.75, v + 0.26);
    face(-R / 2 - 0.2, R / 2 + 0.2, -ry, -ry, v, v);
    if (q > 0.55) {
      c.fillStyle = tone(0.01, 0.01, 0, 0.35);
      for (let k = T - 18 - 24 * q; k > 5; k -= 26 + 18 * ((q * 7 + k * 0.13) % 1)) c.fillRect(x - R, k, R * 2, 0.8);
    }
    poly(
      c,
      [
        [x - R, T],
        [x - R / 2, T - ry],
        [x + R / 2, T - ry],
        [x + R, T],
        [x + R / 2, T + ry],
        [x - R / 2, T + ry],
      ],
      tone(0.25 + 0.1 * q + air),
    );
  }
}
/* ---- software: an observatory on a high plateau, where somebody is awake and looks far ---- */
function dome(c, x, y, R, slit, al = 1) {
  c.save();
  c.translate(x, y);
  c.globalAlpha = al;
  const w = R * 0.96,
    h = R * 0.62;
  let g = c.createLinearGradient(-w, 0, w, 0);
  g.addColorStop(0, tone(0.86, 0.16));
  g.addColorStop(0.35, tone(0.42, 0.3));
  g.addColorStop(0.65, tone(0.3, 0.42));
  g.addColorStop(1, tone(0.16, 0.86));
  c.fillStyle = g;
  c.fillRect(-w, -4, w * 2, h + 4);
  c.fillStyle = tone(0.12, 0.12, 0, 0.6);
  c.fillRect(-w, h - 1.6, w * 2, 1.6);
  c.beginPath();
  c.arc(0, h, R, 0, PI);
  c.closePath();
  const q = c.createLinearGradient(-R, 0, R, 0);
  q.addColorStop(0, tone(1, 0.3));
  q.addColorStop(0.3, tone(0.74, 0.46));
  q.addColorStop(0.7, tone(0.46, 0.74));
  q.addColorStop(1, tone(0.3, 1));
  c.fillStyle = q;
  c.fill();
  c.save();
  c.clip();
  const t = c.createLinearGradient(0, h, 0, h + R);
  t.addColorStop(0, tone(0.1, 0.1, 0, 0.3));
  t.addColorStop(0.6, tone(0.6, 0.6, 0, 0));
  t.addColorStop(1, tone(1, 1, 0, 0.25));
  c.fillStyle = t;
  c.fillRect(-R, h, R * 2, R);
  /* ribs and the open slit with the telescope's warm room behind it */ c.strokeStyle = tone(0.2, 0.2, 0, 0.28);
  c.lineWidth = 0.8;
  for (const k of [-0.75, -0.42, 0.42, 0.75]) {
    c.beginPath();
    c.ellipse(0, h, Math.abs(k) * R, R, 0, k > 0 ? 0 : PI / 2, k > 0 ? PI / 2 : PI);
    c.stroke();
  }
  if (slit) {
    const u = slit * R;
    c.fillStyle = tone(0.1, 0.1, 0.92);
    path(c, [
      [u - R * 0.13, h + 1],
      [u - R * 0.1, h + R * 0.9],
      [u + R * 0.1, h + R * 0.9],
      [u + R * 0.13, h + 1],
    ]);
    c.fill();
    c.fillStyle = tone(0.05, 0.05, 0.25);
    path(c, [
      [u - R * 0.05, h + R * 0.1],
      [u - R * 0.045, h + R * 0.74],
      [u + R * 0.045, h + R * 0.74],
      [u + R * 0.05, h + R * 0.1],
    ]);
    c.fill();
    c.fillStyle = tone(0.9);
    c.fillRect(u - R * 0.165, h + 1, R * 0.035, R * 0.95);
    c.fillRect(u + R * 0.13, h + 1, R * 0.035, R * 0.95);
  }
  c.restore();
  c.restore();
}
function lowhouse(c, x, y, w, h, lit, r) {
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, tone(0.74, 0.22));
  g.addColorStop(0.1, tone(0.3));
  g.addColorStop(0.9, tone(0.3));
  g.addColorStop(1, tone(0.22, 0.74));
  c.fillStyle = g;
  c.fillRect(x, y - 3, w, h + 3);
  c.fillStyle = tone(0.62);
  c.fillRect(x - 1.5, y + h, w + 3, 1.8);
  for (let i = x + 5; i < x + w - 6; i += 8.5)
    if (r() < lit) {
      c.fillStyle = tone(0.25, 0.25, 1);
      c.fillRect(i, y + h * 0.36, 4.6, h * 0.36);
    }
}
function observatory(c) {
  const n = noise(77),
    r = rng(8),
    top = 148; /* the plateau: steep sides, a flat top and scree towards the water */
  const M = [
    [-0.6, 150, 46, 1],
    [34, 168, 30, 0.84],
    [-62, 176, 26, 0.58],
    [78, 190, 22, 0.42],
  ];
  const h = (x, z) => {
    let H = 0;
    const g = n(x * 0.045, z * 0.045) * 0.5 + n(x * 0.11 + 4, z * 0.11) * 0.26 + n(x * 0.27, z * 0.27) * 0.12;
    for (const [cx, cz, R, k] of M) {
      const q = Math.hypot((x - cx) / R, (z - cz) / (R * 0.62)) + g * 0.34;
      if (q > 2.1) continue;
      const cliff = smooth(1.02, 0.9, q) * 0.66,
        scree = Math.pow(smooth(2.0, 0.86, q), 1.7) * 0.34;
      H = Math.max(H, 15.5 * k * (cliff + scree) + (q < 0.9 ? g * 0.5 : g * 1.4 * smooth(2.1, 1.6, q)));
    }
    return H + (H > 0 ? -0.35 : 0);
  };
  terrain(c, {
    x0: -760,
    x1: 760,
    z0: 96,
    z1: 230,
    f: 1000,
    eye: 5,
    h,
    px: 1.25,
    step: 1.0035,
    light: (x, z, H, { l }) => [
      (n(x * 0.05, H * 0.9) * 0.22 + n(x * 0.6, H * 2.4) * 0.16) * (1 - l) + n(x * 0.9, z * 0.9) * 0.06 - 0.1 * (1 - l),
      0,
    ],
  });
  const y = 132;
  lowhouse(c, -150, y - 3, 74, 12, 0.7, r);
  dome(c, -190, y - 4, 20, -0.2, 0.96);
  lowhouse(c, 34, y - 3, 96, 13, 0.75, r);
  dome(c, -22, y - 4, 46, 0.3);
  dome(c, 158, y - 6, 25, 0.25, 0.95);
  lowhouse(c, -78, y - 4, 22, 9, 1, r);
  strut(c, 206, y - 6, 206, y + 66, 1.8, 0.2, 0.6);
  for (const k of [22, 44]) strut(c, 200, y + k, 212, y + k, 1.1, 0.3);
  lamp(c, 206, y + 68, 1.8, 1);
  strut(c, -112, y + 6, -112, y + 30, 1.1, 0.3);
}
/* ---- medicine: white terraces of warm, clear water. One basin runs over into the next, all the way down to the lake ---- */
function terraces(c) {
  const n = noise(31),
    r = rng(5),
    J = Float32Array.from({ length: 2048 }, () => r()),
    cell = (x, z) => {
      /* distance to the nearest of many scattered points: gives the basins their round, bulging edges */ const i =
          Math.floor(x),
        j = Math.floor(z);
      let m = 9;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          const k = (((i + a) * 57 + (j + b) * 131) & 1023) * 2,
            dx = i + a + 0.15 + 0.7 * J[k] - x,
            dz = j + b + 0.15 + 0.7 * J[k + 1] - z;
          m = Math.min(m, dx * dx + dz * dz);
        }
      return m;
    };
  const F = 1010,
    ST = 2.05,
    q0 = (x, z) => {
      const sx = (x / z) * F,
        u = (z - 109 - 7 * n(x * 0.035, 9) - 4 * Math.abs(sx / 640) ** 2) / 82;
      if (u <= 0) return 0;
      const e =
          23 * Math.exp(-(((x + 12) / 46) ** 2)) +
          13 * Math.exp(-(((x - 60) / 27) ** 2)) +
          8 * Math.exp(-(((x + 78) / 25) ** 2)),
        s = e * Math.pow(clamp(u), 0.95) * smooth(690, 430, Math.abs(sx) + 50 * n(z * 0.06, 3));
      return s + (1.05 - 1.5 * cell(x * 0.082, z * 0.072)) * 1.7 * smooth(0.5, 2.6, s);
    };
  const h = (x, z) => {
    const q = q0(x, z) / ST;
    if (q <= 0.1) return 0;
    const i = Math.floor(q),
      f = q - i;
    return ST * (i + smooth(0, 0.22, f)) + (f > 0.24 && f < 0.38 ? 0.2 * Math.sin(((f - 0.24) / 0.14) * PI) : 0);
  };
  c.save();
  c.translate(0, -15);
  terrain(c, {
    x0: -760,
    x1: 760,
    z0: 104,
    z1: 206,
    f: F,
    eye: 21,
    h,
    px: 1,
    step: 1.0014,
    cover: 1.2,
    light: (x, z, H) => {
      const q = q0(x, z) / ST;
      if (q <= 0.1) return [0, 0.3];
      const f = q - Math.floor(q);
      if (f < 0.24) {
        /* the wall: drapery of lime, in soft vertical folds, darker at its foot */ const w =
          x * 1.15 + n(x * 0.25, H * 0.2) * 2;
        return [
          0.16 +
            0.1 * Math.sin(w * 2.1) * (0.5 + 0.5 * n(x * 0.3, 7)) +
            0.09 * n(x * 2.2, H * 0.4) -
            0.24 * (1 - f / 0.24),
          0,
        ];
      }
      return f < 0.4 ? [0.46, 0.04] : [-0.1, 0.55 + 0.35 * smooth(0.4, 0.7, f)];
    },
  });
  c.restore();
  /* a little steam rising from the upper basins */ for (const [x, y, w, H] of [
    [-70, 120, 54, 64],
    [54, 128, 60, 60],
    [-210, 60, 44, 54],
    [250, 64, 46, 54],
  ])
    for (let i = 0; i < 9; i++) {
      const t = i / 8,
        R = w * (0.35 + 0.6 * t),
        X = x + 16 * Math.sin(t * 3.1 + x),
        g = c.createRadialGradient(X, y + H * t, 0, X, y + H * t, R);
      g.addColorStop(0, tone(0.95, 0.95, 0, 0.075 * Math.sin(PI * (t * 0.9 + 0.1))));
      g.addColorStop(1, tone(0.95, 0.95, 0, 0));
      c.fillStyle = g;
      c.fillRect(X - R, y + H * t - R, R * 2, R * 2);
    }
}
/* ---- finance: a stone bridge that has carried for centuries, and the town it leads to ---- */
function house(c, x, y, w, h, roof, r, lit, gable) {
  const v = 0.18 + 0.14 * r();
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, tone(v + 0.42, v * 0.8));
  g.addColorStop(0.12, tone(v));
  g.addColorStop(0.88, tone(v));
  g.addColorStop(1, tone(v * 0.8, v + 0.42));
  c.fillStyle = g;
  c.fillRect(x, y - 5, w, h + 5);
  const d = v * 0.55;
  if (gable) {
    poly(
      c,
      [
        [x - 1, y + h],
        [x + w / 2, y + h + roof],
        [x + w + 1, y + h],
      ],
      tone(v * 0.95),
    );
    c.lineWidth = 1.6;
    c.strokeStyle = tone(d + 0.5, d);
    c.beginPath();
    c.moveTo(x - 1.4, y + h - 0.6);
    c.lineTo(x + w / 2, y + h + roof);
    c.stroke();
    c.strokeStyle = tone(d, d + 0.5);
    c.beginPath();
    c.moveTo(x + w / 2, y + h + roof);
    c.lineTo(x + w + 1.4, y + h - 0.6);
    c.stroke();
  } else {
    poly(
      c,
      [
        [x - 1.4, y + h],
        [x + 3, y + h + roof * 0.8],
        [x + w - 3, y + h + roof * 0.8],
        [x + w + 1.4, y + h],
      ],
      tone(d + 0.06),
    );
    c.fillStyle = tone(d + 0.34);
    c.fillRect(x + 3, y + h + roof * 0.8 - 0.6, w - 6, 0.9);
  }
  if (r() < 0.6) box(c, x + w * (0.2 + 0.5 * r()), y + h + roof * 0.45, 2.6, roof * 0.7, d + 0.1, 0.3);
  for (let j = y + 5; j < y + h - 4; j += 8.2)
    for (let i = x + 3.2; i < x + w - 4; i += 5.8) {
      const on = r() < lit;
      c.fillStyle = on ? tone(0.2, 0.2, 1, 0.96) : tone(0.07, 0.07, 0, 0.6);
      c.fillRect(i, j, 2.4, 3.6);
    }
}
function spire(c, x, y, w, h, top, lit = 1) {
  box(c, x - w / 2, y - 4, w, h + 4, 0.2, 0.44, 2);
  c.fillStyle = tone(0.5);
  c.fillRect(x - w / 2 - 1, y + h - 1, w + 2, 1.6);
  poly(
    c,
    [
      [x - w / 2 - 1, y + h],
      [x - w * 0.16, y + h + top * 0.32],
      [x, y + h + top],
      [x + w * 0.16, y + h + top * 0.32],
      [x + w / 2 + 1, y + h],
    ],
    tone(0.15),
  );
  c.strokeStyle = tone(0.6, 0.15);
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(x - w / 2 - 1, y + h);
  c.lineTo(x - w * 0.16, y + h + top * 0.32);
  c.lineTo(x, y + h + top);
  c.stroke();
  c.strokeStyle = tone(0.15, 0.6);
  c.beginPath();
  c.moveTo(x, y + h + top);
  c.lineTo(x + w * 0.16, y + h + top * 0.32);
  c.lineTo(x + w / 2 + 1, y + h);
  c.stroke();
  strut(c, x, y + h + top - 1, x, y + h + top + 7, 0.9, 0.3);
  if (lit) {
    c.fillStyle = tone(0.2, 0.2, 1, 0.95);
    c.beginPath();
    c.ellipse(x, y + h * 0.8, w * 0.15, w * 0.26, 0, 0, 7);
    c.fill();
  }
}
function cupola(c, x, y, R, h) {
  box(c, x - R * 0.86, y - 4, R * 1.72, h + 4, 0.22, 0.4, 2.4);
  for (let i = -3; i <= 3; i++) {
    c.fillStyle = tone(0.1, 0.1, 0.9, 0.9);
    c.fillRect(x + i * R * 0.23 - 1.1, y + h * 0.35, 2.2, h * 0.42);
  }
  c.beginPath();
  c.moveTo(x - R, y + h);
  c.bezierCurveTo(x - R, y + h + R * 0.9, x - R * 0.42, y + h + R * 1.28, x, y + h + R * 1.32);
  c.bezierCurveTo(x + R * 0.42, y + h + R * 1.28, x + R, y + h + R * 0.9, x + R, y + h);
  c.closePath();
  const g = c.createLinearGradient(x - R, 0, x + R, 0);
  g.addColorStop(0, tone(0.86, 0.16));
  g.addColorStop(0.4, tone(0.32, 0.26));
  g.addColorStop(0.6, tone(0.26, 0.32));
  g.addColorStop(1, tone(0.16, 0.86));
  c.fillStyle = g;
  c.fill();
  box(c, x - R * 0.17, y + h + R * 1.26, R * 0.34, R * 0.36, 0.24, 0.4);
  poly(
    c,
    [
      [x - R * 0.2, y + h + R * 1.6],
      [x, y + h + R * 2.05],
      [x + R * 0.2, y + h + R * 1.6],
    ],
    tone(0.2),
  );
  lamp(c, x, y + h + R * 1.42, 1.4, 0.9);
}
function town(c, x0, x1, r, { lit = 0.4, hill = 34, row = 3, size = 1, dense = 0.94 } = {}) {
  for (let k = row - 1; k >= 0; k--) {
    const al = 1 - 0.16 * k;
    c.globalAlpha = al;
    for (let x = x0 + k * 26 * r(); x < x1 - 10;) {
      const u = (x - x0) / (x1 - x0),
        b = (k / (row - 1 || 1)) * hill * Math.sin(PI * clamp(u * 1.02)),
        w = (15 + 17 * r()) * size,
        h = (15 + 19 * r()) * size * (0.75 + 0.4 * Math.sin(PI * u));
      if (r() < dense) house(c, x, b, w, h, (9 + 7 * r()) * size, r, lit, r() < 0.55);
      x += w + (r() < 0.1 ? 6 * r() : 0.4);
    }
  }
  c.globalAlpha = 1;
}
function bridge(c) {
  const r = rng(63),
    X0 = -760,
    X1 = 170,
    N = 9,
    deck = (x) => 50 + 16 * Math.sin(PI * clamp(((x - X0) / (X1 - X0)) * 0.94 + 0.1));
  /* the town: a hill of houses with a dome and two towers */
  c.fillStyle = tone(0.2);
  c.beginPath();
  c.ellipse(420, -2, 350, 30, 0, 0, PI);
  c.fill();
  c.globalAlpha = 0.86;
  spire(c, 300, 26, 17, 72, 66);
  cupola(c, 428, 28, 27, 40);
  c.globalAlpha = 1;
  town(c, 150, 700, r, { lit: 0.44, hill: 36, row: 4 });
  spire(c, 560, 8, 14, 58, 44);
  c.fillStyle = tone(0.24);
  c.fillRect(140, -4, 580, 7);
  c.fillStyle = tone(0.5);
  c.fillRect(140, 2.4, 580, 1);
  for (let x = 150; x < 715; x += 33) lamp(c, x, 6.5, 1, 0.75);
  /* the bridge. The arches are cut out, and the underside of each vault shows on one side */
  const sp = (X1 - X0) / N,
    arch = (i) => {
      const a = X0 + i * sp + 8.5,
        b = X0 + (i + 1) * sp - 8.5,
        m = (a + b) / 2,
        R = (b - a) / 2,
        H = Math.min(R * 0.86, deck(m) - 13);
      return [m, R, H];
    };
  const g = c.createLinearGradient(0, 70, 0, 0);
  g.addColorStop(0, tone(0.36));
  g.addColorStop(0.35, tone(0.25));
  g.addColorStop(1, tone(0.17));
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(X0 - 40, -3);
  for (let x = X0 - 40; x <= X1 + 34; x += 12) c.lineTo(x, deck(x) + 4);
  c.lineTo(X1 + 34, -3);
  c.closePath();
  for (let i = 0; i < N; i++) {
    const [m, R, H] = arch(i);
    c.moveTo(m + R, -4);
    c.lineTo(m + R, 2);
    c.ellipse(m, 2, R, H, 0, 0, PI);
    c.lineTo(m - R, -4);
    c.closePath();
  }
  c.fill('evenodd');
  for (let i = 0; i < N; i++) {
    const [m, R, H] = arch(i);
    c.save();
    c.beginPath();
    c.moveTo(m + R, -3);
    c.lineTo(m + R, 2);
    c.ellipse(m, 2, R, H, 0, 0, PI);
    c.lineTo(m - R, -3);
    c.closePath();
    c.clip();
    c.fillStyle = tone(0.52, 0.08);
    c.beginPath();
    c.rect(m - R, -4, R * 2, H + 8);
    c.ellipse(m - 7, 1, R, H - 1, 0, 0, 7);
    c.fill('evenodd');
    c.fillStyle = tone(0.08, 0.52);
    c.beginPath();
    c.rect(m - R, -4, R * 2, H + 8);
    c.ellipse(m + 7, 1, R, H - 1, 0, 0, 7);
    c.fill('evenodd');
    c.restore();
    c.strokeStyle = tone(0.44, 0.44, 0, 0.7);
    c.lineWidth = 2.2;
    c.beginPath();
    c.ellipse(m, 2, R + 1.6, H + 1.6, 0, 0.04, PI - 0.04);
    c.stroke();
  }
  for (let i = 0; i <= N; i++) {
    const x = X0 + i * sp,
      t = deck(x);
    /* piers with a pointed foot */ const q = c.createLinearGradient(x - 7.5, 0, x + 7.5, 0);
    q.addColorStop(0, tone(0.74, 0.1));
    q.addColorStop(0.5, tone(0.26));
    q.addColorStop(1, tone(0.1, 0.74));
    poly(
      c,
      [
        [x - 9, -3],
        [x - 7.4, t * 0.52],
        [x, t * 0.66],
        [x + 7.4, t * 0.52],
        [x + 9, -3],
      ],
      q,
    );
    lamp(c, x, t + 15, 1.5, 1);
    strut(c, x, t + 4, x, t + 14, 1, 0.2);
  }
  c.strokeStyle = tone(0.66);
  c.lineWidth = 1.5;
  c.beginPath();
  for (let x = X0 - 40; x <= X1 + 34; x += 12) x === X0 - 40 ? c.moveTo(x, deck(x) + 4.4) : c.lineTo(x, deck(x) + 4.4);
  c.stroke();
  c.strokeStyle = tone(0.09, 0.09, 0, 0.5);
  c.lineWidth = 1;
  c.beginPath();
  for (let x = X0 - 40; x <= X1 + 34; x += 12) x === X0 - 40 ? c.moveTo(x, deck(x) - 2) : c.lineTo(x, deck(x) - 2);
  c.stroke();
}
/* ---- consumer goods: a market town between ripe fields, with poplars and a mill ---- */
function poplar(c, x, y, h, r) {
  for (let i = 0; i < 26; i++) {
    const t = i / 25,
      w = h * 0.105 * Math.pow(Math.sin(PI * Math.pow(t * 0.94 + 0.03, 0.72)), 0.8),
      yy = y + h * (0.06 + 0.94 * t),
      s = (r() - 0.5) * w * 0.6;
    c.fillStyle = tone(0.13 + 0.05 * r());
    c.beginPath();
    c.ellipse(x + s, yy, w * (0.8 + 0.4 * r()), h * 0.045, 0, 0, 7);
    c.fill();
    c.fillStyle = tone(0.52, 0.1, 0, 0.5);
    c.beginPath();
    c.ellipse(x + s - w * 0.62, yy, w * 0.26, h * 0.03, 0, 0, 7);
    c.fill();
    c.fillStyle = tone(0.1, 0.52, 0, 0.5);
    c.beginPath();
    c.ellipse(x + s + w * 0.62, yy, w * 0.26, h * 0.03, 0, 0, 7);
    c.fill();
  }
}
function tree(c, x, y, R, r) {
  for (let i = 0; i < 30; i++) {
    const a = r() * PI * 2,
      d = Math.sqrt(r()) * R * 0.72,
      px = Math.cos(a) * d,
      py = R * 0.86 + Math.sin(a) * d * 0.78;
    const s = px / R;
    c.fillStyle = tone(0.15 + 0.38 * Math.max(0, -s) + 0.1 * r(), 0.15 + 0.38 * Math.max(0, s) + 0.1 * r(), 0, 0.9);
    c.beginPath();
    c.ellipse(x + px, y + py, R * (0.22 + 0.14 * r()), R * (0.18 + 0.12 * r()), 0, 0, 7);
    c.fill();
  }
}
function market(c) {
  const r = rng(29),
    n = noise(12); /* low rolling fields behind the town, in bands */
  for (let k = 3; k >= 0; k--) {
    const v = 0.27 + 0.07 * (k % 2) + 0.045 * k,
      y0 = 5 + k * 13,
      top = (x) => (y0 + n(x * 0.0035 + k * 7, k) * 12) * smooth(790, 430, Math.abs(x) + k * 22);
    const g = c.createLinearGradient(0, y0 + 10, 0, 0);
    g.addColorStop(0, tone(v + 0.16));
    g.addColorStop(1, tone(v));
    c.fillStyle = g;
    path(c, [[-790, -4], ...Array.from({ length: 199 }, (_, i) => [-790 + i * 8, top(-790 + i * 8)]), [790, -4]]);
    c.fill();
    /* hedgerows and copses on the crest */ if (k)
      for (let x = -560 + 40 * r(); x < 560; x += 16 + (r() < 0.35 ? 90 * r() : 9 * r())) {
        const R = (3.4 + 3.6 * r()) * (1 - 0.1 * k);
        c.globalAlpha = 1 - 0.16 * k;
        tree(c, x, top(x) - R * 0.3, R, r);
      }
    c.globalAlpha = 1;
  }
  spire(c, -96, 16, 18, 58, 62);
  town(c, -270, 150, r, { lit: 0.38, hill: 22, row: 3, size: 0.92, dense: 0.92 });
  for (const [x, h] of [
    [-420, 92],
    [-400, 104],
    [-379, 97],
    [-357, 88],
    [196, 84],
    [216, 98],
    [238, 90],
  ])
    poplar(c, x, 2, h, r);
  for (const [x, R] of [
    [-300, 15],
    [-324, 11],
    [166, 14],
    [-20, 9],
    [90, 10],
    [268, 13],
  ])
    tree(c, x, -1, R, r);
  /* the mill */ {
    const x = 400;
    poly(
      c,
      [
        [x - 17, -3],
        [x - 10.5, 62],
        [x + 10.5, 62],
        [x + 17, -3],
      ],
      (() => {
        const g = c.createLinearGradient(x - 16, 0, x + 16, 0);
        g.addColorStop(0, tone(0.9, 0.2));
        g.addColorStop(0.4, tone(0.4));
        g.addColorStop(0.6, tone(0.4));
        g.addColorStop(1, tone(0.2, 0.9));
        return g;
      })(),
    );
    c.beginPath();
    c.ellipse(x, 62, 12, 13, 0, 0, PI);
    c.fillStyle = tone(0.22);
    c.fill();
    c.fillStyle = tone(0.4);
    c.fillRect(x - 20, 20, 40, 2);
    for (const [a, b] of [
      [-3, 10],
      [-3, 32],
      [-3, 48],
    ]) {
      c.fillStyle = tone(0.2, 0.2, 1, 0.9);
      c.fillRect(x + a + 1, b, 3.4, 5);
    }
    for (let k = 0; k < 4; k++) {
      const a = 0.38 + (k * PI) / 2;
      c.save();
      c.translate(x, 66);
      c.rotate(a);
      strut(c, 0, 0, 0, 56, 1.7, 0.16);
      c.strokeStyle = tone(0.34);
      c.lineWidth = 0.7;
      for (let j = 12; j < 56; j += 4.6) {
        c.beginPath();
        c.moveTo(0, j);
        c.lineTo(9, j);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(9, 12);
      c.lineTo(9, 56);
      c.moveTo(4.5, 12);
      c.lineTo(4.5, 56);
      c.stroke();
      c.fillStyle = tone(0.62, 0.62, 0, 0.4);
      c.fillRect(0, 12, 9, 44);
      c.restore();
    }
  }
  /* a barn and round bales on the stubble */ house(c, -560, 0, 54, 15, 17, r, 0.1, false);
  house(c, -500, 0, 24, 13, 12, r, 0.3, true);
  for (const x of [-640, -452, 300, 332, 520, 560, 604]) {
    const g = c.createLinearGradient(x - 6, 0, x + 6, 0);
    g.addColorStop(0, tone(0.9, 0.3));
    g.addColorStop(1, tone(0.3, 0.9));
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(x, 4.4, 6.2, 5.4, 0, 0, 7);
    c.fill();
  }
}
/* ---- materials: a marble quarry. White benches cut square into a dark mountain ---- */
function quarry(c) {
  const n = noise(3),
    B = 2.9;
  const mount = (x, z) => {
    let H = 0;
    for (const [cx, cz, R, A] of [
      [-24, 190, 74, 29],
      [54, 206, 56, 19],
      [-96, 212, 46, 15],
    ]) {
      const d = Math.hypot((x - cx) / R, (z - cz) / (R * 0.86));
      if (d < 1.2) H = Math.max(H, A * Math.pow(smooth(1.12, 0.0, d), 0.9));
    }
    if (!H) return 0;
    let s = 0,
      a = 1,
      f = 0.03;
    for (let i = 0; i < 5; i++) {
      s += a * (1 - 2 * Math.abs(n(x * f + i * 9, z * f * 1.2)));
      a *= 0.5;
      f *= 2.1;
    }
    return Math.max(0, H + (s - 0.35) * 2.7 * Math.min(1, H * 0.3));
  };
  /* the pit: a square amphitheatre turned a little, so that one side stands in light and the other in shade. Benches are equally high and unequally deep */
  const W = [7, 4, 8, 3.4, 6, 7.5, 4, 8, 5, 8],
    A = -0.52,
    ca = Math.cos(A),
    sa = Math.sin(A),
    uv = (x, z) => [(x + 8) * ca + (z - 166) * sa, -(x + 8) * sa + (z - 166) * ca];
  const cut = (x, z) => {
      const [u, v] = uv(x, z);
      let s = Math.max(Math.abs(u - 3) - 16, v + 7),
        k = 0;
      while (k < 10 && s > 0) {
        s -= W[k] * 0.74;
        k++;
      }
      return k;
    },
    floor = (x, z) => cut(x, z) * B + 0.35,
    h = (x, z) => {
      const m = mount(x, z);
      return m <= 0 ? 0 : Math.min(m, floor(x, z));
    };
  terrain(c, {
    x0: -770,
    x1: 770,
    z0: 110,
    z1: 262,
    f: 1040,
    eye: 10.5,
    h,
    px: 1,
    step: 1.0012,
    cover: 0.6,
    ground: (x, z) =>
      smooth(112, 66, Math.abs(x) + 10 * n(x * 0.1, z * 0.1)) * smooth(110, 118, z + 3 * n(x * 0.08, 3)),
    light: (x, z, H, { l }) => {
      const m = mount(x, z);
      if (m <= 0) return [-0.14 + 0.08 * n(x * 0.3, z * 0.3), 0];
      return floor(x, z) > m - 0.02 ? [-0.34 + 0.1 * n(x * 0.2, z * 0.2) - 0.1 * (1 - l), 0] : [0.36, 0];
    },
    /* the faces: panels of slightly different stone, saw cuts, veins, and shade under the edge above */
    wall: (x, z, y, H) => {
      if (mount(x, z) < floor(x, z) + 0.02 && H < floor(x, z) - 0.01) return [0.12, 0.12, 0];
      const [u, v] = uv(x, z),
        back = v + 7 > Math.abs(u - 3) - 16,
        t = back ? u : v,
        k = Math.round((H - 0.35) / B),
        p = t / (9 + 5 * n(k * 3.3, 1)) + k * 0.37,
        i = Math.floor(p),
        g =
          0.1 * n(i * 1.7, k * 2.3) +
          0.05 * n(t * 1.9, y * 0.5) +
          0.07 * n(t * 0.22 + y * 0.16, k * 0.4) -
          (p - i < 0.02 ? 0.1 : 0) -
          0.16 * smooth(0.65, 1, (H - y) / B);
      const [a, b] = back ? [0.4, 0.86] : u > 3 ? [0.92, 0.34] : [0.26, 0.62];
      return [a + g, b + g, 0];
    },
  });
}
/* ---- oil and gas: one platform far out at sea ---- */
function platform(c) {
  const S = (...a) => strut(c, ...a);
  for (const d of [9, 0]) {
    const v = d ? 0.26 : 0.13;
    c.save();
    c.translate(d, d * 0.2);
    for (const x of [-92, -32, 32, 92]) {
      S(x * 1.12, -3, x, 74, d ? 5 : 7, v);
    }
    for (const [a, b] of [
      [-92, -32],
      [-32, 32],
      [32, 92],
    ]) {
      S(a * 1.1, 6, b * 1.04, 66, 2, v);
      S(b * 1.1, 6, a * 1.04, 66, 2, v);
      S(a * 1.09, 12, b * 1.09, 12, 1.8, v);
    }
    c.restore();
  }
  box(c, -126, 72, 252, 12, 0.15, 0.4, 3);
  box(c, -118, 84, 96, 30, 0.21, 0.4, 3);
  box(c, -20, 84, 64, 20, 0.17, 0.3, 2);
  box(c, 46, 84, 72, 38, 0.24, 0.42, 3);
  box(c, -112, 114, 62, 18, 0.18, 0.4, 3);
  box(c, 58, 122, 48, 10, 0.2, 0.4);
  c.fillStyle = tone(0.5);
  for (const y of [84, 96, 107]) c.fillRect(-126, y, 252, 0.8);
  /* derrick */ for (const d of [1, -1]) S(8 + d * 17, 104, 8 + d * 4, 196, 2.6, 0.13);
  for (let i = 0; i < 8; i++) {
    const a = 17 - (13 * i) / 8,
      b = 17 - (13 * (i + 1)) / 8,
      y = 104 + i * 11.5;
    S(8 - a, y, 8 + b, y + 11.5, 1.1, 0.2);
    S(8 + a, y, 8 - b, y + 11.5, 1.1, 0.2);
    S(8 - b, y + 11.5, 8 + b, y + 11.5, 1.1, 0.2);
  }
  box(c, 2, 195, 12, 7, 0.2, 0.4);
  /* helideck, crane and flare boom */ poly(
    c,
    [
      [-160, 134],
      [-108, 134],
      [-114, 128],
      [-152, 128],
    ],
    tone(0.2),
  );
  c.fillStyle = tone(0.7);
  c.fillRect(-160, 133.4, 52, 1.2);
  S(-134, 128, -118, 114, 2, 0.15);
  S(84, 132, 84, 156, 3, 0.14);
  S(84, 154, 140, 178, 2, 0.14);
  S(140, 178, 140, 150, 0.7, 0.3);
  for (const o of [0, 6]) S(118, 100 - o, 226, 164 - o * 0.2, 1.8, 0.15);
  for (let i = 0; i < 9; i++) S(118 + i * 12, 100 + i * 7.1, 130 + i * 12, 101 + i * 7.2, 0.9, 0.2);
  {
    const g = c.createRadialGradient(230, 176, 0, 230, 176, 26);
    g.addColorStop(0, tone(0.9, 0.9, 1));
    g.addColorStop(0.25, tone(0.5, 0.5, 1, 0.6));
    g.addColorStop(1, tone(0.3, 0.3, 1, 0));
    c.fillStyle = g;
    c.fillRect(200, 146, 60, 60);
    c.fillStyle = tone(1, 1, 1);
    path(
      c,
      [
        [226, 165],
        [223, 176, 230],
        [231, 196],
        [237, 177],
        [232, 165],
      ].map((p) => p.slice(0, 2)),
    );
    c.fill();
  }
  const r = rng(4);
  for (let i = 0; i < 64; i++)
    if (r() < 0.8) {
      const x = -116 + r() * 232,
        y = [89, 100, 110, 75][i & 3];
      c.fillStyle = tone(0.3, 0.3, 1, 0.95);
      c.fillRect(x, y, 2, 2);
    }
  for (const [x, y] of [
    [8, 204],
    [-134, 137],
    [140, 180],
    [-92, 76],
    [92, 76],
  ])
    lamp(c, x, y, 1.5, 1);
  /* a supply ship */ c.globalAlpha = 0.8;
  poly(
    c,
    [
      [-392, 14],
      [-386, -2],
      [-300, -2],
      [-288, 12],
      [-330, 9],
    ],
    tone(0.15),
  );
  box(c, -382, 12, 26, 16, 0.34, 0.4);
  box(c, -376, 28, 14, 6, 0.3, 0.4);
  strut(c, -368, 34, -368, 48, 1.1);
  lamp(c, -368, 49, 1.2, 1);
  lamp(c, -376, 20, 1, 0.8);
  c.globalAlpha = 1;
}
/* ---- nobody knows: one great cedar on an islet, older than any company, with lanterns in its crown for the day ---- */
function cedar(c) {
  const r = rng(23),
    n = noise(15);
  /* the islet: low, grown over, with stones at the water */ const isl = (x) =>
    13 * Math.pow(Math.max(0, 1 - Math.abs(x / 250) ** 2.4), 0.8) +
    2.6 * n(x * 0.05, 1) * smooth(250, 190, Math.abs(x));
  {
    const g = c.createLinearGradient(0, 17, 0, -2);
    g.addColorStop(0, tone(0.34));
    g.addColorStop(0.35, tone(0.18));
    g.addColorStop(1, tone(0.1));
    path(c, [[-252, -3], ...Array.from({ length: 127 }, (_, i) => [-252 + i * 4, isl(-252 + i * 4) - 1]), [252, -3]]);
    c.fillStyle = g;
    c.fill();
    for (let i = 0; i < 420; i++) {
      const x = -240 + 480 * r(),
        y = isl(x) - 1,
        h = 1 + 4.5 * r() * r();
      c.strokeStyle = tone(0.2 + 0.34 * r());
      c.lineWidth = 0.7;
      c.beginPath();
      c.moveTo(x, y - 1);
      c.lineTo(x + 2 * (r() - 0.5), y + h);
      c.stroke();
    }
    for (const [x, R] of [
      [-176, 7],
      [-150, 5],
      [118, 6],
      [196, 5],
      [-90, 4],
    ])
      tree(c, x, isl(x) - 2, R, r);
    for (let i = 0; i < 30; i++) {
      const x = -246 + 492 * r(),
        w = 2.5 + 6 * r();
      c.fillStyle = tone(0.13 + 0.1 * r());
      c.beginPath();
      c.ellipse(x, -0.5, w, w * 0.42, 0, 0, 7);
      c.fill();
      c.fillStyle = tone(0.46);
      c.beginPath();
      c.ellipse(x, w * 0.2, w * 0.7, w * 0.12, 0, 0, 7);
      c.fill();
    }
  }
  const tufts = [],
    limb = (x, y, a, L, w, bend) => {
      const P = [[x, y]],
        N = 12;
      for (let i = 0; i < N; i++) {
        const t = i / N;
        x += (Math.cos(a) * L) / N;
        y += (Math.sin(a) * L) / N;
        a += bend / N + (r() - 0.5) * 0.2;
        strut(c, P.at(-1)[0], P.at(-1)[1], x, y, Math.max(0.7, w * Math.pow(1 - t, 0.8)), 0.08, 0.36);
        P.push([x, y]);
      }
      return P;
    };
  poly(
    c,
    [
      [-27, 9],
      [-13, 24],
      [-10, 60],
      [-8.5, 110],
      [-4, 186],
      [3, 186],
      [8, 110],
      [10, 60],
      [14, 24],
      [29, 9],
    ],
    (() => {
      const g = c.createLinearGradient(-12, 0, 12, 0);
      g.addColorStop(0, tone(0.5, 0.07));
      g.addColorStop(0.3, tone(0.09));
      g.addColorStop(0.7, tone(0.09));
      g.addColorStop(1, tone(0.07, 0.5));
      return g;
    })(),
  );
  for (let i = 0; i < 34; i++) {
    const x = -10 + 20 * r();
    c.strokeStyle = tone(0.18 + 0.1 * r(), 0.18 + 0.1 * r(), 0, 0.6);
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(x * 1.9, 12);
    c.quadraticCurveTo(x, 36, x * 0.75, 60 + 60 * r());
    c.stroke();
  }
  /* limbs come off the trunk all the way up, long below and short above, and end in flat sprays of foliage. Every spray is a cloud of small tufts, dark below and light on top */
  for (let i = 0; i < 30; i++) {
    const t = i / 29,
      y = 58 + 142 * Math.pow(t, 0.92),
      s = i % 2 ? 1 : -1,
      L = (176 - 118 * Math.pow(t, 1.25)) * (0.74 + 0.34 * r()),
      a = 0.1 + 0.62 * t + 0.22 * (r() - 0.4),
      P = limb(s * 2, y, s > 0 ? a : PI - a, L, 7.6 - 5 * t, s * -(0.1 + 0.45 * t));
    for (let k = 5; k <= 12; k++) {
      if (r() < 0.18) continue;
      const p = P[k];
      tufts.push([
        p[0] + (r() - 0.5) * 12,
        p[1] + 3 + 5 * r(),
        (13 + 17 * r()) * (1.25 - 0.55 * t) * (k > 9 ? 0.85 : 1),
        4.5 + 3.5 * r(),
      ]);
    }
  }
  for (let i = 0; i < 11; i++) tufts.push([(r() - 0.5) * 70, 196 + 34 * r(), 16 + 16 * r(), 6 + 3 * r()]);
  tufts.push([0, 238, 17, 7], [-7, 230, 24, 7], [9, 226, 26, 7]);
  tufts.sort((a, b) => b[1] - a[1] + (r() - 0.5) * 16);
  for (const [x, y, w, h] of tufts) {
    const N = Math.round(w * 9);
    for (let i = 0; i < N; i++) {
      const u = (r() + r() + r()) / 1.5 - 1,
        v = r(),
        d = Math.sqrt(Math.max(0, 1 - u * u)),
        yy = y + h * d * (v - 0.25) + 2.4 * n(x * 0.1 + u * 5, y * 0.1),
        xx = x + u * w,
        s = 0.8 + 1.3 * r(),
        up = smooth(0.42, 1, v),
        e = up * (0.15 + 0.34 * Math.max(0, -u - x / 500)),
        f = up * (0.15 + 0.34 * Math.max(0, u + x / 500)),
        b = 0.055 + 0.07 * r();
      c.fillStyle = tone(b + e, b + f, 0, 0.9);
      c.beginPath();
      c.ellipse(xx, yy, s * 1.9, s * 0.7, (r() - 0.5) * 0.8, 0, 7);
      c.fill();
    }
  }
  /* the lanterns, few and still */ for (const [x, y] of [
    [-128, 66],
    [-82, 92],
    [-46, 62],
    [62, 60],
    [112, 78],
    [36, 104],
    [-104, 130],
    [86, 128],
    [-30, 142],
    [48, 166],
  ]) {
    c.strokeStyle = tone(0.1);
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(x, y + 13);
    c.lineTo(x, y + 3);
    c.stroke();
    lamp(c, x, y, 2.9, 1);
    c.fillStyle = tone(0.5, 0.5, 1);
    c.beginPath();
    c.ellipse(x, y, 2.3, 3.1, 0, 0, 7);
    c.fill();
  }
}
export const PICTURES = { harbour, wind, basalt, observatory, terraces, bridge, market, quarry, platform, cedar };
