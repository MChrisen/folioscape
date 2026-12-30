// Google / Alphabet (GOOGL / GOOG).
// Report day: Mountain View and the San Francisco Bay in calm coastal light. Google Bay View's sweeping catenary dragonscale
// canopy pavilions rest along the flat bayfront wetlands, catching a whisper-thin optical glass refraction near the horizon glow,
// while subtle cartographic relief accents rest quietly in the stock layers.
// Living foreground (both Report Day and +5% Guest): a pearl-white Waymo Jaguar I-PACE with its elevated 360-degree rooftop
// LiDAR dome glides silently across the hills with a delicate translucent scan fan, while a pearlescent Project Loon
// stratosphere balloon drifts slowly high across the open sky.
import { V } from '../man.js';
import { W, H, BAY, draw as plate } from './google-plate.js';
import { step } from './figure.js';

const { clamp, mix, smooth, css, bl } = V;

/* ---- colours: airy San Francisco Bay & Mountain View coastal light ----
   Top sky stays deep enough for crisp white portfolio numbers and clock; land stays dark enough for crisp white stock tickers. */
const S = (top, mid, hor, glow, g, land, far, mist) => ({ sky: [top, mid, hor], glow, g, land, far, mist });
const COLOURS = {
  day: [
    [-6.5, S('#0b1015', '#1d252c', '#3c454c', '#87939c', 0.08, '#05080a', '#192128', '#384148')],
    [-4, S('#121a22', '#313d48', '#66727c', '#a4afb6', 0.14, '#080d11', '#28333c', '#5e6a73')],
    [-1.5, S('#1e2e3d', '#586d7e', '#a4b0b8', '#cfd4d0', 0.22, '#0e161b', '#445764', '#9aa6ad')],
    [-0.4, S('#263f56', '#7290a4', '#c9d0cc', '#e5decb', 0.32, '#121d20', '#58717e', '#bcc5c2')],
    [0.4, S('#1e4f78', '#6ba6c8', '#f7ebd4', '#ffe3ae', 0.88, '#142622', '#5f8ea2', '#eadfc7')],
    [1.2, S('#205682', '#76b3d2', '#faefd6', '#ffe5af', 1.08, '#162b25', '#6898aa', '#f0e4ca')],
    [3.2, S('#245d88', '#86bed6', '#ffefc9', '#ffeaaf', 1.48, '#193028', '#78a3a8', '#f5e8c8')],
    [5, S('#29648d', '#98c7d4', '#ffebc0', '#fff4d4', 2.4, '#1d3428', '#8eb0a6', '#faecc8')],
  ],
  morning: [
    [-6.5, S('#0c0f14', '#1f2329', '#3f4043', '#868789', 0.08, '#06080b', '#1b1e23', '#3d3e41')],
    [-4, S('#141921', '#343a44', '#666568', '#a5a2a0', 0.14, '#090d11', '#2b3139', '#616063')],
    [-1.5, S('#1f2a38', '#5d6571', '#a29e9d', '#c8c0b8', 0.22, '#0e1318', '#49525e', '#999594')],
    [-0.4, S('#273649', '#747f8c', '#bbb4ae', '#d9ccc0', 0.34, '#12191e', '#5a6572', '#afa8a2')],
    [0.4, S('#26486a', '#a89fa8', '#ffdfc0', '#ffd8a2', 0.98, '#142224', '#6c7f8e', '#efcbb0')],
    [1.2, S('#2b5073', '#b9a8ac', '#ffe3c1', '#ffdba4', 1.18, '#162626', '#778994', '#f5d2b4')],
    [3.2, S('#32587a', '#ccaead', '#ffe4ba', '#ffe4b0', 1.54, '#1a2c29', '#8b969a', '#f8d8b6')],
    [5, S('#396080', '#dbb6aa', '#ffe2b0', '#fff2ce', 2.35, '#1f3128', '#a09e96', '#fbdcb2')],
  ],
  evening: [
    [-6.5, S('#06080b', '#14171d', '#2d2c30', '#707378', 0.08, '#040507', '#12151a', '#2b2a2d')],
    [-4, S('#0a0e14', '#22262f', '#484444', '#898480', 0.16, '#06080c', '#1e222a', '#444040')],
    [-1.5, S('#111824', '#373e4b', '#70635a', '#ac9078', 0.28, '#080c12', '#2f3642', '#675c55')],
    [-0.4, S('#152032', '#4c5460', '#9c7e62', '#d2a274', 0.46, '#0a1017', '#3f4854', '#8d745c')],
    [0.4, S('#11233b', '#506470', '#dd9850', '#ffb558', 1.2, '#0a151b', '#445864', '#c68d4c')],
    [1.2, S('#142842', '#606d72', '#eba656', '#ffbd62', 1.44, '#0c181d', '#506268', '#d89b52')],
    [3.2, S('#182d46', '#797468', '#f4b15d', '#ffcd74', 1.88, '#101d1f', '#626b68', '#e6a75a')],
    [5, S('#1e324a', '#9c8258', '#ffc068', '#ffe4ae', 2.55, '#15221e', '#797866', '#f7bb62')],
  ],
  night: [
    [-6.5, S('#030508', '#0a0f16', '#17202a', '#4b5864', 0.06, '#020305', '#090d13', '#171f28')],
    [-4, S('#04070c', '#101721', '#222d39', '#64727e', 0.11, '#030508', '#0f151e', '#222c37')],
    [-1.5, S('#050a12', '#15202e', '#2d3a47', '#7f8e9a', 0.16, '#04070b', '#141e29', '#2d3945')],
    [-0.4, S('#070e18', '#1a2a3c', '#3c4d5b', '#a2aeb4', 0.24, '#050910', '#1b2938', '#3e4e5a')],
    [0.4, S('#061224', '#14324c', '#4c6a7a', '#f5db9c', 0.72, '#060f16', '#213c4f', '#54707e')],
    [1.2, S('#071529', '#173854', '#567484', '#f8dfa2', 0.88, '#071119', '#264458', '#5e7a88')],
    [3.2, S('#08182e', '#1b405c', '#628290', '#fce8b4', 1.08, '#09141d', '#2e4e62', '#6a8894')],
    [5, S('#0a1b33', '#204864', '#6e949e', '#f8f3d2', 1.35, '#0b1820', '#355a6c', '#7a9ca4')],
  ],
};

/* ---- shared standing pose & helper ---- */
const STAND = {
  basis: 'stand',
  elbowL: [-10.8, 52.5],
  handL: [-8.6, 42.8],
  elbowR: [10.8, 52.5],
  handR: [8.6, 42.8],
  footL: [-5.0, 1.6],
  footR: [5.6, 1.6],
};

const modTime = (T, period, offset = 0) => (((T + offset) % period) + period) % period;

/* ---- White Waymo 5th-Gen Jaguar I-PACE Robotaxi ----
   Origin (0, 0) at road contact centered between axles; y upwards, facing right (length ~188px). */
