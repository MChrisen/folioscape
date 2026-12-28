// Tesla's plate: Terafab in its forest, and a small Cybercab that the shader lets glide along the elevated track.
// Terafab: red = how light the surface is, green = how much haze lies in front, blue = light in bands and edges, alpha = coverage. This way it can stand in any glow without anything showing through it.
// The Cybercab is painted in its own colours in neutral daylight.
// The building is drawn from scratch as a model in three directions after the published renderings: a very wide wing roof with a glowing front edge that falls towards two tips,
// amber bands of windows on each side of a slit, a small canopy in front, two long halls behind the wing and a mirrored plant farthest out.
import { clamp, mix, smooth, rng } from './relief.js';
import { V, on, palette } from '../man.js';
import { robotaxi } from './robotaxi.js';
/* FAB: the field on the plate. m: plate pixels per screen pixel · x: left edge of the field on the screen · e: bottom of the field above the horizon in image heights */
export const W = 2048,
  H = 512,
  FAB = { h: 414, m: 1.4, x: -60, e: 0 },
  CAR = { x: 8, y: 415, w: 264, h: 96, m: 1.2, ox: 132, oy: 88 };
/* the camera: we are standing on a hill. The measurements are in half wingspans: the wing goes from x=-1 to 1, and z is the way into the picture */
const D = 7,
  F = 400 * D,
  EYE_HEIGHT = 0.47,
  MIDDLE = 660,
  VANISH = 1000,
  FOOT = 108 /* FOOT: how high above the bottom of the field the facade stands */,
  proj = (x, z, h = 0) => {
    const q = D + z;
    return [
      (VANISH + (F * (x + (MIDDLE - VANISH) / 400)) / q - FAB.x) * FAB.m,
      FAB.h - (FOOT + EYE_HEIGHT * 400 + (F * (h - EYE_HEIGHT)) / q) * FAB.m,
    ];
  };
const haze = (z) => clamp(0.04 + 0.05 * Math.max(z, 0), 0, 0.72),
  rgb = (t, d, l = 0, a = 1) =>
    `rgba(${Math.round(clamp(t) * 255)},${Math.round(clamp(d) * 255)},${Math.round(clamp(l) * 255)},${a})`;
const path = (c, P, close = true) => {
  c.beginPath();
  P.forEach((p, i) => (i ? c.lineTo(...proj(...p)) : c.moveTo(...proj(...p))));
  if (close) c.closePath();
};
const fill = (c, P, f) => {
    path(c, P);
    c.fillStyle = f;
    c.fill();
  },
  stroke = (c, P, w, f) => {
    path(c, P, false);
    c.strokeStyle = f;
    c.lineWidth = w;
    c.stroke();
  };
const rk = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => f(a + ((b - a) * i) / n));
/* from the top of the plate to the bottom: tone and haze change evenly with distance */
const depth = (c, z0, z1, h, t0, t1) => {
  const g = c.createLinearGradient(0, proj(0, z0, h)[1], 0, proj(0, z1, h)[1]);
  for (let i = 0; i <= 6; i++) {
    const u = i / 6,
      q = D * 0 + 1 / (1 / (D + z0) + (1 / (D + z1) - 1 / (D + z0)) * u) - D;
    g.addColorStop(u, rgb(mix(t0, t1, u), haze(q)));
  }
  return g;
};
/* ---- the wing ---- */
const SL = 0.02,
  YARD = 0.205,
  HALL = 0.6,
  VD = 1.75,
  HMAX = 0.088,
  HALL_HEIGHT = 0.074; /* half width of the slit and the courtyard, the outer side of the hall, the depth of the wing and the heights */
const forZ = (x) => -0.42 * x * x,
  heightAt = (x) => mix(HMAX, 0.01, Math.pow(smooth(0.3, 1.1, x), 1.05) * 1.08);
