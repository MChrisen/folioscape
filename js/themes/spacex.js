// SpaceX. Report day: Mars. The land is rust-red, the water a flat plain, and a Starship stands on its pad in the haze. Morning and evening the glow is blue,
// as the sunset really is on Mars. Bad days are a dust storm, big plus days send a rocket up on a column of light.
// Guest: a Starship lifts off far out in the ordinary landscape. In the evening and at night a train of newly launched Starlink satellites glides up across the sky:
// a dead straight line of points of light with uneven spacing and brightness, some in pairs. They go out one by one as they enter Earth's shadow.
// The pattern follows photos of real trains: space.com/starlink-satellite-train-how-to-see-and-track-it
import { V } from '../man.js';
import { W, H, draw as plate, STONE, MESA, ROCKET, STACK, DOME } from './spacex-plate.js';
import { limb, across, scarf, step } from './figure.js';
const { clamp, mix, smooth, css, bl } = V;
/* ---- colours: [the day's result, the colours] ---- */
const S = (top, mid, hor, glow, g, land, far, mist, star = 0) => ({
  sky: [top, mid, hor],
  glow,
  g,
  land,
  far,
  mist,
  star,
  spark: 0.8,
});
const COLOURS = {
  day: [
    [-6.5, S('#110b08', '#33241a', '#594333', '#8d7258', 0.1, '#0c0604', '#291c14', '#5c4737')],
    [-4, S('#1a120e', '#49372a', '#7b6552', '#ab947d', 0.14, '#120907', '#3e2d22', '#7c6655')],
    [-1.5, S('#241b16', '#64513f', '#a08b75', '#c9b79d', 0.18, '#1b0f0a', '#5b493b', '#a28f7a')],
    [-0.4, S('#312119', '#815f47', '#c0a084', '#e2cdac', 0.27, '#22110b', '#72513e', '#b99a7e')],
    [0.4, S('#3d1d11', '#ae6037', '#eeb183', '#ffe2b2', 0.8, '#2c1009', '#94492a', '#de9c6b')],
    [1.2, S('#401f11', '#ba673a', '#f5bc8b', '#ffe8bf', 0.98, '#2e110a', '#9a4e2d', '#e6a877')],
    [3.2, S('#48220f', '#cd723c', '#fdcb99', '#ffecc4', 1.3, '#321309', '#a05830', '#eeb681')],
    [5, S('#54290d', '#e2873a', '#ffd694', '#fff1cf', 2.5, '#38160a', '#b0683c', '#f6c892')],
  ],
  evening: [
    [-6.5, S('#080505', '#1e1410', '#382820', '#5a5f66', 0.1, '#070303', '#181010', '#3c2b23')],
    [-4, S('#0b0807', '#2b1f19', '#50392f', '#69737d', 0.17, '#0a0504', '#251a16', '#533e33')],
    [-1.5, S('#110d0c', '#3b2c25', '#6a5143', '#7a8791', 0.28, '#0f0706', '#352821', '#695344')],
    [-0.4, S('#161012', '#4a352e', '#866350', '#859bad', 0.42, '#120807', '#443029', '#856550', 0.1)],
    [0.4, S('#15102a', '#613842', '#b96f54', '#84c4ff', 1.25, '#170808', '#5c2d22', '#b4705a', 0.45)],
    [1.2, S('#171230', '#6c4048', '#c87f62', '#90d0ff', 1.6, '#1a0908', '#66342a', '#c08064', 0.5)],
    [3.2, S('#181334', '#77484c', '#d08c6e', '#9cd8ff', 2, '#1c0a08', '#6e3b2f', '#c88c70', 0.5)],
    [5, S('#19143a', '#7b4d50', '#d99e88', '#b8e6ff', 2.8, '#200d0b', '#784639', '#d09e8a', 0.5)],
  ],
  morning: [
    [-6.5, S('#0e0a0a', '#2e2320', '#574940', '#84888c', 0.1, '#0a0504', '#271c18', '#5a4b42')],
    [-4, S('#161112', '#463733', '#7c6a5e', '#a2aab0', 0.16, '#100907', '#3b2c26', '#7c6b60')],
    [-1.5, S('#201b1b', '#5f5049', '#9d8a7c', '#c2c8cc', 0.25, '#170d0a', '#544239', '#9a887a')],
    [-0.4, S('#28211f', '#715e54', '#b49e8d', '#cfd8dd', 0.36, '#1b0e0b', '#614c40', '#b09b8a')],
    [0.4, S('#2a1c38', '#a2625a', '#efb396', '#b8e4ff', 0.94, '#240d0a', '#874832', '#e0a486')],
    [1.2, S('#2d1f42', '#b06a60', '#fcc4a4', '#c0e9ff', 1.15, '#270f0b', '#8e4f3a', '#e8b094')],
    [3.2, S('#2e2142', '#b47468', '#f9ccb0', '#c8ecff', 1.5, '#29110d', '#985b49', '#ecbaa2')],
    [5, S('#2e223e', '#ba7c70', '#fdd6bc', '#dcf4ff', 2.5, '#2e1512', '#a56c5e', '#f0c8b4')],
  ],
  night: [
    [-6.5, S('#020203', '#0b0808', '#1d1613', '#443c37', 0.05, '#030201', '#0e0a08', '#231a16')],
    [-4, S('#030305', '#110d0d', '#2a211d', '#5c514a', 0.1, '#050302', '#17110e', '#31261f')],
    [-1.5, S('#070608', '#1a1514', '#40342d', '#7e7067', 0.18, '#070504', '#271d18', '#4a3d35')],
    [-0.4, S('#08070d', '#1e181a', '#493932', '#94847b', 0.24, '#080504', '#2d201b', '#544138', 0.15)],
    [0.4, S('#060b24', '#261c3a', '#7a4a3a', '#d8c4c4', 0.8, '#0d0504', '#43241b', '#85513e', 1.35)],
    [1.2, S('#070d2b', '#2b2144', '#885440', '#e0cecc', 0.96, '#0f0604', '#4c2a1f', '#945d48', 1.45)],
    [3.2, S('#080f30', '#31284a', '#945f4a', '#e2d4d4', 1.16, '#110706', '#543023', '#9f6850', 1.5)],
    [5, S('#0a1238', '#382f54', '#a06b55', '#e6e2ec', 1.5, '#130908', '#603a2d', '#aa765f', 1.6)],
  ],
};
/* the two extra tones of the plus days: the colour in between and the underside of the light. See plus.js */
const PLUS = {
  day: ['#fbb45e', '#5a3a20', '#9a5a30'],
  evening: ['#8f9fc8', '#2c3e50', '#4a2a26'],
  morning: ['#dcb4ac', '#3c4448', '#6a4640'],
  night: ['#6d5c66', '#cfd0e0', '#120c10'],
};
/* ---- the man on Mars ---- */
const REST = {
    basis: 'stand',
    elbowL: [-12.2, 53],
    handL: [-9.8, 43.4],
    elbowR: [12.2, 53],
    handR: [9.6, 43.6],
    footL: [-5.6, 1.6],
    footR: [6.2, 1.6],
  },
  GUARD = {
    basis: 'cold',
    elbowL: [-12, 53],
    handL: [-9, 43.6],
    elbowR: [14.2, 61],
    handR: [11.4, 74],
    footL: [-5.6, 1.6],
    footR: [6.4, 1.6],
  },
  GUARD2 = {
    basis: 'cold',
    elbowR: [12, 53],
    handR: [9, 43.6],
    elbowL: [-14.2, 61],
    handL: [-11.4, 74],
    footL: [-5.6, 1.6],
    footR: [6.4, 1.6],
  },
  STORM = { basis: 'storm', elbowL: [-19, 55.5], handL: [-20.5, 66], elbowR: [-6, 50], handR: [3.5, 45] };
