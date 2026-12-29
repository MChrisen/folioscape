// Google's plate: Google Bay View (BIG + Heatherwick Studio) set along the calm flat wetlands and bayfront of Mountain View.
// Channel encoding (matching Folioscape's front-plate convention):
//   r = surface lightness, g = atmospheric haze, b = warm clerestory interior light / dragonscale photovoltaic shimmer, a = coverage.
// Everything man-made sits strictly level along the bay edge, while the wetlands and marsh channels dissolve softly into haze at left and right.
import { clamp, mix, smooth, rng } from './relief.js';

export const W = 2048,
  H = 512,
  BAY = { h: 512, m: 1.04, x: -24 };

const rgb = (t, d, l = 0, a = 1) =>
  `rgba(${Math.round(clamp(t) * 255)},${Math.round(clamp(d) * 255)},${Math.round(clamp(l) * 255)},${a})`;

/* smooth catenary curve sampling between two endpoints with a controlled sag/pull */
function catenaryPoints(x0, y0, x1, y1, sag, steps = 22) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = mix(x0, x1, u);
    const linY = mix(y0, y1, u);
    /* parabolic-catenary blend: taut near peaks, buoyant swoop near eaves */
    const curve = 4 * u * (1 - u);
    const y = linY + sag * Math.pow(curve, 1.08);
    pts.push([x, y]);
  }
  return pts;
}

/* builds the outer silhouette of a multi-peaked BIG/Heatherwick catenary tent pavilion */
function canopyProfile(x0, x1, yEaveL, yEaveR, peaks, eaveArch = 6) {
  const top = [];
  const anchors = [[x0, yEaveL], ...peaks, [x1, yEaveR]];
  for (let i = 0; i < anchors.length - 1; i++) {
    const [ax, ay] = anchors[i],
      [bx, by] = anchors[i + 1];
    const isOuterLeft = i === 0;
    const isOuterRight = i === anchors.length - 2;
    /* outer flanks swoop inward with positive sag (dipping catenary), interior saddles dip gently */
    const sag = isOuterLeft || isOuterRight ? Math.abs(by - ay) * 0.24 : Math.max(8, (bx - ax) * 0.085);
    const seg = catenaryPoints(ax, ay, bx, by, sag, 20);
    if (i > 0) seg.shift();
    top.push(...seg);
  }
  /* buoyant arched lower eave line sweeping cleanly from right eave tip back to left eave tip */
  const bottom = [];
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = mix(x1, x0, u);
    const arch = Math.sin(u * Math.PI) * eaveArch;
    /* subtle scalloped wave along the lower eave beneath multi-peak bays */
    const scallop = peaks.length > 1 ? Math.sin(u * Math.PI * peaks.length) * 2.4 : 0;
    const y = mix(yEaveR, yEaveL, u) - arch + scallop;
    bottom.push([x, y]);
  }
  return { top, bottom };
}

/* samples the top catenary ridge y at any x along a polyline */
function samplePolylineY(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i],
      [x1, y1] = pts[i + 1];
    if (x >= x0 && x <= x1) {
      const t = (x - x0) / Math.max(1e-4, x1 - x0);
      return mix(y0, y1, t);
    }
  }
  return pts[pts.length - 1][1];
}

