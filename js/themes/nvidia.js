// NVIDIA: 3D graphics triangles, ray-tracing light bounces, silicon precision and Endeavor & Voyager in Santa Clara.
// Earnings day: Endeavor and Voyager sit beneath faceted crystalline mountain ranges in refined Nordic emerald-jade light;
// the stock layers become a faceted triangular silicon-crystal relief, and on minus days subtle wireframe edges emerge as the world partially de-renders.
// Both earnings day and +5% guest: a floating 3D rotating wireframe crystal prism hovers calmly in mid-air and bounces razor-clean ray-tracing beams onto the landscape ridge.
import { V } from '../man.js';
import { W, H, HQ, draw as plate } from './nvidia-plate.js';
import { step } from './figure.js';
const { clamp, mix, smooth, css, bl } = V;

/* ---- colours: deep obsidian charcoal, cool graphite slate, and calm Nordic emerald / jade / celadon ---- */
const S = (top, mid, hor, glow, g, land, far, mist) => ({ sky: [top, mid, hor], glow, g, land, far, mist });
const COLOURS = {
  day: [
    [-6.5, S('#080b0b', '#181f1e', '#323c3a', '#7a8d89', 0.08, '#040606', '#141a19', '#2f3837')],
    [-4, S('#111618', '#2a3335', '#576362', '#98a9a5', 0.14, '#080b0c', '#222a2c', '#505b5a')],
    [-1.5, S('#1d2629', '#485658', '#869693', '#b8cac2', 0.22, '#0c1112', '#394648', '#7b8b88')],
    [-0.4, S('#213233', '#536b69', '#9fb2a9', '#cee0cf', 0.32, '#0e1716', '#435755', '#93a69e')],
    [0.4, S('#143634', '#3c7d72', '#b7dcc8', '#d9f2d8', 0.88, '#0a1b16', '#2d5c52', '#a9cfb9')],
    [1.2, S('#153c38', '#438a7a', '#c6e6cf', '#e3f7de', 1.12, '#0b1e18', '#32675a', '#b8dcc2')],
    [3.2, S('#16423a', '#4c9680', '#d4eed3', '#ecfce4', 1.55, '#0d221b', '#3a7562', '#c8e5c8')],
    [5, S('#18483c', '#58a487', '#e4f4d6', '#f6fde8', 2.35, '#0f261c', '#44846b', '#d8edd0')],
  ],
  morning: [
    [-6.5, S('#090b0c', '#1a1e20', '#363a3b', '#7d8788', 0.08, '#040606', '#15191a', '#323637')],
    [-4, S('#111618', '#2a3033', '#585f60', '#99a3a1', 0.14, '#080b0c', '#23292b', '#525859')],
    [-1.5, S('#1c2427', '#495456', '#89928f', '#bac4bd', 0.22, '#0c1112', '#3b4547', '#7f8986')],
    [-0.4, S('#213034', '#586a69', '#a5b0a8', '#d2dccd', 0.34, '#0e1616', '#465656', '#98a49c')],
    [0.4, S('#193138', '#577d78', '#d2e4cc', '#f2eed0', 0.96, '#0b1716', '#3d5d58', '#c2d6be')],
    [1.2, S('#1b363c', '#60887e', '#dcebd0', '#f6f2d4', 1.18, '#0c1917', '#43675f', '#cce0c4')],
    [3.2, S('#1d3a3f', '#689284', '#e4efd1', '#f9f5d8', 1.58, '#0e1d19', '#497065', '#d5e4c6')],
    [5, S('#1f3e42', '#709a88', '#e9efd2', '#fbf7dc', 2.3, '#0f201b', '#4e786a', '#dce6c8')],
  ],
  evening: [
    [-6.5, S('#050707', '#111616', '#242a28', '#5c6e68', 0.08, '#030505', '#0e1312', '#222826')],
    [-4, S('#090d0e', '#1a2323', '#384340', '#798e86', 0.16, '#050808', '#161f1e', '#35403d')],
    [-1.5, S('#0f1719', '#273636', '#54645e', '#9ab0a4', 0.28, '#070c0c', '#202e2e', '#4f5e59')],
    [-0.4, S('#111d20', '#2d4443', '#697f72', '#b3ccb8', 0.44, '#080f0e', '#253938', '#62776b')],
    [0.4, S('#0b181d', '#254846', '#78a388', '#c8e4b8', 1.15, '#060e0d', '#1c3634', '#6a917a')],
    [1.2, S('#0c1b20', '#2a514d', '#87b190', '#d4ebb9', 1.42, '#07100f', '#203d3a', '#78a083')],
    [3.2, S('#0e1e22', '#2f5a53', '#98c098', '#dff0bf', 1.88, '#081311', '#24453f', '#88b08a')],
    [5, S('#102124', '#336258', '#a8cfa0', '#e8f5c4', 2.4, '#091512', '#284c45', '#96be92')],
  ],
  night: [
    [-6.5, S('#020404', '#080d0d', '#141c1b', '#445954', 0.06, '#020303', '#080c0c', '#131b1a')],
    [-4, S('#030607', '#0d1415', '#1d2827', '#587069', 0.11, '#020404', '#0c1213', '#1c2625')],
    [-1.5, S('#05090b', '#111d1d', '#263634', '#6e8a80', 0.16, '#030606', '#101b1b', '#253432')],
    [-0.4, S('#060c0e', '#142626', '#314943', '#84a695', 0.24, '#040808', '#132322', '#304741')],
    [0.4, S('#040f11', '#0d2a28', '#2f5c4e', '#8fd6a8', 0.78, '#040b09', '#122a26', '#356052')],
    [1.2, S('#041113', '#0f302d', '#366856', '#9ce0b2', 0.94, '#040d0a', '#15312c', '#3c6c5a')],
    [3.2, S('#051415', '#123834', '#3f7861', '#aee8bc', 1.15, '#050f0c', '#183a33', '#467d66')],
    [5, S('#061818', '#18463e', '#529474', '#c8f5ce', 1.45, '#06120e', '#204b40', '#589678')],
  ],
};