function suit({ c, K, T, q, V }) {
  const side = clamp(Math.abs(q.v) / 0.6),
    s = q.v < -0.3 ? -1 : q.v > 0.3 ? 1 : dir,
    v = Math.max(storm * 1.05, 0.12),
    D = K.suit,
    D2 = K.suit2,
    M = K.dark,
    G = K.jointTone,
    ty = side > 0.5 ? 0.94 : 1;
  const back = Math.atan2(q.neck[0] - q.hip[0], q.neck[1] - q.hip[1]),
    L = Math.hypot(q.neck[0] - q.hip[0], q.neck[1] - q.hip[1]),
    px = mix(-3.6, -9.2, side) * s;
  /* the life support on his back */
  V.at(q.hip[0], q.hip[1], -back, () => {
    const b = mix(8.2, 4.4, side);
    V.path([
      [px - b, 3],
      [px - b, L - 1],
      [px - b, L + 3.4, px - b + 2.4, L + 3.4],
      [px + b - 2.4, L + 3.4],
      [px + b, L + 3.4, px + b, L - 1],
      [px + b, 3],
      [px + b, 1, px + b - 2, 1],
      [px - b + 2, 1],
      [px - b, 1, px - b, 3],
    ]);
    c.save();
    c.translate(px, 0);
    c.fillStyle = across(c, b, D2, 0.16, 0.45);
    c.fill();
    c.restore();
    c.fillStyle = css(M, 0.7);
    c.fillRect(px - b + 0.6, L * 0.52, b * 2 - 1.2, 0.8);
  });
  const arm = (a, b, h, behind) => {
    const f = behind ? bl(D, [0, 0, 0], 0.28) : D;
    limb(c, a, b, 4.5, 3.9, f);
    limb(c, b, h, 3.9, 3.1, f);
    c.fillStyle = css(bl(K.red, [0, 0, 0], behind ? 0.3 : 0.06));
    const m = [mix(a[0], b[0], 0.42), mix(a[1], b[1], 0.42)],
      w = Math.atan2(b[1] - a[1], b[0] - a[0]);
    V.at(m[0], m[1], w, () => c.fillRect(-1, -4, 2, 8));
    const e = Math.atan2(h[1] - b[1], h[0] - b[0]),
      g = [h[0] + Math.cos(e) * 1.6, h[1] + Math.sin(e) * 1.6];
    c.fillStyle = css(G);
    V.limb(
      [h[0] - Math.cos(e) * 0.8, h[1] - Math.sin(e) * 0.8],
      [h[0] + Math.cos(e) * 0.2, h[1] + Math.sin(e) * 0.2],
      3.1,
      3,
    );
    limb(c, h, g, 2.5, 2.3, bl(D2, M, 0.35), 0.1);
  };
  const legs = (h, k, f, behind) => {
    const g = behind ? bl(D, [0, 0, 0], 0.24) : D,
      a = [f[0], f[1] + 4.4];
    limb(c, h, k, 5.9 * ty, 4.7, g);
    limb(c, k, a, 4.8, 4.1, g);
    c.strokeStyle = css(bl(g, [0, 0, 0], 0.34), 0.55);
    c.lineWidth = 0.7;
    /* folds at the knee */ const w = Math.atan2(a[1] - h[1], a[0] - h[0]);
    for (const u of [-1.7, 0, 1.7])
      V.at(k[0] + Math.cos(w) * u, k[1] + Math.sin(w) * u, w, () => {
        c.beginPath();
        c.moveTo(0, -4);
        c.quadraticCurveTo(1, 0, 0, 4);
        c.stroke();
      });
    c.fillStyle = css(G);
    V.limb([a[0] - 3.4, a[1] - 0.2], [a[0] + 3.4, a[1] - 0.2], 1.1, 1.1);
    c.fillStyle = css(behind ? bl(M, [0, 0, 0], 0.2) : bl(M, D2, 0.22));
    const r = side > 0.3 ? s : (f[0] < q.hip[0] ? -1 : 1) * 0.55;
    V.path([
      [f[0] - 3.7 * Math.sign(r), f[1] + 4],
      [f[0] + 3.6 * Math.sign(r), f[1] + 4],
      [f[0] + 4.2 * Math.sign(r), f[1] + 1.8, f[0] + (5 + 2.6 * Math.abs(r)) * Math.sign(r), f[1] + 1],
      [
        f[0] + (6 + 2.6 * Math.abs(r)) * Math.sign(r),
        f[1] - 1.6,
        f[0] + (4 + 2.6 * Math.abs(r)) * Math.sign(r),
        f[1] - 1.7,
      ],
      [f[0] - 4.2 * Math.sign(r), f[1] - 1.7],
    ]);
    c.fill();
  };
  const b = 3.3 * (1 - side),
    hv = [q.hip[0] - b, q.hip[1]],
    hh = [q.hip[0] + b, q.hip[1]];
  if (side > 0.3) {
    arm(q.shoulderR, q.elbowR, q.handR, 1);
  }
  legs(hh, q.kneeR, q.footR, side > 0.3);
  legs(hv, q.kneeL, q.footL, 0);
  /* the body */
  V.at(q.hip[0], q.hip[1], -back, () => {
    const w = mix(8.9, 7.2, side),
      h = mix(8, 6.9, side);
    V.path([
      [-h, -1.6],
      [-h - 0.5, 6, -h + 0.2, 10],
      [-w - 0.6, L - 8, -w + 1.4, L - 2.6],
      [-w + 4, L + 0.4, -3.6, L + 0.6],
      [3.6, L + 0.6],
      [w - 4, L + 0.4, w - 1.4, L - 2.6],
      [w + 0.6, L - 8, h - 0.2, 10],
      [h + 0.5, 6, h, -1.6],
      [0, -5, -h, -1.6],
    ]);
    c.fillStyle = across(c, w, D, 0.26, 0.4);
    c.fill();
    c.fillStyle = css(bl(G, D2, 0.3));
    c.fillRect(-h - 0.1, 3.2, h * 2 + 0.2, 1.5); /* the belt, and the control box on the chest */
    const bx = mix(1.6, 3.6, side) * s;
    c.fillStyle = css(bl(M, D2, 0.12));
    V.path([
      [bx - 4, L - 14.4],
      [bx + 4, L - 14.4],
      [bx + 4, L - 8.8],
      [bx - 4, L - 8.8],
    ]);
    c.fill();
    c.fillStyle = css(bl(D2, [1, 1, 1], 0.1), 0.75);
    c.fillRect(bx - 3, L - 10.9, 2.2, 1.1);
    c.fillStyle = css(K.red);
    c.fillRect(bx + 1.4, L - 10.9, 1.3, 1.1);
    c.strokeStyle = css(M, 0.55);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(bx - 3 * s, L - 14.2);
    c.quadraticCurveTo(bx - 5 * s, L - 17, px * 0.75, L - 15);
    c.stroke();
  });
  arm(q.shoulderL, q.elbowL, q.handL, 0);
  if (side <= 0.3) arm(q.shoulderR, q.elbowR, q.handR, 0);
  /* the neck ring, the helmet and the visor that reflects the glow */
  const vh = Math.atan2(q.head[0] - q.neck[0], q.head[1] - q.neck[1]),
    x = q.head[0],
    y = q.head[1] + 0.6,
    R = 8.1;
  limb(c, [q.neck[0] - 4, q.neck[1] + 0.8], [q.neck[0] + 4, q.neck[1] + 0.8], 2.1, 2.1, G, 0.3);
  V.at(x, y, -vh * 0.7, () => {
    const g = c.createRadialGradient(-s * 1.6, 3.4, 1, 0, 0, R * 1.15);
    g.addColorStop(0, css(bl(D, [1, 1, 1], 0.35)));
    g.addColorStop(0.6, css(D));
    g.addColorStop(1, css(bl(D, [0, 0, 0], 0.36)));
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 0, R, R * 1.02, 0, 0, 7);
    c.fill();
    const vx = mix(2.0, 3.7, side) * s,
      a = mix(5.9, 4.4, side),
      h = 5.6;
    c.save();
    c.beginPath();
    c.ellipse(vx, -0.3, a + 0.7, h + 0.7, 0, 0, 7);
    c.fillStyle = css(bl(G, M, 0.4));
    c.fill();
    c.beginPath();
    c.ellipse(vx, -0.3, a, h, 0, 0, 7);
    c.clip();
    const l = c.createLinearGradient(0, h, 0, -h);
    l.addColorStop(0, css(bl(K.top, K.visor, 0.55)));
    l.addColorStop(0.4, css(bl(K.hor, K.gold, 0.45)));
    l.addColorStop(0.52, css(bl(K.glow, [1, 1, 1], 0.15)));
    l.addColorStop(0.58, css(bl(K.land, K.visor, 0.4)));
    l.addColorStop(1, css(bl(K.land, [0, 0, 0], 0.35)));
    c.fillStyle = l;
    c.fillRect(vx - 8, -8, 16, 16);
    const z = c.createLinearGradient(vx - a * s, 0, vx + a * s, 0);
    z.addColorStop(0, css([0, 0, 0], 0.45));
    z.addColorStop(0.45, css([0, 0, 0], 0));
    z.addColorStop(1, css([0, 0, 0], 0.25));
    c.fillStyle = z;
    c.fillRect(vx - 8, -8, 16, 16);
    c.fillStyle = 'rgba(255,255,255,.55)';
    c.beginPath();
    c.ellipse(vx + a * 0.35 * s, h * 0.52, 1.7, 0.8, -0.5 * s, 0, 7);
    c.fill();
    c.restore();
  });
  scarf(c, K, T, v, q.neck[0], q.neck[1] + 1.1, 5.1, side > 0.3 ? -s : 1);
}
/* the dust after a jump: soft puffs that spread and settle again */
function dust({ c, K }, w) {
  for (let i = 0; i < 9; i++) {
    const u = (i - 4) / 4,
      x = u * (9 + 30 * Math.sqrt(w)),
      r = 5 + 7 * Math.sqrt(w) * (1 - 0.4 * Math.abs(u)),
      y = 2 + (1 - u * u) * 4 * Math.min(1, w) + ((i * 37) % 5) * 0.5,
      g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(bl(K.hor, K.land, 0.3), 0.3));
    g.addColorStop(1, css(bl(K.hor, K.land, 0.3), 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
/* the rover: six wheels on rocker arms, a low chassis and a mast with two eyes. x: how far it has driven, peck: how much it looks up */
function rover({ c, K, V }, x, peck) {
  const D = K.far('#e4ded2', 0.08),
    M = K.far('#2a2a30', 0.1),
    A = K.far('#8b8a8c', 0.1),
    h = [-21, -1, 20];
  c.strokeStyle = css(A);
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(h[0], 6.5);
  c.lineTo(-11, 17);
  c.lineTo(h[1], 6.5);
  c.moveTo(-11, 17);
  c.lineTo(6, 21);
  c.lineTo(h[2], 6.5);
  c.stroke();
  for (const q of h) {
    const g = c.createRadialGradient(q - 1, 8, 1, q, 6.5, 6.6);
    g.addColorStop(0, css(bl(A, M, 0.35)));
    g.addColorStop(0.62, css(bl(M, A, 0.18)));
    g.addColorStop(1, css(M));
    c.fillStyle = g;
    c.beginPath();
    c.arc(q, 6.5, 6.4, 0, 7);
    c.fill();
    c.strokeStyle = css(bl(A, [1, 1, 1], 0.1), 0.75);
    c.lineWidth = 0.8;
    for (let i = 0; i < 6; i++) {
      const a = x / 6.4 + (i * Math.PI) / 3;
      c.beginPath();
      c.moveTo(q + Math.cos(a) * 1.4, 6.5 + Math.sin(a) * 1.4);
      c.lineTo(q + Math.cos(a + 0.25) * 4.9, 6.5 + Math.sin(a + 0.25) * 4.9);
      c.stroke();
    }
  }
  V.path([
    [-24, 20],
    [21, 20],
    [23.5, 22.5],
    [22, 29],
    [-23, 29],
    [-25, 24],
  ]);
  const g = c.createLinearGradient(0, 19, 0, 30);
  g.addColorStop(0, css(bl(D, [0, 0, 0], 0.45)));
  g.addColorStop(0.7, css(D));
  g.addColorStop(1, css(bl(D, [1, 1, 1], 0.3)));
  c.fillStyle = g;
  c.fill();
  c.fillStyle = css(M, 0.85);
  c.fillRect(-19, 22, 9, 4);
  c.fillStyle = css(K.red, 0.9);
  c.fillRect(-7, 22.6, 5, 1.4);
  c.fillStyle = css(bl(M, A, 0.25));
  V.path([
    [-27, 29.6],
    [-13, 29.6],
    [-15.5, 36],
    [-28, 35],
  ]);
  c.fill();
  /* the power source at the back */ c.strokeStyle = css(A);
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(-6, 29);
  c.lineTo(-6, 40);
  c.stroke();
  c.beginPath();
  c.ellipse(-6, 41, 4.6, 1.5, 0.3, 0, 7);
  c.fillStyle = css(D);
  c.fill();
  c.strokeStyle = css(bl(D, A, 0.4));
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(14, 29);
  c.lineTo(14.6, 53);
  c.stroke();
  V.at(14.6, 55, -0.1 + 0.42 * peck, () => {
    c.fillStyle = css(D);
    V.path([
      [-6, -3.2],
      [7, -3.2],
      [8, -2.4],
      [8, 2.6],
      [7, 3.6],
      [-6, 3.6],
      [-7, 2.6],
      [-7, -2.4],
    ]);
    c.fill();
    c.fillStyle = css(M);
    c.beginPath();
    c.arc(5.6, 0.3, 2.3, 0, 7);
    c.fill();
    c.fillStyle = css(bl(K.glow, [1, 1, 1], 0.2));
    c.beginPath();
    c.arc(6.2, 1, 0.8, 0, 7);
    c.fill();
  });
  c.strokeStyle = css(A);
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(21, 25);
  c.lineTo(29, 30);
  c.lineTo(33, 23);
  c.stroke();
  c.fillStyle = css(M);
  c.beginPath();
  c.arc(33, 21.6, 2.3, 0, 7);
  c.fill();
}
/* ---- the launch. t: seconds since the engines ignited. It rises slowly, and the smoke drifts away before the next one ----  */
const ROUND = 190,
  X0 = (nx, to) => (nx > 0.6 && nx < 0.74 ? (to ? 0.575 : 0.72) : nx >= 0.74 && nx < 0.86 ? 0.6 : 0.655);
let liftX = null,
  liftNr = -1,
  storm = 0,
  dir = 1,
  from = 50,
  beforeG = null,
  TRAIN = 27,
  PASS = 15.5,
  SPEED_T = 10.5;
const time = (T, o, f) => (((T + f) % o) + o) % o;
const hexs = (a) => a.map(V.hexRgb);
export default {
  id: 'spacex',
  ticker: 'SPCX',
  name: 'SpaceX',
  onlyPlus: true,
  vegetation: 0,
  withoutClouds: true,
  guestPlate: true /* the visiting rocket is on the plate too. Other visitors do without theirs */,
  plate: { w: W, h: H, draw: plate },
  colours: (t, d) => step(COLOURS[t], d),
  adapt(u, { a, g, T, d, t, E, dt, to }) {
    if (beforeG !== null && beforeG < 0.004 && g >= 0.004) from = T - 1;
    beforeG = g;
    /* when the guest arrives, it starts from the beginning, so that there is no waiting */ storm = u.uDown * a;
    const m = (x, y) => x.map((v, i) => v + (y[i] - v) * a),
      P = E('spacexP', hexs(PLUS[t]).flat(), dt),
      nx = u.uSun[0];
    u.spacexD = E('spacexD', smooth(0.3, -1.2, d), dt)[0];
    u.spacexV = [
      u.uDown,
      u.uUp,
      E('spacexB', t === 'evening' ? 1 : t === 'morning' ? 0.8 : 0, dt)[0],
      E('spacexN', t === 'night' ? 1 : 0, dt)[0],
    ];
    /* dust instead of rain, and no cloud banks, northern lights or sea of light */
    u.uDown *= 1 - a;
    u.uPBank *= 1 - a;
    u.uPNight *= 1 - a;
    u.uPLightSea *= 1 - 0.6 * a;
    u.uPBetween = m(u.uPBetween, P.slice(0, 3));
    u.uPUnder = m(u.uPUnder, P.slice(3, 6));
    u.uPDark = m(u.uPDark, P.slice(6, 9));
    u.uPSea = m(u.uPSea, u.uFar);
    u.spacexB = P.slice(0, 3);
    /* the rocket: the guest lifts off every time, the theme only on the big plus days */
    const k = Math.floor((T - from) / ROUND),
      s = time(T, ROUND, -from),
      dark = g > 0.004 && (t === 'night' || t === 'evening'),
      train = dark && ((k % 3) + 3) % 3 !== 2 ? 1 : 0;
    if (k !== liftNr || liftX === null) {
      liftNr = k;
      liftX = X0(nx, to);
    }
    /* in the dark two out of three runs are a Starlink train and the third a launch */ const S = E(
      'spacexTrain',
      train,
      dt,
      1.2,
    )[0];
    u.spacexS = [(s - 3) * SPEED_T, S * g];
    u.spacexL = [liftX, s, Math.max(g * (1 - S), a * smooth(0.68, 0.8, u.uUp)), g > a ? 0.56 : 0.8];
  },
  /* he looks towards the rocket, which stands in the middle of the picture */
  draw(k) {
    dir = k.x > 1200 ? -1 : 1;
  },
  outfit: {
    colours: (K) => ({
      suit: K.far('#ece6dc', 0.06),
      suit2: K.far('#b9b2a8', 0.1),
      jointTone: K.far('#6d6a6c', 0.12),
      dark: K.far('#26262c', 0.12),
      visor: K.far('#3a2410', 0.05),
    }),
    body: (o) => suit(o),
  },
  choose: (d, t, T) => {
    const o = {};
    if (d >= 4) return ['cheer', o];
    if (d <= -3.6) return [STORM, o];
    if (d <= -1.2) return [dir > 0 ? GUARD : GUARD2, o];
    if (t === 'night') return ['sit', o];
    if (d >= 2.4) return ['wonder', o];
    return [REST, o];
  },
  sequences: [
    /* gravity is only a third: four long, slow jumps, and the dust hangs after each of them */
    {
      id: 'marsLeap',
      time: 18.5,
      can: (s) => s.d > -1.2 && s.d < 4,
      step(t, A, s) {
        const sd = s.x > 960 ? -1 : 1,
          P = 3.6,
          L = [0, 95, 190, 95, 0],
          n = Math.min(3, Math.floor((t - 1) / P)),
          u = t - 1 - n * P,
          air = 2.7;
        A.k = 9;
        const crouch = {
          basis: 'cold',
          hip: [-1.5 * sd, 33],
          neck: [3 * sd, 58],
          head: [4.4 * sd, 67],
          shoulderL: [-6 + 2 * sd, 55.6],
          shoulderR: [7 + 2 * sd, 55.6],
          elbowL: [-13, 47],
          elbowR: [14, 47],
          handL: [-15, 38],
          handR: [16, 38],
          kneeL: [-7, 20],
          kneeR: [8, 20],
          footL: [-5.6, 1.6],
          footR: [6.4, 1.6],
        };
        if (t < 1 || t > 1 + 4 * P) {
          A.pose = t < 1 && t > 0.4 ? crouch : REST;
          return;
        }
        const a = clamp(u / air),
          X = mix(L[n], L[n + 1], a);
        A.x = sd * X;
        A.y = u < air ? 4 * 52 * a * (1 - a) : 0;
        A.pose =
          u < air
            ? a < 0.5
              ? {
                  basis: 'cheer',
                  elbowL: [-15, 66],
                  elbowR: [15, 66],
                  handL: [-23, 73],
                  handR: [23, 73],
                  kneeL: [-6, 23],
                  kneeR: [5, 18],
                  footL: [-9, 5],
                  footR: [4, -1],
                }
              : {
                  basis: 'cheer',
                  elbowL: [-15, 60],
                  elbowR: [15, 60],
                  handL: [-24, 58],
                  handR: [24, 58],
                  kneeL: [-6, 20],
                  kneeR: [6, 20],
                  footL: [-7, -1],
                  footR: [7, -1],
                }
            : crouch;
        if (A.y > 1)
          A.thing('marsShadow', {
            w: 70,
            h: 16,
            ox: 35,
            oy: 8,
            x: s.x + A.x,
            key: 's',
            edge: 0,
            alpha: 1 - (0.55 * A.y) / 52,
            draw: ({ c, K }) => {
              c.scale(1, 0.16);
              const g = c.createRadialGradient(0, 0, 0, 0, 0, 30);
              g.addColorStop(0, css(bl(K.land, [0, 0, 0], 0.4), 0.55));
              g.addColorStop(1, css(K.land, 0));
              c.fillStyle = g;
              c.fillRect(-32, -32, 64, 64);
            },
          });
        for (const [i, x, t0] of [
          [0, L[n], 0],
          [1, L[n + 1], air],
        ]) {
          const w = u - t0;
          if (w > 0 && w < 2.6)
            A.thing('marsDust' + i, {
              w: 130,
              h: 46,
              ox: 65,
              oy: 38,
              x: s.x + sd * x,
              edge: 0,
              alpha: 0.75 * smooth(0, 0.12, w) * (1 - smooth(0.6, 2.6, w)),
              draw: (v) => dust(v, w),
            });
        }
      },
    },
    /* a small rover drives up to him, looks up, and he waves */
    {
      id: 'marsRover',
      time: 40,
      can: (s) => s.d > -1.2 && s.d < 4,
      step(t, A, s) {
        const sd = s.x > 960 ? -1 : 1,
          x = t < 14 ? mix(560, 74, smooth(0, 14, t)) : t < 27 ? 74 : mix(74, 620, smooth(27, 40, t)),
          peck = smooth(14.6, 16, t) * (1 - smooth(25, 26.5, t)) * (0.75 + 0.25 * Math.sin(t * 1.9)),
          v = smooth(17, 18, t) * (1 - smooth(23, 24, t));
        A.thing('marsRover', {
          w: 120,
          h: 84,
          ox: 60,
          oy: 76,
          x: s.x + sd * x,
          alpha: smooth(0, 1.2, t) * (1 - smooth(38.6, 40, t)),
          mirror: sd > 0,
          draw: (q) => rover(q, x, peck),
        });
        A.k = 5;
        const h = Math.sin(t * 6.4) * 2.6 * v;
        A.pose =
          v > 0.02
            ? sd > 0
              ? { ...REST, elbowR: [14.5, 66], handR: [17 + h, 78] }
              : { ...REST, elbowL: [-14.5, 66], handL: [-17 - h, 78] }
            : REST;
      },
    },
  ],
  glsl: {
    sky: `uniform vec4 spacexV;uniform vec3 spacexB;
vec3 spacexSky(vec3 c,vec2 uv,float a,float g){if(a<.004)return c;float e=uv.y-uH,X=(uv.x-uSun.x)*1.778,y=max(0.,e/(1.-uH));const vec3 LV=vec3(.2126,.7152,.0722);
/* the sky is painted entirely from scratch: there is no blue air, no clouds and no rays here, only dust */
vec3 o=mix(mix(uHor,uMid,smoothstep(0.,.46,y)),uTop,smoothstep(.13,.86,y));o=mix(o,uGlowC,(1.-exp(-glow(uv,uSun)*uGlow*1.9))*.86);
{float U=uUp,l=exp(-X*X*mix(2.6,1.0,U)-max(e,0.)*mix(7.,2.5,U));o=mix(o,spacexB,l*.88*smoothstep(.15,1.,U));o=mix(o,uGlowC,smoothstep(.34,1.,l)*.88*smoothstep(.3,1.,U));}/* the big days: the glow fills the dust and rises */
/* the dust lies in thin, long layers */
float b=vn(vec2(uv.x*1.7-uT*.004,uv.y*12.+uT*.002))*.6+vn(vec2(uv.x*4.1+uT*.006+3.,uv.y*29.))*.4-.5;o*=1.+b*.20*smoothstep(-.02,.08,e)*exp(-max(e,0.)*4.5);
/* the blue sunset: fine dust scatters the blue forwards, so the sky is only blue close to the glow */
float r=exp(-X*X*2.4-e*e*16.)*spacexV.z*(1.-.8*spacexV.x);o=mix(o,uGlowC*.92,r*.42);o+=uGlowC*exp(-X*X*7.-e*e*90.)*.16*spacexV.z*(1.-spacexV.x);
/* the storm: a wall of dust rolling in over the plain */
float S=spacexV.x;if(S>.02){float x=uv.x*1.778,w=vn(vec2(x*1.4-uT*.030,uv.y*2.2+uT*.010));vec2 p=vec2(x*2.3-uT*.050+w*1.1,uv.y*3.6-w*.9);
 float n=vn(p)*.52+vn(p*2.13+vec2(uT*.03,4.))*.28+vn(p*4.4-vec2(uT*.06,1.))*.13+vn(p*9.1)*.07;float top=mix(-.05,.62,S)+(n-.5)*.62,D=smoothstep(.10,-.16,e-top)*smoothstep(.02,.30,S);
 float sd=clamp((uSun.x-uv.x)*5.,-1.,1.);float ly=vn(p+vec2(sd*.16,.20))*.52+vn(p*2.13+vec2(uT*.03+.16*sd,4.2))*.28;float form=clamp((n-ly-.10)*2.6+.42,0.,1.);
 vec3 dk=mix(uTop,uMid,.55),li=mix(uMid,uHor,.62);vec3 q=mix(dk,li,form*mix(.85,.55,smoothstep(.0,.5,e)));q=mix(q,uGlowC,exp(-X*X*2.6-max(e,0.)*5.)*.30*(1.-.5*S)*(.5+form));
 q=mix(q,mix(uHor,uMid,.45),smoothstep(.16,.0,e)*.7);o=mix(o,q,D*mix(.75,.96,S));}
/* behind text the sky must never get lighter than white lettering can carry */
{float z=smoothstep(.56,.70,uv.y)*mix(1.,.22,smoothstep(.44,.58,uv.x)*smoothstep(.81,.72,uv.x)),l=dot(o,LV)/mix(.40,.46,spacexV.y),f=inversesqrt(sqrt(1.+l*l*l*l));o=mix(o,mix(o*f,uMid*(l*f*.40/max(dot(uMid,LV),.02)),.45*(1.-f)),z);}
return mix(c,o,a);}
`,
    behind: `uniform vec4 spacexV,spacexL;uniform vec2 spacexS;uniform float spacexD;/* dust in the air: 0 on a clear plus day, 1 from about -1 %, when the far mesas all but vanish */
/* the Starlink train. s: how far up the line the leading satellite has got, in pixels. Only points near the line are computed */
vec3 spacexTrain(vec3 c,vec2 uv,float s,float a){vec2 p=vec2(uv.x*1920.,(1.-uv.y)*1080.)-vec2(1575.,478.);const vec2 r=vec2(-.7547,-.6561);float u=dot(p,r),v=p.x*r.y-p.y*r.x;if(abs(v)>11.||u<-20.||u>s+20.)return c;
 float e=uv.y-uH,k=1.;if(e<.23){vec4 b=P(uv.x,0);k=smoothstep(0.,.0015,e-max(b.x,max(b.y,b.z)));}k*=smoothstep(.17,.36,e)*(1.-texture(uSky,uv).a);if(k<=0.)return c;
 float q=(s-u)/${PASS},l=0.;for(int j=-1;j<=2;j++){float i=floor(q)+float(j)-.0;if(i<0.||i>${TRAIN - 1}.)continue;float h1=h(vec2(i,3.)),h2=h(vec2(i,17.)),h3=h(vec2(i,29.));
  float x=(i+.5+(h1-.5)*.62+.30*sin(i*2.1+.6))*${PASS};/* some in pairs, others with a gap between */float su=s-x,d=length(vec2(u-su,v+(h3-.5)*1.1));
  float sl=smoothstep(590.+40.*h2,520.+40.*h2,su);/* the shadow of the Earth */float bl=1.+2.6*pow(max(0.,sin(uT*.23+i*2.7)),70.);/* one of them catches the sun */
  float st=(.42+.58*h2*h2+.25*step(.8,h3))*sl;l+=st*(exp(-d*d*mix(.52,.32,h2)/(.6+.4*bl))*(.9+.5*bl)+exp(-d*.62)*.13*bl);}
 return c+vec3(1.,.97,.91)*min(l,1.6)*k*a*(1.-c*.6);}
/* the plate is read at a fixed level of detail (l), so that the edges are clean whatever the branch. p: 0-1 in field r (x,y,b,h in pixels, y from the top) */
vec4 spacexQ(vec2 p,vec4 r,float l){if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)return vec4(0.);return textureLod(uPlate,vec2(r.x+p.x*r.z,${H}.-r.y-r.w+p.y*r.w)/vec2(${W}.,${H}.),l);}
float spacexSide(float x){return smoothstep(-.10,.10,uSun.x-x);}
/* a ship: fe the field on the plate, x0,y0 the foot, h the height (in image heights), q how far out in the haze it stands */
const vec4 spacexSk=vec4(${ROCKET.x}.,${ROCKET.y}.,${ROCKET.w}.,${ROCKET.h}.),spacexSt=vec4(${STACK.x}.,${STACK.y}.,${STACK.w}.,${STACK.h}.);
vec3 spacexRocket(vec3 c,vec2 uv,vec4 fe,float x0,float y0,float h,float q,vec3 air,float a,float fire){float w=h*fe.z/fe.w/1.778;vec2 p=vec2((uv.x-x0)/w+.5,(uv.y-y0)/h);if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)return c;
 vec4 t=spacexQ(p,fe,max(0.,log2(fe.w/(h*1080.))));if(t.a<.004)return c;vec3 k=t.rgb/t.a;float v=mix(k.r,k.g,spacexSide(x0)),brightest=max(k.r,k.g);
 float st=smoothstep(.10,.30,v);/* the tiles are pitch black and take only a little colour from the sky, the steel reflects it */
 vec3 ly=mix(uHor,uGlowC,.70),sk=mix(uLand*.40+uHor*.035,mix(uFar*.42,uHor,.16),st);vec3 s=mix(sk,ly*1.04,clamp(v*mix(.95,1.12,st),0.,1.));s+=uGlowC*v*v*.22;q*=mix(.62,1.,st);s=mix(s,vec3(1.,.72,.38),fire*smoothstep(.40,.0,p.y)*.40);
 s=mix(s,air,q);s=mix(s,air,(1.-q)*.55*smoothstep(.16,.0,p.y)*(1.-fire));/* the foot stands in dusty haze */
 s+=vec3(1.,.74,.42)*k.b*(.10+.85*spacexV.w)*(1.-q*.5);return mix(c,s,t.a*a);}
/* the launch: the column of smoke is the path the rocket has flown. The older the smoke, the wider and thinner it is, and the wind pulls at it */
vec3 spacexLight(vec3 c,vec2 uv,vec3 air,float a){float t=spacexL.y,sk=spacexL.w;if(t>150.||a<.004)return c;const float A=.0105,TA=15.;float x0=spacexL.x,y0=uH+P(x0,0).w-.004;float yr=A*(sqrt(t*t+TA*TA)-TA);
 float h=uv.y-y0,X=(uv.x-x0)*1.778;if(abs(X)>.42)return c;float hh=.088*sk*(1.-.35*smoothstep(0.,.55,yr));float arc=.05*pow(max(h,0.),1.6);/* the path bends slightly */
 float day=1.-spacexV.w;if(h<yr+.004&&h>-.03){float hp=max(h,0.),te=sqrt(pow(hp/A+TA,2.)-TA*TA),al=max(t-te,0.);
  float dr=al*(.00045+.0005*hp)+.010*sin(hp*13.+1.)*smoothstep(0.,40.,al),br=.0026*sk+.0030*pow(al,.60)*(.55+.75*sk)+.020*sk*exp(-hp*46.)*smoothstep(0.,16.,al);vec2 n=mat2(.83,.56,-.56,.83)*vec2(X-arc-dr,hp)*(24./sqrt(sk));
  float v1=vn(n*.55+vec2(3.,-al*.012)),v2=vn(n*1.35+vec2(v1*1.6,-al*.022)),v3=vn(n*3.0+vec2(v2*1.6,5.));float age=smoothstep(8.,70.,al),q=(X-arc-dr+(v1-.5)*br*.7)/br,pf=v1*.40+v2*.38+v3*.22;
  float D=smoothstep(1.10,mix(.42,-.25,age),abs(q)+(pf-.5)*mix(1.5,.9,age))*exp(-al*.019)*smoothstep(150.,110.,t)*smoothstep(0.,.8,al);D*=mix(.96,.70,smoothstep(.1,.5,hp));
  float side=clamp(.52+.42*q*clamp((uSun.x-x0)*30.,-1.,1.)+(pf-.5)*1.9,0.,1.);vec3 r=mix(mix(air,uFar,.62)*.96,mix(mix(uHor,uGlowC,.6),vec3(1.),.30*day+.06),smoothstep(.12,.95,side));r=mix(r,air,.10+.25*smoothstep(20.,90.,al));
  float nk=exp(-max(yr-h,0.)*24.)*step(t,75.);r=mix(r,vec3(1.,.80,.52),nk*.62);r+=vec3(1.,.55,.22)*.20*exp(-hp*26.-abs(q)*.8)*exp(-t*.10)*step(.5,t);
  c=mix(c,r,clamp(D,0.,.94)*a);}
 if(t<78.){/* the flame: narrow, almost white, with a soft glow in the dust around it */
  float fx=x0*1.778+.05*pow(yr,1.6);float dx=uv.x*1.778-fx,dy=yr-h;float outside=smoothstep(.62,.50,yr);float L=.115*sk*(.94+.06*sin(uT*31.)+.05*sin(uT*53.)),fw=mix(.0034,.0016,clamp(dy/L,0.,1.))*sk;
  float fl=exp(-dx*dx/(fw*fw))*smoothstep(-.001,.003,dy)*smoothstep(L,L*.25,dy);float gl=exp(-(dx*dx*mix(900.,420.,1.-day)+dy*dy*(dy>0.?90.:900.))/(sk*sk));
  c+=vec3(1.,.62,.30)*gl*(.30+.35*(1.-day))*a*outside*(1.-.55*c);c=mix(c,mix(vec3(1.,.86,.62),vec3(1.,.985,.95),exp(-dy*26./sk)),min(1.,fl*1.25)*a*outside);
  /* the glow on the ground while it is still low */float jd=exp(-dx*dx*60.-max(h,0.)*26.)*exp(-yr*9.)*smoothstep(0.,1.2,t);c+=vec3(1.,.58,.26)*jd*.30*a*(1.-.5*c);
  c=spacexRocket(c,uv,sk<.7?spacexSt:spacexSk,x0+.05*pow(yr,1.6)/1.778,y0+yr,hh*(sk<.7?2.33:1.),.30+.12*smoothstep(0.,.4,yr),air,a*outside,1.);}
 return c;}
vec3 spacexBehind(vec3 c,vec2 uv,float a,float g){float gx=(uv.x-uSun.x)*1.778;gx=exp(-gx*gx*2.2);vec3 air=mix(uHor,uGlowC,(1.-exp(-gx*uGlow*1.5))*.62),o=c;float S=spacexV.x*a;
if(a>.004){float e=uv.y-uH;
 /* Earth: a small blue star with its moon beside it */
 if(e>.30&&uStar>.05){vec2 q=(uv-vec2(.632,.845))*vec2(1920.,1080.);float r2=dot(q,q);if(r2<1600.){q-=vec2(8.5,3.2);float bl=.92+.08*sin(uT*1.7);c+=(vec3(.62,.82,1.)*(smoothstep(2.5,1.1,sqrt(r2))+exp(-r2*.045)*.42+exp(-sqrt(r2)*.20)*.10)*bl+vec3(.8)*smoothstep(1.25,.4,length(q))*.6)*smoothstep(.05,1.,uStar)*spacexV.w*a;o=c;}}
 /* mesas and crater rims */
 if(e<.30&&e>-.01){vec4 t=spacexQ(vec2(uv.x,(e-.050)/.236),vec4(${MESA.x || 0}.,${MESA.y}.,${W}.,${MESA.h}.),0.);if(t.a>.004){vec3 k=t.rgb/t.a;float v=mix(k.r,k.g,spacexSide(uv.x));
   vec3 s=mix(mix(uFar,uLand,.18),mix(uFar,mix(uHor,uGlowC,.35),.75),clamp(v*1.25-.12,0.,1.));float q=mix(.46,.74,k.b);q=mix(q,.97,smoothstep(.13,.02,e));s=mix(s,air,min(q-.12+.30*spacexD+.35*S,.97));o=mix(o,s,t.a*(1.-.62*spacexD));}}
 float y3=uH+P(.585,0).w-.006;
 /* the dust devil: a thin, light column far out on middling bad days */
 float dv=smoothstep(.04,.16,spacexV.x)*smoothstep(.95,.55,spacexV.x);if(dv>.01){float xd=fract(.30-uT*.0011)*1.1-.05,t=(uv.y-uH-.03)/.20;if(t>-.1&&t<1.1&&abs(uv.x-xd)<.05){float tt=clamp(t,0.,1.),x=(uv.x-xd)*1.778-.012*sin(tt*4.+uT*.21)-.020*tt*tt,w=mix(.0042,.0165,pow(tt,1.4)),n=vn(vec2(x/w*1.5+tt*9.-uT*1.1,tt*14.-uT*.8));
   float D=smoothstep(1.1,.15,abs(x/w)+(n-.5)*.9)*smoothstep(1.02,.45,t)*smoothstep(-.1,.02,t);o=mix(o,mix(air,uFar,.10+.22*smoothstep(-1.,1.,-x/w*sign(uSun.x-xd))),D*.62*dv);}}
 /* the station: two distant rockets, the domes and the big one */
 o=spacexRocket(o,uv,spacexSk,.802,uH+P(.802,0).w-.006,.098,.60+.22*spacexD+.1*S,air,1.,0.);o=spacexRocket(o,uv,spacexSk,.832,uH+P(.832,0).w-.006,.070,.70+.2*spacexD+.05*S,air,1.,0.);
 {float h=.0700,w=h*${(DOME.w / DOME.h).toFixed(4)}/1.778,yk=uH+P(.51,0).w-.003;vec4 t=spacexQ(vec2((uv.x-.440)/w,(uv.y-yk)/h),vec4(${DOME.x}.,${DOME.y}.,${DOME.w}.,${DOME.h}.),1.);if(t.a>.004){vec3 k=t.rgb/t.a;float v=mix(k.r,k.g,spacexSide(.51));
   vec3 s=mix(mix(uFar,uLand,.25),mix(uHor,uGlowC,.5),clamp(v*1.35,0.,1.));s=mix(s,air,.30+.22*spacexD+.2*S);s+=vec3(1.,.70,.36)*k.b*(.22+.75*spacexV.w+.15*spacexV.z);o=mix(o,s,t.a);}}
 o=spacexRocket(o,uv,spacexSk,.585,y3,.300,.10+.20*spacexD+.35*S,air,1.,0.);
 c=mix(c,o,a);}
if(spacexL.z>.004)c=spacexLight(c,uv,air,spacexL.z);if(spacexS.y>.004)c=spacexTrain(c,uv,spacexS.x,spacexS.y);return c;}
`,
    water: `/* there is no water on Mars: a flat plain with ripples in the sand, seen in perspective */
vec3 spacexWater(vec3 c,vec2 uv,float a,float g){if(a<.004)return c;float d=uH-uv.y,z=1./(d+.020),gx=(uv.x-uSun.x)*1.778,n=exp(-gx*gx*2.6);vec3 air=mix(uHor,uGlowC,(1.-exp(-n*uGlow*1.5))*.55);
float b1=vn(vec2(uv.x*z*.55+3.,z*1.35)),b2=vn(vec2(uv.x*z*1.5+z*.7,z*2.9+b1*1.6)),kl=smoothstep(.012,.06,d),k=vn(vec2(uv.x*z*3.4+b1*5.+z*1.3,z*8.5+b2*2.2));
vec3 s=mix(uLand*1.5,uFar,.55+.35*b1);s*=.84+.34*b2;s+=(k-.5)*.13*mix(uFar,uGlowC,.20+.5*n)*kl;s=mix(s,air,exp(-d*15.)*.90);s+=uGlowC*n*uGlow*.08*exp(-d*9.);
return mix(c,mix(c,s,.94),a);}
`,
    land: `/* the sand: fine ripples that follow the edge of the land, and grain that the glow brushes across */
float spacexGround(float x,float yc){float e=x-uNow;return mix(uH+lift(P(x,1).z),yc,smoothstep(-.05,.0,e));}/* the edge without jags, so that the ripples run smoothly */
vec3 spacexLand(vec3 L,vec2 uv,float dp,float a,float g){if(a<.004||dp>.26)return L;float p=max(mix(dp,spacexGround(uv.x,uv.y+dp)-uv.y,smoothstep(.0,.012,dp)),0.),X=(uv.x-uSun.x)*1.778,n=exp(-X*X*2.2),w=vn(vec2(uv.x*17.,p*30.)),r=sin((p/(1.+p*9.))*1500.+w*9.+vn(vec2(uv.x*60.,p*90.))*2.4);
float D=smoothstep(.002,.012,p)*exp(-p*22.),k=vn(vec2(uv.x*620.,uv.y*560.))-.5,f=vn(vec2(uv.x*9.,p*24.+3.));vec3 s=L;s*=1.+(r*.10*smoothstep(.25,.65,f)+k*.13)*D;s+=uGlowC*max(r,0.)*.030*D*n*uSpark*smoothstep(.25,.65,f);
return mix(L,s,a);}
`,
    air: `vec3 spacexAir(vec3 c,vec2 uv,float yc,float a,float g){if(a<.004)return c;float dp=yc-uv.y;vec3 o=c;
/* the rocks lie on the edge and down the slope */
if(dp>-.038&&dp<.13){dp=mix(dp,spacexGround(uv.x,yc)-uv.y,smoothstep(.002,.02,dp));vec4 t=spacexQ(vec2(uv.x,1.-(${STONE.edge}.+dp*1152.)/${STONE.h}.),vec4(0.,${STONE.y}.,${W}.,${STONE.h}.),0.);t*=smoothstep(.010,.020,abs(uv.x-uMan.x));if(t.a>.004){vec3 k=t.rgb/t.a;float v=mix(k.r,k.g,spacexSide(uv.x)),X=(uv.x-uSun.x)*1.778,n=exp(-X*X*2.);
  vec3 s=mix(uLand*.55,mix(uLand*2.1,mix(uHor,uGlowC,.5),.26+.34*n*exp(-max(dp,0.)*22.)),clamp(v*1.3-.12,0.,1.));o=mix(o,s,t.a*mix(1.,.55,smoothstep(.03,.12,dp)));}}
/* dust in the air: a thin plume along the ground on good days, a whole wall in a storm */
float S=spacexV.x,h=uv.y-max(yc,uH-.2);if(abs(h-.004)<.13||S>.02){float x=uv.x*1.778;float n=vn(vec2(x*2.6-uT*(.05+.42*S),uv.y*9.+uT*.02))*.6+vn(vec2(x*7.-uT*(.09+.9*S),uv.y*26.-uT*.05))*.4;
 float low=exp(-abs(h-.004)*mix(34.,13.,S))*smoothstep(.40,.85,n)*mix(.16,h<0.?.42:.75,S),whole=0.;if(S>.02){whole=S*S*(.20+.62*smoothstep(.25,.80,n))*smoothstep(1.02,.45,uv.y)*(h<0.?.62:1.);
  whole+=S*S*.22*smoothstep(.62,.95,vn(vec2(x*5.-uT*1.9,uv.y*120.+n*7.)))*smoothstep(.95,.5,uv.y);}
 vec3 dy=mix(uFar,uHor,.55);float X=(uv.x-uSun.x)*1.778;dy=mix(dy,uGlowC,.22*exp(-X*X*2.));float ty=1.-.6*smoothstep(.70,.80,uv.y);
 o=mix(o,dy,clamp(low+whole*ty,0.,.86)*smoothstep(.10,.22,uv.y));}
return mix(c,o,a);}
`,
  },
};
