// Apple's plate: Apple Park ("The Ring") and the Steve Jobs Theater nestled in the Cupertino orchard valley.
// Channel encoding (matching tesla-plate.js):
//   r = surface lightness (0 = deep shadow, 1 = sunlit anodized aluminum / white louver canopy / sunlit hill crown)
//   g = atmospheric haze (0 = crisp foreground, 1 = dissolved into valley horizon haze)
//   b = warm architectural interior light / soft soffit glow (lights up softly in evening and night)
//   a = coverage (0 = transparent sky/ridges behind, 1 = opaque plain and architecture)
import { clamp, mix, smooth, rng } from './relief.js';

/* PARK: the field on the plate. m: plate pixels per screen pixel · x: left edge on screen · e: bottom above horizon */
export const W = 2048,
  H = 512,
  PARK = { h: 420, m: 1.22, x: -40, e: 0 };

/* camera perched gently on a Cupertino hillside looking across the orchard plain toward the Ring (left-center) and Steve Jobs Theater (right knoll) */
const D = 7.4,
  F = 390 * D,
  EYE_HEIGHT = 0.44,
  MIDDLE = 600,
  VANISH = 920,
  FOOT = 82,
  proj = (x, z, h = 0) => {
    const q = D + z;
    return [
      (VANISH + (F * (x + (MIDDLE - VANISH) / 390)) / q - PARK.x) * PARK.m,
      PARK.h - (FOOT + EYE_HEIGHT * 390 + (F * (h - EYE_HEIGHT)) / q) * PARK.m,
    ];
  };

const haze = (z) => clamp(0.04 + 0.046 * Math.max(z, 0), 0, 0.74),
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

/* ---- California orchard tree helper: rounded live-oak and apricot crowns (not pointed conifers) ---- */
function drawOrchardTrees(g, list, sl) {
  list.sort((a, b) => b[1] - a[1]);
  const BATCH = 70;
  for (let i = 0; i < list.length; i += BATCH) {
    const R = list.slice(i, i + BATCH),
      d = sl(R[0][1]),
      toneVar = ((i / BATCH) * 0.618) % 1;
    // dark grounded canopy shadow
    g.fillStyle = rgb(0.07 + 0.03 * toneVar, d, 0, 0.8);
    g.beginPath();
    for (const [x, z, size, seed, yOff] of R) {
      const p = proj(x, z, yOff || 0),
        s = (F / (D + z)) * PARK.m,
        rad = size * s;
      if (rad < 0.7) continue;
      g.moveTo(p[0] + rad * 1.15, p[1] - rad * 0.52);
      g.ellipse(p[0], p[1] - rad * 0.52, rad * 1.15, rad * 0.66, 0, 0, Math.PI * 2);
    }
    g.fill();
    // mid organic olive-green dome
    g.fillStyle = rgb(0.14 + 0.03 * toneVar, d + 0.03, 0, 0.5);
    g.beginPath();
    for (const [x, z, size, seed, yOff] of R) {
      const p = proj(x, z, yOff || 0),
        s = (F / (D + z)) * PARK.m,
        rad = size * s;
      if (rad < 0.8) continue;
      const ox = (seed - 0.5) * rad * 0.45;
      g.moveTo(p[0] + ox + rad * 0.88, p[1] - rad * 0.76);
      g.ellipse(p[0] + ox, p[1] - rad * 0.76, rad * 0.88, rad * 0.52, 0, 0, Math.PI * 2);
    }
    g.fill();
    // sunlit top crown rim
    if (R[0][1] < 8) {
      g.fillStyle = rgb(0.22 + 0.03 * toneVar, d + 0.04, 0, 0.26);
      g.beginPath();
      for (const [x, z, size, seed, yOff] of R) {
        const p = proj(x, z, yOff || 0),
          s = (F / (D + z)) * PARK.m,
          rad = size * s;
        if (rad < 1.1) continue;
        const ox = (seed - 0.5) * rad * 0.55 - rad * 0.14;
        g.moveTo(p[0] + ox + rad * 0.56, p[1] - rad * 0.94);
        g.ellipse(p[0] + ox, p[1] - rad * 0.94, rad * 0.56, rad * 0.3, 0, 0, Math.PI * 2);
      }
      g.fill();
    }
  }
}