/* ---- shared prism coordinates so 2D 3D-crystal and GLSL ray-tracing beams lock to the exact pixel ---- */
const prismGoal = (nx, T) => {
  const tx = nx < 0.56 ? 0.675 : 0.335;
  const ty = nx < 0.56 ? 0.592 : 0.588;
  return [tx + 0.004 * Math.cos(T * 0.27), ty + 0.005 * Math.sin(T * 0.55)];
};

let prismUV = null;

/* ---- true 3D wireframe + translucent crystal octahedron renderer (y-up canvas space) ---- */
const OCT_V = [
  [0, 1.42, 0], // 0: top apex
  [0, -1.42, 0], // 1: bottom apex
  [1.0, 0, 0], // 2: +x
  [0, 0, 1.0], // 3: +z
  [-1.0, 0, 0], // 4: -x
  [0, 0, -1.0], // 5: -z
];
const OCT_F = [
  [0, 2, 3],
  [0, 3, 4],
  [0, 4, 5],
  [0, 5, 2],
  [1, 3, 2],
  [1, 4, 3],
  [1, 5, 4],
  [1, 2, 5],
];
const OCT_E = [
  [0, 2],
  [0, 3],
  [0, 4],
  [0, 5],
  [1, 2],
  [1, 3],
  [1, 4],
  [1, 5],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 2],
];

function rot3(p, yaw, pitch, roll) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw);
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const cr = Math.cos(roll),
    sr = Math.sin(roll);
  // Rotate Y (yaw)
  let x = p[0] * cy - p[2] * sy;
  let z = p[0] * sy + p[2] * cy;
  let y = p[1];
  // Rotate X (pitch)
  const y1 = y * cp - z * sp;
  const z1 = y * sp + z * cp;
  // Rotate Z (roll)
  return [x * cr - y1 * sr, x * sr + y1 * cr, z1];
}

