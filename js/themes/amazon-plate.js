// Amazon's plate: Seattle's Amazon Spheres (NBBJ) nestled along a misty Puget Sound waterfront with Pacific Northwest evergreens,
// distant Elliott Bay harbor cranes and a calm container ship gliding through the bay mist.
// Channel encoding: r = glass/steel surface lightness · g = Pacific atmospheric mist · b = warm botanical interior & lantern glow · a = coverage.
import { clamp, mix, smooth, rng } from './relief.js';

export const W = 2048,
  H = 512,
  BAY = { h: 496, m: 1.06, x: -6, e: 0 };

const rgb = (r, g, b = 0, a = 1) =>
  `rgba(${Math.round(clamp(r) * 255)},${Math.round(clamp(g) * 255)},${Math.round(clamp(b) * 255)},${a})`;

/* ---- 3D Pentagonal Hexecontahedron ("Catalan") lattice on a unit sphere ---- */
const norm3 = ([x, y, z]) => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function buildCatalanEdges() {
  const phi = (1 + Math.sqrt(5)) / 2;
  const raw = [
    [-1, phi, 0],
    [1, phi, 0],
    [-1, -phi, 0],
    [1, -phi, 0],
    [0, -1, phi],
    [0, 1, phi],
    [0, -1, -phi],
    [0, 1, -phi],
    [phi, 0, -1],
    [phi, 0, 1],
    [-phi, 0, -1],
    [-phi, 0, 1],
  ].map(norm3);
  const faces = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];
  // Ensure consistent outward CCW winding on every face
  const oriented = faces.map(([a, b, c]) => {
    const ab = add3(raw[b], scale3(raw[a], -1));
    const ac = add3(raw[c], scale3(raw[a], -1));
    return dot3(cross3(ab, ac), raw[a]) < 0 ? [a, c, b] : [a, b, c];
  });

  // For each oriented face, compute face center F and 3 chiral snub vertices S[face][corner]
  const centers = [];
  const snub = [];
  const edgeMap = new Map();
  oriented.forEach((f, fi) => {
    const F = norm3(add3(add3(raw[f[0]], raw[f[1]]), raw[f[2]]));
    centers.push(F);
    const s = [];
    for (let k = 0; k < 3; k++) {
      const u = f[k],
        v = f[(k + 1) % 3];
      const pt = norm3(add3(add3(scale3(raw[u], 0.5), scale3(raw[v], 0.32)), scale3(F, 0.18)));
      s.push(pt);
      edgeMap.set(`${u}_${v}`, pt);
    }
    snub.push(s);
  });

  const primary = [];
  const secondary = [];
  oriented.forEach((f, fi) => {
    const F = centers[fi];
    for (let k = 0; k < 3; k++) {
      const u = f[k],
        v = f[(k + 1) % 3];
      const Su = snub[fi][k];
      // Primary Catalan pentagonal ribs: V_u — S(F,u), F — S(F,u), and cross-edge S(F_L,u) — S(F_R,v)
      primary.push([raw[u], Su]);
      primary.push([F, Su]);
      if (u < v) {
        const Sopp = edgeMap.get(`${v}_${u}`);
        if (Sopp) primary.push([Su, Sopp]);
      }
      // Delicate secondary glazing mullions inside each pentagon for architectural filigree
      const Sv = snub[fi][(k + 1) % 3];
      const midA = norm3(add3(raw[u], Su));
      const midB = norm3(add3(F, Su));
      const midC = norm3(add3(F, Sv));
      secondary.push([midA, midB]);
      secondary.push([midB, midC]);
    }
  });
  return { primary, secondary };
}

const CATALAN = buildCatalanEdges();

function rot3([x, y, z], rx, ry, rz) {
  const cz = Math.cos(rz),
    sz = Math.sin(rz);
  let x1 = x * cz - y * sz,
    y1 = x * sz + y * cz,
    z1 = z;
  const cy = Math.cos(ry),
    sy = Math.sin(ry);
  let x2 = x1 * cy + z1 * sy,
    y2 = y1,
    z2 = -x1 * sy + z1 * cy;
  const cx = Math.cos(rx),
    sx = Math.sin(rx);
  return [x2, y2 * cx - z2 * sx, y2 * sx + z2 * cx];
}

