// Amazon. Report day: Seattle and Puget Sound in calm Pacific silver-slate mist. The three intersecting Catalan glass domes of The Spheres
// glow warmly with their cloud-forest canopy along the evergreen waterfront, while distant Elliott Bay harbor cranes and a serene container ship
// drift softly in the haze. Overhead and along the meadow, a quiet Prime Air MK30 hexacopter glides down a curved arc to set a warm kraft parcel
// on the grass. Guest (+5%): the Prime Air drone visits the ordinary landscape to deliver a small parcel beside the man.
import { V } from '../man.js';
import { W, H, draw as plate, BAY } from './amazon-plate.js';
import { step } from './figure.js';

const { clamp, mix, smooth, css, bl } = V;

/* ---- colours: Pacific Northwest silver-slate, Douglas-fir evergreen and warm amber-lantern / kraft-honey glow ---- */
const S = (top, mid, hor, glow, g, land, far, mist) => ({ sky: [top, mid, hor], glow, g, land, far, mist });
const COLOURS = {
  day: [
    [-6.5, S('#0c1114', '#1e272b', '#3a4549', '#8a989b', 0.08, '#060909', '#192124', '#384347')],
    [-4, S('#151e24', '#334249', '#647378', '#a8b3b4', 0.14, '#0a0f10', '#2a363b', '#5d6b70')],
    [-1.5, S('#23323b', '#566972', '#9aa6aa', '#c9cec9', 0.22, '#0f1817', '#45555a', '#919da1')],
    [-0.4, S('#2c434d', '#6e848d', '#bcc4c0', '#dfd7c4', 0.34, '#13201d', '#55696c', '#b0b8b5')],
    [0.4, S('#274d5a', '#7c9da5', '#ebdcb8', '#ffdfa2', 0.88, '#142620', '#5a7878', '#dfd2b2')],
    [1.2, S('#2a5462', '#87a8ae', '#f2e2bc', '#ffe3a6', 1.08, '#172a22', '#648382', '#e7d9b8')],
    [3.2, S('#2e5a67', '#95b2b2', '#f6e4bc', '#ffe7ac', 1.48, '#1b3025', '#738e86', '#eedfbe')],
    [5, S('#34606b', '#a4bbb6', '#f9e4b4', '#fff0ca', 2.35, '#1f3425', '#889a89', '#f4e3bc')],
  ],
  morning: [
    [-6.5, S('#0b0f13', '#1c2227', '#383d40', '#84898c', 0.08, '#060809', '#181e21', '#363b3e')],
    [-4, S('#141b22', '#303a41', '#5f6568', '#a1a3a2', 0.14, '#090d0e', '#283137', '#5a6063')],
    [-1.5, S('#202c36', '#54616a', '#959899', '#c4bfb9', 0.22, '#0e1516', '#445056', '#8d9092')],
    [-0.4, S('#293944', '#6d7a81', '#b4b2ad', '#d7cbbd', 0.36, '#121b1a', '#556165', '#a7a5a0')],
    [0.4, S('#294556', '#8c949c', '#f3d5ae', '#ffd796', 0.96, '#13211e', '#627375', '#e4c5a2')],
    [1.2, S('#2e4c5e', '#9da1a4', '#f8dcb3', '#ffdc9b', 1.18, '#162520', '#6d7e7d', '#eccea8')],
    [3.2, S('#355464', '#b0aca6', '#fce0b4', '#ffe3a6', 1.54, '#1a2923', '#7f8a82', '#f2d4ac')],
    [5, S('#3c5b69', '#c2b5a4', '#ffe0aa', '#ffefc4', 2.35, '#1f2e24', '#949686', '#f7d9ae')],
  ],
  evening: [
    [-6.5, S('#06080b', '#13171b', '#2b2d2e', '#6c7275', 0.08, '#040506', '#111518', '#292b2c')],
    [-4, S('#0b1015', '#21282e', '#464543', '#888682', 0.16, '#06090a', '#1c2328', '#42413f')],
    [-1.5, S('#121a22', '#343f46', '#6b645c', '#a9957d', 0.28, '#090e0f', '#2b353a', '#635d56')],
    [-0.4, S('#17242e', '#46545a', '#968167', '#cfa776', 0.46, '#0b1213', '#3b484c', '#887660')],
    [0.4, S('#122533', '#495e66', '#d69952', '#ffb85c', 1.18, '#0a1615', '#425758', '#be8b4e')],
    [1.2, S('#152a38', '#56696c', '#e4a658', '#ffc064', 1.44, '#0c1917', '#4d615e', '#ce9854')],
    [3.2, S('#1a303b', '#6b7268', '#efb260', '#ffce78', 1.88, '#101e1a', '#5d6b61', '#dca55c')],
    [5, S('#21363f', '#887e5e', '#f9be68', '#ffe3aa', 2.55, '#15231b', '#727660', '#ebb462')],
  ],
  night: [
    [-6.5, S('#030507', '#0a0f14', '#161e23', '#48565d', 0.06, '#020304', '#080d11', '#161d22')],
    [-4, S('#04070b', '#0f161d', '#212b33', '#617078', 0.11, '#030506', '#0d1318', '#202930')],
    [-1.5, S('#060b11', '#152029', '#2b3740', '#7c8c92', 0.16, '#040708', '#141d23', '#2b363e')],
    [-0.4, S('#081018', '#1b2a34', '#3b484d', '#a2aa9f', 0.24, '#050a0b', '#1b282d', '#3c484c')],
    [0.4, S('#05121c', '#143340', '#48605c', '#ffcf82', 0.74, '#061111', '#213a3d', '#50645e')],
    [1.2, S('#061520', '#183a47', '#526a62', '#ffd68c', 0.9, '#071413', '#264143', '#5a6e65')],
    [3.2, S('#081824', '#1d414d', '#5e786c', '#ffe09e', 1.1, '#091715', '#2e4b4c', '#667b70')],
    [5, S('#0a1b28', '#224954', '#6b8878', '#ffebb8', 1.38, '#0b1a17', '#355756', '#768d7d')],
  ],
};

/* ---- helpers ---- */
const time = (T, o, f) => (((T + f) % o) + o) % o;

const STAND = {
  basis: 'stand',
  elbowL: [-10.9, 52.6],
  handL: [-8.8, 42.6],
  elbowR: [10.9, 52.6],
  handR: [8.8, 42.6],
  footL: [-5.2, 1.6],
  footR: [5.8, 1.6],
};

function mirrorPose(p, s) {
  const full = V.pose(p);
  if (s >= 0) return { basis: 'stand', ...full };
  const r = { basis: 'stand', ...full, v: -(full.v || 0) };
  for (const k in full) if (Array.isArray(full[k])) r[k] = [-full[k][0], full[k][1]];
  return r;
}