function drawCrystal(c, K, T, { scale = 28, yaw = 0, pitch = 0.28, roll = 0.12, fillAmt = 1, wireAmt = 1, edgeCount = 12, sunDir = -1, minus = 0 } = {}) {
  const verts = OCT_V.map((v) => {
    const r = rot3(v, yaw, pitch, roll);
    const persp = 4.8 / (4.8 - r[2] * 0.45);
    return [r[0] * scale * persp, r[1] * scale * persp, r[2], r[0], r[1]];
  });

  // Light direction pointing gently toward horizon glow
  const lx = sunDir * 0.62,
    ly = 0.42,
    lz = 0.66;

  // Emerald-jade & pale celadon colours harmonized with scene palette K
  const jade = bl(K.glow, [0.32, 0.76, 0.56], 0.58);
  const wireCol = bl(K.glow, [0.78, 0.98, 0.88], 0.55);
  const deepCol = bl(K.land, [0.08, 0.26, 0.21], 0.5);

  /* 1. Soft inner optical refraction glow */
  if (fillAmt > 0.05) {
    const rg = c.createRadialGradient(0, 0, 0, 0, 0, scale * 1.15);
    rg.addColorStop(0, css(wireCol, 0.34 * fillAmt * (1 - 0.55 * minus)));
    rg.addColorStop(0.5, css(jade, 0.12 * fillAmt * (1 - 0.5 * minus)));
    rg.addColorStop(1, css(jade, 0));
    c.fillStyle = rg;
    c.beginPath();
    c.arc(0, 0, scale * 1.15, 0, Math.PI * 2);
    c.fill();
  }

  /* 2. Inner counter-rotating wireframe octahedron (GPU crystalline core) */
  if (wireAmt > 0.05 && edgeCount >= 12) {
    const inner = OCT_V.map((v) => {
      const r = rot3(v, -yaw * 1.35 + 0.6, -pitch * 0.8, roll * 0.5);
      const persp = 4.8 / (4.8 - r[2] * 0.35);
      return [r[0] * scale * 0.46 * persp, r[1] * scale * 0.46 * persp];
    });
    c.strokeStyle = css(wireCol, 0.36 * wireAmt);
    c.lineWidth = 0.75;
    c.beginPath();
    for (const [a, b] of OCT_E) {
      c.moveTo(inner[a][0], inner[a][1]);
      c.lineTo(inner[b][0], inner[b][1]);
    }
    c.stroke();
  }

  /* 3. Back-to-front sorted translucent crystal faces */
  if (fillAmt > 0.02) {
    const faces = OCT_F.map(([ia, ib, ic]) => {
      const a = verts[ia],
        b = verts[ib],
        d = verts[ic];
      const ux = b[3] - a[3],
        uy = b[4] - a[4],
        uz = b[2] - a[2];
      const vx = d[3] - a[3],
        vy = d[4] - a[4],
        vz = d[2] - a[2];
      let nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const zAvg = (a[2] + b[2] + d[2]) / 3;
      return { a, b, d, nx, ny, nz, zAvg };
    }).sort((p, q) => p.zAvg - q.zAvg);

    for (const f of faces) {
      const front = f.nz > 0;
      const ndl = clamp((front ? 1 : -1) * (f.nx * lx + f.ny * ly + f.nz * lz) * 0.5 + 0.5, 0, 1);
      const spec = Math.pow(ndl, 3.2);
      const col = bl(bl(deepCol, jade, 0.25 + 0.75 * ndl), [0.94, 1, 0.96], spec * 0.52);
      // On minus days crystal becomes more hollow glass so wireframe edges dominate
      const alpha = (front ? 0.26 + 0.24 * ndl : 0.1 + 0.08 * ndl) * fillAmt * mix(1, 0.34, minus);
      c.fillStyle = css(col, alpha);
      c.beginPath();
      c.moveTo(f.a[0], f.a[1]);
      c.lineTo(f.b[0], f.b[1]);
      c.lineTo(f.d[0], f.d[1]);
      c.closePath();
      c.fill();
    }
  }

  /* 4. Crisp outer wireframe edges (supports progressive edge-by-edge assembly via edgeCount) */
  if (wireAmt > 0.02) {
    c.lineCap = 'round';
    const whole = Math.floor(edgeCount);
    const frac = edgeCount - whole;
    for (let i = 0; i < Math.min(OCT_E.length, whole + (frac > 0.01 ? 1 : 0)); i++) {
      const [ia, ib] = OCT_E[i];
      const a = verts[ia],
        b = verts[ib];
      const tEnd = i < whole ? 1 : frac;
      const zMid = (a[2] + b[2]) * 0.5;
      const frontFactor = smooth(-0.9, 0.85, zMid);
      c.strokeStyle = css(wireCol, (0.34 + 0.56 * frontFactor) * wireAmt);
      c.lineWidth = (0.7 + 0.55 * frontFactor) * (scale > 20 ? 1 : 0.85);
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(mix(a[0], b[0], tEnd), mix(a[1], b[1], tEnd));
      c.stroke();
    }

    /* 5. Delicate luminous vertex nodes */
    const showNodes = smooth(0.4, 1, edgeCount / OCT_E.length);
    if (showNodes > 0.02) {
      for (let i = 0; i < verts.length; i++) {
        const v = verts[i];
        const frontFactor = smooth(-0.9, 0.9, v[2]);
        const r = (i < 2 ? 1.85 : 1.45) * (scale / 28);
        c.fillStyle = css(wireCol, (0.45 + 0.5 * frontFactor) * wireAmt * showNodes);
        c.beginPath();
        c.arc(v[0], v[1], Math.max(0.6, r), 0, Math.PI * 2);
        c.fill();
      }
    }
  }
}

/* ---- hovering micro-triangles drifting upward on big plus days ---- */
const MOTES = [
  { ox: -108, phase: 0.07, speed: 0.032, sz: 5.5, drift: 12, spin: 0.65 },
  { ox: -54, phase: 0.41, speed: 0.027, sz: 4.2, drift: 15, spin: -0.52 },
  { ox: -16, phase: 0.78, speed: 0.036, sz: 6.2, drift: 10, spin: 0.48 },
  { ox: 26, phase: 0.22, speed: 0.029, sz: 4.8, drift: 14, spin: -0.71 },
  { ox: 72, phase: 0.58, speed: 0.034, sz: 5.2, drift: 11, spin: 0.58 },
  { ox: 116, phase: 0.89, speed: 0.025, sz: 3.9, drift: 16, spin: -0.44 },
  { ox: -82, phase: 0.64, speed: 0.031, sz: 4.5, drift: 13, spin: 0.61 },
];

function drawMotes(c, K, T) {
  const col = bl(K.glow, [0.68, 0.96, 0.82], 0.5);
  for (const m of MOTES) {
    const u = (T * m.speed + m.phase) % 1;
    const al = smooth(0, 0.18, u) * (1 - smooth(0.72, 1, u));
    if (al < 0.02) continue;
    const x = m.ox + Math.sin(T * 0.45 + m.phase * 14) * m.drift;
    const y = -72 + u * 165;
    const ang = T * m.spin + m.phase * 6.28;
    const sz = m.sz * (0.85 + 0.25 * Math.sin(T * 0.9 + m.phase * 10));
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.beginPath();
    c.moveTo(0, sz);
    c.lineTo(-sz * 0.866, -sz * 0.5);
    c.lineTo(sz * 0.866, -sz * 0.5);
    c.closePath();
    c.fillStyle = css(col, 0.16 * al);
    c.fill();
    c.strokeStyle = css(col, 0.62 * al);
    c.lineWidth = 0.85;
    c.stroke();
    c.restore();
  }
}