function waymo({ c, K, T }, { wheel = 0, light = 0, scan = 0.65 } = {}) {
  const A = K.far('#ffffff', 0),
    l0 = (A[0] + A[1] + A[2]) / 3,
    /* pearl-white automotive paint adapted harmoniously to sky/horizon light without washing out */
    pearl = (h) => V.hexRgb(h).map((x, i) => clamp(x * mix(A[i], l0, 0.45) ** 0.72)),
    W4 = pearl('#ffffff'),
    W3 = pearl('#eef1f4'),
    W2 = pearl('#d5dce2'),
    W1 = pearl('#aab5bf'),
    W0 = pearl('#75818c'),
    M = K.far('#181c22', 0.05),
    DARK = [0.06, 0.07, 0.09],
    him = bl(K.top, K.hor, 0.48),
    lin = (x0, y0, x1, y1, stops) => {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      for (const [u, f, a] of stops) g.addColorStop(u, css(f, a ?? 1));
      return g;
    };

  /* 0. Delicate, ultra-thin translucent LiDAR fan sweeping gently forward from the roof 360° dome */
  if (scan > 0.02) {
    const ox = 8,
      oy = 66.5;
    const sweep = 0.5 + 0.5 * Math.sin(T * 2.2);
    const fanA = scan * mix(0.115, 0.155, light);
    const fg = c.createRadialGradient(ox, oy, 4, ox + 14, oy - 6, 178);
    fg.addColorStop(0, `rgba(154,228,220,${(fanA * 1.45).toFixed(3)})`);
    fg.addColorStop(0.35, `rgba(148,218,224,${(fanA * 0.85).toFixed(3)})`);
    fg.addColorStop(0.75, `rgba(164,222,216,${(fanA * 0.25).toFixed(3)})`);
    fg.addColorStop(1, 'rgba(164,222,216,0)');
    c.fillStyle = fg;
    c.beginPath();
    c.moveTo(ox, oy);
    c.lineTo(ox + 174, oy - 48);
    c.quadraticCurveTo(ox + 186, oy - 24, ox + 176, oy - 2);
    c.closePath();
    c.fill();

    /* 3 gossamer scanning arcs drifting calmly outward along the LiDAR cone */
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const u = (T * 0.42 + i / 3) % 1;
      const rad = 22 + u * 145;
      const a = scan * smooth(0, 0.15, u) * (1 - smooth(0.55, 1, u)) * mix(0.28, 0.38, light);
      c.strokeStyle = `rgba(168,236,228,${a.toFixed(3)})`;
      c.lineWidth = 0.9;
      c.beginPath();
      c.arc(ox, oy, rad, -0.26 - 0.02 * sweep, -0.02 + 0.01 * sweep);
      c.stroke();
    }
  }

  /* 1. Soft contact shadow on the ground */
  {
    const sg = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    c.save();
    c.translate(0, 0.5);
    c.scale(102, 5.0);
    sg.addColorStop(0, css(bl(K.land, [0, 0, 0], 0.72), 0.82));
    sg.addColorStop(0.72, css(bl(K.land, [0, 0, 0], 0.6), 0.5));
    sg.addColorStop(1, css(K.land, 0));
    c.fillStyle = sg;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }

  c.lineJoin = 'round';
  c.lineCap = 'round';

  /* 2. Dark lower underbody sill, front splitter, rear diffuser, and wheel wells */
  const sills = [
    [-90, 14],
    [-82, 10.2],
    [82, 9.8],
    [92, 13.5],
    [90, 21],
    [-89, 22],
  ];
  c.fillStyle = css(bl(M, DARK, 0.45));
  V.path(sills);
  c.fill();

  const WHEELS = [
    [-55, 15.2],
    [55, 15.2],
  ];
  for (const [wx, wy] of WHEELS) {
    c.fillStyle = css(bl(M, DARK, 0.62));
    c.beginPath();
    c.arc(wx, wy, 17.8, 0, Math.PI * 2);
    c.fill();
  }

  /* 3. Jaguar I-PACE Pearl-White Crossover Body Silhouette */
  const body = [
    [-92, 17],
    [-95, 25, -93, 35],
    [-91, 41, -84, 51],
    [-81, 53.2],
    /* sleek fastback roofline gently arching forward */
    [-54, 56.8, -18, 57.6],
    [8, 57.6, 26, 54.4],
    /* steeply raked windshield down to sculpted bonnet */
    [42, 46.2, 54, 38.6],
    /* short sculpted Jaguar I-PACE hood sloping to nose */
    [72, 36.8, 86, 33.4],
    [93.5, 30.8, 94.5, 23.5],
    [94.2, 16.5, 89, 13.5],
    [74, 13.2],
    /* wheel arch cutouts & crisp rocker sill */
    [71, 28, 55, 32],
    [39, 28, 36, 13.0],
    [-36, 13.2],
    [-39, 28, -55, 32],
    [-71, 28, -74, 14.5],
    [-89, 15.2],
  ];

  c.save();
  V.path(body);
  c.clip();
  /* pearl-white vertical bodywork gradient: luminous crown, satin mid-door, cool shadowed lower rocker */
  c.fillStyle = lin(0, 58, 0, 11, [
    [0, W4],
    [0.18, W3],
    [0.44, W4],
    [0.58, W2],
    [0.82, W1],
    [1, W0],
  ]);
  c.fillRect(-98, 8, 198, 54);

  /* subtle sky/horizon reflection sheen across upper bonnet and roof */
  c.fillStyle = lin(0, 58, 0, 34, [
    [0, bl(K.glow, [1, 1, 1], 0.35), 0.32],
    [0.5, him, 0.14],
    [1, him, 0],
  ]);
  c.fillRect(-96, 34, 194, 26);

  /* sculpted Jaguar shoulder crease along the side panels */
  c.strokeStyle = css(W0, 0.42);
  c.lineWidth = 1.15;
  c.beginPath();
  c.moveTo(-88, 35.5);
  c.bezierCurveTo(-40, 36.8, 22, 36.2, 82, 32.8);
  c.stroke();

  c.strokeStyle = css(W4, 0.65);
  c.lineWidth = 1.0;
  c.beginPath();
  c.moveTo(-86, 36.8);
  c.bezierCurveTo(-38, 38.0, 22, 37.3, 80, 33.9);
  c.stroke();

  /* subtle lower door contour crease */
  c.strokeStyle = css(W0, 0.34);
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-34, 18.8);
  c.lineTo(34, 18.2);
  c.stroke();

  /* subtle nose shadow & rear bumper shadow */
  c.fillStyle = lin(95, 0, 78, 0, [
    [0, W0, 0.55],
    [1, W1, 0],
  ]);
  c.fillRect(76, 10, 22, 28);
  c.fillStyle = lin(-95, 0, -78, 0, [
    [0, W0, 0.5],
    [1, W1, 0],
  ]);
  c.fillRect(-98, 12, 22, 30);
  c.restore();

  /* subtle crisp upper highlight along roofline and hood */
  c.strokeStyle = css(bl(W4, K.glow, 0.3), 0.72);
  c.lineWidth = 0.85;
  V.path(
    [
      [-80, 53.2],
      [-54, 56.8, -18, 57.6],
      [8, 57.6, 26, 54.4],
      [42, 46.2, 54, 38.6],
      [72, 36.8, 86, 33.4],
    ],
    0,
  );
  c.stroke();

  /* subtle door seams */
  c.strokeStyle = css(W0, 0.55);
  c.lineWidth = 0.55;
  for (const seg of [
    [
      [34, 37],
      [31, 15.5],
    ],
    [
      [-4, 37.5],
      [-6, 15.5],
    ],
    [
      [-44, 37.8],
      [-37, 24],
    ],
  ]) {
    c.beginPath();
    c.moveTo(seg[0][0], seg[0][1]);
    c.lineTo(seg[1][0], seg[1][1]);
    c.stroke();
  }

  /* 4. Dark Tinted Jaguar Greenhouse Windows */
  const glass = [
    [-70, 42.2],
    [-46, 52.8, -12, 54.5],
    [12, 54.5, 27, 51.4],
    [38, 45.2, 48, 39.2],
    [18, 38.8, -24, 39.4],
    [-52, 40.2, -70, 42.2],
  ];
  c.fillStyle = lin(0, 55, 0, 38, [
    [0, bl(M, K.top, 0.36)],
    [0.42, bl(M, him, 0.28)],
    [0.78, bl(M, K.hor, 0.22)],
    [1, bl(M, DARK, 0.3)],
  ]);
  V.path(glass);
  c.fill();

  /* glass pillar dividers (B-pillar & C-pillar) and subtle interior seat silhouettes */
  c.save();
  V.path(glass);
  c.clip();
  /* faint interior headrest shapes */
  c.fillStyle = css(bl(M, DARK, 0.45), 0.72);
  c.beginPath();
  c.ellipse(6, 44.5, 4.2, 5.5, -0.15, 0, Math.PI * 2);
  c.ellipse(-24, 45.2, 4.0, 5.2, -0.12, 0, Math.PI * 2);
  c.fill();
  /* warm subtle cabin glow at evening/night */
  if (light > 0.25) {
    const cg = c.createRadialGradient(-8, 45, 2, -8, 45, 36);
    cg.addColorStop(0, `rgba(255,214,158,${(0.32 * light).toFixed(3)})`);
    cg.addColorStop(1, 'rgba(255,204,142,0)');
    c.fillStyle = cg;
    c.fillRect(-52, 36, 94, 22);
  }
  /* crisp B-pillar & C-pillar */
  c.fillStyle = css(bl(M, DARK, 0.55), 0.94);
  V.path([
    [-5.5, 55.2],
    [-1.2, 55.2],
    [-3.2, 38.4],
    [-7.6, 38.4],
  ]);
  c.fill();
  V.path([
    [-40.5, 53.6],
    [-37.2, 53.8],
    [-43.2, 39.2],
    [-46.2, 39.2],
  ]);
  c.fill();
  c.restore();

  /* satin window beltline trim */
  c.strokeStyle = css(bl(W3, him, 0.25), 0.7);
  c.lineWidth = 0.7;
  V.path(glass);
  c.stroke();

  /* 5. Rear integrated roof spoiler & front/rear Waymo 5th-gen perimeter sensor pods */
  c.fillStyle = css(bl(M, DARK, 0.35));
  V.path([
    [-86, 51.8],
    [-75, 53.6],
    [-74, 51.2],
    [-84, 49.8],
  ]);
  c.fill();
  /* front fender perimeter LiDAR/camera pod (Waymo 5th-gen signature!) */
  c.fillStyle = css(bl(M, DARK, 0.38));
  c.beginPath();
  c.ellipse(47.5, 36.8, 4.6, 2.2, -0.08, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = css(W2, 0.7);
  c.beginPath();
  c.ellipse(46.2, 37.3, 2.8, 0.9, -0.08, 0, Math.PI * 2);
  c.fill();
  /* front bumper nose radar/LiDAR bezel */
  c.fillStyle = css(bl(M, DARK, 0.45));
  c.fillRect(88.5, 22.8, 5.4, 3.2);
  /* subtle rear perimeter pod above tailgate */
  c.fillStyle = css(bl(M, DARK, 0.35));
  c.beginPath();
  c.ellipse(-74.5, 53.8, 3.6, 1.7, 0.14, 0, Math.PI * 2);
  c.fill();

  /* 6. UNMISTAKABLE WAYMO ELEVATED ROOFTOP 360° LiDAR DOME */
  /* sleek aerodynamic pearl-white & matte-black bridge mount */
  c.fillStyle = lin(0, 62, 0, 56, [
    [0, W3],
    [1, W1],
  ]);
  V.path([
    [-11, 57.0],
    [-6, 61.8],
    [12, 61.8],
    [16, 56.8],
  ]);
  c.fill();
  c.fillStyle = css(bl(M, DARK, 0.32));
  V.path([
    [-6.5, 61.2],
    [12.5, 61.2],
    [11.5, 63.4],
    [-5.5, 63.4],
  ]);
  c.fill();
  /* elevated matte-black cylindrical 360° spinning LiDAR dome */
  c.fillStyle = lin(-4, 72, 10, 62, [
    [0, bl(M, him, 0.32)],
    [0.35, bl(M, DARK, 0.25)],
    [0.75, bl(M, DARK, 0.52)],
    [1, bl(M, him, 0.18)],
  ]);
  V.path([
    [-4.2, 63.0],
    [-4.2, 70.4],
    [-3.6, 72.2, 3.0, 72.5],
    [9.6, 72.2, 10.2, 70.4],
    [10.2, 63.0],
  ]);
  c.fill();
  /* glossy optical sensor window band wrapping around the dome */
  c.fillStyle = lin(-4, 67, 10, 67, [
    [0, [0.1, 0.14, 0.18], 0.9],
    [0.45, [0.24, 0.34, 0.38], 0.92],
    [0.8, [0.08, 0.12, 0.15], 0.92],
    [1, [0.18, 0.26, 0.3], 0.85],
  ]);
  c.fillRect(-4.1, 65.4, 14.2, 3.4);
  /* crisp pearlescent dome rim highlight & subtle cool-sage active optical glint */
  c.strokeStyle = css(bl(W4, K.glow, 0.35), 0.58);
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(-3.4, 71.3);
  c.quadraticCurveTo(3.0, 72.6, 9.4, 71.3);
  c.stroke();
  c.fillStyle = `rgba(156,232,222,${(0.45 + 0.35 * Math.sin(T * 3.1) ** 2).toFixed(3)})`;
  c.beginPath();
  c.arc(7.4, 67.1, 1.05, 0, Math.PI * 2);
  c.fill();

  /* 7. Wheels: rubber tires, metallic rim ring, and spinning 5-spoke Jaguar turbine alloys */
  for (const [wx, wy] of WHEELS) {
    /* dark rubber tire */
    c.fillStyle = lin(wx - 6, wy + 14, wx + 6, wy - 14, [
      [0, bl(M, him, 0.24)],
      [0.45, bl(M, DARK, 0.22)],
      [1, bl(M, DARK, 0.58)],
    ]);
    c.beginPath();
    c.arc(wx, wy, 15.2, 0, Math.PI * 2);
    c.fill();

    /* dark brake rotor recess */
    c.fillStyle = css(bl(M, DARK, 0.52));
    c.beginPath();
    c.arc(wx, wy, 10.6, 0, Math.PI * 2);
    c.fill();

    /* outer alloy rim ring */
    c.strokeStyle = css(W2, 0.92);
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(wx, wy, 10.4, 0, Math.PI * 2);
    c.stroke();

    /* spinning 5-spoke alloy spokes (rolls forward cleanly as x increases) */
    c.save();
    c.translate(wx, wy);
    c.rotate(-wheel);
    for (let s = 0; s < 5; s++) {
      const a = (s * Math.PI * 2) / 5;
      c.strokeStyle = css(W3, 0.9);
      c.lineWidth = 1.75;
      c.beginPath();
      c.moveTo(Math.cos(a) * 2.2, Math.sin(a) * 2.2);
      c.lineTo(Math.cos(a) * 9.8, Math.sin(a) * 9.8);
      c.stroke();
      c.strokeStyle = css(W0, 0.55);
      c.lineWidth = 0.7;
      c.beginPath();
      c.moveTo(Math.cos(a + 0.14) * 2.5, Math.sin(a + 0.14) * 2.5);
      c.lineTo(Math.cos(a + 0.14) * 9.6, Math.sin(a + 0.14) * 9.6);
      c.stroke();
    }
    c.restore();

    /* center hub cap */
    c.fillStyle = css(W1);
    c.beginPath();
    c.arc(wx, wy, 2.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = css(bl(M, DARK, 0.3));
    c.beginPath();
    c.arc(wx, wy, 1.3, 0, Math.PI * 2);
    c.fill();
  }

  /* 8. Jaguar J-blade LED Headlight & sleek Ruby Taillight */
  /* front LED headlamp */
  c.fillStyle = css(bl(M, DARK, 0.25));
  V.path([
    [76, 32.6],
    [91, 30.2],
    [92.5, 27.6],
    [79, 29.4],
  ]);
  c.fill();
  for (const [w, a] of [
    [4.4, 0.08 + 0.34 * light],
    [2.0, 0.22 + 0.45 * light],
    [0.9, 0.95],
  ]) {
    c.strokeStyle = `rgba(252,248,236,${a.toFixed(3)})`;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(78, 30.8);
    c.lineTo(91.4, 28.9);
    c.stroke();
  }

  /* rear horizontal ruby LED taillight */
  for (const [w, a] of [
    [4.0, 0.08 + 0.34 * light],
    [1.3, 0.55 + 0.42 * light],
  ]) {
    c.strokeStyle = `rgba(240,62,48,${a.toFixed(3)})`;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(-92.2, 35.2);
    c.lineTo(-82.5, 35.8);
    c.stroke();
  }
}

/* soft warm headlight cone over the road at evening/night/storm */
function waymoLights({ c }) {
  c.save();
  c.translate(120, -28);
  c.scale(130, 8.5);
  let g = c.createRadialGradient(-0.25, 0, 0, 0, 0, 1);
  g.addColorStop(0, 'rgba(255,244,218,0.46)');
  g.addColorStop(0.5, 'rgba(255,240,210,0.18)');
  g.addColorStop(1, 'rgba(255,236,204,0)');
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();

  g = c.createRadialGradient(0, 0, 2, 0, 0, 265);
  for (const [u, a] of [
    [0, 0.07],
    [0.14, 0.048],
    [0.36, 0.024],
    [0.68, 0.007],
    [1, 0],
  ])
    g.addColorStop(u, `rgba(255,246,226,${a})`);
  c.fillStyle = g;
  for (let i = 0; i < 14; i++) {
    const u = (i + 1) / 14,
      hi = 3 + 14 * u * u,
      lo = 7 + 38 * u ** 1.5;
    V.path([
      [0, 0.5 + 1.0 * u],
      [265, hi],
      [274, -lo * 0.4, 265, -lo],
      [0, -0.5 - 1.2 * u],
    ]);
    c.fill();
  }
}

/* places the Waymo cleanly on the ground curve with slope matching and optional headlight cone */
function drawWaymo(k, x, alpha, scan = 0.65, sk = 0.92) {
  if (alpha <= 0.003 || !Number.isFinite(x)) return;
  const h1 = -56 * sk,
    h2 = 56 * sk,
    b = k.groundY(x + h1),
    f = k.groundY(x + h2),
    v = clamp(Math.atan2(b - f, h2 - h1), -0.4, 0.4),
    y = (b * h2 - f * h1) / (h2 - h1),
    vk = Math.round(v * 70) / 70,
    light = k.t === 'night' ? 1 : k.t === 'evening' ? 0.72 : k.d < -1.2 ? 0.78 : 0.14,
    wheel = x / (15.2 * sk);

  k.thing('google-waymo', {
    w: 340,
    h: 132,
    ox: 118,
    oy: 112,
    x,
    y: y + 1.4,
    scale: sk,
    alpha,
    behind: true,
    edge: 0.36,
    draw: (o) => V.at(0, 0, vk, () => waymo(o, { wheel, light, scan })),
  });

  if (light > 0.32) {
    k.thing('google-waymo-light', {
      w: 285,
      h: 114,
      ox: 6,
      oy: 56,
      x: x + 88 * sk * Math.cos(vk) - 27 * sk * Math.sin(vk),
      y: y - 27 * sk * Math.cos(vk) - 88 * sk * Math.sin(vk),
      alpha: alpha * light,
      behind: true,
      edge: 0,
      key: 'wl' + vk,
      draw: (o) => V.at(0, 0, vk, () => waymoLights(o)),
    });
  }
}

/* ---- High-Altitude Stratosphere Balloon (Project Loon / Alphabet X) ----
   Semi-translucent pearlescent super-pressure teardrop envelope with delicate meridian gores and a tiny solar-winged gondola. */
function drawLoon({ c, K, T }, sunDir = 1) {
  const sky = bl(K.top, K.hor, 0.42),
    pearlLit = bl(bl(K.hor, [1, 1, 1], 0.56), K.glow, 0.38),
    pearlMid = bl(K.hor, [0.95, 0.97, 0.99], 0.34),
    pearlShad = bl(sky, K.hor, 0.48),
    sway = Math.sin(T * 0.62) * 0.045;

  c.save();
  c.rotate(sway * 0.35);

  /* 1. Super-pressure teardrop balloon envelope (centered around y = +12, collar at y = -13) */
  const envPath = () => {
    c.beginPath();
    c.moveTo(0, 31);
    c.bezierCurveTo(16, 31, 24.5, 21.5, 23.2, 9.5);
    c.bezierCurveTo(22.0, -1.5, 9.2, -9.8, 3.2, -13.6);
    c.lineTo(-3.2, -13.6);
    c.bezierCurveTo(-9.2, -9.8, -22.0, -1.5, -23.2, 9.5);
    c.bezierCurveTo(-24.5, 21.5, -16, 31, 0, 31);
    c.closePath();
  };

  /* translucent pearlescent fill catching the horizon glow on its sunward cheek */
  const sx = sunDir * 10;
  const eg = c.createRadialGradient(sx, 16, 2, sx * 0.3, 12, 30);
  eg.addColorStop(0, css(bl(pearlLit, [1, 1, 1], 0.25), 0.78));
  eg.addColorStop(0.42, css(pearlMid, 0.62));
  eg.addColorStop(0.78, css(pearlShad, 0.48));
  eg.addColorStop(1, css(bl(pearlLit, K.glow, 0.55), 0.64));
  envPath();
  c.fillStyle = eg;
  c.fill();

  /* delicate vertical super-pressure gore seams & subtle inner specular refraction */
  c.save();
  envPath();
  c.clip();
  for (const k of [-0.72, -0.36, 0, 0.36, 0.72]) {
    c.strokeStyle = css(k * sunDir > 0 ? pearlLit : pearlShad, 0.28);
    c.lineWidth = 0.65;
    c.beginPath();
    c.moveTo(0, 31);
    c.bezierCurveTo(k * 19, 25, k * 23, 8, k * 3.1, -13.6);
    c.stroke();
  }
  /* subtle pearlescent iridescent sheen band on the translucent polyethylene skin */
  const ig = c.createLinearGradient(-18, 22, 18, 2);
  ig.addColorStop(0, 'rgba(142,190,224,0)');
  ig.addColorStop(0.35, 'rgba(154,204,228,0.12)');
  ig.addColorStop(0.55, 'rgba(246,216,172,0.14)');
  ig.addColorStop(0.78, 'rgba(232,168,154,0.09)');
  ig.addColorStop(1, 'rgba(232,168,154,0)');
  c.fillStyle = ig;
  c.fillRect(-26, -15, 52, 48);
  c.restore();

  /* crisp luminous sunward rim */
  envPath();
  c.strokeStyle = css(bl(pearlLit, K.glow, 0.4), 0.48);
  c.lineWidth = 0.75;
  c.stroke();

  /* apex cap & collar ring */
  c.fillStyle = css(pearlShad, 0.65);
  c.fillRect(-3.4, -14.6, 6.8, 1.8);

  /* 2. Fine shroud rigging & tiny solar-winged avionics gondola swaying gently underneath */
  c.save();
  c.translate(0, -14.2);
  c.rotate(sway);

  c.strokeStyle = css(bl(pearlShad, [0, 0, 0], 0.25), 0.55);
  c.lineWidth = 0.55;
  for (const dx of [-2.4, 0, 2.4]) {
    c.beginPath();
    c.moveTo(dx, 0);
    c.lineTo(dx * 0.65, -14.5);
    c.stroke();
  }

  /* tiny white avionics flight pod */
  c.fillStyle = css(pearlMid, 0.88);
  c.fillRect(-2.4, -18.2, 4.8, 3.8);
  c.strokeStyle = css(pearlShad, 0.7);
  c.lineWidth = 0.5;
  c.strokeRect(-2.4, -18.2, 4.8, 3.8);

  /* angled miniature solar-panel wings flanking the payload */
  const panelCol = bl(K.far('#1e324a', 0.12), sky, 0.35);
  c.fillStyle = css(panelCol, 0.86);
  c.strokeStyle = css(pearlLit, 0.45);
  c.lineWidth = 0.45;
  for (const s of [-1, 1]) {
    V.path([
      [s * 2.6, -15.4],
      [s * 11.4, -14.2],
      [s * 10.6, -18.8],
      [s * 2.6, -17.6],
    ]);
    c.fill();
    c.stroke();
  }
  c.restore();
  c.restore();
}

/* ---- Folded Paper World Map + Floating Location Pin (for googleMap antic) ---- */
function drawWorldMap({ c, K, T, q }, open, pinAlpha, pinBob) {
  if (open <= 0.01) return;
  const cx = (q.handL[0] + q.handR[0]) * 0.5;
  const cy = (q.handL[1] + q.handR[1]) * 0.5 + 3.5;
  const panelW = mix(3.4, 9.4, open);
  const panelH = 14.5;
  const foldSkew = mix(2.2, 0.55, open);

  const paperLit = bl(K.far('#f6f1e4', 0.06), K.glow, 0.14);
  const paperMid = bl(K.far('#e6dfd0', 0.06), K.hor, 0.12);
  const paperShad = bl(K.far('#cfc7b6', 0.08), K.top, 0.12);
  const ocean = bl(K.far('#b7ced6', 0.08), K.hor, 0.18);
  const landSage = bl(K.far('#8ca68b', 0.08), K.hor, 0.12);
  const landOchre = bl(K.far('#c2a57c', 0.08), K.glow, 0.12);
  const ink = bl(K.far('#53616b', 0.08), [0, 0, 0], 0.15);

  c.save();
  c.translate(cx, cy);
  c.rotate(Math.sin(T * 1.1) * 0.025 * open);

  /* 3 accordion-folded map panels opening smoothly */
  const panels = [
    { x0: -panelW * 1.5, x1: -panelW * 0.5, y0: -foldSkew, y1: 0, col: paperMid },
    { x0: -panelW * 0.5, x1: panelW * 0.5, y0: 0, y1: -foldSkew * 0.6, col: paperLit },
    { x0: panelW * 0.5, x1: panelW * 1.5, y0: -foldSkew * 0.6, y1: foldSkew * 0.7, col: paperShad },
  ];

  for (let i = 0; i < panels.length; i++) {
    const p = panels[i];
    c.beginPath();
    c.moveTo(p.x0, p.y0 - panelH * 0.5);
    c.lineTo(p.x1, p.y1 - panelH * 0.5);
    c.lineTo(p.x1, p.y1 + panelH * 0.5);
    c.lineTo(p.x0, p.y0 + panelH * 0.5);
    c.closePath();
    c.fillStyle = css(p.col, 0.96);
    c.fill();

    /* subtle ocean wash & tiny stylized continents inside each panel when unfolded */
    if (open > 0.25) {
      c.save();
      c.clip();
      const pad = 1.2;
      c.fillStyle = css(ocean, 0.55 * open);
      c.fillRect(p.x0 + pad * 0.5, -panelH * 0.5 + pad, p.x1 - p.x0 - pad, panelH - pad * 2);

      /* delicate lat/long graticule hairlines */
      c.strokeStyle = css(ink, 0.2 * open);
      c.lineWidth = 0.35;
      for (const gy of [-2.8, 0, 2.8]) {
        c.beginPath();
        c.moveTo(p.x0, gy);
        c.lineTo(p.x1, gy);
        c.stroke();
      }
      const xm = (p.x0 + p.x1) * 0.5;
      c.beginPath();
      c.moveTo(xm, -panelH * 0.5);
      c.lineTo(xm, panelH * 0.5);
      c.stroke();

      /* soft cartographic landmass silhouettes */
      c.fillStyle = css(i === 1 ? landOchre : landSage, 0.78 * open);
      if (i === 0) {
        c.beginPath();
        c.ellipse(xm - 0.8, 1.6, panelW * 0.28, 2.4, -0.3, 0, Math.PI * 2);
        c.ellipse(xm + 1.0, -2.5, panelW * 0.2, 2.2, 0.2, 0, Math.PI * 2);
        c.fill();
      } else if (i === 1) {
        c.beginPath();
        c.ellipse(xm, 1.8, panelW * 0.34, 2.6, 0.12, 0, Math.PI * 2);
        c.ellipse(xm + 0.4, -2.4, panelW * 0.24, 2.5, -0.1, 0, Math.PI * 2);
        c.fill();
      } else {
        c.beginPath();
        c.ellipse(xm - 0.4, 1.4, panelW * 0.32, 2.5, 0.2, 0, Math.PI * 2);
        c.ellipse(xm + 1.2, -3.2, panelW * 0.2, 1.6, -0.15, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    c.strokeStyle = css(ink, 0.32);
    c.lineWidth = 0.45;
    c.stroke();
  }

  /* Floating warm glowing map pin with soft pulsing concentric ring above the open map */
  if (pinAlpha > 0.01) {
    const py = 14.5 + pinBob;
    const pulse = (T * 0.85) % 1;
    const ringR = 2.4 + pulse * 8.5;
    const ringA = pinAlpha * (1 - pulse) * 0.55;

    /* soft pulsing location ring beneath the pin tip */
    c.strokeStyle = `rgba(232,148,118,${ringA.toFixed(3)})`;
    c.lineWidth = 0.85;
    c.beginPath();
    c.ellipse(0, py - 5.2, ringR, ringR * 0.38, 0, 0, Math.PI * 2);
    c.stroke();

    /* warm soft aura behind the pin */
    const pg = c.createRadialGradient(0, py + 0.8, 0.5, 0, py + 0.8, 10.5);
    pg.addColorStop(0, `rgba(255,214,166,${(0.52 * pinAlpha).toFixed(3)})`);
    pg.addColorStop(0.5, `rgba(228,128,104,${(0.22 * pinAlpha).toFixed(3)})`);
    pg.addColorStop(1, 'rgba(228,128,104,0)');
    c.fillStyle = pg;
    c.beginPath();
    c.arc(0, py + 0.8, 10.5, 0, Math.PI * 2);
    c.fill();

    /* classic teardrop map pin in muted Nordic coral-terracotta with crisp pearl center */
    const pinCol = bl(K.far('#d96852', 0.04), K.glow, 0.16);
    c.fillStyle = css(pinCol, pinAlpha * 0.96);
    c.beginPath();
    c.moveTo(0, py - 4.8);
    c.bezierCurveTo(3.8, py - 0.8, 4.4, py + 1.8, 4.0, py + 3.2);
    c.arc(0, py + 2.8, 4.0, 0.1, Math.PI - 0.1);
    c.bezierCurveTo(-4.4, py + 1.8, -3.8, py - 0.8, 0, py - 4.8);
    c.closePath();
    c.fill();

    /* crisp pearl center dot */
    c.fillStyle = `rgba(255,250,240,${(0.95 * pinAlpha).toFixed(3)})`;
    c.beginPath();
    c.arc(0, py + 2.8, 1.55, 0, Math.PI * 2);
    c.fill();
  }

  c.restore();
}

/* ---- Iconic Googleplex / Bay View Campus Cruiser Bicycle (GBike) ----
   Minimalist step-through cruiser with muted coastal-harmony blue/red/ochre/sage accents (no logos). Origin (0,0) at ground center, y-up. */
function drawGBike({ c, K }) {
  const tire = K.far('#1c2228', 0.06),
    rim = bl(K.far('#cbd4dc', 0.06), K.glow, 0.16),
    blue = bl(K.far('#3c74b8', 0.1), K.glow, 0.12),
    red = bl(K.far('#c85244', 0.12), K.glow, 0.1),
    ochre = bl(K.far('#d6a23e', 0.1), K.glow, 0.14),
    sage = bl(K.far('#468c5e', 0.12), K.glow, 0.1),
    seat = K.far('#2a2826', 0.08);

  // Soft ground shadow
  const sh = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  c.save();
  c.translate(0, 0.4);
  c.scale(26, 2.8);
  sh.addColorStop(0, css(bl(K.land, [0, 0, 0], 0.55), 0.55));
  sh.addColorStop(1, css(K.land, 0));
  c.fillStyle = sh;
  c.fillRect(-1, -1, 2, 2);
  c.restore();

  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Spoked front & rear wheels
  for (const wx of [-15, 15]) {
    c.strokeStyle = css(rim, 0.38);
    c.lineWidth = 0.65;
    for (let s = 0; s < 6; s++) {
      const a = (s * Math.PI) / 6;
      c.beginPath();
      c.moveTo(wx - Math.cos(a) * 8.2, 9.2 - Math.sin(a) * 8.2);
      c.lineTo(wx + Math.cos(a) * 8.2, 9.2 + Math.sin(a) * 8.2);
      c.stroke();
    }
    c.strokeStyle = css(tire, 0.94);
    c.lineWidth = 2.0;
    c.beginPath();
    c.arc(wx, 9.2, 8.8, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = css(rim, 0.72);
    c.lineWidth = 0.8;
    c.beginPath();
    c.arc(wx, 9.2, 7.2, 0, Math.PI * 2);
    c.stroke();
  }

  // Subtle sage rear fender & ochre front fender
  c.strokeStyle = css(sage, 0.92);
  c.lineWidth = 1.65;
  c.beginPath();
  c.arc(-15, 9.2, 10.4, 0.35, Math.PI * 0.92);
  c.stroke();
  c.strokeStyle = css(ochre, 0.92);
  c.beginPath();
  c.arc(15, 9.2, 10.4, 0.15, Math.PI * 0.72);
  c.stroke();

  // Rear triangle (warm ochre)
  c.strokeStyle = css(ochre, 0.95);
  c.lineWidth = 1.75;
  c.beginPath();
  c.moveTo(-15, 9.2);
  c.lineTo(-2, 10.2);
  c.lineTo(-7.2, 22.8);
  c.closePath();
  c.stroke();

  // Swept cruiser step-through down tube (iconic Googleplex blue)
  c.strokeStyle = css(blue, 0.96);
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-2, 10.2);
  c.quadraticCurveTo(5.5, 13.5, 10.2, 23.6);
  c.stroke();

  // Front fork & handlebar stem (muted crimson red)
  c.strokeStyle = css(red, 0.95);
  c.lineWidth = 1.9;
  c.beginPath();
  c.moveTo(15, 9.2);
  c.lineTo(9.2, 27.6);
  c.stroke();

  // Swept silver cruiser handlebars & front wire basket
  c.strokeStyle = css(rim, 0.92);
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(9.2, 27.6);
  c.quadraticCurveTo(6.2, 29.2, 3.6, 28.0);
  c.stroke();
  c.strokeStyle = css(rim, 0.76);
  c.lineWidth = 1.0;
  c.strokeRect(11.4, 21.6, 6.2, 5.0);

  // Saddle post & cruiser saddle
  c.strokeStyle = css(rim, 0.88);
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-7.2, 22.8);
  c.lineTo(-8.2, 26.8);
  c.stroke();
  c.strokeStyle = css(seat, 0.96);
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(-11.4, 27.0);
  c.lineTo(-5.2, 27.2);
  c.stroke();
}

export default {
  id: 'google',
  ticker: 'GOOGL',
  tickers: ['GOOGL', 'GOOG'],
  name: 'Google',
  plate: { w: W, h: H, draw: plate },
  vegetation: 0.9,
  trees: 0 /* open coastal SF Bay plain so Google Bay View has an unobstructed silhouette */,
  colours: (t, d) => step(COLOURS[t], d),
  adapt(u, { a, t, E, dt }) {
    if (a > 0.004) u.guestX = [u.uSun[0] > 0.78 ? 0.8 : 0.865, -1];
    u.googleN = E('googleN', t === 'night' ? 1 : t === 'evening' ? 0.62 : 0, dt)[0];
  },
  draw(k) {
    const pose = Math.max(k.a, k.g);
    if (pose <= 0.003) return;

    /* 1. White Waymo Jaguar I-PACE Robotaxi — BOTH Earnings Day (k.a) AND +5% Guest (k.g)
       Periodic calm drive-by every 55s (~22s crossing), phase-offset so at T=0 / ?shot it is cleanly in view. */
    if (k.act?.googleWaymo) {
      if (k.act.waymo) drawWaymo(k, k.act.waymo.x, pose, k.act.waymo.scan);
    } else {
      const phase = modTime(k.T, 55, 7.8);
      if (phase < 22) {
        const wx = -160 + phase * 104;
        const fade = smooth(-160, -70, wx) * (1 - smooth(1980, 2080, wx));
        drawWaymo(k, wx, pose * fade, 0.62);
      }
    }

    /* 2. High-Altitude Stratosphere Balloon (Project Loon / Alphabet X) — BOTH Earnings Day (k.a) AND +5% Guest (k.g)
       Drifts very slowly across the upper-mid open sky, completely clear of top-left portfolio numbers and top-right clock. */
    const loonPhase = modTime(k.T, 240, 162) / 240;
    const bx = mix(170, 1750, loonPhase);
    const by = clamp((k.horY ?? 620) - 268, 272, 336) + Math.sin(k.T * 0.16) * 8;
    const loonFade = smooth(170, 310, bx) * (1 - smooth(1600, 1750, bx)) * (1 - 0.65 * smooth(-2.4, -5.2, k.d));
    const sunDir = bx < 960 ? 1 : -1;
    k.thing('google-loon', {
      w: 110,
      h: 132,
      ox: 55,
      oy: 64,
      x: bx,
      y: by,
      scale: 0.92,
      alpha: pose * loonFade,
      behind: true,
      edge: 0.24,
      draw: (o) => drawLoon(o, sunDir),
    });

    /* 3. Iconic Googleplex GBike parked calmly beside the ridge on Earnings Day (clear of Waymo & man) */
    if (k.a > 0.004 && !(k.night && k.d < 2.8) && !k.act?.googleWaymo /* the car stops right there */) {
      const side = k.x > 1220 ? -1 : 1;
      const gx = clamp(k.x + side * 86, 130, 1790);
      k.thing('google-gbike', {
        w: 64,
        h: 44,
        ox: 32,
        oy: 38,
        x: gx,
        mirror: side < 0,
        alpha: k.a,
        behind: true,
        edge: 0.44,
        key: 'gbike',
        draw: drawGBike,
      });
    }
  },
  sequences: [
    /* Unfolding the map (~22s): he unfolds a crisp paper world map, studies it as a warm glowing pin floats up with a pulsing ring, then folds it away */
    {
      id: 'googleMap',
      name: 'Unfolding the map',
      time: 22,
      can: (s) => s.d > -1.2 && s.d < 4 && !s.night,
      step(t, A) {
        A.k = 3.2;
        const hold = smooth(0.4, 2.2, t) * (1 - smooth(19.6, 21.4, t));
        const open = smooth(2.2, 5.0, t) * (1 - smooth(16.6, 19.4, t));
        const study = smooth(5.0, 6.8, t) * (1 - smooth(15.6, 17.2, t));
        const pinA = smooth(6.4, 7.8, t) * (1 - smooth(14.8, 16.2, t));
        const pinBob = Math.sin((t - 6.4) * 1.9) * 2.4 * pinA;
        const tilt = Math.sin((t - 5.0) * 0.85) * 1.4 * study;
        const spread = mix(4.2, 13.8, open);

        A.pose = {
          ...STAND,
          neck: [mix(0.3, 0.8 + tilt * 0.25, hold), mix(66.5, 65.4, study)],
          head: [mix(0.5, 1.8 + tilt, hold), mix(75.6, 73.6, study)],
          elbowL: [mix(-10.8, -11.4 - spread * 0.32, hold), mix(52.5, 53.6, hold)],
          elbowR: [mix(10.8, 11.4 + spread * 0.32, hold), mix(52.5, 53.6, hold)],
          handL: [mix(-8.6, -spread, hold), mix(42.8, 53.4 + Math.sin(t * 1.2) * 0.5 * study, hold)],
          handR: [mix(8.6, spread, hold), mix(42.8, 53.6 - Math.sin(t * 1.2) * 0.5 * study, hold)],
        };
        if (hold > 0.01) {
          A.after = (v) => drawWorldMap(v, open, pinA, pinBob);
        }
      },
    },
    /* Waymo passes by (~26s): the white Waymo slows smoothly near him, its roof LiDAR sweeps softly, he gives a calm wave, and it glides silently onward */
    {
      id: 'googleWaymo',
      name: 'Waymo passes by',
      time: 26,
      can: (s) => s.d > -1.2 && s.d < 4,
      step(t, A, s) {
        A.k = 3.8;
        A.googleWaymo = true;
        const stopX = s.x < 340 ? s.x + 112 : s.x - 112;
        let wx;
        if (t < 8.5) {
          const u = clamp(t / 8.5);
          wx = mix(-160, stopX, 1 - Math.pow(1 - u, 2.3));
        } else if (t < 14.8) {
          wx = stopX;
        } else {
          const u = clamp((t - 14.8) / 9.8);
          wx = mix(stopX, 2120, Math.pow(u, 2.05));
        }
        const scan = 0.62 + 0.38 * smooth(7.5, 9.2, t) * (1 - smooth(14.4, 15.8, t));
        if (wx < 2100) A.waymo = { x: wx, scan };

        /* calm friendly wave while the Waymo pauses and scans */
        const wave = smooth(8.6, 9.8, t) * (1 - smooth(14.6, 16.0, t));
        const sway = Math.sin(t * 5.2) * 2.5 * wave;
        const lookLeft = s.x >= 340 ? -1 : 1;
        const watch = smooth(4.0, 6.2, t) * (1 - smooth(21.5, 24.0, t));
        const headShift = mix(lookLeft * 1.4, 1.8, smooth(14.8, 19.0, t)) * watch;

        A.pose = {
          ...STAND,
          neck: [0.3 + headShift * 0.3, 66.5],
          head: [0.5 + headShift, 75.6],
          elbowR: [mix(10.8, 14.2, wave), mix(52.5, 65.2, wave)],
          handR: [mix(8.6, 16.8 + sway, wave), mix(42.8, 77.6, wave)],
        };
      },
    },
  ],
  glsl: {
    sky: `/* whisper-thin glass-prismatic optical refraction sheen tucked near the horizon glow (muted Nordic tones, never a garish rainbow) */
vec3 googleSky(vec3 c,vec2 uv,float a,float g){if(a<.004||uDown>.62)return c;float dy=uv.y-uH;if(dy<0.||dy>.48)return c;
 float dx=(uv.x-uSun.x)*1.778,r=length(vec2(dx*.85,dy*1.6));
 float arc=exp(-pow((r-.24)*4.4,2.))*smoothstep(.0,.035,dy)*smoothstep(.46,.14,dy);
 float caustic=exp(-dx*dx*2.4)*exp(-dy*7.2)*smoothstep(.0,.02,dy);
 float ph=clamp(r*2.4+(uv.x-uSun.x)*.45+.08*(vn(vec2(uv.x*4.+uT*.008,dy*6.))-.5),0.,1.);
 vec3 cBlue=vec3(.46,.67,.88),cSage=vec3(.52,.73,.62),cOchre=vec3(.92,.79,.52),cCoral=vec3(.86,.57,.48);
 vec3 prism=mix(mix(cBlue,cSage,smoothstep(.08,.36,ph)),mix(cOchre,cCoral,smoothstep(.60,.92,ph)),smoothstep(.34,.66,ph));
 float calm=smoothstep(.60,.04,uDown)*(.26+.74*min(uGlow,1.35))*a;
 float sheen=(arc*.075+caustic*.045)*calm;
 c=mix(c,mix(c,prism,.78)+prism*.08,clamp(sheen,0.,.13));
 return c;}
`,
    front: `uniform float googleN;vec4 googleG=vec4(0.);
vec4 googleQ(vec2 p,float l){return textureLod(uPlate,vec2(p.x,${H}.-p.y)/vec2(${W}.,${H}.),l);}
/* Google Bay View's sweeping dragonscale catenary pavilions along the Mountain View bayfront wetlands */
vec4 googleFront(vec4 F,vec2 uv,float a,float g){googleG=vec4(0.);if(a<.004)return F;
 vec2 p=vec2((uv.x*1920.-(${BAY.x}.))*${BAY.m},${BAY.h}.-(uv.y-uH)*1080.*${BAY.m});
 if(p.y<1.||p.x<1.||p.x>${W - 1}.)return F;p.y=min(p.y,${BAY.h - 1}.);
 vec4 t=googleQ(p,.25);if(t.a<.004)return F;
 float X=(uv.x-uSun.x)*1.778,n=exp(-X*X*2.1),gl=1.-exp(-n*uGlow*1.45);
 vec3 air=mix(uHor,uGlowC,gl*.60),k=t.rgb/t.a;
 /* directional light across the sweeping catenary tent shells */
 float s1=clamp((uv.x-.42)*3.4,-1.,1.)*sign(uSun.x-.42);
 float roof=smoothstep(.52,.78,k.r);
 float v=clamp(k.r*(1.+.13*s1*roof),0.,1.);
 vec3 mo=mix(uFar,uLand,.64),ly=mix(mix(uHor,vec3(1.),.30*(1.-.85*googleN)),uGlowC,.22+.44*n);
 vec3 s=mix(mo,ly*mix(1.,.64,googleN),v);
 /* subtle dragonscale photovoltaic glint & whisper-soft optical silicon iridescence on the curved solar shingles */
 float shimmer=roof*k.b*(1.-.55*uDown)*(.35+.65*n);
 vec3 irid=mix(vec3(.78,.88,.98),vec3(.98,.90,.76),smoothstep(-.6,.6,sin(uv.x*18.+p.y*.06)));
 s+=mix(uGlowC,irid,.45)*shimmer*mix(.34,.14,googleN)*(1.-.45*s);
 /* atmospheric bay haze */
 s=mix(s,mix(uFar,air,mix(.42,1.,smoothstep(.24,.50,k.r))),clamp(k.g*(1.+.32*uDown)+.09*gl*n,0.,1.));
 /* warm architectural interior light in the tall clerestory glass bands and bayfront bollards */
 float glass=(1.-smoothstep(.48,.70,k.r))*k.b;
 s+=vec3(1.,.79,.50)*glass*mix(.22,1.08,googleN)*(1.-.28*uDown)*(1.-.50*s);
 /* soft interior light bloom into evening/night bay mist */
 if(googleN>.02&&p.x>340.&&p.x<1520.&&p.y>310.&&p.y<425.){
  float b4=googleQ(p,3.8).b;
  s+=vec3(1.,.76,.46)*b4*.40*googleN*(1.-.45*uDown)*(1.-s);
 }
 googleG=vec4(s,t.a*a);return googleG;}
`,
    water: `/* clean bay reflection of Google Bay View's sweeping tent roofs and warm clerestory glow in sunken water */
vec3 googleWater(vec3 c,vec2 uv,float a,float g){if(a<.004)return c;
 float d=uH-uv.y,rip=(vn(vec2(uv.x*64.,d*260.+uT*.45))-.5)*min(d*.08,.0035);
 float refA=googleG.a*.82*smoothstep(.30,.02,d);
 vec3 refC=googleG.rgb*(.90-.28*d)+vec3(.02,.025,.03)*rip*12.;
 return mix(c,refC,refA);}
`,
    land: `/* subtle cartographic / Google Maps relief: delicate faint lat/long ticks & gentle topographic contour accents */
vec3 googleLand(vec3 L,vec2 uv,float dp,float a,float g){if(a<.004||dp>.42)return L;
 float mask=smoothstep(.018,.075,dp)*smoothstep(.42,.12,dp)*smoothstep(.125,.22,uv.y);
 float l=dot(L,vec3(.30,.59,.11));
 /* subtle California coastal-sage harmony on the foreground hills */
 vec3 sage=vec3(.80,.96,.78)*l*1.02;
 vec3 o=mix(L,sage,(.22-.08*googleN)*(1.-uMeadow)*smoothstep(.0,.06,dp));
 /* gentle topographic elevation contour hairlines */
 float elev=vn(vec2(uv.x*6.8,dp*11.2+1.7))*.68+vn(vec2(uv.x*15.5,dp*24.0+5.3))*.32;
 float cf=fract(elev*7.0);
 float contour=smoothstep(.055,.0,min(cf,1.-cf))*mask;
 /* delicate spaced latitude/longitude crosshair ticks (+) */
 vec2 gp=vec2(uv.x*16.,dp*20.);
 vec2 fr=abs(fract(gp)-.5);
 float tickH=smoothstep(.018,.004,fr.y)*smoothstep(.13,.04,fr.x);
 float tickV=smoothstep(.018,.004,fr.x)*smoothstep(.13,.04,fr.y);
 float ticks=max(tickH,tickV)*mask;
 vec3 ink=mix(uHor,uGlowC,.38);
 float vis=(1.-.45*uDown)*mix(.105,.075,googleN);
 o=mix(o,ink,clamp((contour*.68+ticks*.52)*vis,0.,.14));
 return mix(L,o,a);}
`,
    air: `/* whisper-soft coastal bay-light optical sheen right above the horizon edge on clear earnings days */
vec3 googleAir(vec3 c,vec2 uv,float yc,float a,float g){if(a<.004||uDown>.65)return c;
 float h=uv.y-max(yc,uH);if(h<0.||h>.22)return c;
 float dx=(uv.x-uSun.x)*1.778;
 float haze=exp(-dx*dx*1.6)*exp(-h*22.)*smoothstep(.0,.015,h)*(1.-.6*uDown)*(.25+.75*min(uGlow,1.2));
 vec3 tint=mix(uGlowC,vec3(.84,.92,.96),.35);
 return c+tint*haze*.055*a*(1.-c*.5);}
`,
  },
};