/* ---- Apple Park ("The Ring"): Foster + Partners sleek circular glass ring with projecting white louver canopies ---- */
const RING_CX = 0.0,
  RING_CZ = 2.55,
  RING_RO = 1.06,
  RING_RI = 0.72,
  RING_H = 0.088;

function drawApplePark(c) {
  const N = 72;
  const pt = (r, ang, h = 0) => [RING_CX + r * Math.cos(ang), RING_CZ + r * Math.sin(ang), h];

  /* 1. Back half of the Ring (ang: 0 -> PI, farther from viewer) */
  // Back outer glass wall (mostly hidden by roof, subtle rim at sides)
  const backRoofOuter = rk(0, Math.PI, N, (a) => pt(RING_RO, a, RING_H));
  const backRoofInner = rk(Math.PI, 0, N, (a) => pt(RING_RI, a, RING_H));
  const zBackMid = RING_CZ + RING_RO * 0.5;
  const hBack = haze(zBackMid);

  // Inner courtyard grass meadow & meandering footpath visible inside the ring
  const yardPts = rk(0, Math.PI * 2, 64, (a) => pt(RING_RI * 0.99, a, 0.002));
  fill(c, yardPts, rgb(0.19, haze(RING_CZ), 0));

  // Inner courtyard back facade (faces viewer across the central orchard!)
  const innerArc = rk(0.08 * Math.PI, 0.92 * Math.PI, 48, (a) => a);
  fill(
    c,
    [
      ...innerArc.map((a) => pt(RING_RI, a, RING_H - 0.003)),
      ...innerArc
        .slice()
        .reverse()
        .map((a) => pt(RING_RI, a, 0)),
    ],
    rgb(0.07, haze(RING_CZ + RING_RI * 0.75), 0.08),
  );
  // Warm interior studio glow bands along the back inner courtyard facade
  for (let fl = 0; fl < 3; fl++) {
    const h0 = 0.014 + fl * 0.022,
      h1 = h0 + 0.012;
    fill(
      c,
      [
        ...innerArc.map((a) => pt(RING_RI - 0.006, a, h1)),
        ...innerArc
          .slice()
          .reverse()
          .map((a) => pt(RING_RI - 0.006, a, h0)),
      ],
      rgb(0.24, haze(RING_CZ + RING_RI * 0.75), 0.62 - fl * 0.08, 0.85),
    );
  }
  // Slender projecting white louver canopies on the inner courtyard facade
  for (let fl = 1; fl <= 3; fl++) {
    const hl = fl * 0.022 + 0.002;
    stroke(
      c,
      innerArc.map((a) => pt(RING_RI - 0.022, a, hl)),
      1.15,
      rgb(0.86, haze(RING_CZ + RING_RI * 0.75), 0.1),
    );
  }

  // Back half of the circular roof ring (solar array tone with subtle radial seams)
  fill(c, [...backRoofOuter, ...backRoofInner], rgb(0.42, hBack, 0.02));
  for (let i = 1; i < 24; i++) {
    const a = (i / 24) * Math.PI;
    stroke(c, [pt(RING_RI, a, RING_H), pt(RING_RO, a, RING_H)], 0.75, rgb(0.24, hBack, 0, 0.45));
  }
  // Sunlit outer & inner roof edge brims on back half
  stroke(c, backRoofOuter, 1.8, rgb(0.88, hBack, 0.08));
  stroke(c, backRoofInner, 1.4, rgb(0.92, hBack, 0.1));

  /* 2. Inner courtyard orchard canopy (California live-oaks & apricot trees inside the Ring!) */
  const rInner = rng(404),
    innerTrees = [];
  for (let i = 0; i < 520; i++) {
    const a = rInner() * Math.PI * 2,
      rad = Math.sqrt(rInner()) * (RING_RI - 0.065),
      tx = RING_CX + rad * Math.cos(a),
      tz = RING_CZ + rad * Math.sin(a);
    // keep small central pond/lawn clearing in the middle of the courtyard
    if (rad < 0.17) continue;
    innerTrees.push([tx, tz, 0.015 + 0.016 * rInner(), rInner(), 0.003]);
  }
  // Tiny serene courtyard pond gleam
  fill(
    c,
    rk(0, Math.PI * 2, 24, (a) => [RING_CX - 0.06 + 0.11 * Math.cos(a), RING_CZ + 0.04 + 0.065 * Math.sin(a), 0.003]),
    rgb(0.62, haze(RING_CZ), 0.12),
  );
  drawOrchardTrees(gFrom(c), innerTrees, (z) => haze(z));

  /* 3. Front half of the Ring (ang: PI -> 2*PI, closest to viewer — hero architectural silhouette!) */
  const frontAng = rk(Math.PI, Math.PI * 2, N, (a) => a);
  const hFront = haze(RING_CZ - RING_RO * 0.85);

  // Soft cast ground shadow immediately beneath the curved front facade
  fill(
    c,
    [
      ...frontAng.map((a) => pt(RING_RO * 1.045, a, 0)),
      ...frontAng
        .slice()
        .reverse()
        .map((a) => pt(RING_RO * 0.96, a, 0)),
    ],
    rgb(0.03, hFront, 0, 0.72),
  );

  // Recessed curved architectural glass facade (4 stories, deep slate-glass base)
  fill(
    c,
    [
      ...frontAng.map((a) => pt(RING_RO * 0.972, a, RING_H - 0.002)),
      ...frontAng
        .slice()
        .reverse()
        .map((a) => pt(RING_RO * 0.972, a, 0)),
    ],
    rgb(0.06, hFront, 0.04),
  );

  // 4 stories of warm recessed studio interior light along the curved glass facade
  const floorHeights = [
    [0.007, 0.019],
    [0.026, 0.038],
    [0.046, 0.058],
    [0.065, 0.077],
  ];
  for (let fl = 0; fl < 4; fl++) {
    const [h0, h1] = floorHeights[fl];
    // Render in curved studio bays so warm interior glow breathes naturally around the ring
    const bays = 26;
    for (let bi = 0; bi < bays; bi++) {
      const a0 = Math.PI + (bi / bays) * Math.PI,
        a1 = Math.PI + ((bi + 0.92) / bays) * Math.PI,
        mid = (a0 + a1) * 0.5,
        facing = Math.sin(mid - Math.PI); // 1 at dead front, 0 at tangent edges
      if (facing < 0.08) continue;
      // Subtle deterministic variation across bays — Caffè Macs atrium on front-right glows warmly
      const isAtrium = mid > Math.PI * 1.56 && mid < Math.PI * 1.72;
      const seed = Math.sin(bi * 19.7 + fl * 41.3) * 43758.5;
      const frac = seed - Math.floor(seed);
      const glowStrength = isAtrium ? 0.96 : clamp((0.46 + 0.44 * frac) * (0.55 + 0.45 * facing), 0.12, 0.92);
      const bayArc = rk(a0, a1, 4, (a) => a);
      fill(
        c,
        [
          ...bayArc.map((a) => pt(RING_RO * 0.975, a, h1)),
          ...bayArc
            .slice()
            .reverse()
            .map((a) => pt(RING_RO * 0.975, a, h0)),
        ],
        rgb(0.18 + 0.1 * facing, hFront, glowStrength, 0.92),
      );
    }
  }

  // Caffè Macs double-height glass atrium accent (front-right arc: taller clear warm studio opening)
  const atriumArc = rk(Math.PI * 1.565, Math.PI * 1.715, 16, (a) => a);
  fill(
    c,
    [
      ...atriumArc.map((a) => pt(RING_RO * 0.978, a, 0.056)),
      ...atriumArc
        .slice()
        .reverse()
        .map((a) => pt(RING_RO * 0.978, a, 0.004)),
    ],
    rgb(0.24, hFront, 0.94, 0.72),
  );

  // Subtle curved vertical glass mullion lines wrapping cleanly around the cylinder
  for (let i = 1; i < 44; i++) {
    const a = Math.PI + (i / 44) * Math.PI;
    stroke(
      c,
      [pt(RING_RO * 0.978, a, 0.002), pt(RING_RO * 0.978, a, RING_H - 0.003)],
      0.65,
      rgb(0.05, hFront, 0, 0.55),
    );
  }

  // Front circular roof deck (brushed light-gray/solar top surface)
  const frontRoofOuter = frontAng.map((a) => pt(RING_RO * 1.008, a, RING_H));
  const frontRoofInner = frontAng
    .slice()
    .reverse()
    .map((a) => pt(RING_RI, a, RING_H));
  fill(c, [...frontRoofOuter, ...frontRoofInner], rgb(0.5, hFront + 0.02, 0.03));

  // Subtle radial solar panel divisions on the front roof arc
  for (let i = 1; i < 28; i++) {
    const a = Math.PI + (i / 28) * Math.PI;
    stroke(c, [pt(RING_RI, a, RING_H), pt(RING_RO, a, RING_H)], 0.85, rgb(0.28, hFront + 0.02, 0, 0.42));
  }
  stroke(c, frontRoofInner, 1.4, rgb(0.86, hFront + 0.02, 0.08));

  // Signature Foster + Partners projecting horizontal white louver canopies (4 crisp cantilevered blades + crown roof overhang!)
  const canopyHeights = [0.022, 0.042, 0.062, 0.081, RING_H];
  for (let ci = 0; ci < canopyHeights.length; ci++) {
    const ch = canopyHeights[ci],
      isRoof = ci === canopyHeights.length - 1,
      rCant = isRoof ? RING_RO * 1.018 : RING_RO * 1.015;
    // Crisp dark soffit shadow immediately underneath each projecting canopy blade
    stroke(
      c,
      frontAng.map((a) => pt(rCant * 0.996, a, ch - 0.0024)),
      isRoof ? 2.5 : 1.7,
      rgb(0.14, hFront, isRoof ? 0.14 : 0.22, 0.86),
    );
    // Gleaming sunlit white anodized-aluminum leading edge of each louver canopy
    stroke(
      c,
      frontAng.map((a) => pt(rCant, a, ch)),
      isRoof ? 2.4 : 1.55,
      rgb(isRoof ? 0.99 : 0.93, hFront, isRoof ? 0.16 : 0.14),
    );
  }
}

