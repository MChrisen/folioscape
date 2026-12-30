// Apple. Report day: calm California Cupertino light. Apple Park ("The Ring") rests low in its live-oak and apricot orchard valley with crisp projecting white louver canopies,
// and beside it on a gentle grassy knoll floats the lens-shaped carbon-fiber disc of the Steve Jobs Theater over a column-free glass cylinder.
// In front, the portfolio layers are milled into satin ceramic and brushed-anodized terraces with hair-thin silver-pearl bevels.
// A Cupertino apple tree stands on the meadow; on minus days a single red apple falls softly into the grass.
// Guest (+5%): the Cupertino apple tree blooms in the ordinary landscape alongside a whisper-thin translucent spatial glass window catching the light.
import { V } from '../man.js';
import { W, H, PARK, draw as plate } from './apple-plate.js';
import { step } from './figure.js';

const { clamp, mix, smooth, css, bl } = V;

/* ---- colours: warm California Cupertino light — brushed champagne-pearl horizon, titanium-slate shadows, golden morning orchard haze, anodized deep-space-slate night ---- */
const S = (top, mid, hor, glow, g, land, far, mist) => ({ sky: [top, mid, hor], glow, g, land, far, mist });
const COLOURS = {
  day: [
    [-6.5, S('#0c0e11', '#1e2228', '#3c4148', '#8e969e', 0.08, '#060709', '#1b1f24', '#393e44')],
    [-4, S('#151a20', '#373e46', '#6b727a', '#aeb4ba', 0.14, '#0a0c0f', '#2d333a', '#636970')],
    [-1.5, S('#262f38', '#606b74', '#a7adb2', '#d2d4d2', 0.2, '#111518', '#4b545c', '#9da3a8')],
    [-0.4, S('#2e4252', '#7a8e99', '#c8cac6', '#e6dfd0', 0.3, '#151d20', '#5c6e76', '#bcbfb9')],
    [0.4, S('#274e66', '#8eb4c2', '#f7ebd4', '#ffe5b8', 0.86, '#172520', '#6d8a86', '#eadec6')],
    [1.2, S('#2a556e', '#9ac0cc', '#fbf0d8', '#ffe8be', 1.06, '#192923', '#779590', '#f1e5cc')],
    [3.2, S('#2e5c74', '#a8c8cf', '#fff0d2', '#ffebc2', 1.5, '#1d2d25', '#879f94', '#f5e8cc')],
    [5, S('#34637a', '#b6d0d2', '#ffedc6', '#fff4d8', 2.45, '#213126', '#9ba996', '#fbedce')],
  ],
  morning: [
    [-6.5, S('#0c0d10', '#1f2024', '#3d3b3c', '#8a8684', 0.08, '#060608', '#1a1b1e', '#3a3838')],
    [-4, S('#14171c', '#34363c', '#646060', '#a8a19c', 0.14, '#0a0b0d', '#2c2d32', '#605c5a')],
    [-1.5, S('#222830', '#5e6268', '#a29b96', '#cabfb6', 0.22, '#101215', '#4b4f54', '#98918c')],
    [-0.4, S('#2c3642', '#767a80', '#bcb3aa', '#dacec2', 0.34, '#14181b', '#5d6268', '#aea69e')],
    [0.4, S('#29435c', '#bfa69c', '#ffe0be', '#ffdaa6', 0.96, '#172220', '#798180', '#f1cfa8')],
    [1.2, S('#2e4a64', '#ccb0a0', '#ffe4c0', '#ffdda8', 1.16, '#192622', '#848a86', '#f6d6b0')],
    [3.2, S('#36526a', '#dabaa4', '#ffe5bc', '#ffe4b4', 1.55, '#1d2a24', '#96968c', '#f9dcb4')],
    [5, S('#3d5870', '#e4c1a2', '#ffe3b2', '#fff3d2', 2.4, '#222f24', '#aa9e8c', '#fce0b6')],
  ],
  evening: [
    [-6.5, S('#07080a', '#16171a', '#2e2b2a', '#747274', 0.08, '#040506', '#131417', '#2b2928')],
    [-4, S('#0c0e12', '#242528', '#494340', '#8d8580', 0.16, '#070809', '#202124', '#453f3c')],
    [-1.5, S('#121820', '#383c40', '#706358', '#ae947c', 0.28, '#0a0c0e', '#303338', '#685c54')],
    [-0.4, S('#17222d', '#4c5256', '#9d8066', '#d4a678', 0.46, '#0c1114', '#42484d', '#8e7660')],
    [0.4, S('#112232', '#5b6366', '#e09e54', '#ffba64', 1.18, '#0b1416', '#505b5a', '#c89050')],
    [1.2, S('#142738', '#6b6d66', '#ecab5c', '#ffc26c', 1.42, '#0d1718', '#5c645d', '#d89f56')],
    [3.2, S('#1a2c3a', '#82765c', '#f4b664', '#ffd07e', 1.88, '#111b1a', '#6e6d5e', '#e6ab60')],
    [5, S('#20313d', '#9e8452', '#ffc470', '#ffe6b4', 2.55, '#16201a', '#827a5e', '#f6be68')],
  ],
  night: [
    [-6.5, S('#030406', '#0a0d12', '#171c22', '#4c5862', 0.06, '#020304', '#090c10', '#161b20')],
    [-4, S('#040609', '#10151c', '#222a32', '#64707a', 0.11, '#030406', '#0e1218', '#212830')],
    [-1.5, S('#060a10', '#161e28', '#2c3640', '#7e8a94', 0.16, '#040609', '#151b23', '#2d3640')],
    [-0.4, S('#080e16', '#1b2834', '#3d4a52', '#a4acb2', 0.24, '#05080c', '#1c2630', '#3e4a52')],
    [0.4, S('#061420', '#163244', '#506a70', '#ffdfa8', 0.72, '#060e12', '#223842', '#5b7274')],
    [1.2, S('#071624', '#19394c', '#5a7478', '#ffe3ae', 0.88, '#071014', '#273f48', '#647c7c')],
    [3.2, S('#081826', '#1c3f52', '#668282', '#ffebb8', 1.08, '#091317', '#2f4950', '#708a86')],
    [5, S('#091a28', '#204658', '#749490', '#faf5d8', 1.35, '#0b1619', '#37565a', '#809e94')],
  ],
};