/* ---- Feathery Pacific Northwest conifers (Douglas fir / western red cedar) ---- */
function conifer(c, x, baseY, h, w, tone, mist, seed) {
  const r = rng(seed);
  c.fillStyle = rgb(tone, mist, 0, 1);
  // Slender tapered trunk
  c.beginPath();
  c.moveTo(x - w * 0.08, baseY + 2);
  c.lineTo(x - w * 0.02, baseY - h * 0.94);
  c.lineTo(x + w * 0.02, baseY - h * 0.94);
  c.lineTo(x + w * 0.08, baseY + 2);
  c.closePath();
  c.fill();

  // Layered drooping bough tiers
  const tiers = Math.max(6, Math.round(h / 5.5));
  for (let i = 0; i < tiers; i++) {
    const u = i / tiers; // 0 = top, 1 = bottom
    const ty = baseY - h * (0.98 - u * 0.88);
    const tw = w * (0.14 + 0.86 * Math.pow(u, 0.86)) * (0.85 + r() * 0.3);
    const drop = (2.2 + u * 6.5) * (0.8 + r() * 0.4);
    const lean = (r() - 0.5) * tw * 0.18;
    const tShift = tone * (0.86 + (1 - u) * 0.28 + (r() - 0.5) * 0.08);
    c.fillStyle = rgb(tShift, mist, 0, 0.96);
    c.beginPath();
    c.moveTo(x + lean * 0.4, ty - drop * 0.55);
    c.quadraticCurveTo(x - tw * 0.45, ty + drop * 0.35, x - tw + lean, ty + drop);
    c.quadraticCurveTo(x - tw * 0.35, ty + drop * 0.72, x, ty + drop * 0.92);
    c.quadraticCurveTo(x + tw * 0.35, ty + drop * 0.72, x + tw + lean, ty + drop);
    c.quadraticCurveTo(x + tw * 0.45, ty + drop * 0.35, x + lean * 0.4, ty - drop * 0.55);
    c.closePath();
    c.fill();
  }
}