function blendPose(a, b, w) {
  const u = clamp(w);
  const pa = V.pose(a),
    pb = V.pose(b),
    r = { basis: 'stand' };
  for (const k in pa) {
    if (k === 'basis') continue;
    if (Array.isArray(pa[k]) && Array.isArray(pb[k])) {
      r[k] = [mix(pa[k][0], pb[k][0], u), mix(pa[k][1], pb[k][1], u)];
    } else if (typeof pa[k] === 'number' && typeof pb[k] === 'number') {
      r[k] = mix(pa[k], pb[k], u);
    }
  }
  return r;
}

/* ---- 2D Props: Warm Kraft Parcel, Prime Air MK30 Hexacopter, Wooden Crate, Kindle ---- */
function drawParcel(c, K, V, { open = 0, glow = 0, ground = 1, scale = 1 } = {}) {
  const op = clamp(open),
    gl = clamp(glow);
  c.save();
  if (scale !== 1) c.scale(scale, scale);

  // Soft contact shadow on the meadow grass
  if (ground > 0.01) {
    const sh = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    c.save();
    c.translate(0.5, 0.2);
    c.scale(13.5, 2.6);
    sh.addColorStop(0, css(bl(K.land, [0, 0, 0], 0.45), 0.52 * ground));
    sh.addColorStop(1, css(K.land, 0));
    c.fillStyle = sh;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }

  const kraftFront = bl(K.far('#c6945d', 0.06), K.glow, 0.12);
  const kraftSide = K.far('#8f653c', 0.1);
  const kraftTop = bl(K.far('#dfb380', 0.04), K.glow, 0.26);
  const kraftInner = K.far('#704d2c', 0.12);
  const tapeCol = K.far('#56473a', 0.12);
  const labelCol = bl(K.far('#ede3d2', 0.06), K.glow, 0.14);

  const w = 7.4,
    h = 9.4,
    dx = 4.0,
    dy = 2.6;

  // Box interior when flaps are open (warm golden light glows from inside!)
  if (op > 0.01) {
    c.fillStyle = css(bl(kraftInner, [1, 0.84, 0.48], 0.72 * gl));
    V.path([
      [-w, h],
      [w, h],
      [w + dx, h + dy],
      [-w + dx, h + dy],
    ]);
    c.fill();

    if (gl > 0.01) {
      const gx = dx * 0.4,
        gy = h + dy * 0.5;
      const g = c.createRadialGradient(gx, gy, 1, gx, gy + 10, 26);
      g.addColorStop(0, `rgba(255,228,154,${(0.75 * gl).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(255,204,116,${(0.32 * gl).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,186,92,0)');
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-w * 0.9, h);
      c.lineTo(-w * 2.4, h + 30);
      c.lineTo(w * 2.6 + dx, h + 30);
      c.lineTo(w + dx * 0.9, h + dy);
      c.closePath();
      c.fill();
      c.restore();
    }
  }

  // Right shaded face
  c.fillStyle = css(kraftSide);
  V.path([
    [w, 0],
    [w + dx, dy],
    [w + dx, h + dy],
    [w, h],
  ]);
  c.fill();

  // Front kraft face
  c.fillStyle = css(kraftFront);
  V.path([
    [-w, 0],
    [w, 0],
    [w, h],
    [-w, h],
  ]);
  c.fill();

  // Subtle parchment shipping label on upper-left front face
  c.fillStyle = css(labelCol, 0.9);
  c.fillRect(-w + 1.6, h - 4.4, 4.4, 3.0);
  c.fillStyle = css(tapeCol, 0.45);
  c.fillRect(-w + 2.1, h - 2.3, 3.2, 0.5);
  c.fillRect(-w + 2.1, h - 3.3, 2.4, 0.5);

  // Subtle warm top lid / opening flaps
  if (op <= 0.02) {
    c.fillStyle = css(kraftTop);
    V.path([
      [-w, h],
      [w, h],
      [w + dx, h + dy],
      [-w + dx, h + dy],
    ]);
    c.fill();
    // Neat packing tape across top center seam and slightly down front
    c.fillStyle = css(tapeCol, 0.72);
    V.path([
      [-1.3, h],
      [1.3, h],
      [1.3 + dx, h + dy],
      [-1.3 + dx, h + dy],
    ]);
    c.fill();
    c.fillRect(-1.3, h - 2.3, 2.6, 2.3);
    // Warm sunlit catch-light along top front rim
    c.strokeStyle = css(bl(kraftTop, [1, 0.96, 0.84], 0.56), 0.88);
    c.lineWidth = 0.95;
    c.beginPath();
    c.moveTo(-w, h);
    c.lineTo(w, h);
    c.lineTo(w + dx, h + dy);
    c.stroke();
  } else {
    // Left and right flaps folding gracefully outward
    const ang = op * 1.48;
    const flapW = w * 0.96;
    const lx = -w - Math.cos(ang) * flapW;
    const ly = h + Math.sin(ang) * flapW;
    c.fillStyle = css(bl(kraftTop, [1, 0.86, 0.56], 0.35 * gl));
    V.path([
      [-w, h],
      [lx, ly],
      [lx + dx, ly + dy],
      [-w + dx, h + dy],
    ]);
    c.fill();
    const rx = w + Math.cos(ang) * flapW;
    const ry = h + Math.sin(ang) * flapW;
    c.fillStyle = css(bl(kraftFront, [1, 0.86, 0.56], 0.28 * gl));
    V.path([
      [w, h],
      [rx, ry],
      [rx + dx, ry + dy],
      [w + dx, h + dy],
    ]);
    c.fill();
  }

  c.restore();
}

function drawDrone(c, K, V, { T = 0, tilt = 0, carrying = 0, night = 0, dir = 1 } = {}) {
  const s = dir < 0 ? -1 : 1;
  const bodyLight = bl(K.far('#e4e9ec', 0.05), K.glow, 0.14);
  const bodyMid = K.far('#a9b3ba', 0.08);
  const bodyDark = K.far('#3a444c', 0.1);
  const armCol = K.far('#4c565e', 0.1);
  const shroudOuter = K.far('#cdd5da', 0.07);
  const shroudInner = K.far('#2e363c', 0.1);

  V.at(0, 0, tilt, () => {
    // 1. Rear pair of hexacopter arms & shrouded rotors (slightly higher & recessed in 3/4 view)
    const drawRotorUnit = (ax, ay, rx, ry, scaleR, idx, back) => {
      // Slender tapered arm from central fuselage to rotor shroud
      c.strokeStyle = css(back ? bl(armCol, [0, 0, 0], 0.22) : armCol);
      c.lineWidth = back ? 1.5 : 2.1;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(rx, ry);
      c.stroke();

      // Quiet Prime Air MK30 circular shrouded duct ring
      const rw = 8.4 * scaleR,
        rh = 2.6 * scaleR;
      c.fillStyle = css(shroudInner, back ? 0.52 : 0.72);
      c.beginPath();
      c.ellipse(rx, ry, rw, rh, 0, 0, Math.PI * 2);
      c.fill();

      c.strokeStyle = css(back ? bodyMid : shroudOuter);
      c.lineWidth = back ? 1.3 : 1.85;
      c.beginPath();
      c.ellipse(rx, ry, rw, rh, 0, 0, Math.PI * 2);
      c.stroke();

      // Subtle blurred spinning rotor disc shimmering softly above shroud
      const pulse = 0.2 + 0.09 * Math.sin(T * 46 + idx * 1.9);
      const discW = rw * (0.94 + 0.04 * Math.cos(T * 58 + idx));
      c.fillStyle = css(bl(K.hor, [1, 1, 1], 0.45), pulse);
      c.beginPath();
      c.ellipse(rx, ry + 0.9, discW, rh * 0.62, 0, 0, Math.PI * 2);
      c.fill();
      // Hub cap
      c.fillStyle = css(bodyDark);
      c.beginPath();
      c.arc(rx, ry + 0.7, 1.2 * scaleR, 0, Math.PI * 2);
      c.fill();
    };

    // Rear 2 rotors (depth back)
    drawRotorUnit(-5, 3.2, -17.5, 6.2, 0.8, 0, true);
    drawRotorUnit(5, 3.2, 17.5, 6.2, 0.8, 1, true);

    // 2. Underside landing skids & parcel bay cradle
    c.strokeStyle = css(bodyDark);
    c.lineWidth = 1.65;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-7.5, -2.5);
    c.lineTo(-9.2, -10.2);
    c.moveTo(7.5, -2.5);
    c.lineTo(9.2, -10.2);
    // Horizontal curved skid feet
    c.moveTo(-12.5, -10.4);
    c.quadraticCurveTo(-9.2, -10.8, -5.2, -10.2);
    c.moveTo(5.2, -10.2);
    c.quadraticCurveTo(9.2, -10.8, 12.5, -10.4);
    c.stroke();

    // 3. Carried warm kraft parcel tucked neatly in underside delivery bay
    if (carrying > 0.01) {
      c.save();
      c.globalAlpha = clamp(carrying);
      c.translate(-1.2, -11.4);
      drawParcel(c, K, V, { open: 0, glow: 0, ground: 0, scale: 0.78 });
      c.restore();
    }

    // 4. Mid 2 outer rotors (widest hexacopter span)
    drawRotorUnit(-10, 1.6, -26.5, 3.4, 0.96, 2, false);
    drawRotorUnit(10, 1.6, 26.5, 3.4, 0.96, 3, false);

    // 5. Central aerodynamic MK30 fuselage pod (hexagonal sleek dome)
    c.fillStyle = css(bodyDark);
    V.path([
      [-12.2, 0.4],
      [-9.5, -4.4],
      [9.5, -4.4],
      [12.2, 0.4],
    ]);
    c.fill();

    // Upper pearl-white contoured shell
    c.fillStyle = css(bodyLight);
    V.path([
      [-13.0, 0.6],
      [-10.2, 5.4, -4.8, 6.8],
      [4.8, 6.8],
      [10.2, 5.4, 13.0, 0.6],
      [9.6, -1.2],
      [-9.6, -1.2],
    ]);
    c.fill();

    // Sleek slate-graphite mid accent trim & front vision sensor lens
    c.fillStyle = css(bodyMid, 0.8);
    c.fillRect(-9.2, -0.9, 18.4, 1.5);
    c.fillStyle = css(K.far('#1d2429', 0.08));
    c.beginPath();
    c.arc(s * 9.2, 0.6, 1.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = css(bl(K.hor, [1, 1, 1], 0.5), 0.75);
    c.beginPath();
    c.arc(s * 9.6, 1.0, 0.5, 0, Math.PI * 2);
    c.fill();

    // 6. Front 2 rotors (closest in 3/4 view)
    drawRotorUnit(-6, 0.5, -15.8, -0.6, 0.92, 4, false);
    drawRotorUnit(6, 0.5, 15.8, -0.6, 0.92, 5, false);

    // 7. Tiny warm amber navigation LEDs (luminous in evening/night or dim weather)
    const led = clamp(0.28 + night * 0.72);
    const blink = 0.75 + 0.25 * Math.sin(T * 5.2);
    for (const [lx, ly] of [
      [-26.5, 1.5],
      [26.5, 1.5],
      [s * 4.5, -3.8],
    ]) {
      if (night > 0.05) {
        const g = c.createRadialGradient(lx, ly, 0.3, lx, ly, 6.5);
        g.addColorStop(0, `rgba(255,204,112,${(0.7 * night * blink).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,180,82,0)');
        c.fillStyle = g;
        c.fillRect(lx - 6.5, ly - 6.5, 13, 13);
      }
      c.fillStyle = `rgba(255,212,126,${(led * blink).toFixed(3)})`;
      c.beginPath();
      c.arc(lx, ly, 1.05, 0, Math.PI * 2);
      c.fill();
    }
  });
}