/* draws one Google Bay View catenary canopy pavilion with clerestory glass and dragonscale solar shingles */
function drawPavilion(g, cfg) {
  const {
    x0,
    x1,
    yBase,
    yEaveL,
    yEaveR,
    peaks,
    haze,
    inset = 20,
    eaveArch = 6,
    shingleRows = 11,
    lightScale = 1,
    seed = 1,
  } = cfg;
  const r = rng(seed);
  const { top, bottom } = canopyProfile(x0, x1, yEaveL, yEaveR, peaks, eaveArch);
  const yPeakMin = Math.min(...peaks.map((p) => p[1]));

  /* 1. Soft architectural ground contact shadow */
  {
    const sg = g.createLinearGradient(0, yBase - 3, 0, yBase + 6);
    sg.addColorStop(0, rgb(0.08, haze, 0, 0.72));
    sg.addColorStop(1, rgb(0.14, haze, 0, 0));
    g.fillStyle = sg;
    g.fillRect(x0 + inset * 0.4, yBase - 2, x1 - x0 - inset * 0.8, 8);
  }

  /* 2. Tall recessed clerestory glass facade tucked cleanly beneath the swooping eaves */
  const gx0 = x0 + inset,
    gx1 = x1 - inset,
    gw = gx1 - gx0,
    gyTop = Math.min(yEaveL, yEaveR) - eaveArch - 2;
  {
    /* base warm architectural interior glow gradient */
    const fg = g.createLinearGradient(0, gyTop, 0, yBase);
    fg.addColorStop(0, rgb(0.16, haze * 0.9, 0.36 * lightScale));
    fg.addColorStop(0.28, rgb(0.28, haze * 0.82, 0.84 * lightScale));
    fg.addColorStop(0.68, rgb(0.36, haze * 0.78, 0.96 * lightScale));
    fg.addColorStop(1, rgb(0.22, haze * 0.82, 0.62 * lightScale));
    g.fillStyle = fg;
    g.fillRect(gx0, gyTop, gw, yBase - gyTop);

    /* soft studio bay variations across the interior glass so it feels inhabited */
    const bays = Math.max(5, Math.round(gw / 32));
    for (let i = 0; i < bays; i++) {
      const bx = gx0 + (i / bays) * gw,
        bw = gw / bays;
      const lit = 0.55 + 0.45 * r();
      const bg = g.createLinearGradient(bx, gyTop, bx, yBase);
      bg.addColorStop(0, rgb(0.22, haze * 0.84, 0.45 * lit * lightScale, 0.35));
      bg.addColorStop(0.55, rgb(0.4, haze * 0.76, 0.98 * lit * lightScale, 0.45));
      bg.addColorStop(1, rgb(0.24, haze * 0.8, 0.6 * lit * lightScale, 0.3));
      g.fillStyle = bg;
      g.fillRect(bx + 1, gyTop + 2, bw - 2, yBase - gyTop - 2);
    }

    /* recessed interior mezzanine floor slab */
    const slabY = mix(gyTop, yBase, 0.54);
    g.fillStyle = rgb(0.13, haze * 0.92, 0.08, 0.88);
    g.fillRect(gx0, slabY, gw, 2.4);
    /* subtle interior ceiling soffit bounce just below the eave */
    g.fillStyle = rgb(0.42, haze * 0.78, 0.65 * lightScale, 0.34);
    g.fillRect(gx0, slabY + 2.4, gw, 2.2);

    /* crisp vertical structural steel mullions */
    const mullions = Math.max(8, Math.round(gw / 15));
    g.fillStyle = rgb(0.1, haze * 0.94, 0.04, 0.86);
    for (let i = 0; i <= mullions; i++) {
      const mx = gx0 + (i / mullions) * gw;
      const mw = i % 4 === 0 ? 1.8 : 0.95;
      g.fillRect(mx - mw * 0.5, gyTop, mw, yBase - gyTop);
    }

    /* slender architectural colonnade plinth at ground floor */
    g.fillStyle = rgb(0.16, haze * 0.9, 0.06, 0.92);
    g.fillRect(gx0 - 2, yBase - 2.6, gw + 4, 2.8);
  }

  /* 3. Flaring eave underside / warm wood-acoustic soffit catching interior bounce */
  {
    g.beginPath();
    bottom.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    for (let i = bottom.length - 1; i >= 0; i--) {
      const [x, y] = bottom[i];
      g.lineTo(x, y + 6.5);
    }
    g.closePath();
    const uf = g.createLinearGradient(0, gyTop - 2, 0, gyTop + 11);
    uf.addColorStop(0, rgb(0.46, haze * 0.82, 0.64 * lightScale, 0.95));
    uf.addColorStop(0.55, rgb(0.32, haze * 0.88, 0.44 * lightScale, 0.85));
    uf.addColorStop(1, rgb(0.14, haze * 0.92, 0.12 * lightScale, 0));
    g.fillStyle = uf;
    g.fill();
  }

  /* 4. Sweeping Catenary Dragonscale Canopy Shell */
  g.save();
  g.beginPath();
  top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  bottom.forEach(([x, y]) => g.lineTo(x, y));
  g.closePath();
  g.clip();

  /* base brushed architectural silver canopy shading */
  const cg = g.createLinearGradient(0, yPeakMin, 0, Math.max(yEaveL, yEaveR));
  cg.addColorStop(0, rgb(0.94, haze * 0.72, 0.24));
  cg.addColorStop(0.32, rgb(0.84, haze * 0.78, 0.18));
  cg.addColorStop(0.7, rgb(0.7, haze * 0.85, 0.12));
  cg.addColorStop(1, rgb(0.56, haze * 0.9, 0.08));
  g.fillStyle = cg;
  g.fillRect(x0 - 4, yPeakMin - 4, x1 - x0 + 8, Math.max(yEaveL, yEaveR) - yPeakMin + 14);

  /* sculpted catenary lobes: soft bright ridge swells toward each peak, gentle shadow folds in saddles */
  for (const [px, py] of peaks) {
    const span = (x1 - x0) * (peaks.length > 1 ? 0.34 : 0.48);
    const lg = g.createRadialGradient(px - span * 0.12, py + 6, 4, px, py + 24, span * 0.92);
    lg.addColorStop(0, rgb(0.96, haze * 0.68, 0.32, 0.58));
    lg.addColorStop(0.45, rgb(0.86, haze * 0.76, 0.2, 0.28));
    lg.addColorStop(1, rgb(0.58, haze * 0.88, 0.06, 0));
    g.fillStyle = lg;
    g.fillRect(x0 - 4, yPeakMin - 4, x1 - x0 + 8, Math.max(yEaveL, yEaveR) - yPeakMin + 14);
  }

  /* subtle concave shadow crease in twin-peak saddle */
  if (peaks.length > 1) {
    const sx = (peaks[0][0] + peaks[1][0]) * 0.5;
    const sy = Math.max(peaks[0][1], peaks[1][1]) + 14;
    const sg = g.createRadialGradient(sx, sy + 10, 2, sx, sy + 18, (peaks[1][0] - peaks[0][0]) * 0.48);
    sg.addColorStop(0, rgb(0.44, haze * 0.9, 0.04, 0.44));
    sg.addColorStop(1, rgb(0.58, haze * 0.85, 0.06, 0));
    g.fillStyle = sg;
    g.fillRect(x0, yPeakMin, x1 - x0, Math.max(yEaveL, yEaveR) - yPeakMin + 10);
  }

  /* overlapping dragonscale photovoltaic shingle rows following the catenary shell iso-curves */
  const botRev = [...bottom].reverse();
  const cols = Math.max(20, Math.round((x1 - x0) / 11));
  for (let row = 0; row < shingleRows; row++) {
    const v0 = row / shingleRows;
    const v1 = (row + 1) / shingleRows;
    const stagger = (row % 2) * 0.5;
    for (let col = -1; col <= cols; col++) {
      const uA = clamp((col + stagger) / cols, 0, 1);
      const uB = clamp((col + stagger + 0.96) / cols, 0, 1);
      if (uB - uA < 0.008) continue;
      const uM = (uA + uB) * 0.5;
      const xA = mix(x0, x1, uA),
        xB = mix(x0, x1, uB),
        xM = mix(x0, x1, uM);
      const topA = samplePolylineY(top, xA),
        topB = samplePolylineY(top, xB),
        topM = samplePolylineY(top, xM);
      const botA = samplePolylineY(botRev, xA),
        botB = samplePolylineY(botRev, xB),
        botM = samplePolylineY(botRev, xM);
      const yA = mix(topA, botA, v0),
        yB = mix(topB, botB, v0);
      const yTip = mix(topM, botM, Math.min(1, v1 + 0.035));
      if (botM - topM < 4) continue;

      /* individual curved photovoltaic scale facet: high r + shimmering b channel */
      const facetNoise = 0.72 + 0.28 * Math.sin(col * 1.9 + row * 2.7 + seed * 3.1);
      const glint = (0.16 + 0.26 * (1 - v0)) * facetNoise;
      g.beginPath();
      g.moveTo(xA, yA);
      g.lineTo(xB, yB);
      g.quadraticCurveTo(xM, yTip + 1.4, xA, yA);
      g.closePath();
      g.fillStyle = rgb(mix(0.76, 0.96, (1 - v0) * facetNoise), haze * 0.78, glint, 0.34);
      g.fill();

      /* whisper-fine shadowed scale lip */
      g.strokeStyle = rgb(0.46, haze * 0.9, 0.04, 0.28);
      g.lineWidth = 0.65;
      g.beginPath();
      g.moveTo(xA, yA + 0.5);
      g.quadraticCurveTo(xM, yTip + 1.1, xB, yB + 0.5);
      g.stroke();
    }
  }

  /* signature BIG/Heatherwick north-facing "smile" clerestory daylight scoops tucked inside the tent shell */
  for (let i = 0; i < peaks.length; i++) {
    const [px, py] = peaks[i];
    const wSmile = (x1 - x0) * (peaks.length > 1 ? 0.16 : 0.22);
    const ySmile = mix(py, Math.min(yEaveL, yEaveR), 0.52);
    /* dark overhanging upper scoop lip */
    g.strokeStyle = rgb(0.24, haze * 0.9, 0.05, 0.72);
    g.lineWidth = 2.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(px - wSmile, ySmile + 3.2);
    g.quadraticCurveTo(px, ySmile - 4.8, px + wSmile, ySmile + 3.2);
    g.stroke();
    /* warm slender interior skylight glow tucked right under the scoop */
    g.strokeStyle = rgb(0.36, haze * 0.78, 0.88 * lightScale, 0.82);
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(px - wSmile * 0.88, ySmile + 4.4);
    g.quadraticCurveTo(px, ySmile - 2.6, px + wSmile * 0.88, ySmile + 4.4);
    g.stroke();
  }

  g.restore();

  /* 5. Crisp architectural ridge highlight & clean lower eave fascia edge */
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = rgb(0.98, haze * 0.66, 0.28, 0.85);
  g.lineWidth = 1.5;
  g.beginPath();
  top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();

  g.strokeStyle = rgb(0.88, haze * 0.76, 0.2, 0.78);
  g.lineWidth = 1.25;
  g.beginPath();
  bottom.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}