/* ---- Lush cloud-forest botanical interior silhouettes inside a glass sphere ---- */
function rainforestInterior(c, cx, cy, R, seed) {
  const r = rng(seed);
  // Subtle curved interior walkways ("bird's nest" suspension decks)
  for (const level of [-0.14, 0.22]) {
    const ly = cy + R * level;
    const hw = Math.sqrt(Math.max(0.05, 1 - level * level)) * R * 0.88;
    c.strokeStyle = rgb(0.28, 0.1, 0.34, 0.48);
    c.lineWidth = Math.max(2.2, R * 0.026);
    c.beginPath();
    c.moveTo(cx - hw, ly);
    c.quadraticCurveTo(cx, ly + R * 0.055, cx + hw, ly - R * 0.02);
    c.stroke();
    // Warm architectural rail glow under the walkway
    c.strokeStyle = rgb(0.58, 0.06, 0.86, 0.55);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(cx - hw * 0.85, ly - 1.5);
    c.quadraticCurveTo(cx, ly + R * 0.055 - 1.5, cx + hw * 0.85, ly - R * 0.02 - 1.5);
    c.stroke();
  }

  // Central multi-story "Rubi" ficus & cloud-forest canopy masses (backlit emerald-olive relief)
  const clusters = [
    { dx: -0.34, dy: 0.26, rx: 0.34, ry: 0.28, b: 0.42 },
    { dx: 0.3, dy: 0.24, rx: 0.36, ry: 0.3, b: 0.44 },
    { dx: -0.06, dy: 0.04, rx: 0.42, ry: 0.34, b: 0.36 },
    { dx: 0.16, dy: -0.18, rx: 0.32, ry: 0.24, b: 0.46 },
    { dx: -0.22, dy: -0.14, rx: 0.28, ry: 0.22, b: 0.48 },
    { dx: 0.02, dy: -0.36, rx: 0.24, ry: 0.18, b: 0.52 },
  ];
  for (const cl of clusters) {
    const px = cx + cl.dx * R,
      py = cy + cl.dy * R;
    for (let i = 0; i < 14; i++) {
      const a = r() * Math.PI * 2,
        d = Math.sqrt(r());
      const fx = px + Math.cos(a) * cl.rx * R * d;
      const fy = py + Math.sin(a) * cl.ry * R * d;
      const fr = R * (0.055 + r() * 0.085);
      const tone = 0.14 + r() * 0.12;
      const glow = cl.b * (0.75 + r() * 0.45);
      c.fillStyle = rgb(tone, 0.08, glow, 0.62);
      c.beginPath();
      c.ellipse(fx, fy, fr * 1.15, fr * 0.85, (r() - 0.5) * 1.2, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Arching tropical tree-fern fronds & living wall silhouettes
  c.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const bx = cx + (r() - 0.5) * R * 1.35;
    const by = cy + R * (0.12 + r() * 0.52);
    const dir = bx < cx ? -1 : 1;
    const len = R * (0.18 + r() * 0.26);
    const ang = -Math.PI * 0.5 + dir * (0.28 + r() * 0.68);
    const ex = bx + Math.cos(ang) * len;
    const ey = by + Math.sin(ang) * len;
    const mx = (bx + ex) * 0.5 + dir * len * 0.18;
    const my = (by + ey) * 0.5 - len * 0.22;
    c.strokeStyle = rgb(0.16, 0.08, 0.3, 0.68);
    c.lineWidth = Math.max(1.1, R * 0.014);
    c.beginPath();
    c.moveTo(bx, by);
    c.quadraticCurveTo(mx, my, ex, ey);
    c.stroke();
  }

  // Warm conservatory lanterns glowing softly through the foliage gaps
  for (let i = 0; i < 7; i++) {
    const lx = cx + (r() - 0.5) * R * 1.05;
    const ly = cy + (r() - 0.35) * R * 0.85;
    const lr = R * (0.14 + r() * 0.16);
    const g = c.createRadialGradient(lx, ly, 0, lx, ly, lr);
    g.addColorStop(0, rgb(0.76, 0.04, 0.98, 0.55));
    g.addColorStop(0.5, rgb(0.58, 0.06, 0.88, 0.22));
    g.addColorStop(1, rgb(0.42, 0.08, 0.7, 0));
    c.fillStyle = g;
    c.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
  }
}

/* ---- Single Amazon Sphere dome with 3D Catalan pentagonal steel lattice ---- */
function drawSphere(c, cx, cy, R, baseY, rot, mist, seed, frontBias = 0) {
  c.save();
  // Clip to spherical dome sitting cleanly on the waterfront terrace
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.clip();
  c.beginPath();
  c.rect(cx - R - 2, cy - R - 2, R * 2 + 4, baseY - (cy - R) + 2);
  c.clip();

  // 1. Interior warm botanical conservatory glow + glass base volume
  const inner = c.createRadialGradient(cx - R * 0.08, cy + R * 0.06, R * 0.08, cx, cy, R * 1.02);
  inner.addColorStop(0, rgb(0.56, mist * 0.55, 0.96, 1));
  inner.addColorStop(0.48, rgb(0.44, mist * 0.7, 0.84, 1));
  inner.addColorStop(0.82, rgb(0.32, mist * 0.88, 0.62, 1));
  inner.addColorStop(1, rgb(0.24, mist, 0.34, 1));
  c.fillStyle = inner;
  c.fillRect(cx - R - 2, cy - R - 2, R * 2 + 4, R * 2 + 4);

  // 2. Subtle far-side Catalan steel lattice visible softly through the glass
  const drawRibSet = (edges, backPass, lw, alpha) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const [p0, p1] of edges) {
      const a = rot3(p0, rot[0], rot[1], rot[2]);
      const b = rot3(p1, rot[0], rot[1], rot[2]);
      const mz = (a[2] + b[2]) * 0.5;
      if (backPass ? mz > 0.02 : mz < -0.08) continue;
      // Subdivide along the sphere surface so ribs curve smoothly in 3D
      const steps = 4;
      c.beginPath();
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const pt = norm3([mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)]);
        const sx = cx + pt[0] * R;
        const sy = cy - pt[1] * R;
        if (s === 0) c.moveTo(sx, sy);
        else c.lineTo(sx, sy);
      }
      if (backPass) {
        c.strokeStyle = rgb(0.22, mist * 0.8, 0.32, alpha);
        c.lineWidth = lw;
        c.stroke();
      } else {
        const depthFade = smooth(-0.08, 0.38, mz);
        const lit = clamp(0.45 + ((a[1] + b[1]) * 0.25 - (a[0] + b[0]) * 0.14), 0.18, 0.92);
        // Dark structural core so the lattice reads crisply against the glowing glass
        c.strokeStyle = rgb(0.22 + lit * 0.18, mist * 0.62, 0.08, alpha * (0.45 + 0.55 * depthFade));
        c.lineWidth = lw * (0.72 + 0.38 * depthFade);
        c.stroke();
        // Fine silver-white metallic steel highlight on the outer spine
        c.strokeStyle = rgb(0.62 + lit * 0.32, mist * 0.45, 0.16, alpha * 0.72 * depthFade);
        c.lineWidth = Math.max(0.55, lw * 0.42 * depthFade);
        c.stroke();
      }
    }
  };

  drawRibSet(CATALAN.primary, true, Math.max(1.0, R * 0.011), 0.24);

  // 3. Lush layered rainforest canopy silhouettes inside the conservatory
  rainforestInterior(c, cx, cy, R, seed);

  // 4. Curved architectural glass Fresnel sky-reflection crescent
  const glass = c.createRadialGradient(cx - R * 0.28, cy - R * 0.42, R * 0.04, cx - R * 0.1, cy - R * 0.1, R * 1.05);
  glass.addColorStop(0, rgb(0.92, mist * 0.5, 0.4, 0.34));
  glass.addColorStop(0.38, rgb(0.76, mist * 0.65, 0.35, 0.16));
  glass.addColorStop(0.72, rgb(0.4, mist * 0.8, 0.25, 0.03));
  glass.addColorStop(1, rgb(0.68, mist * 0.6, 0.3, 0.26));
  c.fillStyle = glass;
  c.fillRect(cx - R - 2, cy - R - 2, R * 2 + 4, R * 2 + 4);

  // 5. Front Catalan pentagonal steel lattice (secondary mullions + primary faceted steel ribs)
  drawRibSet(CATALAN.secondary, false, Math.max(0.75, R * 0.008), 0.48);
  drawRibSet(CATALAN.primary, false, Math.max(1.8, R * 0.0185), 0.94);

  // Subtle rim highlight along the outer glass dome curvature
  c.strokeStyle = rgb(0.78 + frontBias * 0.1, mist * 0.55, 0.28, 0.65);
  c.lineWidth = Math.max(1.2, R * 0.014);
  c.beginPath();
  c.arc(cx, cy, R - 0.7, Math.PI * 1.05, Math.PI * 1.95);
  c.stroke();

  c.restore();
}

