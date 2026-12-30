// NVIDIA's plate: Endeavor & Voyager headquarters in Santa Clara beneath faceted crystalline triangular mountain ranges.
// Channel encoding (form & light, not final colour — shader supplies palette and sun angle):
//   r = facet surface lightness / sunward normal (0 shadow, 1 bright specular ridge)
//   g = atmospheric depth & haze (<0.32 foreground Santa Clara HQ & plaza, >=0.38 faceted crystalline mountains)
//   b = triangular skylight & interior luminescence on HQ (<0.32), crisp wireframe triangle edges on mountains (>=0.38)
//   a = coverage (premultiplied on WebGL upload)
import { clamp, mix, smooth, rng } from './relief.js';

export const W = 2048,
  H = 512,
  HQ = { h: 492, m: 1.0, ym: 1.65, x: -64 };

const HOR = HQ.h;
const rgb = (r, g, b = 0, a = 1) =>
  `rgba(${Math.round(clamp(r) * 255)},${Math.round(clamp(g) * 255)},${Math.round(clamp(b) * 255)},${a})`;

const triPath = (c, a, b, d) => {
  c.beginPath();
  c.moveTo(a[0], a[1]);
  c.lineTo(b[0], b[1]);
  c.lineTo(d[0], d[1]);
  c.closePath();
};

const polyPath = (c, pts) => {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
};

/* ---- 3D triangle normal helper (x right, y up, z toward viewer) ---- */
function triNormal(a, b, d) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2];
  const vx = d[0] - a[0],
    vy = d[1] - a[1],
    vz = d[2] - a[2];
  let nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx;
  if (nz < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

/* ---- Crystalline low-poly triangulated mountain range ---- */
function drawFacetedRange(c, cfg) {
  const { cols, rows, seed, hazeBase, hazeSpan, heightFn, wireBase, wireWidth } = cfg;
  const rnd = rng(seed);
  const grid = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = top ridge, 1 = below horizon
    const row = [];
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const edgePin = i === 0 || i === cols ? 0 : 1;
      const x = u * W + (rnd() - 0.5) * (W / cols) * 0.42 * edgePin;
      const ridgeH = heightFn(clamp(x / W));
      // Vertical distribution: denser crystalline facets near ridge crests, taller facets at base
      const yFrac = Math.pow(v, 1.15);
      const yJitter = r === 0 || r === rows ? 0 : (rnd() - 0.5) * ridgeH * 0.22;
      const elev = Math.max(-24, ridgeH * (1 - yFrac) + yJitter);
      const py = HOR - elev;
      // Synthetic z-depth: crests jut slightly forward, valleys recede
      const z = (1 - v) * 34 + (rnd() - 0.5) * 28 + Math.sin(u * 19 + seed) * 10;
      row.push([x, py, z, elev / Math.max(ridgeH, 1), v]);
    }
    grid.push(row);
  }

  // Draw all triangles with sharp facet shading and crisp wireframe edge energy in `b`
  c.lineJoin = 'miter';
  c.lineCap = 'butt';
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) {
      const p00 = grid[r][i],
        p10 = grid[r][i + 1],
        p01 = grid[r + 1][i],
        p11 = grid[r + 1][i + 1];
      const flip = (i + r + seed) % 2 === 0;
      const tris = flip
        ? [
            [p00, p10, p11],
            [p00, p11, p01],
          ]
        : [
            [p00, p10, p01],
            [p10, p11, p01],
          ];

      for (const [a, b, d] of tris) {
        // Compute 3D normal in y-up coordinates
        const [nx, ny, nz] = triNormal([a[0], -a[1], a[2]], [b[0], -b[1], b[2]], [d[0], -d[1], d[2]]);
        const avgV = (a[4] + b[4] + d[4]) / 3;
        const micro = (rnd() - 0.5) * 0.08;
        // r: directional facet lightness (left-facing vs right-facing strongly separated)
        const rTone = clamp(0.48 + nx * 0.44 + ny * 0.16 + nz * 0.08 + micro, 0.09, 0.96);
        // g: atmospheric depth (>= 0.40 strictly separates mountains from foreground HQ)
        const gHaze = clamp(hazeBase + avgV * hazeSpan + (0.5 - ny * 0.5) * 0.04, 0.4, 0.9);

        triPath(c, a, b, d);
        c.fillStyle = rgb(rTone, gHaze, 0, 1);
        c.fill();

        // Crisp wireframe triangulation edge baked cleanly into `b`
        const edgeB = clamp(wireBase * (1.08 - avgV * 0.42) + (r === 0 ? 0.18 : 0), 0.28, 0.95);
        c.strokeStyle = rgb(clamp(rTone * 0.85 + 0.18), gHaze, edgeB, 0.92);
        c.lineWidth = r === 0 ? wireWidth * 1.15 : wireWidth;
        c.stroke();
      }
    }
  }
}