/* soft coastal live oak & eucalyptus tree clusters framing the campus flanks */
function drawCoastalGrove(g, cx, yBase, count, span, haze, seed) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = cx + (r() - 0.5) * span;
    const h = mix(14, 30, r());
    const w = mix(13, 25, r());
    const y = yBase + mix(-2, 4, r());
    /* slender trunk */
    g.strokeStyle = rgb(0.12, haze + 0.04, 0, 0.75);
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 3, y - h * 0.45);
    g.stroke();
    /* painterly layered foliage canopy */
    for (let j = 0; j < 4; j++) {
      const dx = (r() - 0.5) * w * 0.75,
        dy = -h * (0.42 + r() * 0.44);
      const rx = w * mix(0.36, 0.62, r()),
        ry = h * mix(0.24, 0.4, r());
      const tone = mix(0.15, 0.34, j / 3) + (r() - 0.5) * 0.06;
      const cg = g.createRadialGradient(x + dx - rx * 0.2, y + dy - ry * 0.2, 1, x + dx, y + dy, Math.max(rx, ry));
      cg.addColorStop(0, rgb(tone + 0.07, haze, 0, 0.85));
      cg.addColorStop(0.7, rgb(tone, haze + 0.03, 0, 0.72));
      cg.addColorStop(1, rgb(tone - 0.04, haze + 0.06, 0, 0));
      g.fillStyle = cg;
      g.beginPath();
      g.ellipse(x + dx, y + dy, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/* calm flat San Francisco Bay wetlands, tidal marsh channels, coastal reeds, and straight bayfront avenue */
function drawWetlandsAndAvenue(g, yAve) {
  const r = rng(108);

  /* distant bayshore haze belt smoothly fading upward behind the campus */
  {
    const bg = g.createLinearGradient(0, yAve - 28, 0, yAve + 6);
    bg.addColorStop(0, rgb(0.56, 0.86, 0, 0));
    bg.addColorStop(0.45, rgb(0.48, 0.76, 0, 0.42));
    bg.addColorStop(1, rgb(0.32, 0.52, 0, 0.96));
    g.fillStyle = bg;
    g.fillRect(0, yAve - 28, W, 34);
  }

  /* flat wetlands marshland plane extending down to the horizon line (p.y = H) */
  {
    const mg = g.createLinearGradient(0, yAve, 0, H);
    mg.addColorStop(0, rgb(0.28, 0.34, 0));
    mg.addColorStop(0.35, rgb(0.24, 0.24, 0));
    mg.addColorStop(0.75, rgb(0.19, 0.16, 0));
    mg.addColorStop(1, rgb(0.15, 0.12, 0));
    g.fillStyle = mg;
    g.fillRect(0, yAve, W, H - yAve);
  }

  /* calm flat tidal salt-marsh water channels meandering gently across the wetlands */
  const channels = [
    { y: yAve + 24, amp: 5, freq: 0.0042, ph: 0.8, h: 11, tone: 0.58, haze: 0.36 },
    { y: yAve + 52, amp: 7, freq: 0.0034, ph: 2.4, h: 16, tone: 0.54, haze: 0.28 },
    { y: yAve + 84, amp: 6, freq: 0.0029, ph: 4.1, h: 18, tone: 0.5, haze: 0.2 },
  ];
  for (const ch of channels) {
    g.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = ch.y + Math.sin(x * ch.freq + ch.ph) * ch.amp;
      if (x === 0) g.moveTo(x, y - ch.h * 0.5);
      else g.lineTo(x, y - ch.h * 0.5);
    }
    for (let x = W; x >= 0; x -= 16) {
      const y = ch.y + Math.sin(x * ch.freq + ch.ph) * ch.amp;
      const pinch = 0.55 + 0.45 * Math.sin(x * ch.freq * 1.7 + ch.ph * 2);
      g.lineTo(x, y + ch.h * 0.5 * pinch);
    }
    g.closePath();
    const wg = g.createLinearGradient(0, ch.y - ch.h, 0, ch.y + ch.h);
    wg.addColorStop(0, rgb(ch.tone + 0.04, ch.haze, 0, 0.42));
    wg.addColorStop(0.5, rgb(ch.tone - 0.02, ch.haze - 0.02, 0, 0.48));
    wg.addColorStop(1, rgb(ch.tone - 0.08, ch.haze, 0, 0.30));
    g.fillStyle = wg;
    g.fill();
  }

  /* soft low marsh hummocks & pale salt-grass ribbons */
  for (let i = 0; i < 42; i++) {
    const x = r() * W,
      y = mix(yAve + 10, H - 8, r()),
      bw = mix(55, 190, r()),
      bh = mix(3.5, 9, r());
    const depth = (y - yAve) / (H - yAve);
    const hg = g.createRadialGradient(x, y, 1, x, y, bw * 0.5);
    hg.addColorStop(0, rgb(mix(0.32, 0.22, depth), mix(0.3, 0.14, depth), 0, 0.45));
    hg.addColorStop(1, rgb(0.24, 0.2, 0, 0));
    g.save();
    g.translate(x, y);
    g.scale(1, bh / (bw * 0.5));
    g.fillStyle = hg;
    g.beginPath();
    g.arc(0, 0, bw * 0.5, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /* straight, strictly level Mountain View bayfront promenade & avenue */
  {
    const avX0 = 180,
      avX1 = 1760;
    /* crisp light stone bayfront walkway edge */
    g.fillStyle = rgb(0.54, 0.26, 0, 0.88);
    g.fillRect(avX0, yAve, avX1 - avX0, 2.2);
    /* smooth level avenue roadway */
    const ag = g.createLinearGradient(0, yAve + 2, 0, yAve + 9);
    ag.addColorStop(0, rgb(0.36, 0.26, 0, 0.9));
    ag.addColorStop(0.55, rgb(0.28, 0.24, 0, 0.92));
    ag.addColorStop(1, rgb(0.18, 0.22, 0, 0.75));
    g.fillStyle = ag;
    g.fillRect(avX0, yAve + 2, avX1 - avX0, 7.5);
    /* subtle bright curb line along the wetland edge */
    g.fillStyle = rgb(0.48, 0.24, 0, 0.65);
    g.fillRect(avX0, yAve + 8.6, avX1 - avX0, 1.2);

    /* spaced miniature warm pathway bollards along the bayfront promenade (strictly level) */
    for (let x = 350; x <= 1460; x += 48) {
      g.fillStyle = rgb(0.22, 0.22, 0, 0.85);
      g.fillRect(x - 0.8, yAve - 3.6, 1.6, 4.2);
      g.fillStyle = rgb(0.44, 0.16, 0.92, 0.95);
      g.beginPath();
      g.arc(x, yAve - 4.0, 1.5, 0, Math.PI * 2);
      g.fill();
    }
  }

  /* slender coastal marsh grasses & wetland reed tufts */
  g.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const x = mix(140, 1880, r()),
      y = mix(yAve + 13, H - 4, Math.pow(r(), 0.88));
    const depth = (y - yAve) / (H - yAve);
    const blades = 3 + Math.floor(r() * 4);
    const tall = mix(4.5, 13, depth) * mix(0.65, 1.2, r());
    g.strokeStyle = rgb(mix(0.26, 0.17, depth), mix(0.28, 0.12, depth), 0, mix(0.42, 0.72, depth));
    g.lineWidth = mix(0.6, 1.05, depth);
    for (let b = 0; b < blades; b++) {
      const bx = x + (b - blades * 0.5) * 1.9;
      const sway = (r() - 0.38) * tall * 0.45;
      g.beginPath();
      g.moveTo(bx, y);
      g.quadraticCurveTo(bx + sway * 0.35, y - tall * 0.55, bx + sway, y - tall);
      g.stroke();
    }
  }
}

export function draw(c) {
  const k = document.createElement('canvas');
  k.width = W;
  k.height = H;
  const g = k.getContext('2d');
  g.lineJoin = 'round';
  g.lineCap = 'round';

  const yAve = 404;

  /* 1. Flat San Francisco Bay wetlands, channels, and level bayfront promenade */
  drawWetlandsAndAvenue(g, yAve);

  /* 2. Soft coastal tree groves framing the campus edges (behind/beside pavilions) */
  drawCoastalGrove(g, 330, yAve + 1, 14, 210, 0.36, 17);
  drawCoastalGrove(g, 1445, yAve + 1, 12, 230, 0.42, 29);

  /* 3. Distant Gradient Canopy / secondary bay pavilion receding gracefully to the right */
  drawPavilion(g, {
    x0: 1150,
    x1: 1445,
    yBase: yAve - 3,
    yEaveL: 377,
    yEaveR: 379,
    peaks: [
      [1255, 344],
      [1352, 349],
    ],
    haze: 0.46,
    inset: 16,
    eaveArch: 4.5,
    shingleRows: 8,
    lightScale: 0.65,
    seed: 11,
  });

  /* 4. Left Bay View catenary tent pavilion */
  drawPavilion(g, {
    x0: 410,
    x1: 735,
    yBase: yAve,
    yEaveL: 378,
    yEaveR: 374,
    peaks: [
      [512, 344],
      [618, 331],
    ],
    haze: 0.25,
    inset: 20,
    eaveArch: 5.8,
    shingleRows: 10,
    lightScale: 0.9,
    seed: 23,
  });

  /* 5. Right Bay View catenary tent pavilion */
  drawPavilion(g, {
    x0: 930,
    x1: 1245,
    yBase: yAve,
    yEaveL: 374,
    yEaveR: 378,
    peaks: [
      [1042, 332],
      [1146, 345],
    ],
    haze: 0.26,
    inset: 20,
    eaveArch: 5.8,
    shingleRows: 10,
    lightScale: 0.88,
    seed: 37,
  });

  /* 6. Center Flagship Bay View catenary pavilion (foreground hero overlapping left & right wings) */
  drawPavilion(g, {
    x0: 632,
    x1: 1038,
    yBase: yAve + 1,
    yEaveL: 373,
    yEaveR: 373,
    peaks: [
      [766, 319],
      [904, 322],
    ],
    haze: 0.14,
    inset: 24,
    eaveArch: 7.2,
    shingleRows: 13,
    lightScale: 1.0,
    seed: 53,
  });

  /* 7. Soft foreground wetland reeds in front of the promenade edge to ground the campus naturally */
  {
    const r = rng(77);
    g.lineCap = 'round';
    for (let i = 0; i < 65; i++) {
      const x = mix(280, 1520, r()),
        y = mix(yAve + 10, yAve + 22, r());
      const h = mix(5, 11, r());
      g.strokeStyle = rgb(0.2, 0.24, 0, 0.55);
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (r() - 0.4) * 3, y - h * 0.5, x + (r() - 0.35) * 4, y - h);
      g.stroke();
    }
  }

  /* 8. Atmospheric bay mist ribbons across wetlands + smooth left/right edge haze */
  g.globalCompositeOperation = 'source-atop';
  {
    const r = rng(91);
    for (let i = 0; i < 12; i++) {
      const x = r() * W,
        y = mix(yAve + 8, H - 14, r()),
        rx = mix(220, 560, r()),
        ry = mix(10, 22, r());
      g.save();
      g.translate(x, y);
      g.scale(rx, ry);
      const q = g.createRadialGradient(0, 0, 0, 0, 0, 1),
        a = mix(0.12, 0.28, r());
      q.addColorStop(0, rgb(0.42, 0.72, 0, a));
      q.addColorStop(0.55, rgb(0.42, 0.72, 0, a * 0.42));
      q.addColorStop(1, rgb(0.42, 0.72, 0, 0));
      g.fillStyle = q;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }

    const hazeEdge = (x0, x1, stops) => {
      const q = g.createLinearGradient(x0, 0, x1, 0);
      for (const [u, a] of stops) q.addColorStop(u, rgb(0.46, 0.92, 0, a));
      g.fillStyle = q;
      g.fillRect(0, 0, W, H);
    };
    /* left bay mist ramp */
    hazeEdge(0, W * 0.3, [
      [0, 0.96],
      [0.42, 0.7],
      [0.75, 0.28],
      [1, 0],
    ]);
    /* right bay mist ramp */
    hazeEdge(W * 0.68, W * 0.98, [
      [0, 0],
      [0.35, 0.24],
      [0.72, 0.68],
      [1, 0.96],
    ]);
  }

  /* 9. Smooth destination-in alpha masks on left and right edges (zero hard borders!) */
  g.globalCompositeOperation = 'destination-in';
  {
    const mask = (x0, y0, x1, y1, stops) => {
      const q = g.createLinearGradient(x0, y0, x1, y1);
      for (const [u, a] of stops) q.addColorStop(u, `rgba(0,0,0,${a})`);
      g.fillStyle = q;
      g.fillRect(0, 0, W, H);
    };
    mask(0, 0, W, 0, [
      [0, 0],
      [0.06, 0.16],
      [0.14, 0.54],
      [0.23, 1],
      [0.76, 1],
      [0.83, 0.72],
      [0.9, 0.32],
      [0.96, 0.06],
      [1, 0],
    ]);
  }

  c.drawImage(k, 0, 0);
}