/* ---- Distant Seattle Elliott Bay container gantry cranes in soft mist ---- */
function harborCrane(c, x, baseY, h, mist, facing = -1) {
  const s = facing;
  const col = rgb(0.24, mist, 0.04, 0.84);
  const hi = rgb(0.44, mist, 0.08, 0.62);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Slender A-frame portal legs
  c.strokeStyle = col;
  c.lineWidth = 2.0;
  c.beginPath();
  c.moveTo(x - 12, baseY);
  c.lineTo(x - 6, baseY - h * 0.74);
  c.lineTo(x + 6, baseY - h * 0.74);
  c.lineTo(x + 12, baseY);
  // Cross tie beam & machinery house
  c.moveTo(x - 9, baseY - h * 0.36);
  c.lineTo(x + 9, baseY - h * 0.36);
  c.moveTo(x - 7, baseY - h * 0.62);
  c.lineTo(x + 7, baseY - h * 0.62);
  c.stroke();

  // Upper apex tower
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(x - 5, baseY - h * 0.74);
  c.lineTo(x, baseY - h);
  c.lineTo(x + 5, baseY - h * 0.74);
  c.stroke();

  // Long tilted container boom + backstay cable
  const boomY = baseY - h * 0.64;
  c.strokeStyle = hi;
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(x - s * 18, boomY + 3);
  c.lineTo(x + s * 34, boomY - h * 0.24);
  c.stroke();

  c.strokeStyle = col;
  c.lineWidth = 1.0;
  c.beginPath();
  c.moveTo(x, baseY - h);
  c.lineTo(x + s * 28, boomY - h * 0.2);
  c.moveTo(x, baseY - h);
  c.lineTo(x - s * 16, boomY + 2);
  c.stroke();

  // Tiny warm amber aviation warning beacon & cab light
  c.fillStyle = rgb(0.75, mist * 0.35, 0.86, 0.92);
  c.fillRect(x - 1.1, baseY - h - 1.6, 2.2, 2.2);
  c.fillStyle = rgb(0.68, mist * 0.45, 0.74, 0.8);
  c.fillRect(x + s * 3 - 1.5, boomY - 1.5, 3.2, 2.2);
}