/* ---- Stylized low-poly cypress / California oak grove along campus flanks ---- */
function drawFlankTrees(c, xStart, xEnd, count, seed, baseHaze) {
  const rnd = rng(seed);
  for (let i = 0; i < count; i++) {
    const u = (i + 0.2 + 0.6 * rnd()) / count;
    const x = mix(xStart, xEnd, u);
    const h = 14 + rnd() * 24;
    const w = 7 + rnd() * 11;
    const y0 = HOR + 2;
    const toneL = 0.14 + rnd() * 0.08;
    const toneR = toneL + 0.09 + rnd() * 0.06;
    const hz = clamp(baseHaze + rnd() * 0.05, 0.1, 0.26);

    // Two faceted halves per tree canopy so foliage harmonizes with geometric architecture
    triPath(c, [x, y0 - h], [x - w, y0], [x, y0 + 1]);
    c.fillStyle = rgb(toneL, hz, 0, 0.96);
    c.fill();

    triPath(c, [x, y0 - h], [x + w, y0], [x, y0 + 1]);
    c.fillStyle = rgb(toneR, hz, 0, 0.96);
    c.fill();
  }
}

/* ---- NVIDIA Endeavor / Voyager Pavilion (Gensler undulating geodesic triangular canopy) ---- */
function drawPavilion(c, cfg) {
  const {
    cx, // center x on plate
    halfW, // half width of cantilevered roof
    wallInset, // how much curtain wall sits inside roof prow
    wallH, // glass curtain wall height (plate px)
    roofBaseH, // underside height of roof fascia at eaves
    roofLift, // undulating dome rise
    roofDepth, // visual perspective thickness of the roof canopy
    waves, // wave count across undulating roof
    wavePhase,
    cols, // triangulated roof bays
    haze, // atmospheric depth (<0.24)
    seed,
  } = cfg;
  const rnd = rng(seed);
  const yFloor = HOR + 1;
  const xL = cx - halfW + wallInset;
  const xR = cx + halfW - wallInset;
  const wallTop = yFloor - wallH;

  /* 1. Recessed obsidian glass curtain wall */
  const wallGrad = c.createLinearGradient(0, wallTop - 16, 0, yFloor);
  wallGrad.addColorStop(0, rgb(0.11, haze + 0.02, 0.04));
  wallGrad.addColorStop(0.55, rgb(0.18, haze, 0.1));
  wallGrad.addColorStop(1, rgb(0.13, haze, 0.04));
  polyPath(c, [
    [xL - 8, yFloor],
    [xL + 4, wallTop - 12],
    [xR - 4, wallTop - 12],
    [xR + 8, yFloor],
  ]);
  c.fillStyle = wallGrad;
  c.fill();

  /* 2. Warm-emerald interior luminous floor plates & central atrium (2 stories) */
  const floors = [
    { y: yFloor - wallH * 0.34, h: wallH * 0.24, b: 0.72 },
    { y: yFloor - wallH * 0.74, h: wallH * 0.26, b: 0.86 },
  ];
  for (const fl of floors) {
    const bx0 = xL + 16,
      bx1 = xR - 16;
    const segments = Math.round((bx1 - bx0) / 14);
    for (let i = 0; i < segments; i++) {
      const sx0 = mix(bx0, bx1, i / segments) + 1.4;
      const sx1 = mix(bx0, bx1, (i + 1) / segments) - 1.4;
      // Central atrium glows brightest; subtle architectural variation along bays
      const centerBoost = 1 - 0.35 * Math.pow(Math.abs(((i + 0.5) / segments - 0.5) * 2), 1.4);
      const bayLit = rnd() > 0.12 ? fl.b * centerBoost * (0.78 + 0.22 * rnd()) : 0.14;
      c.fillStyle = rgb(0.52 + 0.25 * bayLit, haze, bayLit, 0.94);
      c.fillRect(sx0, fl.y - fl.h, sx1 - sx0, fl.h);
    }
  }

  /* 3. Grand central recessed triangular atrium portal */
  const atrW = halfW * 0.26;
  triPath(c, [cx, wallTop - 2], [cx - atrW, yFloor], [cx + atrW, yFloor]);
  c.fillStyle = rgb(0.66, haze, 0.82, 0.45);
  c.fill();

  /* 4. Crisp structural V-columns and diagrid mullions across curtain wall */
  const pierCount = Math.max(8, Math.round(cols * 0.85));
  c.lineCap = 'butt';
  for (let i = 0; i <= pierCount; i++) {
    const u = i / pierCount;
    const px = mix(xL + 8, xR - 8, u);
    const nextX = mix(xL + 8, xR - 8, Math.min(1, (i + 1) / pierCount));
    // Vertical glass mullion
    c.strokeStyle = rgb(0.24, haze, 0, 0.85);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(px, yFloor);
    c.lineTo(px, wallTop - 10);
    c.stroke();

    // Angled diagrid truss / V-pier every second bay
    if (i < pierCount && i % 2 === 0) {
      const mx = (px + nextX) * 0.5;
      c.strokeStyle = rgb(0.46, haze, 0.04, 0.95);
      c.lineWidth = 2.0;
      c.beginPath();
      c.moveTo(px, wallTop - 6);
      c.lineTo(mx, yFloor);
      c.lineTo(nextX, wallTop - 6);
      c.stroke();
    }
  }

  /* 5. Undulating Geodesic Faceted Triangular Roof Canopy */
  // Build a 3-row 3D roof surface:
  //   row 0 = far back crest ridge
  //   row 1 = mid sculptural geodesic undulation
  //   row 2 = cantilevered sharp front fascia eave
  const roofY = (u, rowFrac) => {
    // Taper smoothly toward sharp cantilevered prow corners at u=0 and u=1
    const prow = Math.sin(u * Math.PI);
    const arch = Math.pow(prow, 0.62);
    const undul =
      (0.5 + 0.5 * Math.sin(u * Math.PI * waves + wavePhase)) * 0.65 +
      (0.5 + 0.5 * Math.cos(u * Math.PI * (waves + 1) - 0.6)) * 0.35;
    // Front eave sits at roofBaseH and dips slightly at outer prow tips; back rises into geodesic dome
    const frontEave = roofBaseH + arch * roofLift * 0.22 * (0.4 + 0.6 * undul);
    const backCrest = roofBaseH + roofDepth + arch * roofLift * (0.55 + 0.45 * undul);
    const midRidge = mix(backCrest, frontEave, 0.46) + arch * roofLift * 0.14 * Math.sin(u * Math.PI * (waves + 2));
    if (rowFrac === 0) return yFloor - backCrest;
    if (rowFrac === 1) return yFloor - midRidge;
    return yFloor - frontEave;
  };

  const rows = 2;
  const rGrid = [];
  for (let r = 0; r <= rows; r++) {
    const row = [];
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      // Slight triangular plan perspective narrowing at the back crest
      const span = mix(halfW * 0.88, halfW * 1.03, r / rows);
      const px = cx + (u * 2 - 1) * span;
      const py = roofY(u, r);
      const z = (r / rows) * 46 + Math.sin(u * Math.PI) * 18;
      row.push([px, py, z, u]);
    }
    rGrid.push(row);
  }

  // Deep shadow soffit directly under cantilevered roof overhang
  const soffit = [
    ...rGrid[2].map((p) => [p[0], p[1]]),
    ...rGrid[2]
      .slice()
      .reverse()
      .map((p) => [p[0], p[1] + 7.5]),
  ];
  polyPath(c, soffit);
  c.fillStyle = rgb(0.08, haze, 0.06, 0.92);
  c.fill();

  // Signature razor-clean emerald-jade perimeter light ribbon tucked beneath the cantilevered fascia
  c.strokeStyle = rgb(0.76, haze * 0.72, 0.96, 0.88);
  c.lineWidth = 1.6;
  c.lineCap = 'round';
  c.beginPath();
  rGrid[2].forEach((p, idx) => (idx ? c.lineTo(p[0], p[1] + 4.8) : c.moveTo(p[0], p[1] + 4.8)));
  c.stroke();

  // Render interlocking geodesic triangular roof panels + inset glowing triangular skylight tiles!
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) {
      const p00 = rGrid[r][i],
        p10 = rGrid[r][i + 1],
        p01 = rGrid[r + 1][i],
        p11 = rGrid[r + 1][i + 1];
      const flip = (i + r) % 2 === 0;
      const tris = flip
        ? [
            [p00, p10, p11],
            [p00, p11, p01],
          ]
        : [
            [p00, p10, p01],
            [p10, p11, p01],
          ];

      for (let ti = 0; ti < tris.length; ti++) {
        const [a, b, d] = tris[ti];
        const [nx, ny, nz] = triNormal([a[0], -a[1], a[2]], [b[0], -b[1], b[2]], [d[0], -d[1], d[2]]);
        const uMid = (a[3] + b[3] + d[3]) / 3;
        const prowFade = Math.sin(uMid * Math.PI);
        // Roof panels are crisp architectural satin-aluminum catching sunward normal cleanly
        const panelR = clamp(0.56 + nx * 0.34 + ny * 0.22 + nz * 0.1 + (ti ? -0.05 : 0.05), 0.26, 0.95);
        const panelG = clamp(haze + (1 - r / rows) * 0.03, 0.06, 0.24);

        triPath(c, a, b, d);
        c.fillStyle = rgb(panelR, panelG, 0.03, 1);
        c.fill();

        // Crisp dark architectural panel joint
        c.strokeStyle = rgb(0.22, panelG, 0, 0.85);
        c.lineWidth = 0.95;
        c.stroke();

        // Triangular skylight grid punched into roof panels (signature Gensler Endeavor/Voyager detail!)
        const isSkylight = prowFade > 0.22 && (i + r + ti) % 2 === 0 && rnd() > 0.18;
        if (isSkylight) {
          const mx = (a[0] + b[0] + d[0]) / 3,
            my = (a[1] + b[1] + d[1]) / 3;
          const inset = (p, f) => [mix(p[0], mx, f), mix(p[1], my, f)];
          const sa = inset(a, 0.28),
            sb = inset(b, 0.28),
            sd = inset(d, 0.28);
          const lum = clamp(0.72 + 0.26 * prowFade * (0.8 + 0.2 * rnd()), 0.55, 0.98);
          triPath(c, sa, sb, sd);
          c.fillStyle = rgb(0.84, panelG, lum, 0.96);
          c.fill();
          // Fine skylight frame border
          c.strokeStyle = rgb(0.32, panelG, 0.15, 0.9);
          c.lineWidth = 0.7;
          c.stroke();
        }
      }
    }
  }

  /* 6. Crisp bright chamfered front fascia edge along undulating cantilever */
  c.beginPath();
  rGrid[2].forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.strokeStyle = rgb(0.96, haze, 0.28, 0.96);
  c.lineWidth = 2.1;
  c.lineJoin = 'round';
  c.stroke();

  // Delicate architectural under-eave reflection rim directly below fascia
  c.beginPath();
  rGrid[2].forEach((p, i) => (i ? c.lineTo(p[0], p[1] + 2.2) : c.moveTo(p[0], p[1] + 2.2)));
  c.strokeStyle = rgb(0.68, haze, 0.55, 0.65);
  c.lineWidth = 1.0;
  c.stroke();
}