/* ---- shared helper state ---- */
let lastT = null,
  cleared = 0;
const clearing = (T, busy) => {
  const dt = lastT === null ? -1 : T - lastT;
  lastT = T;
  return (cleared = dt < 0 || dt > 1 ? busy : clamp(cleared + clamp(busy - cleared, -dt / 2.2, dt / 1.2)));
};

const STAND = {
  basis: 'stand',
  elbowL: [-10.9, 52.6],
  handL: [-8.8, 42.6],
  elbowR: [10.9, 52.6],
  handR: [8.8, 42.6],
  footL: [-5.2, 1.6],
  footR: [5.8, 1.6],
};

const BENCH_SIT = {
  basis: 'sit',
  neck: [-4.4, 44.5],
  head: [-2.4, 53.5],
  hip: [-2.0, 21.0],
  shoulderL: [-5.8, 41.2],
  shoulderR: [-2.0, 41.6],
  elbowL: [-0.8, 31.4],
  elbowR: [3.2, 32.0],
  handL: [7.8, 30.2],
  handR: [10.4, 30.6],
  kneeL: [12.4, 23.0],
  kneeR: [13.6, 24.2],
  footL: [14.0, 1.6],
  footR: [17.2, 1.6],
  hem: 4.5,
  v: 1,
};

/* ---- deterministic Cupertino apple tree geometry (y-up inside draw) ---- */
const APPLE_LEAVES = (() => {
  let s = 2011;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647,
    L = [];
  // Sculpted organic orchard crown: broad, slightly asymmetrical Cupertino apple tree
  const lobes = [
    [0, 74, 25, 19],
    [-18, 66, 17, 14],
    [19, 67, 18, 14],
    [-8, 86, 16, 12],
    [11, 84, 15, 12],
  ];
  for (let i = 0; i < 185; i++) {
    const [cx, cy, rx, ry] = lobes[i % lobes.length],
      a = r() * Math.PI * 2,
      q = Math.sqrt(r()),
      x = cx + Math.cos(a) * q * rx,
      y = cy + Math.sin(a) * q * ry,
      h = clamp((y - 50) / 48, 0, 1);
    L.push([x, y, 2.2 + 2.4 * r(), r() * Math.PI, r(), h]);
  }
  return L.sort((a, b) => a[4] - b[4]);
})();

const APPLE_BLOSSOMS = (() => {
  let s = 997;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647,
    B = [];
  for (let i = 0; i < 24; i++) {
    const a = r() * Math.PI * 2,
      q = 0.35 + 0.62 * Math.sqrt(r()),
      x = Math.cos(a) * q * 31,
      y = 74 + Math.sin(a) * q * 22;
    if (y > 57) B.push([x, y, 1.3 + 0.7 * r(), r() * Math.PI]);
  }
  return B;
})();

const HANGING_APPLES = [
  [-21, 61, 2.5],
  [-11, 68, 2.7],
  [5, 62, 2.6],
  [18, 60, 2.5],
  [24, 71, 2.4],
  [-4, 80, 2.5],
  [12, 77, 2.6],
];