/* one plant. z0: front edge of the wing, r: 1 into the picture, -1 mirrored · l: length of the halls */
function plant(c, z0, r, l) {
  const Z = (z) => z0 + r * z,
    near = r > 0,
    G = (x, z) => heightAt(x) + (HALL_HEIGHT - HMAX) * smooth(0.2, VD, z) * (1 - smooth(0.62, 1, x)),
    k = near ? 1 : 0.6;
  const yard = () => {
    /* the courtyard between the halls: greenery, a straight road in the middle and bridges across */
    fill(
      c,
      [
        [-YARD, Z(0.9)],
        [YARD, Z(0.9)],
        [YARD, Z(l)],
        [-YARD, Z(l)],
      ],
      depth(c, Z(0.9), Z(l), 0, 0.17, 0.24),
    );
    for (const s of [-1, 1])
      fill(
        c,
        [
          [s * YARD, Z(0.9), 0],
          [s * YARD, Z(0.9), HALL_HEIGHT],
          [s * YARD, Z(l), HALL_HEIGHT],
          [s * YARD, Z(l), 0],
        ],
        depth(c, Z(0.9), Z(l), 0, 0.06, 0.14),
      );
    fill(
      c,
      [
        [-0.014, Z(-0.1)],
        [0.014, Z(-0.1)],
        [0.014, Z(l)],
        [-0.014, Z(l)],
      ],
      depth(c, Z(0), Z(l), 0, 0.1, 0.18),
    );
    for (let z = 1.6; z < l; z += 1.05)
      stroke(
        c,
        [
          [-YARD, Z(z), 0.03],
          [YARD, Z(z), 0.03],
        ],
        1.5 * k,
        rgb(0.52, haze(Z(z)), 0.1),
      );
    for (let z = 0.4; z < l; z += 0.3)
      for (const s of [-0.01, 0.01]) {
        const p = proj(s, Z(z), 0.02),
          w = 11 / (D + Z(z));
        c.fillStyle = rgb(0.8, haze(Z(z)), 0.75);
        c.fillRect(p[0] - w / 2, p[1] - w / 2, w, w);
      }
    /* the small lit doorways along the courtyard */
    for (let z = 1.25; z < l - 0.2; z += 0.26)
      for (const s of [-1, 1]) {
        const p = proj(s * (YARD - 0.014), Z(z), 0.034),
          w = 28 / (D + Z(z));
        c.fillStyle = rgb(0.62, haze(Z(z)), 0.95);
        c.fillRect(p[0] - w * 0.75, p[1] - w * 0.32, w * 1.5, w * 0.64);
      }
  };
  const take = (s) => {
    /* wing roof and hall in one piece, as in the pictures */
    const frontEdge = rk(SL, 1, 40, (x) => [s * x, Z(forZ(x)), heightAt(x)]),
      behind = [
        [s * 0.985, Z(0.02), 0.012],
        ...rk(0, 1, 24, (u) => {
          const x = mix(0.985, HALL, smooth(0, 1, u) * 0.55 + u * 0.45),
            z = mix(0.02, VD, Math.pow(u, 1.12));
          return [s * x, Z(z), mix(heightAt(x), HALL_HEIGHT, smooth(0.55, 1, u))];
        }),
      ],
      R = 0.1,
      Zl = l - 0.0;
    const end = [
        ...rk(0, Math.PI / 2, 8, (v) => [
          s * (HALL - R + R * Math.cos(v)),
          Z(Zl - R * 3 + R * 3 * Math.sin(v)),
          HALL_HEIGHT,
        ]),
        ...rk(Math.PI / 2, Math.PI, 8, (v) => [
          s * (YARD + R + R * Math.cos(v)),
          Z(Zl - R * 3 + R * 3 * Math.sin(v)),
          HALL_HEIGHT,
        ]),
      ],
      inner = [
        ...rk(0, 1, 14, (u) => {
          const v = (u * Math.PI) / 2;
          return [s * (YARD - (YARD - SL) * (1 - Math.cos(v))), Z(1.2 - 0.42 * Math.sin(v)), HALL_HEIGHT];
        }),
      ];
    const O = [...frontEdge, ...behind, ...end, ...inner];
    fill(c, O, depth(c, Z(near ? -0.42 : 0), Z(l), HMAX, near ? 0.44 : 0.6, near ? 0.7 : 0.64));
    c.save();
    path(c, O);
    c.clip();
    /* the roof arches: the outer part of the wing turns out and down and is darker, and the sky lies glossy along the back */
    {
      const a = proj(s * 0.42, Z(0.3), HMAX)[0],
        b = proj(s * 1, Z(0.1), 0)[0],
        g = c.createLinearGradient(a, 0, b, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(20,20,0,.34)');
      c.fillStyle = g;
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.fillRect(0, 0, W, FAB.h);
      const y0 = proj(0, Z(0.0), HMAX)[1],
        y1 = proj(0, Z(1.3), HMAX)[1],
        q = c.createLinearGradient(0, y0, 0, y1);
      q.addColorStop(0, 'rgba(255,30,0,0)');
      q.addColorStop(0.5, 'rgba(255,30,0,.20)');
      q.addColorStop(1, 'rgba(255,30,0,0)');
      c.fillStyle = q;
      c.fillRect(0, 0, W, FAB.h);
      c.restore();
    }
    /* the few, large panels */
    for (const [x0, x1] of [
      [0.21, 0.24],
      [0.4, 0.36],
      [0.6, 0.5],
      [0.8, 0.72],
    ])
      stroke(
        c,
        [
          [s * x0, Z(forZ(x0)), heightAt(x0)],
          [s * x1, Z(1.9), HALL_HEIGHT],
        ],
        0.9 * k,
        rgb(0.2, haze(Z(1)), 0, 0.55),
      );
    /* the roof of the hall: ribs across at the far end, lengthwise grooves and skylights */
    const z2 = l - 0.62;
    fill(
      c,
      [
        [s * 0.43, Z(VD - 0.1), HALL_HEIGHT],
        [s * (HALL - 0.012), Z(VD + 0.05), HALL_HEIGHT],
        [s * (HALL - 0.012), Z(z2), HALL_HEIGHT],
        [s * 0.43, Z(z2), HALL_HEIGHT],
      ],
      depth(c, Z(VD), Z(z2), HALL_HEIGHT, 0.34, 0.5),
    );
    for (let z = VD; z < z2; z += 0.23)
      stroke(
        c,
        [
          [s * 0.43, Z(z), HALL_HEIGHT],
          [s * HALL, Z(z), HALL_HEIGHT],
        ],
        near ? 1.25 : 0.8,
        rgb(0.86, haze(Z(z)), 0.06),
      );
    for (const x of [0.235, 0.27, 0.305])
      stroke(
        c,
        [
          [s * x, Z(VD - 0.3), HALL_HEIGHT],
          [s * x, Z(z2), HALL_HEIGHT],
        ],
        0.8 * k,
        rgb(0.34, haze(Z(3)), 0, 0.5),
      );
    for (const [x, b, q, z3] of [
      [0.405, 0.01, 0.95, z2 - 0.1],
      [0.355, 0.005, 0.6, z2 * 0.62],
    ])
      fill(
        c,
        [
          [s * (x - b), Z(VD - 0.28), HALL_HEIGHT],
          [s * (x + b), Z(VD - 0.28), HALL_HEIGHT],
          [s * (x + b), Z(z3), HALL_HEIGHT],
          [s * (x - b), Z(z3), HALL_HEIGHT],
        ],
        rgb(0.42, haze(Z(4)), q),
      );
    c.restore();
    stroke(c, [...end], 1.1 * k, rgb(1, haze(Z(l)), 0.22));
    stroke(c, behind, 0.9 * k, rgb(0.85, haze(Z(1)) + 0.1, 0.03, 0.6));
    return frontEdge;
  };
  const facade = (s) => {
    /* dark glass set back under the edge of the roof, and five amber bands that get shorter downwards */
    const X = rk(SL, 0.985, 30, (x) => x),
      P = [
        ...X.map((x) => [s * x, Z(forZ(x) + 0.05), heightAt(x)]),
        ...X.slice()
          .reverse()
          .map((x) => [s * x * 0.985, Z(forZ(x) + 0.09), 0]),
      ];
    fill(c, P, rgb(0.05, 0.05));
    for (let i = 0; i < 5; i++) {
      const u = (i + 0.5) / 5,
        y0 = mix(0.01, HMAX - 0.014, (i + 0.1) / 5),
        y1 = mix(0.01, HMAX - 0.014, (i + 0.66) / 5),
        e = mix(0.37, 0.55, u),
        a = [
          [s * (SL + 0.012), Z(0.07), y0],
          [s * e, Z(0.02), y0],
          [s * (e + 0.026), Z(0.0), y1],
          [s * (SL + 0.012), Z(0.07), y1],
        ],
        g = c.createLinearGradient(proj(s * SL, Z(0))[0], 0, proj(s * (e + 0.02), Z(0))[0], 0);
      g.addColorStop(0, rgb(0.16, 0.03, 1));
      g.addColorStop(0.72, rgb(0.15, 0.03, 0.9));
      g.addColorStop(1, rgb(0.1, 0.03, 0.4));
      fill(c, a, g);
    }
    for (const x of [0.12, 0.22, 0.32, 0.42])
      stroke(
        c,
        [
          [s * x, Z(0.04), 0.008],
          [s * x, Z(0.04), HMAX - 0.014],
        ],
        0.8,
        rgb(0.07, 0.05, 0, 0.7),
      );
  };
  if (near) {
    yard();
    const K = [take(-1), take(1)];
    facade(-1);
    facade(1);
    /* the slit with the road in, and the long glowing front edge */
    fill(
      c,
      [
        [-SL, Z(0), HMAX],
        [SL, Z(0), HMAX],
        [SL, Z(0.1), 0],
        [-SL, Z(0.1), 0],
      ],
      rgb(0.05, 0.05, 0.3),
    );
    for (const P of K) {
      stroke(
        c,
        P.map(([x, z, h]) => [x, z, h - 0.0035]),
        3.4,
        rgb(0.92, 0.05, 0.42),
      );
      stroke(c, P, 2.1, rgb(1, 0.03, 1));
    }
  } else {
    yard();
    take(-1);
    take(1);
  }
}
/* the canopy in front: the same wing shape, much smaller */
function canopy(c) {
  const z = -0.66,
    b = 0.205,
    h = (x) => 0.04 * (1 - Math.pow(Math.abs(x / b), 2.6) * 0.88),
    X = rk(-b, b, 36, (x) => x),
    v = (x) => z - 0.1 * (x / b) ** 2;
  fill(c, [...X.map((x) => [x * 0.94, v(x) + 0.03, h(x)]), [b * 0.9, z, 0], [-b * 0.9, z, 0]], rgb(0.05, 0.03));
  for (const s of [-1, 1])
    fill(
      c,
      [
        [s * 0.02, z, 0.008],
        [s * 0.1, z, 0.008],
        [s * 0.12, z, 0.02],
        [s * 0.02, z, 0.022],
      ],
      rgb(0.16, 0.02, 0.75),
    );
  fill(
    c,
    [
      ...X.map((x) => [x, v(x), h(x)]),
      ...X.slice()
        .reverse()
        .map((x) => [x * 0.8, z + 0.3, h(x) * 0.92 + 0.004]),
    ],
    depth(c, z, z + 0.3, 0.04, 0.46, 0.64),
  );
  stroke(
    c,
    X.map((x) => [x, v(x), h(x)]),
    1.9,
    rgb(1, 0.02, 0.95),
  );
}
/* the forest and the forecourt: a wide plain that runs from the distant horizon all the way down to our own land. It is darkest and clearest nearest to us, and there is haze lying in it */
function groundAt(c) {
  const k = document.createElement('canvas');
  k.width = W;
  k.height = FAB.h;
  const g = k.getContext('2d'),
    r = rng(311),
    L = [],
    ZB = 30,
    ZN = -2.95,
    sl = (z) => clamp(0.17 + 0.052 * z, 0.05, 0.86);
  const f = g.createLinearGradient(0, FAB.h, 0, proj(0, ZB)[1]);
  for (let i = 0; i <= 10; i++) {
    const u = i / 10,
      z = 1 / (1 / (D + ZN) + (1 / (D + ZB) - 1 / (D + ZN)) * u) - D;
    f.addColorStop(u, rgb(0.1, sl(z)));
  }
  g.fillStyle = f;
  g.fillRect(0, proj(0, ZB)[1], W, FAB.h);
  /* the plain is divided by dead straight roads into patches of forest and open fields, and far out lies a shiny lake */
  const VX = [-3.9, -2.45, -1.32, 1.32, 2.3, 3.6],
    VZ = [-2.0, 2.6, 7.4, 13.4, 19],
    mark = (x, z) => {
      const a = VX.filter((v) => v < x).length,
        b = VZ.filter((v) => v < z).length,
        q = Math.sin(a * 12.99 + b * 78.23 + 4.1) * 43758.5;
      return Math.abs(x) > 1.32 && z > 2.6 && q - Math.floor(q) < 0.34;
    };
  for (let a = 0; a <= VX.length; a++)
    for (let b = 0; b <= VZ.length; b++) {
      const x0 = a ? VX[a - 1] : -9,
        x1 = VX[a] ?? 9,
        z0 = b ? VZ[b - 1] : ZN,
        z1 = VZ[b] ?? ZB;
      if (mark((x0 + x1) / 2, (z0 + z1) / 2) && !(x0 >= -1.4 && x1 <= 1.4))
        fill(
          g,
          [
            [x0, z0],
            [x1, z0],
            [x1, z1],
            [x0, z1],
          ],
          rgb(0.27, sl((z0 + z1) / 2)),
        );
    }
  fill(
    g,
    rk(0, 6.283, 60, (v) => [
      4.6 + 3.0 * Math.cos(v) + 0.5 * Math.sin(v * 3),
      17 + 3.6 * Math.sin(v) + 0.8 * Math.cos(v * 2),
    ]),
    rgb(0.66, 0.42),
  );
  /* clearings in the near forest */ const light = (x, z) =>
    Math.sin(x * 2.3 + 1.1) * Math.cos(z * 3.1 + 0.4) + 0.5 * Math.sin(x * 5.1 + z * 4.3);
  for (let i = 0; i < 30000; i++) {
    const z = 1 / (1 / 3.95 + (1 / (D + ZB) - 1 / 3.95) * r()) - D,
      q = (D + z) / 400 / 7,
      x = (r() * 1500 - 60 - VANISH) * q + (VANISH - MIDDLE) / 400,
      a = Math.abs(x),
      free = z > -1.45 && z < 13 && a < (z < 2.2 ? mix(1.13, 0.74, smooth(-0.2, 2.2, z)) : 0.74),
      lake = ((x - 4.6) / 3.3) ** 2 + ((z - 17) / 4.2) ** 2 < 1;
    if (
      free ||
      lake ||
      (z < -1.1 && z > -2.2 && a < 0.03) ||
      (z < 2.4 && light(x, z) > 0.95) ||
      (z > 2.6 && VX.some((v) => Math.abs(x - v) < 0.03)) ||
      (z > 0 && VZ.some((v) => Math.abs(z - v) < 0.1)) ||
      mark(x, z)
    )
      continue;
    L.push([x, z, 0.014 + 0.013 * r(), r()]);
  }
  /* spruces in many rows behind one another. Each row is drawn as a whole: dark at the bottom, lighter at the top tip, and the haze lies at the foot of the next one */
  L.sort((a, b) => b[1] - a[1]);
  const RK = 90;
  for (let i = 0; i < L.length; i += RK) {
    const R = L.slice(i, i + RK),
      d = sl(R[0][1]),
      part = (f, u0, u1, b0, b1) => {
        g.fillStyle = f;
        g.beginPath();
        for (const [x, z, b, t] of R) {
          const p = proj(x, z),
            s = (F / (D + z)) * FAB.m,
            h = b * s,
            w = h * (0.24 + 0.1 * t);
          g.moveTo(p[0] + w * b0, p[1] - h * u0);
          g.lineTo(p[0], p[1] - h * u1);
          g.lineTo(p[0] + w * b1, p[1] - h * u0);
        }
        g.fill();
      };
    const l = ((i / RK) * 0.618) % 1;
    part(rgb(0.015 + 0.045 * l, d, 0, 0.92), 0, 1, -1, 1);
    part(rgb(0.12 + 0.09 * l, d + 0.03, 0, 0.5), 0.42, 1.02, -0.6, 0.6);
    if (R[0][1] < 1) part(rgb(0.2 + 0.08 * l, d + 0.05, 0, 0.34), 0.1, 0.98, -0.95, -0.15);
  }
  for (const v of VX)
    stroke(
      g,
      [
        [v, 2.6],
        [v, ZB],
      ],
      0.9,
      rgb(0.36, 0.42, 0.04, 0.4),
    );
  for (const v of VZ)
    if (v > 0)
      stroke(
        g,
        [
          [-9, v],
          [9, v],
        ],
        0.8,
        rgb(0.42, sl(v), 0.03, 0.45),
      );
  /* the rows of lights on the forecourt: they spread out like a fan */
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++)
      stroke(
        g,
        rk(0, 1, 10, (u) => [
          s * (mix(0.2 + 0.125 * i, 0.3 + 0.215 * i, u) - 0.03 * Math.sin(u * 3.14)),
          mix(-0.1 - 0.03 * i, -0.98 + 0.06 * i, u),
        ]),
        1.5,
        rgb(0.6, 0.04, 0.62),
      );
  for (const s of [-1, 1])
    stroke(
      g,
      rk(0, 1, 16, (u) => [s * mix(0.05, 1.1, u), -1.12 + 0.74 * u * u]),
      1.2,
      rgb(0.42, 0.04, 0.1),
    );
  /* the road on the axis carries on a way through the forest towards us and disappears among the trees. Few and faint lamps */
  for (let z = -1.14; z > -2.2; z -= 0.106)
    fill(
      g,
      [
        [-0.013, z],
        [0.013, z],
        [0.013, z - 0.107],
        [-0.013, z - 0.107],
      ],
      rgb(0.27, 0.16, 0, 0.75 * (1 - smooth(-1.5, -2.2, z))),
    );
  for (let z = -1.3; z > -2.15; z -= 0.21)
    for (const s of [-0.022, 0.022]) {
      const p = proj(s, z, 0.012);
      g.fillStyle = rgb(0.4, 0.1, 0.42);
      g.fillRect(p[0] - 0.9, p[1] - 0.9, 1.8, 1.8);
    }
  /* the haze lies in streaks among the trees, and to the right the plain rises into the haze of the glow. At the very bottom is the shore of the lake, which is only seen when the day is in the minus */
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 15; i++) {
    const x = r() * W,
      y = mix(262, FAB.h - 24, r()),
      b = mix(260, 620, r()),
      h = mix(13, 26, r());
    g.save();
    g.translate(x, y);
    g.scale(b, h);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 1),
      a = mix(0.14, 0.32, r());
    q.addColorStop(0, rgb(0.36, 0.66, 0, a));
    q.addColorStop(0.5, rgb(0.36, 0.66, 0, a * 0.45));
    q.addColorStop(1, rgb(0.36, 0.66, 0, 0));
    g.fillStyle = q;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  {
    const q = g.createLinearGradient(0, FAB.h - 22, 0, FAB.h);
    q.addColorStop(0, rgb(0.4, 0.6, 0, 0));
    q.addColorStop(0.8, rgb(0.4, 0.6, 0, 0.42));
    q.addColorStop(0.88, rgb(0.05, 0.1, 0, 0.8));
    q.addColorStop(1, rgb(0.05, 0.1, 0, 0.8));
    g.fillStyle = q;
    g.fillRect(0, FAB.h - 22, W, 22);
  }
  const ton = (x0, y0, x1, y1, S, f = (a) => `rgba(0,0,0,${a})`) => {
    const q = g.createLinearGradient(x0, y0, x1, y1);
    for (const [u, a] of S) q.addColorStop(u, f(a));
    g.fillStyle = q;
    g.fillRect(0, 0, W, FAB.h);
  };
  ton(
    W * 0.36,
    0,
    W * 0.93,
    0,
    [
      [0, 0],
      [0.25, 0.1],
      [0.5, 0.34],
      [0.72, 0.66],
      [0.88, 0.87],
      [1, 0.96],
    ],
    (a) => rgb(0.42, 0.9, 0, a),
  );
  g.globalCompositeOperation = 'destination-in';
  const y = proj(0, ZB)[1];
  ton(0, 0, W, 0, [
    [0, 1],
    [0.72, 1],
    [0.8, 0.84],
    [0.88, 0.5],
    [0.94, 0.2],
    [1, 0],
  ]);
  ton(0, y, 0, y + 124, [
    [0, 0],
    [0.28, 0.35],
    [0.83, 0.9],
    [1, 1],
  ]);
  ton(W * 0.97, y - 60, W * 0.66, y + 70, [
    [0, 0],
    [0.25, 0.1],
    [0.5, 0.38],
    [0.75, 0.78],
    [1, 1],
  ]); /* the horizon dips to the right until it meets the ranges */
  c.drawImage(k, 0, 0);
}
function terafab(c) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  groundAt(c);
  plant(c, 12.6, -1, 5.0);
  plant(c, 0, 1, 6.9);
  canopy(c);
}
/* the Cybercab: drawn large and scaled down nicely, so that the small version still has all its lines */
function car(c) {
  const s = 4,
    k = document.createElement('canvas');
  k.width = CAR.w * s;
  k.height = CAR.h * s;
  const g = k.getContext('2d');
  g.setTransform(CAR.m * s, 0, 0, -CAR.m * s, CAR.ox * s, CAR.oy * s);
  const K = palette(
    { hor: [0.86, 0.85, 0.8], top: [0.42, 0.47, 0.47], land: [0.1, 0.11, 0.11], glow: [1, 0.93, 0.78], wind: 0 },
    0,
  );
  on(g, () => robotaxi({ c: g, K }, { door: 0, light: 0.2, inside: 0.25 }));
  c.imageSmoothingQuality = 'high';
  c.drawImage(k, CAR.x, CAR.y, CAR.w, CAR.h);
}
export function draw(c) {
  c.save();
  c.beginPath();
  c.rect(0, 0, W, FAB.h);
  c.clip();
  terafab(c);
  c.restore();
  car(c);
}