/* ---- Serene container ship gliding far out in Puget Sound mist ---- */
function containerShip(c, x, waterY, len, mist) {
  const hullH = 8.5;
  // Calm dark-slate ship hull
  c.fillStyle = rgb(0.2, mist, 0.04, 0.88);
  c.beginPath();
  c.moveTo(x - len * 0.5, waterY);
  c.lineTo(x - len * 0.54, waterY - hullH);
  c.lineTo(x + len * 0.46, waterY - hullH);
  c.lineTo(x + len * 0.52, waterY - hullH * 1.12);
  c.lineTo(x + len * 0.47, waterY);
  c.closePath();
  c.fill();

  // Neatly stacked low container bays along the deck
  const bays = [
    [-0.36, 0.14, 7.5, 0.32],
    [-0.2, 0.16, 9.5, 0.26],
    [-0.02, 0.17, 10.5, 0.35],
    [0.17, 0.16, 8.8, 0.28],
    [0.34, 0.09, 6.0, 0.3],
  ];
  for (const [bx, bw, bh, tone] of bays) {
    c.fillStyle = rgb(tone, mist, 0.06, 0.84);
    c.fillRect(x + bx * len, waterY - hullH - bh, bw * len - 1.5, bh);
  }

  // Clean aft bridge / wheelhouse superstructure
  const brX = x - len * 0.44;
  c.fillStyle = rgb(0.46, mist * 0.92, 0.12, 0.88);
  c.fillRect(brX, waterY - hullH - 18, 12, 18);
  c.fillRect(brX - 2, waterY - hullH - 15.5, 16, 3.2); // bridge wing
  // Funnel behind bridge
  c.fillStyle = rgb(0.24, mist, 0.04, 0.86);
  c.fillRect(brX - 4, waterY - hullH - 13, 4.5, 10);

  // Tiny warm amber bridge & bow navigation lights
  c.fillStyle = rgb(0.82, mist * 0.3, 0.92, 0.95);
  c.fillRect(brX + 2, waterY - hullH - 14.8, 8, 1.8);
  c.fillRect(x + len * 0.48, waterY - hullH - 3.2, 2.0, 2.0);
  c.fillRect(x - len * 0.41, waterY - hullH - 21.5, 1.8, 1.8);

  // Whisper-thin calm wake behind stern
  const wake = c.createLinearGradient(x - len * 0.5, waterY, x - len * 1.18, waterY);
  wake.addColorStop(0, rgb(0.58, mist * 0.82, 0.14, 0.42));
  wake.addColorStop(1, rgb(0.58, mist * 0.82, 0.14, 0));
  c.fillStyle = wake;
  c.fillRect(x - len * 1.18, waterY - 0.8, len * 0.68, 2.0);
}