/* ---- man poses for NVIDIA antics ---- */
const STAND = {
  basis: 'stand',
  elbowL: [-10.9, 52.6],
  handL: [-8.8, 42.6],
  elbowR: [10.9, 52.6],
  handR: [8.8, 42.6],
  footL: [-5.2, 1.6],
  footR: [5.8, 1.6],
};

export default {
  id: 'nvidia',
  ticker: 'NVDA',
  name: 'NVIDIA',
  plate: { w: W, h: H, draw: plate },
  vegetation: 0,
  colours: (t, d) => step(COLOURS[t], d),
  adapt(u, { a, g, T, dt, d, t, E, ground }) {
    u.nvidiaN = E('nvidiaN', t === 'night' ? 1 : t === 'evening' ? 0.65 : 0, dt)[0];

    const nx = u.uSun?.[0] ?? 0.48;
    const [gx, gy] = prismGoal(nx, T);
    const p = E('nvidiaP', [gx, gy], dt, 1.3);
    prismUV = [p[0], p[1]];

    // Compute 3 exact specular bounce targets along the real foreground landscape ridge
    const dir = p[0] >= nx ? 1 : -1;
    const bx0 = clamp(p[0] + dir * 0.085 + 0.012 * Math.sin(T * 0.28), 0.08, 0.92);
    const bx1 = clamp(p[0] + dir * 0.175 + 0.016 * Math.sin(T * 0.28 + 1.15), 0.08, 0.92);
    const bx2 = clamp(p[0] - dir * 0.068 + 0.01 * Math.cos(T * 0.24), 0.08, 0.92);
    const gyAt = (x) => (typeof ground === 'function' ? ground(x) : 0.03);

    u.nvidiaPrism = [p[0], p[1], (T * 0.16) % 1, clamp(0.42 + 0.58 * smooth(-2.5, 2.5, d), 0.28, 1)];
    u.nvidiaHit0 = [bx0, gyAt(bx0), bx1, gyAt(bx1)];
    u.nvidiaHit1 = [bx2, gyAt(bx2), Math.max(a, g), g > a ? 1 : 0];
  },
  draw(k) {
    const v = Math.max(k.a, k.g);
    if (v <= 0.004) return;

    const nx = k.x / 1920;
    const [pxUV, pyUV] = prismUV || prismGoal(nx, k.T);
    const px = pxUV * 1920;
    const py = (1 - pyUV) * 1080;
    const sunDir = k.x > px ? 1 : -1;
    const minus = smooth(-0.4, -3.8, k.d);

    /* Floating 3D rotating wireframe crystal / octahedron prism (visible on BOTH earnings day and +5% guest) */
    k.thing('nvda-prism', {
      w: 112,
      h: 124,
      ox: 56,
      oy: 62,
      x: px,
      y: py,
      alpha: v * (1 - 0.25 * minus),
      edge: 0.35,
      behind: true,
      draw: ({ c, K, T }) =>
        drawCrystal(c, K, T, {
          scale: 28,
          yaw: T * 0.28,
          pitch: 0.26 + 0.08 * Math.sin(T * 0.19),
          roll: 0.1 * Math.cos(T * 0.15),
          fillAmt: 1,
          wireAmt: 1,
          edgeCount: 12,
          sunDir,
          minus,
        }),
    });

    /* Subtle hovering micro-triangles drifting upward on big plus earnings days */
    if (k.a > 0.004 && k.d > 2.5) {
      const mAlpha = k.a * smooth(2.5, 3.6, k.d);
      k.thing('nvda-motes', {
        w: 290,
        h: 220,
        ox: 145,
        oy: 120,
        x: px,
        y: py + 58,
        alpha: mAlpha,
        edge: 0,
        behind: true,
        draw: ({ c, K, T }) => drawMotes(c, K, T),
      });
    }
  },
  sequences: [
    /* 1. Ray-trace study: he lifts a handheld glass prism toward the glow and splits light into 3 dancing rays on the ground */
    {
      id: 'nvidiaPrism',
      name: 'Ray-trace study',
      time: 22,
      can: (s) => Math.abs(s.d) < 4.5,
      step(t, A, s) {
        const sd = s.x > 1180 ? -1 : 1;
        A.dir = sd;
        A.k = 4.2;

        const lift = smooth(0.4, 2.8, t) * (1 - smooth(18.2, 21.2, t));
        const tilt = Math.sin(Math.max(0, t - 2.4) * 0.58) * 0.42 * smooth(2.4, 4.2, t) * (1 - smooth(17.6, 19.6, t));
        const raysOn = smooth(2.4, 4.2, t) * (1 - smooth(17.6, 19.4, t));

        A.pose = {
          ...STAND,
          neck: [mix(0, 1.4, lift), 66.2],
          head: [mix(0, 2.8, lift), 75.6 + lift * 0.6],
          elbowL: [mix(-10.9, 6.2, lift), mix(52.6, 61.5, lift)],
          handL: [mix(-8.8, 12.2, lift), mix(42.6, 68.8 - tilt * 2.4, lift)],
          elbowR: [mix(10.9, 9.6, lift), mix(52.6, 62.8, lift)],
          handR: [mix(8.8, 16.4, lift), mix(42.6, 70.6 + tilt * 2.4, lift)],
          footL: [-5.4, 1.6],
          footR: [6.0, 1.6],
          v: 0.72 * lift,
        };

        if (lift > 0.02) {
          A.after = ({ c, K, q, T }) => {
            const px = (q.handL[0] + q.handR[0]) * 0.5 + 1.5;
            const py = (q.handL[1] + q.handR[1]) * 0.5 + 3.2;
            const emerald = bl(K.glow, [0.48, 0.96, 0.74], 0.55);
            const ivory = bl(K.glow, [0.95, 1, 0.96], 0.65);

            // Incoming thin ray from the horizon glow & 3 refracted rays fanning downward toward the ground
            if (raysOn > 0.01) {
              c.save();
              c.lineCap = 'round';
              // Incident beam from upper forward sky
              const ig = c.createLinearGradient(px + 95, py + 48, px, py);
              ig.addColorStop(0, css(ivory, 0));
              ig.addColorStop(0.6, css(ivory, 0.28 * raysOn));
              ig.addColorStop(1, css(ivory, 0.72 * raysOn));
              c.strokeStyle = ig;
              c.lineWidth = 1.35;
              c.beginPath();
              c.moveTo(px + 95, py + 48);
              c.lineTo(px, py);
              c.stroke();

              // 3 delicate split rays fanning to the ground before him
              const spread = [
                { dx: 36 + tilt * 24, col: ivory, w: 1.25, al: 0.66 },
                { dx: 54 + tilt * 32, col: emerald, w: 1.15, al: 0.58 },
                { dx: 72 + tilt * 40, col: bl(emerald, [0.55, 0.92, 0.94], 0.4), w: 1.0, al: 0.48 },
              ];
              for (const r of spread) {
                const gx = px + r.dx;
                const gy = 2;
                const shimmer = 0.85 + 0.15 * Math.sin(T * 3.4 + r.dx * 0.12);
                const rg = c.createLinearGradient(px, py, gx, gy);
                rg.addColorStop(0, css(r.col, r.al * raysOn * shimmer));
                rg.addColorStop(0.85, css(r.col, r.al * 0.48 * raysOn * shimmer));
                rg.addColorStop(1, css(r.col, 0));
                c.strokeStyle = rg;
                c.lineWidth = r.w;
                c.beginPath();
                c.moveTo(px, py);
                c.lineTo(gx, gy);
                c.stroke();
              }
              c.restore();
            }

            // Small translucent handheld triangular glass prism
            c.save();
            c.translate(px, py);
            c.rotate(tilt * 0.55);
            c.beginPath();
            c.moveTo(0, 6.2);
            c.lineTo(-5.4, -3.4);
            c.lineTo(5.4, -3.4);
            c.closePath();
            c.fillStyle = css(emerald, 0.28 * lift);
            c.fill();
            c.strokeStyle = css(ivory, 0.88 * lift);
            c.lineWidth = 1.05;
            c.stroke();
            c.restore();
          };
        }

        // Ground caustic sparkles dancing on the land where his 3 refracted rays strike
        if (raysOn > 0.02) {
          const cx = s.x + sd * (68 + tilt * 32);
          A.thing('nvda-study', {
            w: 110,
            h: 40,
            ox: 55,
            oy: 24,
            x: clamp(cx, 60, 1860),
            y: s.groundY(clamp(cx, 60, 1860)),
            alpha: raysOn,
            edge: 0,
            draw: ({ c, K, T }) => {
              const cols = [
                bl(K.glow, [0.94, 1, 0.96], 0.65),
                bl(K.glow, [0.46, 0.96, 0.72], 0.6),
                bl(K.glow, [0.56, 0.94, 0.9], 0.55),
              ];
              [-18, 0, 18].forEach((ox, i) => {
                const pulse = 0.75 + 0.25 * Math.sin(T * 4.2 + i * 2.1);
                const g = c.createRadialGradient(ox, 1, 0, ox, 1, 13);
                g.addColorStop(0, css(cols[i], 0.7 * pulse));
                g.addColorStop(0.45, css(cols[i], 0.24 * pulse));
                g.addColorStop(1, css(cols[i], 0));
                c.fillStyle = g;
                c.save();
                c.translate(ox, 1);
                c.scale(1.3, 0.42);
                c.beginPath();
                c.arc(0, 0, 13, 0, Math.PI * 2);
                c.fill();
                c.restore();
              });
            },
          });
        }
      },
    },
    /* 2. Building a wireframe: a 3D crystal assembles edge-by-edge before him, fills with emerald facets, lifts and dissolves */
    {
      id: 'nvidiaMesh',
      name: 'Building a wireframe',
      time: 24,
      can: (s) => s.d > -4.2 && s.d < 4.5,
      step(t, A, s) {
        const sd = s.x > 1180 ? -1 : 1;
        A.dir = sd;
        A.k = 4.0;

        const conj = smooth(0.6, 2.6, t) * (1 - smooth(20.6, 23.4, t));
        const edgeProg = clamp((t - 2.2) / 7.2, 0, 1);
        const fillProg = smooth(9.6, 14.2, t);
        const liftProg = smooth(14.8, 21.6, t);
        const fadeOut = 1 - smooth(19.0, 21.8, t);
        const gesture = Math.sin(t * 2.1) * 2.2 * smooth(2.2, 3.6, t) * (1 - smooth(14.5, 16.0, t));

        // Calm crafting posture -> gentle upward release gaze
        A.pose = {
          ...STAND,
          neck: [mix(0, 1.8 - liftProg * 1.4, conj), 66.0],
          head: [mix(0, 3.2 - liftProg * 1.8, conj), 75.2 + liftProg * 1.2],
          elbowL: [mix(-10.9, 4.5, conj), mix(52.6, 54.0 + liftProg * 8.0, conj)],
          handL: [mix(-8.8, 12.6, conj), mix(42.6, 55.2 - gesture * 0.4 + liftProg * 16.0, conj)],
          elbowR: [mix(10.9, 8.8, conj), mix(52.6, 56.5 + liftProg * 11.0, conj)],
          handR: [mix(8.8, 16.5 + gesture * 0.6, conj), mix(42.6, 59.5 + gesture + liftProg * 19.5, conj)],
          footL: [-5.6, 1.6],
          footR: [6.4, 1.6],
          v: 0.78 * conj,
        };

        const meshAlpha = smooth(1.6, 2.6, t) * fadeOut;
        if (meshAlpha > 0.01) {
          const mx = clamp(s.x + sd * 46, 70, 1850);
          const baseY = s.groundY(mx) - 52;
          const my = baseY - liftProg * 64 - Math.sin(t * 1.4) * 2.4;
          const sc = (15.5 + 2.5 * fillProg) * (1 - 0.22 * liftProg);

          A.thing('nvda-mesh', {
            w: 96,
            h: 110,
            ox: 48,
            oy: 55,
            x: mx,
            y: my,
            alpha: meshAlpha,
            edge: 0.25,
            draw: ({ c, K, T }) => {
              drawCrystal(c, K, T, {
                scale: sc,
                yaw: t * 0.72,
                pitch: 0.34 + 0.12 * Math.sin(t * 0.6),
                roll: 0.1 * Math.cos(t * 0.5),
                fillAmt: fillProg,
                wireAmt: 1,
                edgeCount: 12 * edgeProg,
                sunDir: -sd,
                minus: 0,
              });
              // Dissolving light motes as the crystal ascends and fades into light
              const diss = smooth(17.2, 21.6, t);
              if (diss > 0.02) {
                const col = bl(K.glow, [0.78, 0.98, 0.88], 0.55);
                for (let i = 0; i < 6; i++) {
                  const ang = i * 1.047 + t * 0.4;
                  const dist = (6 + 24 * diss) * (0.7 + 0.3 * (i % 2));
                  c.fillStyle = css(col, (1 - diss * 0.7) * 0.75);
                  c.beginPath();
                  c.arc(Math.cos(ang) * dist, Math.sin(ang) * dist + diss * 10, Math.max(0.5, 1.8 * (1 - diss * 0.6)), 0, Math.PI * 2);
                  c.fill();
                }
              }
            },
          });
        }
      },
    },
  ],
  glsl: {
    front: `uniform float nvidiaN;vec4 nvidiaG=vec4(0.);
vec4 nvidiaQ(vec2 p,float l){return textureLod(uPlate,vec2(p.x,${H}.-p.y)/vec2(${W}.,${H}.),l);}
/* Endeavor & Voyager beneath faceted crystalline mountains. Plate: r facet lightness, g depth/haze (<.32 HQ, >=.38 mountains), b skylights (HQ) or wireframe edges (mountains), a coverage */
vec4 nvidiaFront(vec4 F,vec2 uv,float a,float g){nvidiaG=vec4(0.);if(a<.004)return F;
 vec2 p=vec2(uv.x*1920.-(${HQ.x}.),${HQ.h}.-(uv.y-uH)*1080.*${HQ.ym});
 if(p.y<1.||p.x<1.||p.x>${W - 1}.)return F;p.y=min(p.y,${H - 1}.);
 vec4 t=nvidiaQ(p,.25);if(t.a<.004)return F;
 vec3 k=t.rgb/t.a;
 float X=(uv.x-uSun.x)*1.778,n=exp(-X*X*2.1),gl=1.-exp(-n*uGlow*1.45);
 vec3 air=mix(uHor,uGlowC,gl*.58);
 float sunSide=clamp((uSun.x-uv.x)*3.6,-1.,1.),facetDir=(k.r-.5)*2.;
 float lit=clamp(k.r+.18*facetDir*sunSide*n,0.,1.),spec=pow(smoothstep(.58,.98,lit),2.2)*(.16+.64*n)*(1.-.6*uDown);
 vec3 sh=mix(uFar,uLand,.66),hi=mix(mix(uHor,vec3(.92,.99,.95),.22*(1.-.82*nvidiaN)),uGlowC,.24+.48*n);
 vec3 s=mix(sh,hi*mix(1.,.64,nvidiaN),lit);
 s+=mix(uGlowC,vec3(.84,1.,.92),.35)*spec*mix(.38,.18,k.g)*(1.-.45*s);
 float isMtn=smoothstep(.30,.40,k.g);
 s=mix(s,mix(uFar,air,mix(.42,.96,smoothstep(.24,.56,k.r))),clamp(k.g*(.84+.32*uDown)+.08*gl*n,0.,.90));
 /* Endeavor & Voyager triangular skylights and interior architectural glow */
 float archGlow=k.b*(1.-isMtn);
 vec3 skyLight=mix(vec3(.48,.92,.70),vec3(.84,.99,.88),smoothstep(.52,.94,k.r));
 s+=skyLight*archGlow*mix(.26,.96,nvidiaN)*(1.-.32*uDown)*(1.-.48*s);
 if(nvidiaN>.02&&p.y>300.&&p.y<505.){vec4 blr=nvidiaQ(p,3.5);float bLum=blr.b*(1.-smoothstep(.30,.42,blr.g/max(blr.a,.004)));s+=vec3(.40,.88,.66)*bLum*.32*nvidiaN*(1.-.45*uDown)*(1.-s);}
 /* Crystalline mountains: subtle specular edge sheen on plus days, cool wireframe geometry emerging on minus days */
 float edge=k.b*isMtn;
 s+=mix(uGlowC,vec3(.82,.98,.90),.4)*edge*(.04+.16*n)*(1.-.55*k.g)*(1.-uDown);
 if(uDown>.15){float wf=smoothstep(.15,.78,uDown);vec3 wireC=mix(vec3(.46,.72,.70),vec3(.66,.92,.84),smoothstep(.2,.8,k.r));
  s=mix(s,mix(uLand,uFar,.36)*(.55+.55*k.r),wf*isMtn*.36);
  s+=wireC*edge*wf*(.32+.28*(1.-k.g))*(1.-.35*s);}
 nvidiaG=vec4(s,t.a*a);return nvidiaG;}
`,
    water: `vec3 nvidiaWater(vec3 c,vec2 uv,float a,float g){if(a<.004)return c;float d=uH-uv.y;vec3 refC=mix(nvidiaG.rgb,nvidiaG.rgb*vec3(.84,1.06,.94),.35);return mix(c,refC*(.88-.28*d),nvidiaG.a*.82*smoothstep(.30,.015,d));}
`,
    land: `/* Faceted triangular crystal / silicon-wafer relief across foreground stock layers */
vec3 nvidiaLand(vec3 L,vec2 uv,float dp,float a,float g){if(a<.004||dp>.38)return L;
 float safe=smoothstep(.13,.26,uv.y)*smoothstep(.38,.18,dp);if(safe<.004)return L;
 vec2 q=vec2(uv.x*1.778,uv.y+dp*.12)*26.;
 vec2 sq=vec2(q.x+q.y*.57735,q.y*1.1547),ci=floor(sq),cf=fract(sq);
 float side=step(1.,cf.x+cf.y);vec2 tid=ci*2.+vec2(side,0.);
 float b0=mix(cf.x,1.-cf.x,side),b1=mix(cf.y,1.-cf.y,side),b2=mix(1.-cf.x-cf.y,cf.x+cf.y-1.,side);
 float wire=smoothstep(.072,.012,min(min(b0,b1),b2));
 float fAng=(h(tid)-.5)*2.,fTilt=h(tid+17.3);
 float X=(uv.x-uSun.x)*1.778,n=exp(-X*X*2.0);
 float shade=fAng*clamp(-X*3.5,-1.,1.)*(.35+.65*n)+(fTilt-.5)*.55;
 vec3 o=L*(1.+.16*shade*safe);
 /* Subtle chamfered silicon-wafer stock seams */
 float hj=max(uv.y+dp-(uH-.236),.02),s=1.-dp/hj;vec4 k0=P(uv.x,4),k1=k0.w<.985?P(uv.x,5):vec4(2.);float bevel=0.;
 for(int i=0;i<7;i++){float b=i<4?k0[i]:k1[i-4];if(b>.985)break;float w=smoothstep(.985,.93,b)*smoothstep(.0,.04,b);if(w<=0.)continue;float d=(s-b)*hj*1080.;bevel=max(bevel,w*smoothstep(-1.6,2.8,d)*exp(-max(d,0.)*.14));}
 vec3 glintC=mix(uGlowC,vec3(.66,.96,.82),.45);
 o+=glintC*(wire*(.022+.082*n*smoothstep(.35,.95,fTilt))+bevel*(.04+.10*n))*safe*(1.-.58*uDown);
 if(uDown>.15){float wf=smoothstep(.15,.76,uDown);o+=vec3(.50,.82,.76)*wire*wf*.20*safe;}
 return mix(L,o,a);}
`,
    air: `uniform vec4 nvidiaPrism,nvidiaHit0,nvidiaHit1;
float nvidiaSeg(vec2 p,vec2 a,vec2 b,out float t){vec2 pa=p-a,ba=b-a;t=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.);return length(pa-ba*t);}
/* Ray-tracing light bounces: horizon glow -> floating 3D crystal prism -> 3 specular bounce caustics along the landscape ridge (active on both earnings day and +5% guest) */
vec3 nvidiaAir(vec3 c,vec2 uv,float yc,float a,float g){float str=max(a,g);if(str<.004)return c;
 float topSafe=smoothstep(.76,.65,uv.y),above=smoothstep(-.003,.003,uv.y-yc);
 vec2 asp=vec2(1.778,1.),p=uv*asp,pr=nvidiaPrism.xy*asp;
 vec2 src=vec2(uSun.x,max(uH+uMan.y+.016,uH+.012))*asp;
 vec2 b0=vec2(nvidiaHit0.x,uH+nvidiaHit0.y-uDrop)*asp;
 vec2 b1=vec2(nvidiaHit0.z,uH+nvidiaHit0.w-uDrop)*asp;
 vec2 b2=vec2(nvidiaHit1.x,uH+nvidiaHit1.y-uDrop)*asp;
 float power=str*nvidiaPrism.w*mix(.72,1.,smoothstep(0.,.5,max(uGlow,g)));
 vec3 rayC=mix(uGlowC,vec3(.82,1.,.90),.46),emC=mix(uGlowC,vec3(.48,.96,.74),.62),aqC=mix(uGlowC,vec3(.58,.94,.92),.56);
 vec3 add=vec3(0.);float t;
 /* 1. Incident beam from horizon glow up to the prism */
 {float d=nvidiaSeg(p,src,pr,t);float env=smoothstep(.04,.22,t)*smoothstep(1.,.90,t);
  float pulse=.76+.24*exp(-pow((fract(t-uT*.18)-.5)*5.5,2.));
  add+=rayC*(exp(-d*980.)*.48+exp(-d*190.)*.10)*env*pulse*above*topSafe;}
 /* 2. Three clean specular bounced rays onto the landscape ridge */
 {float d=nvidiaSeg(p,pr,b0,t);float env=smoothstep(.06,.16,t)*smoothstep(1.,.95,t);
  float pulse=.78+.22*exp(-pow((fract(t-uT*.24)-.5)*5.,2.));
  add+=rayC*(exp(-d*1040.)*.56+exp(-d*210.)*.11)*env*pulse*above*topSafe;}
 {float d=nvidiaSeg(p,pr,b1,t);float env=smoothstep(.06,.16,t)*smoothstep(1.,.95,t);
  float pulse=.78+.22*exp(-pow((fract(t-uT*.24+.33)-.5)*5.,2.));
  add+=emC*(exp(-d*1120.)*.44+exp(-d*220.)*.09)*env*pulse*above*topSafe;}
 {float d=nvidiaSeg(p,pr,b2,t);float env=smoothstep(.06,.16,t)*smoothstep(1.,.95,t);
  float pulse=.78+.22*exp(-pow((fract(t-uT*.24+.67)-.5)*5.,2.));
  add+=aqC*(exp(-d*1180.)*.34+exp(-d*240.)*.07)*env*pulse*above*topSafe;}
 /* 3. Calm caustic sparkles where each bounced ray strikes the landscape ridge */
 float rMask=smoothstep(.018,.0,abs(uv.y-yc));
 vec2 h0=vec2(nvidiaHit0.x,yc)*asp,h1=vec2(nvidiaHit0.z,yc)*asp,h2=vec2(nvidiaHit1.x,yc)*asp;
 float sp0=exp(-length(p-h0)*115.)*(.85+.15*sin(uT*2.4))+exp(-abs(p.x-h0.x)*220.)*exp(-abs(p.y-h0.y)*560.)*.55;
 float sp1=exp(-length(p-h1)*130.)*(.85+.15*sin(uT*2.4+2.1))+exp(-abs(p.x-h1.x)*260.)*exp(-abs(p.y-h1.y)*620.)*.45;
 float sp2=exp(-length(p-h2)*145.)*(.85+.15*sin(uT*2.4+4.2));
 add+=(rayC*sp0*.42+emC*sp1*.32+aqC*sp2*.24)*rMask;
 /* 4. Whisper-soft optical prism halo anchoring the 2D crystal into the shader sky */
 float pd=length(p-pr);
 add+=mix(rayC,emC,.4)*exp(-pd*30.)*.11*topSafe;
 return c+add*power*(1.-.45*uDown)*(1.-.38*c);}
`,
  },
};