/* helper so drawOrchardTrees works directly on a CanvasRenderingContext2D */
function gFrom(c) {
  return c;
}

/* ---- Steve Jobs Theater Pavilion: floating lens-shaped carbon-fiber disc roof on a zero-column glass cylinder ---- */
const SJT_X = 1.46,
  SJT_Z = 0.62,
  SJT_KNOLL_H = 0.044,
  SJT_R_ROOF = 0.235,
  SJT_R_GLASS = 0.172,
  SJT_H_GLASS = 0.046,
  SJT_H_CROWN = 0.058;

function drawSteveJobsTheater(c) {
  const hSjt = haze(SJT_Z),
    baseH = SJT_KNOLL_H,
    N = 48;
  const pt = (r, a, h) => [SJT_X + r * Math.cos(a), SJT_Z + r * Math.sin(a), h];

  /* 1. Gentle grassy Cupertino knoll supporting the pavilion */
  const knollR = 0.68,
    knollPts = rk(0, Math.PI, 44, (a) => [
      SJT_X - knollR * Math.cos(a),
      SJT_Z - 0.18,
      baseH * Math.pow(Math.sin(a), 1.55),
    ]);
  const knollBase = [
    [SJT_X + knollR, SJT_Z - 0.24, 0],
    [SJT_X - knollR, SJT_Z - 0.24, 0],
  ];
  const knollGrad = c.createLinearGradient(0, proj(SJT_X, SJT_Z, baseH)[1], 0, proj(SJT_X, SJT_Z - 0.24, 0)[1]);
  knollGrad.addColorStop(0, rgb(0.28, hSjt + 0.02));
  knollGrad.addColorStop(0.45, rgb(0.18, hSjt + 0.01));
  knollGrad.addColorStop(1, rgb(0.11, hSjt));
  fill(c, [...knollPts, ...knollBase], knollGrad);

  // Pale stone circular plaza terrace right on top of the knoll
  fill(
    c,
    rk(0, Math.PI * 2, 48, (a) => pt(SJT_R_ROOF * 1.16, a, baseH)),
    rgb(0.46, hSjt, 0.04),
  );
  stroke(
    c,
    rk(Math.PI, Math.PI * 2, 36, (a) => pt(SJT_R_ROOF * 1.16, a, baseH)),
    1.1,
    rgb(0.68, hSjt, 0.05),
  );

  /* 2. Curved transparent glass cylinder — ZERO structural columns! */
  const frontGlass = rk(Math.PI, Math.PI * 2, N, (a) => a);
  const backGlass = rk(0, Math.PI, N, (a) => a);

  // Warm recessed interior lobby glow (warm travertine stone wall & subterranean stairwell glow)
  fill(
    c,
    [
      ...backGlass.map((a) => pt(SJT_R_GLASS * 0.84, a, baseH + SJT_H_GLASS * 0.92)),
      ...backGlass
        .slice()
        .reverse()
        .map((a) => pt(SJT_R_GLASS * 0.84, a, baseH + 0.002)),
    ],
    rgb(0.32, hSjt, 0.96),
  );
  // Brighter warm central core glow (the iconic warm lobby light radiating through the glass cylinder)
  const coreG = c.createRadialGradient(
    ...proj(SJT_X, SJT_Z, baseH + SJT_H_GLASS * 0.45),
    1,
    ...proj(SJT_X, SJT_Z, baseH + SJT_H_GLASS * 0.45),
    (F / (D + SJT_Z)) * PARK.m * SJT_R_GLASS * 1.05,
  );
  coreG.addColorStop(0, rgb(0.55, hSjt, 1.0, 0.92));
  coreG.addColorStop(0.55, rgb(0.28, hSjt, 0.82, 0.72));
  coreG.addColorStop(1, rgb(0.1, hSjt, 0.35, 0.25));
  fill(
    c,
    [
      ...frontGlass.map((a) => pt(SJT_R_GLASS, a, baseH + SJT_H_GLASS)),
      ...frontGlass
        .slice()
        .reverse()
        .map((a) => pt(SJT_R_GLASS, a, baseH)),
    ],
    coreG,
  );

  // Whisper-thin vertical glass panel seams (pure glass cylinder, no columns!)
  for (let i = 1; i < 16; i++) {
    const a = Math.PI + (i / 16) * Math.PI;
    stroke(
      c,
      [pt(SJT_R_GLASS, a, baseH + 0.001), pt(SJT_R_GLASS, a, baseH + SJT_H_GLASS)],
      0.55,
      rgb(0.75, hSjt, 0.35, 0.42),
    );
  }
  // Crisp glass base rim
  stroke(
    c,
    frontGlass.map((a) => pt(SJT_R_GLASS, a, baseH + 0.001)),
    1.0,
    rgb(0.82, hSjt, 0.42, 0.7),
  );

  /* 3. Floating lens-shaped carbon-fiber disc roof (ultra-low, wide, poised silver-white disc!) */
  const roofH = baseH + SJT_H_GLASS;
  // Warm softly illuminated soffit underside of the floating disc catching interior uplight
  const fullDiscEdge = rk(0, Math.PI * 2, 60, (a) => pt(SJT_R_ROOF, a, roofH));
  fill(c, fullDiscEdge, rgb(0.36, hSjt, 0.48));

  // Upper convex lens crown of the carbon-fiber roof disc
  const lensTop = rk(0, Math.PI, 44, (a) => [
    SJT_X - SJT_R_ROOF * Math.cos(a),
    SJT_Z,
    roofH + (SJT_H_CROWN - SJT_H_GLASS) * Math.pow(Math.sin(a), 0.72),
  ]);
  const lensFrontRim = rk(Math.PI, Math.PI * 2, 44, (a) => pt(SJT_R_ROOF, a, roofH));
  const roofGrad = c.createLinearGradient(
    0,
    proj(SJT_X, SJT_Z, baseH + SJT_H_CROWN)[1],
    0,
    proj(SJT_X, SJT_Z - SJT_R_ROOF, roofH)[1],
  );
  roofGrad.addColorStop(0, rgb(0.78, hSjt + 0.02, 0.06));
  roofGrad.addColorStop(0.6, rgb(0.92, hSjt, 0.1));
  roofGrad.addColorStop(1, rgb(0.98, hSjt, 0.16));
  fill(c, [...lensTop, ...lensFrontRim.slice().reverse()], roofGrad);

  // Razor-thin luminous brushed-silver leading edge around the floating disc
  stroke(c, lensFrontRim, 2.0, rgb(1.0, hSjt, 0.22));
  // Subtle crisp top highlight along the lens crown
  stroke(c, lensTop, 1.0, rgb(0.96, hSjt + 0.02, 0.12, 0.75));
}