export function draw(c) {
  const k = document.createElement('canvas');
  k.width = W;
  k.height = BAY.h;
  const g = k.getContext('2d');
  const r = rng(1994);
  const waterY = 468;

  /* 1. Distant Puget Sound misty peninsula / Bainbridge pine-clad headland */
  g.fillStyle = rgb(0.28, 0.8, 0, 0.82);
  g.beginPath();
  g.moveTo(40, waterY + 2);
  for (let x = 40; x <= W - 60; x += 28) {
    const u = x / W;
    const hill =
      18 * Math.sin(u * Math.PI * 2.1 + 0.4) +
      11 * Math.sin(u * Math.PI * 5.7 + 1.2) +
      5 * Math.cos(u * Math.PI * 11.3);
    const env = smooth(0.03, 0.18, u) * smooth(0.95, 0.72, u);
    g.lineTo(x, waterY - Math.max(4, (22 + hill) * env));
  }
  g.lineTo(W - 60, waterY + 2);
  g.closePath();
  g.fill();

  /* 2. Calm Elliott Bay / Puget Sound distant port pier & cranes (far right in mist) */
  g.fillStyle = rgb(0.22, 0.74, 0.04, 0.78);
  g.fillRect(1360, waterY - 6, 360, 8);
  harborCrane(g, 1435, waterY - 5, 58, 0.74, -1);
  harborCrane(g, 1515, waterY - 5, 64, 0.76, -1);
  harborCrane(g, 1598, waterY - 5, 54, 0.78, -1);

  /* 3. Serene container ship gliding far out in Puget Sound mist */
  containerShip(g, 1215, waterY - 1, 148, 0.66);

  /* 4. Calm Puget Sound bay water strip at the base */
  const bay = g.createLinearGradient(0, waterY - 2, 0, BAY.h);
  bay.addColorStop(0, rgb(0.38, 0.7, 0.04, 0.9));
  bay.addColorStop(0.55, rgb(0.3, 0.56, 0.05, 0.94));
  bay.addColorStop(1, rgb(0.2, 0.38, 0.04, 0.96));
  g.fillStyle = bay;
  g.fillRect(0, waterY - 2, W, BAY.h - waterY + 4);

  // Soft warm reflection smear of The Spheres on the calm bay surface
  for (const [rx, rw, rb] of [
    [562, 74, 0.24],
    [678, 112, 0.34],
    [796, 66, 0.22],
  ]) {
    const ref = g.createRadialGradient(rx, waterY + 8, 4, rx, waterY + 10, rw);
    ref.addColorStop(0, rgb(0.56, 0.42, rb, 0.62));
    ref.addColorStop(0.6, rgb(0.46, 0.52, rb * 0.45, 0.28));
    ref.addColorStop(1, rgb(0.38, 0.6, 0, 0));
    g.fillStyle = ref;
    g.fillRect(rx - rw, waterY - 1, rw * 2, BAY.h - waterY + 2);
  }
  // Whisper-thin horizontal water ripples
  for (let i = 0; i < 42; i++) {
    const wx = mix(160, 1780, r());
    const wy = mix(waterY + 1, BAY.h - 4, r());
    const wl = mix(22, 95, r());
    g.fillStyle = rgb(0.64, 0.54, wx > 470 && wx < 890 ? 0.24 : 0.04, mix(0.12, 0.28, r()));
    g.fillRect(wx, wy, wl, 1.1);
  }

  /* 5. Mid-distance Pacific Northwest evergreen treeline behind the Seattle waterfront */
  for (let x = 135; x < 1090; x += mix(17, 32, r())) {
    if (x > 495 && x < 855) continue; // keep clear vista for The Spheres
    const h = mix(24, 58, r()) * (x < 500 ? 1.02 : 0.84);
    conifer(g, x, waterY + 1, h, h * mix(0.25, 0.35, r()), mix(0.16, 0.24, r()), mix(0.44, 0.6, r()), x * 13 + 7);
  }

  /* 6. THE AMAZON SPHERES (Seattle, NBBJ) — three intersecting Catalan glass botanical domes */
  const podiumY = waterY - 2;
  // Soft landscaped waterfront terrace / granite podium
  g.fillStyle = rgb(0.24, 0.24, 0.06, 0.96);
  g.beginPath();
  g.moveTo(426, waterY + 3);
  g.lineTo(458, podiumY - 10);
  g.lineTo(898, podiumY - 10);
  g.lineTo(936, waterY + 3);
  g.closePath();
  g.fill();

  // Left & Right flanking spheres first, then tall Center sphere overlapping smoothly in front
  drawSphere(g, 562, podiumY - 38, 92, podiumY - 6, [0.22, -0.34, 0.14], 0.18, 201, 0);
  drawSphere(g, 796, podiumY - 30, 80, podiumY - 6, [0.18, 0.42, -0.12], 0.2, 307, 0);

  // Subtle ambient occlusion shadow rim where the central dome meets the side domes
  g.save();
  g.beginPath();
  g.rect(0, 0, W, podiumY - 6);
  g.clip();
  g.beginPath();
  g.arc(678, podiumY - 56, 130, 0, Math.PI * 2);
  g.fillStyle = rgb(0.08, 0.18, 0.06, 0.34);
  g.fill();
  g.restore();

  // Center tall sphere (27m signature dome)
  drawSphere(g, 678, podiumY - 56, 126, podiumY - 6, [0.14, 0.08, 0.05], 0.14, 109, 1);

  // Sleek glazed entry pavilion & warm waterfront esplanade path lanterns at the base
  g.fillStyle = rgb(0.32, 0.16, 0.62, 0.88);
  g.fillRect(512, podiumY - 12, 332, 7);
  g.fillStyle = rgb(0.2, 0.16, 0.05, 0.94);
  g.fillRect(496, podiumY - 14, 364, 2.5);
  for (let lx = 468; lx <= 896; lx += 34) {
    g.fillStyle = rgb(0.84, 0.1, 0.94, 0.92);
    g.fillRect(lx - 1.4, podiumY - 6, 2.8, 3.2);
  }

  /* 7. Closer Pacific Northwest Douglas firs & cedars grouped in natural clusters around The Spheres */
  const nearPines = [
    [168, 52, 0.3],
    [192, 92, 0.22],
    [214, 68, 0.26],
    [276, 44, 0.32],
    [298, 96, 0.2],
    [322, 74, 0.24],
    [344, 48, 0.3],
    [398, 62, 0.26],
    [420, 42, 0.32],
    [446, 36, 0.36],
    [894, 44, 0.3],
    [918, 64, 0.24],
    [944, 48, 0.28],
    [988, 38, 0.34],
    [1024, 34, 0.38],
  ];
  for (let i = 0; i < nearPines.length; i++) {
    const [px, ph, haze] = nearPines[i];
    conifer(g, px, waterY + 3, ph, ph * mix(0.28, 0.36, r()), mix(0.12, 0.19, r()), haze, 500 + i * 31);
  }

  /* 8. Soft Puget Sound atmospheric mist ribbons & seamless edge fades (zero hard borders!) */
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 16; i++) {
    const mx = r() * W;
    const my = mix(waterY - 58, BAY.h - 10, r());
    const mw = mix(220, 560, r());
    const mh = mix(12, 28, r());
    g.save();
    g.translate(mx, my);
    g.scale(mw, mh);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    const al = mix(0.12, 0.28, r());
    q.addColorStop(0, rgb(0.42, 0.78, 0.04, al));
    q.addColorStop(0.55, rgb(0.42, 0.78, 0.04, al * 0.42));
    q.addColorStop(1, rgb(0.42, 0.78, 0, 0));
    g.fillStyle = q;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }

  // Smooth destination-in fade on left, right, and top edges so there are zero rectangular borders
  g.globalCompositeOperation = 'destination-in';
  const fade = (x0, y0, x1, y1, stops) => {
    const q = g.createLinearGradient(x0, y0, x1, y1);
    for (const [u, a] of stops) q.addColorStop(u, `rgba(0,0,0,${a})`);
    g.fillStyle = q;
    g.fillRect(0, 0, W, BAY.h);
  };
  fade(0, 0, W, 0, [
    [0, 0],
    [0.05, 0.35],
    [0.11, 0.88],
    [0.15, 1],
    [0.74, 1],
    [0.84, 0.76],
    [0.92, 0.3],
    [1, 0],
  ]);
  fade(0, 0, 0, 96, [
    [0, 0],
    [0.45, 0.6],
    [1, 1],
  ]);

  c.drawImage(k, 0, 0);
}