/* ---- Subtle campus reflecting plaza & courtyard grounding Endeavor & Voyager ---- */
function drawCampusApron(c) {
  const g = c.createLinearGradient(0, HOR - 2, 0, H);
  g.addColorStop(0, rgb(0.2, 0.1, 0.04, 1));
  g.addColorStop(0.5, rgb(0.14, 0.08, 0.02, 1));
  g.addColorStop(1, rgb(0.1, 0.06, 0, 1));
  c.fillStyle = g;
  c.fillRect(0, HOR - 1, W, H - HOR + 1);

  // Subtle vertical reflection streaks from Endeavor & Voyager interior glass on plaza stone
  for (let x = 390; x <= 1650; x += 26) {
    const inEnd = x > 385 && x < 965;
    const inVoy = x > 1015 && x < 1655;
    if (!inEnd && !inVoy) continue;
    const w = 8 + (x % 7);
    const rg = c.createLinearGradient(0, HOR, 0, H);
    rg.addColorStop(0, rgb(0.45, 0.08, 0.34, 0.65));
    rg.addColorStop(1, rgb(0.18, 0.08, 0, 0));
    c.fillStyle = rg;
    c.fillRect(x, HOR, w, H - HOR);
  }
}

export function draw(c) {
  c.clearRect(0, 0, W, H);

  /* 1. Far crystalline low-poly Sierra mountain range (tall flanking peaks, calm saddle behind HQ) */
  drawFacetedRange(c, {
    cols: 42,
    rows: 5,
    seed: 17,
    hazeBase: 0.66,
    hazeSpan: 0.16,
    wireBase: 0.68,
    wireWidth: 1.0,
    heightFn: (u) => {
      // Gentle taper at extreme left/right borders so there are zero hard cutoffs
      const edge = smooth(0, 0.06, u) * (1 - smooth(0.94, 1, u));
      const leftPeak = 295 * Math.exp(-Math.pow((u - 0.18) / 0.14, 2));
      const leftShoulder = 175 * Math.exp(-Math.pow((u - 0.34) / 0.11, 2));
      const midSaddle = 132 + 34 * Math.sin(u * 14 + 0.8);
      const rightPeak = 318 * Math.exp(-Math.pow((u - 0.81) / 0.15, 2));
      const rightShoulder = 195 * Math.exp(-Math.pow((u - 0.64) / 0.11, 2));
      const base = Math.max(midSaddle, leftPeak + leftShoulder * 0.45, rightPeak + rightShoulder * 0.45);
      return base * (0.86 + 0.14 * Math.sin(u * 29 + 1.4)) * (0.45 + 0.55 * edge);
    },
  });

  /* 2. Mid-ground faceted Santa Clara crystalline foothills */
  drawFacetedRange(c, {
    cols: 34,
    rows: 4,
    seed: 43,
    hazeBase: 0.46,
    hazeSpan: 0.16,
    wireBase: 0.82,
    wireWidth: 1.15,
    heightFn: (u) => {
      const edge = smooth(0, 0.05, u) * (1 - smooth(0.95, 1, u));
      const leftMassif = 192 * Math.exp(-Math.pow((u - 0.12) / 0.14, 2));
      const leftSpur = 128 * Math.exp(-Math.pow((u - 0.29) / 0.1, 2));
      const rightMassif = 208 * Math.exp(-Math.pow((u - 0.88) / 0.14, 2));
      const rightSpur = 142 * Math.exp(-Math.pow((u - 0.72) / 0.11, 2));
      const valley = 62 + 18 * Math.cos(u * 11.5 - 0.5);
      return Math.max(valley, leftMassif, leftSpur, rightMassif, rightSpur) * (0.52 + 0.48 * edge);
    },
  });

  /* 3. Soft valley atmospheric mist band settling behind the Santa Clara campus */
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const mist = c.createLinearGradient(0, HOR - 135, 0, HOR + 4);
  mist.addColorStop(0, rgb(0.52, 0.76, 0, 0));
  mist.addColorStop(0.65, rgb(0.54, 0.74, 0, 0.22));
  mist.addColorStop(1, rgb(0.5, 0.68, 0, 0.44));
  c.fillStyle = mist;
  c.fillRect(0, HOR - 135, W, 145);
  c.restore();

  /* 4. Flanking California park cypress/oak silhouettes behind the pavilions */
  drawFlankTrees(c, 52, 395, 22, 71, 0.18);
  drawFlankTrees(c, 1650, 1995, 22, 83, 0.18);

  /* 5. Voyager HQ (grand center-right pavilion — undulating triple-wave faceted canopy) */
  drawPavilion(c, {
    cx: 1335,
    halfW: 365,
    wallInset: 48,
    wallH: 48,
    roofBaseH: 52,
    roofLift: 46,
    roofDepth: 34,
    waves: 3,
    wavePhase: 0.45,
    cols: 16,
    haze: 0.14,
    seed: 109,
  });

  /* 6. Endeavor HQ (iconic left-center sibling pavilion — slightly closer in perspective) */
  drawPavilion(c, {
    cx: 675,
    halfW: 325,
    wallInset: 44,
    wallH: 46,
    roofBaseH: 49,
    roofLift: 42,
    roofDepth: 32,
    waves: 2,
    wavePhase: 0.25,
    cols: 14,
    haze: 0.09,
    seed: 137,
  });

  /* 7. Low courtyard park trees bridging Endeavor & Voyager */
  drawFlankTrees(c, 955, 1045, 7, 151, 0.11);

  /* 8. Grounding campus reflecting esplanade down to bottom of plate */
  drawCampusApron(c);
}