function drawDroneShadow(c, K, alt) {
  const f = clamp(1 - alt / 135);
  if (f <= 0.01) return;
  const rx = mix(10, 24, f),
    ry = mix(1.6, 3.8, f);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  c.save();
  c.scale(rx, ry);
  g.addColorStop(0, css(bl(K.land, [0, 0, 0], 0.45), 0.34 * f));
  g.addColorStop(1, css(K.land, 0));
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function drawCrate(c, K, V, alpha) {
  const a = clamp(alpha);
  if (a <= 0.005) return;
  c.save();
  c.globalAlpha = a;

  // Ground shadow
  const sh = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  c.save();
  c.translate(0, 0.3);
  c.scale(17, 3.1);
  sh.addColorStop(0, css(bl(K.land, [0, 0, 0], 0.45), 0.52));
  sh.addColorStop(1, css(K.land, 0));
  c.fillStyle = sh;
  c.fillRect(-1, -1, 2, 2);
  c.restore();

  const wood = K.far('#7a5b3e', 0.12);
  const woodLight = bl(K.far('#967350', 0.1), K.glow, 0.14);
  const woodDark = K.far('#4d3825', 0.14);

  // Crate body
  c.fillStyle = css(wood);
  c.fillRect(-12, 0.5, 24, 16.5);
  // Top plank catching sky light
  c.fillStyle = css(woodLight);
  c.fillRect(-12.6, 15.6, 25.2, 2.2);
  // Horizontal slat grooves
  c.fillStyle = css(woodDark, 0.72);
  c.fillRect(-12, 5.8, 24, 1.0);
  c.fillRect(-12, 11.0, 24, 1.0);
  // Corner vertical battens
  c.fillStyle = css(woodDark, 0.55);
  c.fillRect(-12, 0.5, 2.5, 16.5);
  c.fillRect(9.5, 0.5, 2.5, 16.5);

  c.restore();
}

function drawKindle(c, K, V, hx, hy, side, glowAmt, pagePulse) {
  const s = side < 0 ? -1 : 1;
  const gl = clamp(glowAmt);
  V.at(hx + s * 1.4, hy + 1.2, -0.32 * s, () => {
    // Soft warm paper-white light glow radiating upward onto his face and coat
    if (gl > 0.01) {
      const pulse = 1 + 0.18 * clamp(pagePulse);
      const rad = 28 * pulse;
      const g = c.createRadialGradient(-s * 1.5, 3.5, 1, -s * 5, 11, rad);
      g.addColorStop(0, `rgba(255,244,220,${(0.46 * gl * pulse).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(255,234,194,${(0.18 * gl).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,224,176,0)');
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = g;
      c.fillRect(-rad - 6, -rad + 6, rad * 2 + 12, rad * 2 + 12);
      c.restore();
    }

    // Slim charcoal e-reader casing
    c.fillStyle = css(K.far('#262c32', 0.08));
    V.path([
      [-3.8, -5.2],
      [3.8, -5.2],
      [3.8, 5.2],
      [-3.8, 5.2],
    ]);
    c.fill();

    // Warm paper-white front-lit e-ink display
    const screenCol = bl([1, 0.96, 0.88], [1, 0.99, 0.95], clamp(pagePulse));
    c.fillStyle = css(screenCol, 0.92);
    c.fillRect(-2.9, -3.7, 5.8, 7.9);

    // Delicate miniature lines of text on the e-ink page
    c.fillStyle = css(K.far('#4a4640', 0.08), 0.32 * (1 - 0.55 * clamp(pagePulse)));
    for (let i = 0; i < 5; i++) {
      const ly = 2.8 - i * 1.35;
      const lw = i === 4 ? 3.1 : 4.4;
      c.fillRect(-2.2, ly, lw, 0.45);
    }
  });
}

/* ---- Poses for Amazon's two antics ---- */
const LOOK_UP = {
  basis: 'stand',
  neck: [1.2, 66.5],
  head: [1.8, 76.2],
  shoulderL: [-6.4, 63.2],
  shoulderR: [6.8, 63.6],
  elbowL: [-10.2, 52.8],
  handL: [-7.6, 43.2],
  elbowR: [13.2, 62.0],
  handR: [10.4, 74.2],
  hip: [0, 41],
  kneeL: [-3.8, 21.5],
  kneeR: [4.2, 21.2],
  footL: [-5.2, 1.6],
  footR: [5.8, 1.6],
  hem: 12.5,
  v: 0.45,
};

const KNEEL_BOX = {
  basis: 'stand',
  neck: [5.4, 44.8],
  head: [9.4, 52.6],
  hip: [-2.4, 21.2],
  shoulderL: [1.8, 42.2],
  shoulderR: [6.2, 42.4],
  elbowL: [11.6, 33.4],
  elbowR: [14.8, 34.4],
  handL: [19.4, 22.8],
  handR: [23.0, 23.6],
  kneeL: [6.8, 3.2],
  kneeR: [11.4, 18.6],
  footL: [-9.2, 2.2],
  footR: [11.2, 1.6],
  hem: 5.5,
  v: 0.92,
};

const KNEEL_OPEN = {
  ...KNEEL_BOX,
  neck: [4.8, 45.8],
  head: [8.4, 54.4],
  elbowL: [10.8, 35.8],
  elbowR: [14.4, 36.6],
  handL: [17.4, 28.4],
  handR: [22.2, 29.0],
};

const SIT_KINDLE = {
  basis: 'sit',
  hip: [-1.4, 19.2],
  neck: [-3.4, 43.8],
  head: [-0.8, 52.4],
  shoulderL: [-5.2, 40.6],
  shoulderR: [-1.4, 40.8],
  elbowL: [0.4, 30.8],
  elbowR: [4.6, 31.6],
  handL: [9.8, 37.8],
  handR: [11.4, 39.2],
  kneeL: [11.8, 21.6],
  kneeR: [13.2, 22.6],
  footL: [14.8, 1.6],
  footR: [17.8, 1.6],
  hem: 4.5,
  v: 0.96,
};

const TURN_PAGE = {
  ...SIT_KINDLE,
  head: [-0.2, 52.2],
  elbowR: [6.2, 34.0],
  handR: [11.8, 41.6],
};

/* ---- Iconic Slate-Blue Amazon Rivian EDV 700 Electric Delivery Van ----
   Real EDV 700 proportions (~278" L x 115" H -> 2.42:1), monobox cargo silhouette, 4 stamped panel seams,
   vertical oval LED headlamp pod, subtle luminous sky-cyan fleet curve accent (original artwork, no trademarked logos).
   Origin (0, 0) at road contact centered between axles; y upwards, facing right (length ~184px). */
function drawRivianVan({ c, K }, { wheel = 0, light = 0 } = {}) {
  const sky = bl(K.top, K.hor, 0.46),
    /* signature dark slate-blue fleet paint harmoniously blended into the scene light */
    slateTop = bl(K.far('#3a5572', 0.06), K.glow, 0.22),
    slateMid = K.far('#23384e', 0.07),
    slateLow = K.far('#182738', 0.08),
    cladding = K.far('#131920', 0.06),
    glass = bl(K.far('#16202a', 0.06), sky, 0.26),
    cyanAccent = bl(K.far('#5cc2e6', 0.04), K.glow, 0.22),
    rim = bl(K.far('#aeb9c4', 0.06), K.glow, 0.16),
    lin = (x0, y0, x1, y1, stops) => {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      for (const [u, f, a] of stops) g.addColorStop(u, css(f, a ?? 1));
      return g;
    };

  // 1. Soft contact shadow on the ground
  {
    const sg = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    c.save();
    c.translate(0, 0.5);
    c.scale(98, 5.2);
    sg.addColorStop(0, css(bl(K.land, [0, 0, 0], 0.72), 0.84));
    sg.addColorStop(0.74, css(bl(K.land, [0, 0, 0], 0.58), 0.5));
    sg.addColorStop(1, css(K.land, 0));
    c.fillStyle = sg;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }

  c.lineJoin = 'round';
  c.lineCap = 'round';

  const WHEELS = [
    [-55, 14.2],
    [55, 14.2],
  ];

  // 2. Dark lower underbody chassis & wheel arch recesses
  c.fillStyle = css(cladding);
  V.path([
    [-90, 13],
    [88, 12.5],
    [91, 20],
    [-92, 20],
  ]);
  c.fill();
  for (const [wx, wy] of WHEELS) {
    c.fillStyle = css(bl(cladding, [0, 0, 0], 0.45));
    c.beginPath();
    c.arc(wx, wy, 16.4, 0, Math.PI * 2);
    c.fill();
  }

  // 3. Monobox Rivian EDV 700 cargo van body silhouette (short front overhang, tall flat roofline)
  const body = [
    [-92, 16],
    [-92.5, 68],
    [-92, 73.5, -86, 75.5],
    [62, 75.5],
    [71, 75.2, 75.5, 70.5],
    // steep aerodynamic cab windshield dropping to friendly vertical nose
    [83.5, 51, 89.5, 39],
    [92.5, 33, 92.8, 22],
    [92.2, 15.5, 87, 13.5],
    [71, 13.2],
    // front wheel arch cutout
    [69, 27.5, 55, 30.2],
    [41, 27.5, 39, 13.2],
    [-39, 13.2],
    // rear wheel arch cutout
    [-41, 27.5, -55, 30.2],
    [-69, 27.5, -71, 13.8],
    [-89, 14.2],
  ];

  c.save();
  V.path(body);
  c.clip();

  // Slate-blue metallic van body gradient
  c.fillStyle = lin(0, 76, 0, 12, [
    [0, slateTop],
    [0.14, slateMid],
    [0.64, slateMid],
    [0.86, slateLow],
    [1, cladding],
  ]);
  c.fillRect(-96, 10, 194, 68);

  // Subtle horizon sky catchlight across roof shoulder
  c.fillStyle = lin(0, 76, 0, 58, [
    [0, bl(K.glow, [1, 1, 1], 0.3), 0.34],
    [0.55, slateTop, 0.14],
    [1, slateMid, 0],
  ]);
  c.fillRect(-94, 58, 190, 20);

  // Dark matte lower protective cladding band along the bottom skirt
  c.fillStyle = css(cladding, 0.92);
  c.fillRect(-96, 10, 194, 9.6);

  // Four subtle stamped vertical structural panel seams along the EDV 700 cargo bay
  c.strokeStyle = css(slateLow, 0.62);
  c.lineWidth = 0.85;
  for (const sx of [-62, -31, 0, 31]) {
    c.beginPath();
    c.moveTo(sx, 20);
    c.lineTo(sx, 74);
    c.stroke();
  }

  // Horizontal upper beltline crease running smoothly from cab to rear
  c.strokeStyle = css(slateTop, 0.48);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-90, 42.5);
  c.lineTo(86, 41.2);
  c.stroke();

  // Iconic sweeping luminous sky-cyan side accent arc (unmistakable electric delivery fleet motif, zero text/logo)
  c.strokeStyle = css(cyanAccent, 0.78);
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(-74, 44.5);
  c.quadraticCurveTo(-22, 34.0, 24, 43.2);
  c.stroke();
  // Crisp thin secondary highlight gleam above the arc
  c.strokeStyle = css(bl(cyanAccent, [1, 1, 1], 0.45), 0.52);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-70, 46.2);
  c.quadraticCurveTo(-22, 36.4, 21, 44.8);
  c.stroke();

  c.restore();

  // 4. Flush panoramic windshield & tall curbside sliding cab door window
  const cabGlass = [
    [39.5, 43.2],
    [39.5, 67.2],
    [40.5, 69.5, 43.5, 69.8],
    [68.5, 69.8],
    [72.5, 69.4, 74.8, 65.5],
    [81.8, 48.2, 85.4, 41.8],
    [42.5, 41.8],
  ];
  c.fillStyle = lin(60, 70, 60, 41, [
    [0, bl(glass, sky, 0.36), 0.96],
    [0.5, glass, 0.96],
    [1, bl(glass, cladding, 0.4), 0.98],
  ]);
  V.path(cabGlass);
  c.fill();
  // Soft warm cab interior glow at dusk/night
  if (light > 0.25) {
    c.fillStyle = `rgba(255,212,138,${(0.16 * light).toFixed(3)})`;
    V.path(cabGlass);
    c.fill();
  }
  // Cab A-pillar divider & door handle
  c.strokeStyle = css(cladding, 0.92);
  c.lineWidth = 2.0;
  c.beginPath();
  c.moveTo(68.2, 69.8);
  c.lineTo(75.4, 41.8);
  c.stroke();
  c.strokeStyle = css(bl(slateTop, K.glow, 0.3), 0.65);
  c.lineWidth = 0.85;
  c.beginPath();
  c.moveTo(-86, 75.5);
  c.lineTo(64, 75.5);
  c.stroke();

  // 5. Friendly Rivian vertical oval LED headlight pod & vertical rear ruby LED bar
  c.fillStyle = css(cladding);
  c.beginPath();
  c.ellipse(89.5, 29.8, 2.8, 5.2, 0.08, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = `rgba(252,248,236,${(0.72 + 0.28 * light).toFixed(3)})`;
  c.lineWidth = 1.45;
  c.beginPath();
  c.ellipse(89.7, 29.8, 1.8, 3.8, 0.08, 0, Math.PI * 2);
  c.stroke();
  // Vertical ruby rear taillight bar
  c.strokeStyle = `rgba(242,68,52,${(0.55 + 0.42 * light).toFixed(3)})`;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-91.8, 26);
  c.lineTo(-91.8, 42);
  c.stroke();

  // 6. Spinning commercial EV wheels
  for (const [wx, wy] of WHEELS) {
    c.fillStyle = css(bl(cladding, [0, 0, 0], 0.35));
    c.beginPath();
    c.arc(wx, wy, 14.0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = css(bl(cladding, slateMid, 0.25));
    c.beginPath();
    c.arc(wx, wy, 9.2, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = css(rim, 0.85);
    c.lineWidth = 1.3;
    c.beginPath();
    c.arc(wx, wy, 8.8, 0, Math.PI * 2);
    c.stroke();
    c.save();
    c.translate(wx, wy);
    c.rotate(-wheel);
    c.strokeStyle = css(rim, 0.78);
    c.lineWidth = 1.45;
    for (let s = 0; s < 5; s++) {
      const a = (s * Math.PI * 2) / 5;
      c.beginPath();
      c.moveTo(Math.cos(a) * 2.2, Math.sin(a) * 2.2);
      c.lineTo(Math.cos(a) * 8.4, Math.sin(a) * 8.4);
      c.stroke();
    }
    c.restore();
    c.fillStyle = css(rim, 0.9);
    c.beginPath();
    c.arc(wx, wy, 2.2, 0, Math.PI * 2);
    c.fill();
  }
}

function drawRivianLights({ c }) {
  const g = c.createRadialGradient(0, 0, 2, 0, 0, 240);
  g.addColorStop(0, 'rgba(255,244,220,0.22)');
  g.addColorStop(0.35, 'rgba(255,242,212,0.08)');
  g.addColorStop(1, 'rgba(255,238,204,0)');
  c.fillStyle = g;
  V.path([
    [0, 4],
    [235, 22],
    [240, -34],
    [0, -4],
  ]);
  c.fill();
}

let vanShown = 1;
function placeRivianVan(k, x, alpha, sk = 0.86) {
  if (alpha <= 0.003 || !Number.isFinite(x)) return;
  const h1 = -55 * sk,
    h2 = 55 * sk,
    b = k.groundY(x + h1),
    f = k.groundY(x + h2),
    v = clamp(Math.atan2(b - f, h2 - h1), -0.36, 0.36),
    y = (b * h2 - f * h1) / (h2 - h1),
    vk = Math.round(v * 70) / 70,
    light = k.t === 'night' ? 1 : k.t === 'evening' ? 0.72 : k.d < -1.2 ? 0.68 : 0.12,
    wheel = x / (14.0 * sk),
    low = 9; /* the road runs just behind the crest: the grass hides the foot of the wheels, and the man is never run over */

  k.thing('amazonRivianVan', {
    w: 240,
    h: 112,
    ox: 118,
    oy: 96,
    x,
    y: y + low,
    scale: sk,
    alpha,
    behind: true,
    edge: 0.36,
    draw: (o) =>
      V.at(0, 0, vk, () => {
        drawRivianVan(o, { wheel, light });
        o.c.globalCompositeOperation = 'destination-out';
        o.c.fillRect(-150, -60, 300, 60 + low / sk);
        o.c.globalCompositeOperation = 'source-over';
      }),
  });
  if (light > 0.32) {
    k.thing('amazonRivianLight', {
      w: 256,
      h: 92,
      ox: 6,
      oy: 48,
      x: x + 86 * sk * Math.cos(vk) - 29 * sk * Math.sin(vk),
      y: y + low - 29 * sk * Math.cos(vk) - 86 * sk * Math.sin(vk),
      alpha: alpha * light,
      behind: true,
      edge: 0,
      key: 'rvl' + vk,
      draw: (o) => V.at(0, 0, vk, () => drawRivianLights(o)),
    });
  }
}

export default {
  id: 'amazon',
  ticker: 'AMZN',
  name: 'Amazon',
  plate: { w: W, h: H, draw: plate },
  vegetation: 0.92,
  trees: 0 /* clear Pacific waterfront vista so The Spheres stand unobstructed */,
  colours: (t, d) => step(COLOURS[t], d),
  adapt(u, { a, t, E, dt }) {
    if (a > 0.004) u.guestX = [u.uSun[0] > 0.8 ? 0.78 : 0.86, -1];
    u.amazonN = E('amazonN', t === 'night' ? 1 : t === 'evening' ? 0.62 : t === 'morning' ? 0.22 : 0, dt)[0];
  },

  /* Living 2D foreground: Slate-blue Rivian EDV electric delivery van + Prime Air MK30 drone & kraft parcel on BOTH Earnings Day (k.a) and +5% Guest (k.g) */
  draw(k) {
    const vis = Math.max(k.a, k.g);
    if (vis < 0.004) return;

    // 1. Calm Rivian EDV 700 electric delivery van gliding along the landscape ridge (~24s crossing every 56s; phase-offset puts it cleanly in view at T = 0)
    const vanPhase = time(k.T, 56, 6.2);
    /* it slips into the haze while the drone delivers, so there is only one thing to look at */
    vanShown += ((k.act?.amazonDrone ? 0 : 1) - vanShown) * 0.04;
    if (vanPhase < 24) {
      const vx = -160 + vanPhase * 96;
      const vanFade = smooth(-160, -70, vx) * (1 - smooth(1980, 2080, vx));
      placeRivianVan(k, vx, vis * vanFade * vanShown);
    }

    if (k.act?.amazonDrone) return; // yield smoothly while the amazonDelivery antic flies its own drone

    const side = k.x > 1150 ? -1 : 1;
    const dropX = clamp(k.x + side * 88, 120, 1800);
    const ground = k.groundY(dropX);
    const night = k.t === 'night' ? 1 : k.t === 'evening' ? 0.72 : k.t === 'morning' ? 0.28 : k.d < -1.2 ? 0.55 : 0.1;

    // 38s calm delivery cycle; offset +6.4s places the MK30 visibly mid-approach carrying its parcel at T = 0 (?shot)
    const u = time(k.T, 38, 6.4);

    let droneAlpha = 0,
      dx = dropX,
      alt = 180,
      tilt = 0,
      carrying = 0,
      dir = -side;

    if (u < 11) {
      // Phase 1: Graceful curved approach & descent from the Puget Sound mist
      const p = u / 11;
      const ex = 1 - Math.pow(1 - p, 2.35);
      const ey = 1 - Math.pow(1 - p, 1.85);
      dx = mix(dropX + side * 430, dropX, ex);
      alt = mix(245, 34, ey) + Math.sin(p * Math.PI) * 14;
      tilt = -side * 0.14 * (1 - smooth(0.65, 1, p));
      carrying = 1;
      droneAlpha = smooth(0, 1.8, u);
      dir = -side;
    } else if (u < 15.2) {
      // Phase 2: Calm hover, gentle vertical touchdown and parcel release
      const p = smooth(11, 13.2, u);
      dx = dropX + Math.sin(k.T * 1.9) * 1.1;
      alt = mix(34, 15, p) + Math.sin(k.T * 2.6) * 0.7;
      tilt = Math.sin(k.T * 1.7) * 0.015;
      carrying = 1 - smooth(13.1, 13.6, u);
      droneAlpha = 1;
      dir = -side;
    } else if (u < 24.5) {
      // Phase 3: Empty drone climbs back into the mist the way it came, never over the man's head or umbrella
      const p = clamp((u - 15.2) / 9.3);
      const ex = Math.pow(p, 1.65);
      const ey = Math.pow(p, 1.35);
      dx = mix(dropX, dropX + side * 260, ex);
      alt = mix(15, 285, ey);
      tilt = side * 0.13 * smooth(0.05, 0.35, p);
      carrying = 0;
      droneAlpha = 1 - smooth(21.2, 24.5, u);
      dir = side;
    }

    // Parcel resting peacefully on the meadow grass after release
    const parcelAlpha = smooth(13.1, 13.6, u) * (1 - smooth(34.5, 36.8, u));
    if (parcelAlpha > 0.004) {
      k.thing('amazonParcel', {
        w: 56,
        h: 48,
        ox: 28,
        oy: 40,
        x: dropX,
        y: ground,
        alpha: vis * parcelAlpha,
        edge: 0.52,
        key: 'p' + Math.round(parcelAlpha * 10),
        draw: ({ c, K, V }) => drawParcel(c, K, V, { open: 0, glow: 0, ground: 1 }),
      });
    }

    if (droneAlpha > 0.004) {
      const groundHere = k.groundY(clamp(dx, 20, 1900));
      if (alt < 130) {
        k.thing('amazonDroneShadow', {
          w: 68,
          h: 22,
          ox: 34,
          oy: 11,
          x: dx,
          y: groundHere,
          alpha: vis * droneAlpha,
          behind: true,
          edge: 0,
          draw: ({ c, K }) => drawDroneShadow(c, K, alt),
        });
      }
      k.thing('amazonDrone', {
        w: 108,
        h: 72,
        ox: 54,
        oy: 34,
        x: dx,
        y: groundHere - alt,
        alpha: vis * droneAlpha,
        edge: 0.45,
        draw: ({ c, K, T, V }) => drawDrone(c, K, V, { T, tilt, carrying, night, dir }),
      });
    }
  },

  sequences: [
    /* 1. Special delivery (~26s): Prime Air MK30 glides down and drops a neat kraft parcel right beside the man;
       he watches it climb away, kneels to open the box, and a soft warm golden light glows up onto his face */
    {
      id: 'amazonDelivery',
      name: 'Special delivery',
      time: 26,
      can: (s) => s.d > -1.4 && s.d < 4.2 && !s.night,
      step(t, A, s) {
        A.k = 3.2;
        A.amazonDrone = true;
        const side = s.x > 1150 ? -1 : 1;
        const dropX = clamp(s.x + side * 42, 100, 1820);
        const ground = s.groundY(dropX);
        const night = s.t === 'night' ? 1 : s.t === 'evening' ? 0.72 : s.t === 'morning' ? 0.25 : 0.1;

        // Drone trajectory (0..13.5s)
        let dx = dropX,
          alt = 210,
          tilt = 0,
          carrying = 1,
          droneA = 0;
        if (t < 6.0) {
          const p = t / 6.0;
          dx = mix(dropX + side * 320, dropX, 1 - Math.pow(1 - p, 2.3));
          alt = mix(220, 26, 1 - Math.pow(1 - p, 1.85)) + Math.sin(p * Math.PI) * 10;
          tilt = -side * 0.14 * (1 - smooth(0.65, 1, p));
          carrying = 1;
          droneA = smooth(0, 1.1, t);
        } else if (t < 8.4) {
          const p = smooth(6.0, 7.4, t);
          dx = dropX + Math.sin(t * 2.2) * 0.8;
          alt = mix(26, 14, p);
          tilt = 0;
          carrying = 1 - smooth(7.3, 7.7, t);
          droneA = 1;
        } else if (t < 13.8) {
          const p = clamp((t - 8.4) / 5.4);
          dx = mix(dropX, dropX - side * 220, Math.pow(p, 1.6));
          alt = mix(14, 250, Math.pow(p, 1.35));
          tilt = side * 0.13 * smooth(0.05, 0.35, p);
          carrying = 0;
          droneA = 1 - smooth(11.6, 13.8, t);
        }

        if (droneA > 0.004) {
          const gHere = s.groundY(clamp(dx, 20, 1900));
          if (alt < 125) {
            A.thing('amazonActShadow', {
              w: 68,
              h: 22,
              ox: 34,
              oy: 11,
              x: dx,
              y: gHere,
              alpha: droneA,
              behind: true,
              edge: 0,
              draw: ({ c, K }) => drawDroneShadow(c, K, alt),
            });
          }
          A.thing('amazonActDrone', {
            w: 108,
            h: 72,
            ox: 54,
            oy: 34,
            x: dx,
            y: gHere - alt,
            alpha: droneA,
            edge: 0.45,
            draw: ({ c, K, T, V }) => drawDrone(c, K, V, { T, tilt, carrying, night, dir: -side }),
          });
        }

        // Parcel sits on ground from t = 7.3s until end of antic, opening smoothly at t = 12.2..21.4s
        const parcelA = smooth(7.3, 7.7, t) * (1 - smooth(24.6, 26.0, t));
        const open = smooth(12.2, 13.8, t) * (1 - smooth(21.0, 22.4, t));
        const glow = smooth(12.5, 14.2, t) * (1 - smooth(20.8, 22.2, t)) * (0.92 + 0.08 * Math.sin(t * 2.4));

        if (parcelA > 0.004) {
          A.thing('amazonActParcel', {
            w: 84,
            h: 82,
            ox: 42,
            oy: 70,
            x: dropX,
            y: ground,
            alpha: parcelA,
            edge: 0.45,
            draw: ({ c, K, V }) => drawParcel(c, K, V, { open, glow, ground: 1 }),
          });
        }

        // Man's choreography: look up at drone -> step closer & kneel -> open box in warm golden glow -> rise calmly
        const stepIn = smooth(9.2, 10.6, t) * (1 - smooth(23.0, 24.6, t));
        A.x = side * 12 * stepIn;

        const lookW = smooth(1.0, 2.2, t) * (1 - smooth(8.8, 10.0, t));
        const kneelW = smooth(9.8, 11.4, t) * (1 - smooth(22.6, 24.2, t));
        const openW = smooth(12.2, 13.6, t) * (1 - smooth(20.8, 22.2, t));

        let pose = STAND;
        if (kneelW > 0.001) {
          const kPose = blendPose(KNEEL_BOX, KNEEL_OPEN, openW);
          pose = blendPose(STAND, mirrorPose(kPose, side), kneelW);
        } else if (lookW > 0.001) {
          pose = blendPose(STAND, mirrorPose(LOOK_UP, side), lookW);
        }
        A.pose = pose;

        // Soft warm golden light glowing gently up onto his face and coat from inside the open parcel
        if (glow > 0.01) {
          A.after = ({ c, q }) => {
            const fx = q.head[0] + side * 2.5,
              fy = q.head[1] - 4.0;
            const g = c.createRadialGradient(fx + side * 6, fy - 12, 2, fx, fy, 34);
            g.addColorStop(0, `rgba(255,224,142,${(0.42 * glow).toFixed(3)})`);
            g.addColorStop(0.5, `rgba(255,200,108,${(0.18 * glow).toFixed(3)})`);
            g.addColorStop(1, 'rgba(255,184,84,0)');
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.fillStyle = g;
            c.fillRect(fx - 36, fy - 36, 72, 72);
            c.restore();
          };
        }
      },
    },

    /* 2. Reading by Kindle light (~22s): sits calmly on a small wooden crate with a slim Kindle e-reader,
       casting a soft warm paper-white glow onto his coat and face as he slowly turns a page */
    {
      id: 'amazonRead',
      name: 'Reading by Kindle light',
      time: 22,
      can: (s) => s.d > -1.2 && s.d < 4.2 && !s.night,
      step(t, A, s) {
        A.k = 3.0;
        const side = s.x > 1150 ? -1 : 1;
        const crateA = smooth(0, 1.3, t) * (1 - smooth(20.4, 21.8, t));
        const sitW = smooth(0.4, 1.9, t) * (1 - smooth(19.6, 21.2, t));
        const turn1 = smooth(7.8, 8.6, t) * (1 - smooth(9.1, 9.9, t));
        const turn2 = smooth(14.4, 15.2, t) * (1 - smooth(15.7, 16.5, t));
        const turnW = clamp(turn1 + turn2);
        const pageFlash =
          smooth(8.4, 8.85, t) * (1 - smooth(8.85, 9.5, t)) + smooth(15.0, 15.45, t) * (1 - smooth(15.45, 16.1, t));

        const readPose = blendPose(SIT_KINDLE, TURN_PAGE, turnW);
        A.pose = blendPose(STAND, mirrorPose(readPose, side), sitW);

        // Wooden crate seated neatly beneath him
        A.before = ({ c, K, V }) => drawCrate(c, K, V, crateA);

        // Slim Kindle e-reader in his hands casting soft warm paper-white light on his coat and face
        const kindleA = smooth(1.2, 2.2, t) * (1 - smooth(19.0, 20.1, t));
        if (kindleA > 0.005) {
          const dimBoost = s.t === 'night' ? 1.0 : s.t === 'evening' ? 0.85 : s.t === 'morning' ? 0.65 : 0.48;
          A.after = ({ c, K, q, V }) => {
            c.save();
            c.globalAlpha = kindleA;
            const hx = mix(q.handL[0], q.handR[0], 0.55);
            const hy = mix(q.handL[1], q.handR[1], 0.55);
            drawKindle(c, K, V, hx, hy, side, dimBoost, pageFlash);
            c.restore();
          };
        }
      },
    },
  ],

  glsl: {
    front: `uniform float amazonN;vec4 amazonG=vec4(0.);
vec4 amazonQ(vec2 p,float l){return textureLod(uPlate,vec2(p.x,${H}.-p.y)/vec2(${W}.,${H}.),l);}
/* The Amazon Spheres & Seattle Puget Sound waterfront: r = glass/steel tone, g = Pacific mist, b = warm botanical interior lantern glow, a = coverage */
vec4 amazonFront(vec4 F,vec2 uv,float a,float g){amazonG=vec4(0.);if(a<.004)return F;
 vec2 p=vec2((uv.x*1920.-(${BAY.x}.))*${BAY.m},${BAY.h}.-(uv.y-uH)*1080.*${BAY.m});
 if(p.y<1.||p.x<1.||p.x>${W - 1}.)return F;p.y=min(p.y,${BAY.h - 1}.);
 vec4 t=amazonQ(p,.25);if(t.a<.004)return F;
 float X=(uv.x-uSun.x)*1.778,n=exp(-X*X*2.2),gl=1.-exp(-n*uGlow*1.5);
 vec3 air=mix(uHor,uGlowC,gl*.58),k=t.rgb/t.a;
 float sd=clamp((uv.x-.34)*4.5,-1.,1.)*sign(uSun.x-.34),v=clamp(k.r*(1.+.16*sd*smoothstep(.32,.62,k.r)),0.,1.);
 vec3 mo=mix(uFar,uLand,.64),ly=mix(mix(uHor,vec3(.92,.96,1.),.30*(1.-.82*amazonN)),uGlowC,.18+.42*n);
 vec3 s=mix(mo,ly*mix(1.,.64,amazonN),v);
 s=mix(s,mix(uFar,air,mix(.48,.96,smoothstep(.20,.50,k.r))),clamp(k.g*(1.+.30*uDown)+.08*gl*n,0.,1.));
 /* warm botanical conservatory amber-green glow shining through the Catalan glass domes */
 vec3 bot=mix(vec3(.84,.68,.30),vec3(1.,.84,.48),smoothstep(.25,.85,k.b));
 s+=bot*k.b*mix(.34,1.06,amazonN)*(1.-.24*uDown)*(1.-.48*s);
 if(amazonN>.02&&p.x>360.&&p.x<1040.&&p.y>140.&&p.y<${BAY.h - 2}.)
  s+=vec3(1.,.76,.38)*amazonQ(p,4.).b*.44*amazonN*(1.-.42*uDown)*(1.-s);
 amazonG=vec4(s,t.a*a);return amazonG;}
`,
    water: `/* Shimmering Puget Sound reflection of the three glowing glass domes in sunken water */
vec3 amazonWater(vec3 c,vec2 uv,float a,float g){if(a<.004)return c;
 float d=uH-uv.y,w=vn(vec2(uv.x*68.,d*260.+uT*.45))-.5;
 c=mix(c,amazonG.rgb*(.92-.28*d),amazonG.a*.86*smoothstep(.32,.015,d));
 float dx=(uv.x-.34)*7.5,shimmer=exp(-dx*dx)*exp(-d*11.)*smoothstep(0.,.022,d)*smoothstep(-.12,.36,w);
 c+=vec3(1.,.80,.46)*shimmer*(.14+.56*amazonN)*(1.-.38*uDown)*a;
 return c;}
`,
    land: `/* Warm Pacific Northwest mossy-evergreen + kraft-earth depth on foreground stock layers with amber-honey rim light near uSun */
vec3 amazonLand(vec3 L,vec2 uv,float dp,float a,float g){if(a<.004||dp>.35)return L;
 float hj=max(uv.y+dp-(uH-.236),.02),s=1.-dp/hj,X=(uv.x-uSun.x)*1.778,n=exp(-X*X*1.65);
 vec4 k=P(uv.x,4),m=k.w<.985?P(uv.x,5):vec4(2.);float ov=0.,un=0.;
 for(int i=0;i<7;i++){float b=i<4?k[i]:m[i-4];if(b>.985)break;float w=smoothstep(.985,.93,b)*smoothstep(.0,.04,b);if(w<=0.)continue;
  float d=(s-b)*hj*1080.;ov=max(ov,w*smoothstep(-2.,4.,d)*exp(-max(d,0.)*.078));un=max(un,w*smoothstep(4.,-6.,d)*exp(min(d,0.)*.030));}
 float away=smoothstep(.34,.17,dp),l=dot(L,vec3(.3,.59,.11));
 vec3 moss=vec3(.78,.94,.72),kraft=vec3(1.04,.88,.68);
 vec3 tint=mix(moss,kraft,smoothstep(.04,.22,dp));
 vec3 o=mix(L,tint*l*1.02,(.36-.12*amazonN)*(1.-uMeadow*.65)*smoothstep(.0,.045,dp)*away);
 o*=1.-.22*un*away;
 o+=mix(uHor,vec3(1.,.82,.50),.38+.45*n)*ov*(.04+.13*n)*away*(1.-.52*uDown)*(1.-o);
 return mix(L,o,a);}
`,
    air: `/* Serene whisper-thin amber-gold flight-path arc (gentle smile curve) in the Puget Sound mist on plus days */
vec3 amazonAir(vec3 c,vec2 uv,float yc,float a,float g){if(a<.004||uUp<=.15)return c;
 float above=smoothstep(-.0006,.0016,uv.y-max(yc,uH));if(above<=0.)return c;
 float s=(uv.x-.51)/.27;if(abs(s)>1.06)return c;
 float arcY=uH+.118+.072*s*s,dy=(uv.y-arcY)*1080.;
 float env=smoothstep(-1.02,-.58,s)*smoothstep(1.02,.52,s);
 float dash=.48+.52*smoothstep(.0,.55,sin(s*38.-uT*2.2));
 float line=exp(-dy*dy*.32)*dash+exp(-dy*dy*.018)*.18;
 float str=a*smoothstep(.15,.55,uUp)*above*env*(1.-.45*uDown)*(.16+.12*amazonN);
 vec3 col=mix(uGlowC,vec3(1.,.84,.50),.52);
 return mix(c,min(c+col*line*str,vec3(1.)),clamp(line*str*2.4,0.,1.));}
`,
  },
};