/* ---- painterly drawing helpers (y-up coordinate space) ---- */
function groundShadow(c, K, rx, ry, x = 0, a = 0.45) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  c.save();
  c.translate(x, 0.5);
  c.scale(rx, ry);
  g.addColorStop(0, css(bl(K.land, [0, 0, 0], 0.42), a));
  g.addColorStop(1, css(K.land, 0));
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function drawRedApple(c, K, x, y, r = 2.7, alpha = 1) {
  if (alpha <= 0.01) return;
  c.save();
  if (alpha < 0.999) c.globalAlpha = alpha;
  c.translate(x, y);
  const dark = K.far('#6e1518', 0.08),
    mid = K.far('#b82428', 0.05),
    hi = bl(K.far('#e85a50', 0.03), K.glow, 0.25);
  const g = c.createRadialGradient(-r * 0.28, r * 0.3, r * 0.12, 0, 0, r * 1.15);
  g.addColorStop(0, css(hi));
  g.addColorStop(0.55, css(mid));
  g.addColorStop(1, css(dark));
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
  // tiny stem
  c.strokeStyle = css(K.far('#463224', 0.1));
  c.lineWidth = 0.65;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, r * 0.85);
  c.quadraticCurveTo(r * 0.18, r * 1.45, r * 0.45, r * 1.55);
  c.stroke();
  // crisp tiny leaf
  c.fillStyle = css(K.far('#5d8446', 0.08));
  c.beginPath();
  c.ellipse(r * 0.55, r * 1.18, r * 0.48, r * 0.22, 0.45, 0, Math.PI * 2);
  c.fill();
  // tiny sunlit specular glint
  c.fillStyle = css(bl(K.glow, [1, 1, 1], 0.55), 0.7);
  c.beginPath();
  c.arc(-r * 0.32, r * 0.34, r * 0.22, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawAppleTree({ c, K }, { bloom = 0, frost = 0, drop = null, hideIndex = -1 } = {}) {
  groundShadow(c, K, 34, 3.6, 0, 0.48);

  const barkDark = K.far('#423429', 0.12),
    barkLit = bl(K.far('#6b5848', 0.1), K.glow, 0.16),
    leafDeep = K.far('#263f2a', 0.14),
    leafMid = K.far('#4f7344', 0.1),
    leafSun = bl(K.far('#9ab56e', 0.06), K.glow, 0.26),
    snowCol = K.far('#eef3f4', 0.04);

  // Tapered organic trunk and graceful orchard boughs
  const drawBranch = (a, b, ra, rb) => {
    c.fillStyle = css(barkDark);
    V.limb(a, b, ra, rb);
    c.strokeStyle = css(barkLit, 0.45);
    c.lineWidth = Math.max(0.6, rb * 0.7);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(a[0] - ra * 0.25, a[1]);
    c.lineTo(b[0] - rb * 0.2, b[1]);
    c.stroke();
  };
  drawBranch([-0.6, 0], [0.4, 24], 4.2, 2.9);
  drawBranch([0.4, 24], [0.8, 46], 2.9, 2.1);
  drawBranch([0.6, 40], [-14, 59], 1.9, 0.9);
  drawBranch([0.6, 42], [15, 60], 1.9, 0.9);
  drawBranch([0.8, 45], [-3, 66], 1.5, 0.8);
  drawBranch([0.8, 45], [8, 68], 1.3, 0.7);

  // Layered painterly foliage canopy
  for (const [x, y, rad, ang, depth, h] of APPLE_LEAVES) {
    let col = bl(bl(leafDeep, leafMid, clamp(depth * 1.25)), leafSun, clamp((h - 0.3) * 1.15) * depth);
    if (frost > 0.01) col = bl(col, snowCol, frost * (0.22 + 0.58 * h));
    c.fillStyle = css(col, 0.92);
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.scale(1.15, 0.62);
    c.beginPath();
    c.arc(0, 0, rad, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // Delicate ivory-blush apple blossoms on plus & guest days
  if (bloom > 0.02) {
    const petal = bl(K.far('#fff8f4', 0.03), K.glow, 0.22),
      center = K.far('#f0c0b8', 0.04);
    for (const [x, y, rad, ang] of APPLE_BLOSSOMS) {
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      c.fillStyle = css(petal, 0.88 * bloom);
      for (let p = 0; p < 5; p++) {
        const pa = (p * Math.PI * 2) / 5;
        c.beginPath();
        c.arc(Math.cos(pa) * rad * 0.72, Math.sin(pa) * rad * 0.72, rad * 0.58, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = css(center, 0.8 * bloom);
      c.beginPath();
      c.arc(0, 0, rad * 0.36, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  // Ripe deep-red Cupertino apples nestled in the canopy
  HANGING_APPLES.forEach(([x, y, r], idx) => {
    if (idx === hideIndex) return;
    drawRedApple(c, K, x, y, r, 1);
  });

  // Falling apple on minus days (Newton/Apple quiet poetry)
  if (drop && drop.alpha > 0.01) {
    if (drop.y < 14) groundShadow(c, K, 4.2, 0.85, drop.x, 0.32 * drop.alpha * (1 - drop.y / 14));
    drawRedApple(c, K, drop.x, drop.y, 2.75, drop.alpha);
  }
}

/* ---- minimalist pale-oak Cupertino park bench (y-up) ---- */
function drawOakBench({ c, K }) {
  groundShadow(c, K, 26, 2.8, 0, 0.42);
  const legDark = K.far('#565c62', 0.08),
    legLit = bl(K.far('#a4acb4', 0.04), K.glow, 0.2),
    oakSide = K.far('#8a6e4c', 0.09),
    oakTop = bl(K.far('#c8ab80', 0.05), K.glow, 0.22);

  // Recessed brushed-aluminum twin slab legs
  for (const lx of [-18, 15.5]) {
    c.fillStyle = css(legDark);
    c.fillRect(lx, 0, 2.6, 17.5);
    c.fillStyle = css(legLit, 0.72);
    c.fillRect(lx, 0.5, 0.9, 17);
  }
  // Horizontal shadow crossbar under seat
  c.fillStyle = css(legDark, 0.85);
  c.fillRect(-18, 14.4, 36, 1.8);

  // Slender pale-oak architectural timber slab
  c.fillStyle = css(oakSide);
  V.path([
    [-25.5, 16.2],
    [25.5, 16.2],
    [26.2, 19.8],
    [-26.2, 19.8],
  ]);
  c.fill();
  // Sunlit oak top chamfer
  c.fillStyle = css(oakTop);
  V.path([
    [-26.2, 19.4],
    [26.2, 19.4],
    [25.4, 21.4],
    [-25.4, 21.4],
  ]);
  c.fill();
  // Fine precision wood plank seam
  c.strokeStyle = css(oakSide, 0.45);
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(-25, 20.4);
  c.lineTo(25, 20.4);
  c.stroke();
}

/* ---- rounded rectangle path helper (y-up safe) ---- */
function roundRectPath(c, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.lineTo(x + w - rad, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rad);
  c.lineTo(x + w, y + h - rad);
  c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  c.lineTo(x + rad, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rad);
  c.lineTo(x, y + rad);
  c.quadraticCurveTo(x, y, x + rad, y);
  c.closePath();
}

/* ---- VisionOS frosted translucent spatial glass panel (y-up) ---- */
function drawSpatialCard(c, K, { x = 0, y = 0, w = 44, h = 28, tilt = 0, alpha = 1, shimmer = 0, motif = 'ring' } = {}) {
  if (alpha <= 0.01) return;
  const pearl = bl(K.hor, [1, 1, 1], 0.52),
    rimLit = bl(K.glow, [1, 1, 1], 0.62),
    tint = bl(K.top, [0.92, 0.96, 1], 0.68);
  c.save();
  if (alpha < 0.999) c.globalAlpha = alpha;
  c.translate(x, y);
  c.rotate(tilt);

  // Soft frosted translucent glass body
  const bg = c.createLinearGradient(-w * 0.5, h * 0.5, w * 0.5, -h * 0.5);
  bg.addColorStop(0, css(pearl, 0.24));
  bg.addColorStop(0.5, css(tint, 0.14));
  bg.addColorStop(1, css(rimLit, 0.22));
  roundRectPath(c, -w * 0.5, -h * 0.5, w, h, 5.5);
  c.fillStyle = bg;
  c.fill();

  // Soft diagonal specular sheen sweeping across glass
  c.save();
  c.clip();
  const sx = mix(-w * 0.7, w * 0.7, 0.5 + 0.45 * Math.sin(shimmer));
  const sheen = c.createLinearGradient(sx - 12, h * 0.6, sx + 12, -h * 0.6);
  sheen.addColorStop(0, css(rimLit, 0));
  sheen.addColorStop(0.5, css(rimLit, 0.24));
  sheen.addColorStop(1, css(rimLit, 0));
  c.fillStyle = sheen;
  c.fillRect(-w * 0.6, -h * 0.6, w * 1.2, h * 1.2);

  // Whisper-quiet minimalist geometric spatial motif (no text, no logos)
  c.strokeStyle = css(rimLit, 0.42);
  c.lineWidth = 0.85;
  c.lineCap = 'round';
  if (motif === 'ring') {
    c.beginPath();
    c.arc(-w * 0.16, 0.5, Math.min(w, h) * 0.24, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = css(pearl, 0.34);
    c.beginPath();
    c.moveTo(w * 0.04, 3.2);
    c.lineTo(w * 0.32, 3.2);
    c.moveTo(w * 0.04, -1.6);
    c.lineTo(w * 0.24, -1.6);
    c.stroke();
  } else {
    // Calm floating horizon / price curve glyph
    c.beginPath();
    c.moveTo(-w * 0.34, -h * 0.14);
    c.bezierCurveTo(-w * 0.12, h * 0.18, w * 0.06, -h * 0.06, w * 0.34, h * 0.16);
    c.stroke();
    c.fillStyle = css(rimLit, 0.62);
    c.beginPath();
    c.arc(w * 0.34, h * 0.16, 1.35, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();

  // Whisper-thin luminous glass rim & top specular highlight
  roundRectPath(c, -w * 0.5, -h * 0.5, w, h, 5.5);
  c.strokeStyle = css(rimLit, 0.62);
  c.lineWidth = 0.9;
  c.stroke();

  c.strokeStyle = css([1, 1, 1], 0.45);
  c.lineWidth = 0.65;
  c.beginPath();
  c.moveTo(-w * 0.5 + 6, h * 0.5 - 0.5);
  c.lineTo(w * 0.5 - 6, h * 0.5 - 0.5);
  c.stroke();

  // Subtle VisionOS bottom grab bar pill
  c.strokeStyle = css(rimLit, 0.42);
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(-w * 0.14, -h * 0.5 - 2.6);
  c.lineTo(w * 0.14, -h * 0.5 - 2.6);
  c.stroke();
  c.restore();
}

/* ---- sleek silver-and-glass Vision Pro headset silhouette drawn on his head (y-up) ---- */
function drawVisionHeadset(c, K, hx, hy, tilt = 0, alpha = 1) {
  if (alpha <= 0.01) return;
  const band = K.far('#c8cdd2', 0.05),
    aluminum = bl(K.far('#dce2e8', 0.04), K.glow, 0.18),
    glassDark = K.far('#181f28', 0.08),
    glint = bl(K.glow, [1, 1, 1], 0.55);

  c.save();
  if (alpha < 0.999) c.globalAlpha = alpha;
  c.translate(hx, hy);
  c.rotate(tilt);

  // Soft woven Solo Knit head strap wrapping calmly behind his head
  c.strokeStyle = css(band, 0.92);
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-5.4, 0.4);
  c.quadraticCurveTo(-0.8, 0.0, 2.2, 0.8);
  c.stroke();

  // Sleek anodized aluminum enclosure frame
  c.fillStyle = css(aluminum);
  roundRectPath(c, 1.0, -2.5, 5.2, 5.4, 2.2);
  c.fill();

  // Curved dark laminated front glass visor
  c.fillStyle = css(glassDark);
  roundRectPath(c, 2.2, -2.2, 4.3, 4.8, 2.0);
  c.fill();

  // Subtle curved pearl sky reflection on the smoked glass
  c.strokeStyle = css(glint, 0.72);
  c.lineWidth = 0.85;
  c.beginPath();
  c.moveTo(4.2, 1.9);
  c.quadraticCurveTo(6.0, 0.6, 5.1, -1.3);
  c.stroke();
  c.restore();
}

/* ---- sleek brushed-silver MacBook on his lap (y-up) ---- */
function drawMacBook(c, K, lx, ly, open = 1, glowStrength = 1) {
  const alu = bl(K.far('#cfd6dc', 0.04), K.glow, 0.18),
    aluDark = K.far('#7a828a', 0.08),
    screenCol = bl(K.glow, [0.95, 0.98, 1], 0.6);

  c.save();
  c.translate(lx, ly);

  // Paper-thin unibody aluminum base resting on his knees
  c.fillStyle = css(aluDark);
  V.path([
    [-6.5, -0.6],
    [6.8, -0.6],
    [6.5, 0.7],
    [-6.2, 0.7],
  ]);
  c.fill();
  c.fillStyle = css(alu);
  c.fillRect(-6.2, 0.2, 12.6, 0.85);

  // Hinged ultra-thin display lid (rotates cleanly closed when open -> 0)
  const angle = mix(0.06, 1.92, clamp(open));
  const lidLen = 10.6;
  const tx = 6.2 + Math.cos(angle) * lidLen,
    ty = 0.6 + Math.sin(angle) * lidLen;
  c.strokeStyle = css(alu);
  c.lineWidth = 1.45;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(6.2, 0.6);
  c.lineTo(tx, ty);
  c.stroke();

  // Warm soft screen luminance radiating onto his hands when open
  if (open > 0.25 && glowStrength > 0.05) {
    const g = c.createRadialGradient(4.5, 5.2, 0.5, 3.0, 5.0, 14);
    g.addColorStop(0, css(screenCol, 0.34 * open * glowStrength));
    g.addColorStop(1, css(screenCol, 0));
    c.fillStyle = g;
    c.fillRect(-11, -9, 28, 28);
  }
  c.restore();
}

export default {
  id: 'apple',
  ticker: 'AAPL',
  name: 'Apple',
  plate: { w: W, h: H, draw: plate },
  vegetation: 0.9,
  trees: 0 /* clear orchard meadow so Apple Park and Steve Jobs Theater stand in full view */,
  colours: (t, d) => step(COLOURS[t], d),
  adapt(u, { a, t, E, dt }) {
    if (a > 0.004) u.guestX = [u.uSun[0] > 0.8 ? 0.8 : 0.865, -1];
    u.appleN = E('appleN', t === 'night' ? 1 : t === 'evening' ? 0.62 : 0, dt)[0];
    u.appleM = E('appleM', t === 'morning' ? 1 : 0, dt)[0];
  },

  /* ---- 2D living foreground: both Earnings Day (k.a) and +5% Guest (k.g) ---- */
  draw(k) {
    const pose = Math.max(k.a, k.g);
    if (pose < 0.004) return;

    const busyScene = k.act?.appleScene ? 1 : 0;
    const free = 1 - clearing(k.T, busyScene);
    const treeSide = k.x > 1100 ? -1 : 1;
    const treeFade = smooth(12, 62, Math.abs(k.x - 1100));
    const treeX = clamp(k.x + treeSide * 255, 160, 1760);

    // 1. Signature Cupertino Apple Tree (both Earnings Day and +5% Guest!)
    if (free * treeFade > 0.004) {
      const bloom = k.g > 0.004 ? 0.95 : smooth(0.25, 1.4, k.d);
      const frost = k.snow || k.christmas ? 1 : 0;

      // On minus days (k.d < -1.0), a single red apple gently detaches and falls to the grass below
      let drop = null,
        hideIndex = -1;
      if (k.d < -1.0) {
        const cyc = ((k.T % 18) + 18) % 18;
        if (cyc > 2.0 && cyc < 14.5) {
          hideIndex = 2; // apple at [5, 62]
          const u = cyc - 2.0;
          const startY = 62,
            landT = 1.15;
          let ay = 2.6,
            ax = 5;
          if (u < landT) {
            const f = u / landT;
            ay = mix(startY, 2.6, f * f);
            ax = 5 + Math.sin(f * 3.1) * 1.4;
          } else if (u < landT + 0.55) {
            const b = (u - landT) / 0.55;
            ay = 2.6 + Math.sin(b * Math.PI) * 3.6;
            ax = 5 + 1.4 + b * 2.2;
          } else {
            ax = 8.6;
            ay = 2.6;
          }
          const alpha = smooth(2.0, 2.15, cyc) * (1 - smooth(12.2, 14.4, cyc));
          drop = { x: ax, y: ay, alpha };
        }
      }

      k.thing('apple-tree', {
        w: 112,
        h: 132,
        ox: 56,
        oy: 120,
        x: treeX,
        scale: 1.04,
        alpha: pose * free * treeFade,
        behind: true,
        edge: 0.45,
        key: drop ? undefined : 't|' + Math.round(bloom * 12) + '|' + frost,
        draw: (o) => drawAppleTree(o, { bloom, frost, drop, hideIndex }),
      });

      // On +5% Guest (k.g > 0.004), a crisp pair of VisionOS translucent spatial glass windows floats in open air between the tree and the man
      if (k.g > 0.004) {
        const cardX = clamp(treeX - treeSide * 108, 170, 1750);
        const bob = Math.sin(k.T * 0.85) * 3.0;
        k.thing('apple-guest-card', {
          w: 132,
          h: 80,
          ox: 66,
          oy: 40,
          x: cardX,
          y: k.groundY(cardX) - 96 + bob,
          alpha: k.g * free * treeFade,
          edge: 0.12,
          draw: ({ c, K }) => {
            drawSpatialCard(c, K, {
              x: -14 * treeSide,
              y: 6 + Math.sin(k.T * 0.9) * 1.5,
              w: 50,
              h: 31,
              tilt: -treeSide * 0.04 + Math.sin(k.T * 0.55) * 0.012,
              alpha: 0.96,
              shimmer: k.T * 0.65,
              motif: 'curve',
            });
            drawSpatialCard(c, K, {
              x: 26 * treeSide,
              y: -8 + Math.cos(k.T * 0.82) * 1.6,
              w: 34,
              h: 22,
              tilt: treeSide * 0.048,
              alpha: 0.84,
              shimmer: k.T * 0.65 + 1.5,
              motif: 'ring',
            });
          },
        });
      }
    }

    // 2. Earnings Day minimalist pale-oak Cupertino park bench with a sleek open silver MacBook resting on it
    const sd = k.x > 1340 ? -1 : 1;
    if (k.a > 0.004 && free > 0.004 && !(k.night && k.d < 3.2)) {
      const bx = clamp(k.x + sd * 92, 110, 1810);
      const macGlow = k.t === 'night' ? 1 : k.t === 'evening' ? 0.85 : 0.48;
      k.thing('apple-bench', {
        w: 72,
        h: 46,
        ox: 36,
        oy: 40,
        x: bx,
        alpha: k.a * free,
        behind: true,
        edge: 0.42,
        key: 'oak-bench-mac|' + Math.round(macGlow * 4),
        draw: (o) => {
          drawOakBench(o);
          drawMacBook(o.c, o.K, -4 * sd, 16.5, 0.94, macGlow);
        },
      });
    }

    // 3. Earnings Day plus-day floating spatial glass frames near the man (when not running appleVision)
    if (k.a > 0.004 && k.d >= 0.4 && !k.act?.appleVision && free > 0.004) {
      const vis = smooth(0.4, 1.3, k.d);
      const gx = clamp(k.x + sd * 68, 150, 1770);
      const gy = k.groundY(gx) - 82;
      k.thing('apple-ambient-glass', {
        w: 118,
        h: 72,
        ox: 59,
        oy: 36,
        x: gx,
        y: gy + Math.sin(k.T * 0.72) * 2.6,
        alpha: k.a * vis * free * 0.88,
        edge: 0.1,
        draw: ({ c, K }) => {
          drawSpatialCard(c, K, {
            x: -14 * sd,
            y: 3 + Math.sin(k.T * 0.9) * 1.6,
            w: 44,
            h: 27,
            tilt: -0.04 * sd,
            alpha: 0.95,
            shimmer: k.T * 0.55,
            motif: 'curve',
          });
          drawSpatialCard(c, K, {
            x: 24 * sd,
            y: -6 + Math.cos(k.T * 0.82) * 1.8,
            w: 32,
            h: 21,
            tilt: 0.05 * sd,
            alpha: 0.78,
            shimmer: k.T * 0.55 + 1.4,
            motif: 'ring',
          });
        },
      });
    }
  },

  /* ---- man's Apple theme sequences (2 antics) ---- */
  sequences: [
    /* Spatial moment: slips on a sleek silver-and-glass Vision Pro headset, gazes upward, pinches calmly as two luminous spatial glass windows unfold and shift */
    {
      id: 'appleVision',
      name: 'Spatial moment',
      time: 24,
      can: (s) => s.dry && s.d > -1.4 && s.d < 4.2,
      step(t, A, s) {
        const sd = s.x > 1200 ? -1 : 1;
        A.dir = sd;
        A.k = 5;
        A.appleVision = true;

        const putOn = smooth(0.4, 2.0, t) * (1 - smooth(2.2, 3.2, t));
        const wearing = smooth(1.6, 2.2, t) * (1 - smooth(21.4, 22.0, t));
        const takeOff = smooth(20.6, 21.8, t) * (1 - smooth(22.2, 23.4, t));
        const handsAtHead = Math.max(putOn, takeOff);

        const look = smooth(2.3, 3.8, t) * (1 - smooth(19.6, 21.0, t));
        const raise = smooth(2.9, 4.3, t) * (1 - smooth(19.0, 20.5, t));

        // Two calm spatial pinch-and-glide gestures
        const p1 = smooth(7.4, 8.2, t) * (1 - smooth(10.0, 10.8, t));
        const p2 = smooth(13.6, 14.4, t) * (1 - smooth(16.0, 16.8, t));
        const pinch = Math.max(p1, p2);
        const glide =
          smooth(7.8, 10.4, t) * 1.0 -
          smooth(14.0, 16.4, t) * 0.85;

        // Hat comes off smoothly while the Vision Pro rests on his head
        A.w = { hat: 1 - smooth(0.5, 1.4, t) * (1 - smooth(22.4, 23.4, t)) };

        const handRHead = [6.2, 74.2];
        const handLHead = [-4.2, 73.8];
        const handRPinch = [15.4 + glide * 2.8, 60.5 + Math.sin(t * 1.6) * 1.1 + pinch * 1.4];
        const elbowRPinch = [10.4 + glide * 1.2, 53.5 + pinch * 0.8];

        A.pose = {
          basis: 'stand',
          v: 0.72 * look,
          neck: [mix(0.3, 0.8, look), 66.5],
          head: [mix(0.5, 1.8, look), mix(75.6, 76.6, look)],
          elbowL: [mix(-10.8, -8.6, handsAtHead), mix(52.5, 64.5, handsAtHead)],
          handL: [mix(-8.6, handLHead[0], handsAtHead), mix(43.2, handLHead[1], handsAtHead)],
          elbowR: [
            mix(mix(10.8, elbowRPinch[0], raise), 9.6, handsAtHead),
            mix(mix(52.6, elbowRPinch[1], raise), 64.8, handsAtHead),
          ],
          handR: [
            mix(mix(8.8, handRPinch[0], raise), handRHead[0], handsAtHead),
            mix(mix(42.8, handRPinch[1], raise), handRHead[1], handsAtHead),
          ],
          footL: [-5.2, 1.6],
          footR: [5.8, 1.6],
        };

        // Sleek Vision Pro silhouette on his head + tiny specular pinch glint
        A.after = ({ c, K, q }) => {
          if (wearing > 0.02 || handsAtHead > 0.15) {
            const hx = mix(q.handR[0] - 1.5, q.head[0] + 0.4, wearing);
            const hy = mix(q.handR[1] + 0.5, q.head[1] + 0.5, wearing);
            const alpha = clamp(wearing + handsAtHead * 0.85, 0, 1);
            drawVisionHeadset(c, K, hx, hy, 0.12 * look, alpha);
          }
          if (pinch > 0.05 && raise > 0.5) {
            const px = q.handR[0] + 2.2,
              py = q.handR[1] + 1.2;
            const g = c.createRadialGradient(px, py, 0.2, px, py, 6.5);
            g.addColorStop(0, css(bl(K.glow, [1, 1, 1], 0.7), 0.72 * pinch));
            g.addColorStop(1, css(K.glow, 0));
            c.fillStyle = g;
            c.fillRect(px - 7, py - 7, 14, 14);
          }
        };

        // Two translucent spatial glass windows unfolding gently in the air before him
        const winAlpha = smooth(3.4, 4.8, t) * (1 - smooth(19.2, 20.6, t));
        if (winAlpha > 0.01) {
          const unfold = smooth(3.4, 5.2, t) * (1 - smooth(19.0, 20.6, t));
          const wx = clamp(s.x + sd * 68, 120, 1800);
          const wy = s.groundY(s.x) - 88;
          A.thing('apple-vision-cards', {
            w: 144,
            h: 88,
            ox: 72,
            oy: 44,
            x: wx,
            y: wy + Math.sin(t * 1.05) * 2.2,
            mirror: sd < 0,
            alpha: winAlpha,
            edge: 0.12,
            draw: ({ c, K }) => {
              const sc = 0.78 + 0.22 * unfold;
              c.save();
              c.scale(sc, sc);
              // Main curved spatial window shifts smoothly when he pinches
              drawSpatialCard(c, K, {
                x: -10 + glide * 16,
                y: 4 + Math.sin(t * 1.2) * 1.5,
                w: 54,
                h: 34,
                tilt: -0.04 + glide * 0.05,
                alpha: 0.96,
                shimmer: t * 0.8 + pinch * 1.6,
                motif: 'curve',
              });
              // Secondary floating card glides calmly in counter-motion
              drawSpatialCard(c, K, {
                x: 34 - glide * 14,
                y: -6 + Math.cos(t * 1.1) * 1.8,
                w: 36,
                h: 24,
                tilt: 0.05 - glide * 0.04,
                alpha: 0.84,
                shimmer: t * 0.8 + 1.9 + pinch * 1.2,
                motif: 'ring',
              });
              c.restore();
            },
          });
        }
      },
    },

    /* Under the apple tree: sits calmly on an oak bench with a sleek silver MacBook while a ripe red apple drops beside him; he picks it up and admires it */
    {
      id: 'appleFall',
      name: 'Under the apple tree',
      time: 20,
      can: (s) => s.dry && !s.night && s.d > -1.2 && s.d < 4,
      step(t, A, s) {
        const sd = s.x > 1160 ? -1 : 1;
        A.dir = sd;
        A.k = 4.8;
        A.appleScene = true;

        const lidOpen = 1 - smooth(6.7, 7.6, t) + smooth(17.2, 18.4, t) * 0.65;
        const leanDown = smooth(7.6, 9.0, t) * (1 - smooth(9.6, 11.2, t));
        const admire = smooth(10.6, 12.2, t) * (1 - smooth(15.6, 17.0, t));
        const setAside = smooth(16.2, 17.4, t) * (1 - smooth(17.6, 18.8, t));
        const typing = t < 6.4 ? Math.sin(t * 6.8) * 0.8 : 0;

        // Smooth seated pose with MacBook, then lean to pick up fallen apple, then hold up & admire
        const rHandX = mix(mix(mix(10.2 + typing * 0.5, 22.5, leanDown), 13.5, admire), 16.5, setAside);
        const rHandY = mix(mix(mix(30.6 + Math.abs(typing) * 0.4, 5.2, leanDown), 44.5, admire), 21.5, setAside);
        const rElbowX = mix(mix(3.2, 12.2, leanDown), 6.4, admire);
        const rElbowY = mix(mix(32.0, 21.0, leanDown), 33.8, admire);

        A.pose = {
          ...BENCH_SIT,
          neck: [mix(-4.4, 2.2, leanDown), mix(44.5, 37.0, leanDown)],
          head: [
            mix(mix(-2.4, 6.2, leanDown), -0.6, admire),
            mix(mix(53.5, 44.8, leanDown), 53.8, admire),
          ],
          shoulderL: [mix(-5.8, -0.4, leanDown), mix(41.2, 34.8, leanDown)],
          shoulderR: [mix(-2.0, 3.6, leanDown), mix(41.6, 35.2, leanDown)],
          elbowL: [mix(-0.8, 2.4, leanDown), mix(31.4, 27.6, leanDown)],
          handL: [mix(7.8 - typing * 0.4, 9.2, leanDown), mix(30.2, 26.2, leanDown)],
          elbowR: [rElbowX, rElbowY],
          handR: [rHandX, rHandY],
        };

        // Pale-oak Cupertino bench right under him
        const benchAlpha = smooth(0, 0.7, t) * (1 - smooth(19.1, 20.0, t));
        A.thing('apple-fall-bench', {
          w: 72,
          h: 40,
          ox: 36,
          oy: 34,
          x: s.x,
          y: s.groundY(s.x),
          alpha: benchAlpha,
          behind: true,
          edge: 0.42,
          key: 'oak-bench-act',
          draw: drawOakBench,
        });

        // Blooming Cupertino apple tree beside the bench
        const treeX = clamp(s.x + sd * 56, 110, 1810);
        const treeY = s.groundY(treeX);
        const detached = t >= 5.0;
        A.thing('apple-fall-tree', {
          w: 112,
          h: 132,
          ox: 56,
          oy: 120,
          x: treeX,
          y: treeY,
          mirror: sd < 0,
          alpha: benchAlpha,
          behind: true,
          edge: 0.45,
          key: 'act-tree|' + (detached ? 1 : 0),
          draw: (o) => drawAppleTree(o, { bloom: 0.85, frost: 0, hideIndex: detached ? 0 : -1 }),
        });

        // Falling crimson apple from bough to grass right beside his feet (t = 5.0 .. 9.3s)
        const onGroundOrFalling = t >= 5.0 && t < 9.35;
        if (onGroundOrFalling) {
          const u = t - 5.0;
          const startX = s.x + sd * 34;
          const startY = treeY - 61;
          const landX = s.x + sd * 24;
          const landY = s.groundY(landX) - 2.6;
          const fallT = 1.05;
          let ax = landX,
            ay = landY;
          if (u < fallT) {
            const f = u / fallT;
            ax = mix(startX, landX, f);
            ay = mix(startY, landY, f * f);
          } else if (u < fallT + 0.5) {
            const b = (u - fallT) / 0.5;
            ax = landX - sd * b * 1.4;
            ay = landY - Math.sin(b * Math.PI) * 3.8;
          } else {
            ax = landX - sd * 1.4;
            ay = landY;
          }
          A.thing('apple-fall-fruit', {
            w: 18,
            h: 18,
            ox: 9,
            oy: 9,
            x: ax,
            y: ay,
            alpha: benchAlpha,
            edge: 0.25,
            draw: ({ c, K }) => drawRedApple(c, K, 0, 0, 2.8, 1),
          });
        }

        // Sleek silver MacBook on his lap + red apple in his hand while admiring, then resting on the oak bench
        A.after = ({ c, K, q }) => {
          drawMacBook(c, K, 9.6, 26.8, lidOpen, 0.9);
          if (t >= 9.2 && t < 17.4) {
            drawRedApple(c, K, q.handR[0] + 1.4, q.handR[1] + 2.2, 2.8, 1);
          } else if (t >= 17.4) {
            // Apple resting serenely on the oak bench beside him
            drawRedApple(c, K, 18.2, 23.6, 2.8, benchAlpha);
          }
        };
      },
    },
  ],

  /* ---- GLSL hooks: all identifiers strictly prefixed with apple ---- */
  glsl: {
    front: `uniform float appleN,appleM;vec4 appleG=vec4(0.);
vec4 appleQ(vec2 p,float l){return textureLod(uPlate,vec2(p.x,${H}.-p.y)/vec2(${W}.,${H}.),l);}
/* Apple Park ("The Ring") and Steve Jobs Theater in the Cupertino orchard valley. Plate: r lightness, g haze, b warm interior light, a coverage */
vec4 appleFront(vec4 F,vec2 uv,float a,float g){appleG=vec4(0.);if(a<.004)return F;
 vec2 p=vec2((uv.x*1920.-(${PARK.x}.))*${PARK.m},${PARK.h}.-(uv.y-uH)*1080.*${PARK.m});
 if(p.y<1.||p.x<1.||p.x>${W - 1}.)return F;
 p.y=min(p.y,${PARK.h - 1}.);
 vec4 t=appleQ(p,.25);if(t.a<.004)return F;
 float X=(uv.x-uSun.x)*1.778,n=exp(-X*X*2.1),gl=1.-exp(-n*uGlow*1.45);
 vec3 air=mix(uHor,uGlowC,gl*.60),k=t.rgb/t.a;
 /* directional California light wrapping smoothly around the curved Ring and floating Theater disc */
 float s1=clamp((uv.x-.42)*3.8,-1.,1.)*sign(uSun.x-.42);
 float v=clamp(k.r*(1.+.16*s1*smoothstep(.28,.55,k.r)),0.,1.),kl=smoothstep(.60,.96,k.r);
 vec3 mo=mix(uFar,uLand,.64);
 vec3 ly=mix(mix(uHor,vec3(1.),.32*(1.-.85*appleN)),uGlowC,.22+.48*n);
 vec3 s=mix(mo,ly*mix(1.,.64,appleN),v);
 /* crisp anodized aluminum / white louver canopy highlight catching the horizon glow */
 s+=uGlowC*kl*(.07+.18*n)*(1.-.68*appleN)*(1.-.45*uDown)*(1.-.4*s);
 /* atmospheric Cupertino orchard haze */
 s=mix(s,mix(uFar,air,mix(.46,1.,smoothstep(.22,.44,k.r))),clamp(k.g*(1.+.34*uDown)+.09*gl*n+.04*appleM,0.,1.));
 /* warm studio interior glow along Apple Park glass floors and Steve Jobs Theater glass cylinder */
 vec3 warm=mix(vec3(1.,.74,.40),vec3(1.,.92,.76),kl);
 s+=warm*k.b*mix(mix(.32,.14,kl),1.05,appleN)*(1.-.28*uDown)*(1.-.50*s);
 if(appleN>.02&&p.x>220.&&p.x<1720.&&p.y<360.){
  s+=vec3(1.,.76,.44)*appleQ(p,3.8).b*.46*appleN*(1.-.45*uDown)*(1.-s);
 }
 appleG=vec4(s,t.a*a);return appleG;}
`,
    water: `vec3 appleWater(vec3 c,vec2 uv,float a,float g){if(a<.004)return c;
 float d=uH-uv.y,w=(vn(vec2(uv.x*64.,d*260.+uT*.42))-.5)*min(d*.09,.0035);
 /* calm reflection of Apple Park and Steve Jobs Theater in sunken minus-day water */
 c=mix(c,appleG.rgb*(.92-.28*d),appleG.a*.82*smoothstep(.30,.018,d));
 if(appleN>.04){
  float rx=exp(-pow((uv.x-.355+w)*6.5,2.))+exp(-pow((uv.x-.599+w)*15.,2.))*.85;
  c+=vec3(1.,.80,.50)*rx*appleN*smoothstep(.24,.01,d)*smoothstep(.0,.025,d)*(.06+.05*vn(vec2(uv.x*90.,d*180.-uT*.6)))*a;
 }
 return c;}
`,
    land: `/* foreground stock layers sculpted into satin ceramic / brushed-anodized terraces with hair-thin silver-pearl bevels along every layer boundary */
vec3 appleLand(vec3 L,vec2 uv,float dp,float a,float g){if(a<.004||dp>.35)return L;
 float hj=max(uv.y+dp-(uH-.236),.02),s=1.-dp/hj,X=(uv.x-uSun.x)*1.778,n=exp(-X*X*1.55);
 vec4 k=P(uv.x,4),m=k.w<.985?P(uv.x,5):vec4(2.);
 float bev=0.,cham=0.;
 for(int i=0;i<7;i++){
  float b=i<4?k[i]:m[i-4];if(b>.985)break;
  float w=smoothstep(.985,.93,b)*smoothstep(.0,.04,b);if(w<=0.)continue;
  float d=(s-b)*hj*1080.;
  /* hair-thin precision-milled silver-pearl bevel along the upper edge and delicate recessed chamfer below */
  bev=max(bev,w*smoothstep(-1.2,1.6,d)*exp(-max(d,0.)*.22));
  cham=max(cham,w*smoothstep(1.8,-4.5,d)*exp(min(d,0.)*.045));
 }
 float away=smoothstep(.35,.18,dp)*smoothstep(.15,.27,uv.y);
 float lum=dot(L,vec3(.299,.587,.114));
 /* silky brushed-anodized / satin-ceramic sheen catching the horizon light without washing out bottom tickers */
 vec3 ceramic=mix(uLand*1.08,mix(uFar,uHor,.48)*max(lum*1.25,.14),.28+.18*n);
 vec3 o=mix(L,ceramic,(.34-.12*appleN)*(1.-uMeadow*.6)*smoothstep(.0,.04,dp)*away);
 o*=1.-.22*cham*away;
 vec3 silver=mix(mix(uHor,vec3(.96,.97,1.),.48*(1.-.55*appleN)),uGlowC,.30+.45*n);
 o+=silver*bev*(.075+.16*n)*away*(1.-.50*uDown)*(1.-.65*o);
 /* whisper-fine precision edge highlight along the top milled contour */
 o+=silver*exp(-dp*280.)*(.04+.08*n)*away*(1.-.55*uDown)*(1.-.6*o);
 return mix(L,o,a);}
`,
    air: `float appleRBox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
/* subtle pearlescent Cupertino optical air sheen above the horizon — clean and non-intrusive, letting 2D spatial cards and architecture shine */
vec3 appleAir(vec3 c,vec2 uv,float yc,float a,float g){
 float str=max(a*.55,g*.45);
 if(str<.004||uv.y<max(yc,uH)+.01)return c;
 float X=(uv.x-uSun.x)*1.778,n=exp(-X*X*1.6);
 float band=exp(-pow((uv.y-uH-.065)*9.5,2.))*smoothstep(max(yc,uH),max(yc,uH)+.03,uv.y)*smoothstep(.74,.58,uv.y);
 vec3 pearl=mix(uHor,vec3(.98,.985,1.),.5*(1.-.45*appleN));
 return c+mix(pearl,uGlowC,.42)*band*(.028+.052*n)*str*(1.-.6*uDown);}
`,
  },
};