/* ---- Cupertino valley plain, rolling foothills, curved paths, and California orchard groves ---- */
function drawValley(c) {
  const k = document.createElement('canvas');
  k.width = W;
  k.height = PARK.h;
  const g = k.getContext('2d'),
    r = rng(731),
    ZB = 28,
    ZN = -2.85,
    sl = (z) => clamp(0.15 + 0.048 * z, 0.04, 0.86);

  /* Soft Santa Cruz / Cupertino foothills silhouette rising gently edge-to-edge behind the valley plain */
  const hillBack = rk(-24, 24, 160, (x) => {
    const h =
      0.19 + 0.085 * Math.sin(x * 0.65 + 0.8) + 0.045 * Math.sin(x * 1.45 - 0.5) + 0.022 * Math.cos(x * 2.9 + 1.4);
    return [x, ZB, Math.max(0.06, h)];
  });
  fill(g, [...hillBack, [24, ZB, 0], [-24, ZB, 0]], rgb(0.24, 0.76));

  const hillMid = rk(-20, 20, 140, (x) => {
    const h = 0.095 + 0.048 * Math.sin(x * 0.82 - 1.1) + 0.028 * Math.cos(x * 1.85 + 0.3);
    return [x, 15.5, Math.max(0.02, h)];
  });
  fill(g, [...hillMid, [20, 15.5, 0], [-20, 15.5, 0]], rgb(0.18, 0.62));

  /* Valley floor gradient from foreground orchard plain to distant foothills */
  const f = g.createLinearGradient(0, PARK.h, 0, proj(0, ZB)[1]);
  for (let i = 0; i <= 10; i++) {
    const u = i / 10,
      z = 1 / (1 / (D + ZN) + (1 / (D + ZB) - 1 / (D + ZN)) * u) - D;
    f.addColorStop(u, rgb(mix(0.12, 0.22, u), sl(z)));
  }
  g.fillStyle = f;
  g.fillRect(0, proj(0, ZB)[1], W, PARK.h);

  /* Sunlit golden California meadow clearings */
  for (const [cx, cz, rx, rz, tone] of [
    [-1.4, 5.2, 1.1, 1.6, 0.28],
    [1.45, 0.65, 0.92, 0.82, 0.26],
    [0.0, 2.55, 1.48, 1.38, 0.23],
    [2.3, 6.8, 1.4, 2.2, 0.3],
    [-2.4, 10.5, 1.8, 2.8, 0.32],
  ]) {
    fill(
      g,
      rk(0, Math.PI * 2, 36, (a) => [cx + rx * Math.cos(a), cz + rz * Math.sin(a)]),
      rgb(tone, sl(cz)),
    );
  }

  /* Gentle sweeping Cupertino campus footpaths curving gracefully between the Ring and Steve Jobs Theater */
  stroke(
    g,
    rk(0, 1, 28, (u) => [
      mix(0.68, SJT_X - 0.14, u) + 0.12 * Math.sin(u * Math.PI),
      mix(1.55, SJT_Z - 0.16, u) - 0.18 * Math.sin(u * Math.PI),
    ]),
    2.2,
    rgb(0.46, 0.12, 0.06, 0.72),
  );
  stroke(
    g,
    rk(0, 1, 26, (u) => [mix(-0.22, 0.18, u), mix(1.42, -1.9, u)]),
    1.8,
    rgb(0.4, 0.1, 0.05, 0.52),
  );

  /* Back-plane orchard groves (behind the Ring and Steve Jobs Theater) */
  const backTrees = [],
    frontTrees = [];
  for (let i = 0; i < 16000; i++) {
    const z = 1 / (1 / 4.2 + (1 / (D + ZB) - 1 / 4.2) * r()) - D,
      q = (D + z) / 390 / D,
      x = (r() * 1740 - 40 - VANISH) * q + (VANISH - MIDDLE) / 390;

    // Keep clearings around Apple Park Ring and Steve Jobs Theater knoll
    const dRing = Math.hypot(x - RING_CX, z - RING_CZ);
    const dSjt = Math.hypot((x - SJT_X) * 1.05, (z - SJT_Z) * 1.25);
    if (dRing < RING_RO * 1.15) continue;
    if (dSjt < 0.56) continue;
    // Open foreground view corridor right in front of the Ring and Theater so architecture reads cleanly
    if (z < 1.5 && z > -0.9 && Math.abs(x - 0.0) < 0.72) continue;
    if (z < 0.55 && z > -0.8 && Math.abs(x - SJT_X) < 0.42) continue;

    // Natural California oak clusters with open sunlit glades
    // The groves stand in clumps with open grass between them. Trees everywhere turn into noise from across the room
    const glade = Math.sin(x * 2.1 + 0.6) * Math.cos(z * 1.4 - 0.3) + 0.45 * Math.sin(x * 4.4 - z * 2.1);
    if (glade > -0.18 - 0.35 * r()) continue;

    const entry = [x, z, 0.015 + 0.017 * r(), r(), 0];
    if (z > RING_CZ - RING_RO * 0.6) backTrees.push(entry);
    else frontTrees.push(entry);
  }
  drawOrchardTrees(g, backTrees, sl);

  /* Draw hero architecture on top of back orchard groves, then foreground orchard trees in front */
  drawApplePark(g);
  drawSteveJobsTheater(g);

  // Foreground scattered oak & orchard trees framing the bottom edges softly without blocking the Ring or Theater
  drawOrchardTrees(g, frontTrees, sl);

  /* Soft atmospheric Cupertino morning mist streaks woven through the valley */
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 14; i++) {
    const x = r() * W,
      y = mix(248, PARK.h - 28, r()),
      b = mix(260, 620, r()),
      h = mix(12, 24, r());
    g.save();
    g.translate(x, y);
    g.scale(b, h);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 1),
      a = mix(0.12, 0.28, r());
    q.addColorStop(0, rgb(0.4, 0.68, 0, a));
    q.addColorStop(0.5, rgb(0.4, 0.68, 0, a * 0.42));
    q.addColorStop(1, rgb(0.4, 0.68, 0, 0));
    g.fillStyle = q;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }

  /* Subtle dark shoreline along the bottom for clean reflection when the day sinks into minus */
  {
    const q = g.createLinearGradient(0, PARK.h - 22, 0, PARK.h);
    q.addColorStop(0, rgb(0.36, 0.56, 0, 0));
    q.addColorStop(0.78, rgb(0.36, 0.56, 0, 0.36));
    q.addColorStop(0.88, rgb(0.06, 0.12, 0, 0.78));
    q.addColorStop(1, rgb(0.06, 0.12, 0, 0.78));
    g.fillStyle = q;
    g.fillRect(0, PARK.h - 22, W, 22);
  }

  /* Soft atmospheric lift toward the far right so the plain merges gracefully into the horizon glow */
  const ton = (x0, y0, x1, y1, S, fn = (a) => `rgba(0,0,0,${a})`) => {
    const q = g.createLinearGradient(x0, y0, x1, y1);
    for (const [u, a] of S) q.addColorStop(u, fn(a));
    g.fillStyle = q;
    g.fillRect(0, 0, W, PARK.h);
  };
  ton(
    W * 0.62,
    0,
    W * 0.96,
    0,
    [
      [0, 0],
      [0.3, 0.12],
      [0.6, 0.42],
      [0.82, 0.76],
      [1, 0.95],
    ],
    (a) => rgb(0.44, 0.88, 0, a),
  );

  /* Smooth feathered alpha edges on right, top, and far left — zero hard rectangular boundaries */
  g.globalCompositeOperation = 'destination-in';
  const yTop = proj(0, ZB, 0.3)[1];
  ton(0, 0, W, 0, [
    [0, 1],
    [0.77, 1],
    [0.84, 0.8],
    [0.91, 0.42],
    [0.96, 0.14],
    [1, 0],
  ]);
  ton(0, 0, 0, yTop + 128, [
    [0, 0],
    [0.24, 0],
    [0.54, 0.4],
    [0.82, 0.86],
    [1, 1],
  ]);
  ton(W * 0.98, yTop - 40, W * 0.74, yTop + 88, [
    [0, 0],
    [0.3, 0.15],
    [0.6, 0.52],
    [0.84, 0.86],
    [1, 1],
  ]);

  c.drawImage(k, 0, 0);
}

export function draw(c) {
  c.save();
  c.beginPath();
  c.rect(0, 0, W, PARK.h);
  c.clip();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  drawValley(c);
  c.restore();
}
