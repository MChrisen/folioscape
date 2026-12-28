// The robotaxi: Tesla's Cybercab as it drives now. All lines are measured on a drawing seen straight from the side: long, pointed nose, a kink at the windscreen, the roof peaking at the front,
// an almost straight sloping rear, a single dark window, a black lip front and rear, and flat gold discs on tyres with visible rubber. It is 200 long and faces right, y upwards from the road.
import { V } from '../man.js';
const { css, bl, mix } = V;
/* the drawing's points (the car faces left there) converted to the car's own dimensions */
const E = 9.615,
  F = (p, q) => [100 - (p - 43) / E, (806 - q) / E],
  M_ = (P) => P.map((q) => F(...q));
/* a smooth line through the points */
const smooth = (P, n = 5) => {
  P = M_(P);
  const O = [P[0]];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[i],
      c = P[i + 1],
      d = P[Math.min(P.length - 1, i + 2)];
    for (let k = 1; k <= n; k++) {
      const t = k / n,
        u = t * t,
        w = u * t,
        f = (j) =>
          0.5 *
          (2 * b[j] +
            (c[j] - a[j]) * t +
            (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u +
            (3 * b[j] - a[j] - 3 * c[j] + d[j]) * w);
      O.push([f(0), f(1)]);
    }
  }
  return O;
};
const FRONT = [
    [75, 668],
    [62, 630],
    [54, 590],
    [53, 556],
    [58, 543],
    [64, 528],
  ],
  HELMET = [
    [64, 528],
    [83, 512],
    [123, 484],
    [163, 461],
    [203, 442],
    [243, 425],
    [283, 412],
    [323, 403],
    [363, 397],
    [403, 393],
    [443, 391],
    [510, 391],
  ],
  TAKE = [
    [510, 391],
    [563, 353],
    [603, 329],
    [643, 304],
    [683, 281],
    [723, 259],
    [763, 238],
    [803, 219],
    [843, 202],
    [883, 190],
    [923, 182],
    [963, 175],
    [1003, 172],
    [1043, 172],
    [1123, 176],
    [1203, 184],
    [1283, 196],
    [1363, 211],
    [1443, 229],
    [1523, 250],
    [1603, 272],
    [1683, 297],
    [1763, 323],
    [1843, 349],
    [1923, 376],
    [1938, 383],
  ];
const BODY = [
  ...smooth(FRONT),
  ...smooth(HELMET),
  ...smooth(TAKE),
  ...smooth(
    [
      [1938, 383],
      [1931, 392],
      [1932, 430],
      [1930, 480],
      [1922, 562],
    ],
    4,
  ),
  ...M_([
    [1840, 572],
    [1797, 577],
    [1700, 590],
    [1390, 632],
    [1130, 650],
    [840, 659],
    [547, 669],
    [300, 676],
    [160, 672],
  ]),
];
const WINDOW = [
    ...smooth([
      [593, 387],
      [650, 341],
      [720, 291],
      [800, 244],
      [880, 213],
      [950, 199],
      [1020, 194],
      [1100, 196],
      [1200, 205],
      [1300, 220],
      [1400, 239],
      [1470, 255],
      [1497, 263],
    ]),
    ...smooth([
      [1497, 263],
      [1476, 286],
      [1440, 297],
      [1350, 313],
      [1245, 326],
      [1100, 340],
      [900, 357],
      [680, 378],
      [593, 387],
    ]),
  ],
  WINDSCREEN = [
    ...smooth([
      [510, 391],
      [563, 353],
      [643, 304],
      [723, 259],
      [770, 235],
    ]),
    ...smooth([
      [770, 238],
      [720, 267],
      [650, 309],
      [575, 362],
      [527, 392],
    ]),
  ],
  POST = M_([
    [1226, 208],
    [1237, 210],
    [1194, 331],
    [1182, 332],
  ]),
  WEDGE = M_([
    [713, 295],
    [719, 291],
    [686, 377],
    [678, 378],
  ]);
const DOOR = [
  ...smooth([
    [487, 510],
    [540, 441],
    [593, 387],
    [650, 341],
    [720, 291],
    [800, 244],
    [880, 213],
    [950, 199],
    [1020, 194],
    [1100, 196],
    [1236, 209],
  ]),
  ...M_([
    [1194, 331],
    [1242, 327],
    [1130, 649],
    [840, 659],
    [549, 668],
  ]),
  ...smooth([
    [549, 668],
    [531, 592],
    [487, 510],
  ]),
];
const FOLD = smooth([
    [1934, 386],
    [1820, 372],
    [1700, 366],
    [1580, 363],
    [1450, 367],
    [1300, 377],
    [1150, 388],
    [960, 403],
    [760, 421],
    [600, 440],
  ]),
  HJ = [
    [...F(354, 644), 17.0, 14.55, 11.1],
    [...F(1592, 622), 18.9, 15.9, 12.65],
  ],
  ARC = [
    [...F(357, 646), 19.7],
    [...F(1592, 620), 21.0],
  ];
const LIP = [
    ...M_([
      [160, 671],
      [75, 667],
      [43, 686],
    ]),
    ...smooth(
      [
        [43, 686],
        [82, 709],
        [125, 721],
        [178, 738],
      ],
      3,
    ),
    ...M_([
      [190, 700],
      [300, 690],
      [300, 640],
    ]),
  ],
  PANEL = [
    ...M_([
      [300, 676],
      [547, 668],
      [840, 658],
      [1130, 649],
      [1391, 631],
      [1395, 738],
    ]),
    ...smooth(
      [
        [1395, 738],
        [1378, 733],
        [1355, 727],
        [1250, 727],
      ],
      3,
    ),
    ...M_([
      [547, 727],
      [500, 742],
      [300, 742],
    ]),
  ],
  HEDGE = [
    ...M_([
      [1700, 585],
      [1797, 576],
      [1845, 570],
      [1938, 560],
      [1966, 567],
    ]),
    ...smooth(
      [
        [1966, 567],
        [1944, 586],
        [1942, 610],
        [1946, 648],
        [1950, 662],
        [1920, 676],
        [1905, 692],
        [1840, 704],
        [1750, 713],
      ],
      3,
    ),
    ...M_([[1690, 713]]),
  ],
  SPOILER = M_([
    [1936, 382],
    [1944, 391],
    [1938, 414],
    [1944, 440],
    [1932, 440],
    [1931, 392],
  ]),
  REAR_EDGE = M_([
    [1931, 436],
    [1945, 440],
    [1946, 556],
    [1920, 562],
    [1928, 500],
  ]);
/* door: 0 closed, 1 open (it swings up and forward like a wing) · light: lamps · inside: cabin light */
export function robotaxi({ c, K }, { door = 0, light = 0, inside = 0 } = {}) {
  /* the gold must not turn green in blue light, so it only gets half of the sky's hue */
  const A = K.far('#ffffff', 0),
    l0 = (A[0] + A[1] + A[2]) / 3,
    au = (h) => V.hexRgb(h).map((x, i) => x * mix(A[i], l0, 0.6) ** 0.68),
    G4 = au('#fff1b6'),
    G3 = au('#f0cd82'),
    G = au('#d9b066'),
    G2 = au('#b08a50'),
    G1 = au('#84633a'),
    G0 = au('#553c20'),
    M = K.far('#1b1c20', 0.05),
    hv = [1, 1, 1],
    so = [0, 0, 0],
    him = bl(K.top, K.hor, 0.45),
    lin = (x0, y0, x1, y1, L) => {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      for (const [u, f, a] of L) g.addColorStop(u, css(f, a ?? 1));
      return g;
    },
    stroke = (P, f, w, a = 1) => {
      c.strokeStyle = css(f, a);
      c.lineWidth = w;
      c.beginPath();
      P.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
      c.stroke();
    },
    spot = (p, rx, ry, f, a, v = 0) => {
      const [x, y] = F(...p);
      c.save();
      c.translate(x, y);
      c.rotate(v);
      c.scale(rx, ry);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, css(f, a));
      g.addColorStop(0.5, css(f, a * 0.42));
      g.addColorStop(1, css(f, 0));
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    };
  /* the shadow on the road */
  let g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  c.save();
  c.translate(0, 0.6);
  c.scale(108, 5.4);
  g.addColorStop(0, css(bl(K.land, so, 0.7), 0.85));
  g.addColorStop(0.72, css(bl(K.land, so, 0.6), 0.55));
  g.addColorStop(1, css(K.land, 0));
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
  c.lineJoin = 'round';
  c.lineCap = 'butt';
  /* the black at the bottom: lip, side panel and tail */
  c.fillStyle = lin(0, 25, 0, 7, [
    [0, bl(M, him, 0.26)],
    [0.4, bl(M, him, 0.2)],
    [0.62, bl(M, him, 0.05)],
    [1, bl(M, so, 0.55)],
  ]);
  for (const P of [LIP, PANEL, HEDGE]) {
    V.path(P);
    c.fill();
  }
  c.fillStyle = css(bl(M, him, 0.1));
  V.path(SPOILER);
  c.fill();
  c.fillStyle = lin(0, 38, 0, 26, [
    [0, G2],
    [1, G1],
  ]);
  V.path(REAR_EDGE);
  c.fill();
  /* the wheel arches go all the way down behind the tyres */ c.save();
  c.beginPath();
  c.rect(-90, 8.7, 180, 30);
  c.clip();
  c.fillStyle = css(bl(M, so, 0.65));
  for (const [x, y, r] of ARC) {
    c.beginPath();
    c.arc(x, y, r - 0.25, 0, 7);
    c.fill();
  }
  V.path(
    M_([
      [1388, 630],
      [1450, 630],
      [1450, 722],
      [1391, 722],
    ]),
  );
  c.fill();
  V.path(
    M_([
      [500, 660],
      [552, 660],
      [552, 722],
      [500, 722],
    ]),
  );
  c.fill();
  c.restore();
  /* the bodywork: the side is lightest just below the window and falls off towards brown, as on a glossy, curved door */
  c.save();
  V.path(BODY);
  c.clip();
  c.fillStyle = lin(0, 66, 0, 14, [
    [0, G3],
    [0.1, G3],
    [0.24, G4],
    [0.36, bl(G3, G4, 0.35)],
    [0.5, G],
    [0.66, bl(G, G2, 0.62)],
    [0.82, bl(G2, G1, 0.55)],
    [1, G1],
  ]);
  c.fillRect(-102, 0, 204, 70);
  /* the nose faces down and forward, so it is darker, and the bonnet catches light on top */
  c.fillStyle = lin(100, 0, 58, 0, [
    [0, G1, 0.62],
    [0.1, G2, 0.5],
    [0.45, G2, 0.2],
    [1, G2, 0],
  ]);
  c.fillRect(40, 0, 62, 70);
  spot([395, 418], 19, 4.6, G4, 0.75, -0.1);
  spot([215, 470], 15, 3.6, G3, 0.65, -0.45);
  /* the boot lid and the roof lie in the light of the sky; a narrow, dark track follows the fold, and just below it the panel is glossy again */
  spot([1590, 318], 27, 4.6, G4, 0.85, 0.2);
  const fold = (d, w, f, a) => {
    c.strokeStyle = lin(38, 0, -20, 0, [
      [0, f, 0],
      [0.45, f, a * 0.45],
      [1, f, a],
    ]);
    c.lineWidth = w;
    c.beginPath();
    FOLD.forEach((p, i) => (i ? c.lineTo(p[0], p[1] + d) : c.moveTo(p[0], p[1] + d)));
    c.stroke();
  };
  for (let i = 0; i < 7; i++) fold(0.35 + i * 0.42, 0.8 + i * 0.75, G1, 0.105);
  for (let i = 0; i < 4; i++) fold(-0.35 - i * 0.35, 0.7 + i * 0.8, G4, 0.24);
  spot([1840, 470], 14, 11, G4, 0.55);
  spot([1330, 430], 20, 7, G4, 0.35);
  spot([660, 404], 22, 5, au('#fff6c4'), 0.95, 0.09);
  spot([880, 392], 30, 4.6, G4, 0.8, 0.09);
  spot([1010, 560], 44, 9, G1, 0.3);
  /* the edge around the wheels */ for (const [x, y, r] of ARC) {
    g = c.createRadialGradient(x, y, r, x, y, r + 5);
    g.addColorStop(0, css(G1, 0.55));
    g.addColorStop(0.22, css(G4, 0.42));
    g.addColorStop(1, css(G, 0));
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r + 5, 0, 7);
    c.fill();
  }
  c.fillStyle = lin(-101, 0, -88, 0, [
    [0, G1, 0.6],
    [0.35, G2, 0.25],
    [1, G2, 0],
  ]);
  c.fillRect(-102, 0, 16, 70);
  /* the sky in the paintwork: just a touch, so that the car belongs in the light of the day */ c.fillStyle = lin(
    0,
    66,
    0,
    40,
    [
      [0, bl(K.glow, hv, 0.2), 0.34],
      [0.45, him, 0.12],
      [1, him, 0],
    ],
  );
  c.fillRect(-102, 38, 204, 30);
  c.fillStyle = css(bl(M, so, 0.65));
  for (const [x, y, r] of ARC) {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  c.restore();
  stroke(
    [...smooth(HELMET), ...smooth(TAKE)].map(([x, y]) => [x, y - 0.3]),
    bl(G4, K.glow, 0.4),
    0.6,
    0.65,
  );
  /* seams: the tailgate, and the little camera triangle on the wing */
  stroke(
    smooth(
      [
        [1383, 216],
        [1382, 236],
      ],
      2,
    ),
    G0,
    0.55,
    0.7,
  );
  stroke(
    smooth([
      [1499, 264],
      [1600, 288],
      [1720, 320],
      [1835, 357],
    ]),
    G0,
    0.45,
    0.42,
  );
  c.fillStyle = css(G0, 0.85);
  V.path(
    M_([
      [455, 460],
      [497, 452],
      [476, 475],
    ]),
  );
  c.fill();
  c.fillStyle = css(G4, 0.7);
  V.path(
    M_([
      [452, 460],
      [474, 457],
      [472, 474],
    ]),
  );
  c.fill();
  /* the windows: a single dark piece from mirror to tail, with the sky in the upper edge */
  const glass = lin(0, 64, 0, 44, [
    [0, bl(M, K.top, 0.4)],
    [0.36, bl(M, him, 0.32)],
    [0.7, bl(M, K.hor, 0.3)],
    [0.86, bl(M, K.glow, 0.24)],
    [1, bl(M, so, 0.25)],
  ]);
  c.fillStyle = lin(0, 58, 0, 43, [
    [0, bl(M, him, 0.45)],
    [1, bl(M, K.hor, 0.62)],
  ]);
  V.path(WINDSCREEN);
  c.fill();
  c.fillStyle = glass;
  V.path(WINDOW);
  c.fill();
  c.save();
  V.path(WINDOW);
  c.clip();
  if (door < 0.03) {
    /* the window on the opposite side shows faintly through, and the seat stands dark against it */ c.fillStyle = css(
      bl(M, K.hor, 0.62),
      0.34,
    );
    V.path([
      ...smooth([
        [770, 366],
        [830, 300],
        [920, 262],
        [1010, 252],
        [1100, 258],
        [1150, 266],
      ]),
      ...M_([
        [1140, 330],
        [1000, 345],
      ]),
    ]);
    c.fill();
    c.fillStyle = css(bl(M, so, 0.45), 0.75);
    V.path([
      ...smooth([
        [1130, 345],
        [1140, 280],
        [1158, 258],
        [1190, 262],
        [1200, 300],
        [1210, 345],
      ]),
    ]);
    c.fill();
    if (inside > 0.02) {
      g = c.createRadialGradient(8, 51, 0, 8, 51, 36);
      g.addColorStop(0, css([1, 0.82, 0.55], 0.58 * inside));
      g.addColorStop(1, css([1, 0.8, 0.5], 0));
      c.fillStyle = g;
      c.fillRect(-60, 40, 130, 34);
      c.fillStyle = css([0.8, 0.92, 1], 0.75 * inside);
      c.fillRect(27, 48.4, 4.4, 3.6);
    }
  }
  c.fillStyle = css(bl(M, so, 0.5), 0.9);
  V.path(POST);
  c.fill();
  c.fillStyle = css(bl(M, so, 0.4), 0.8);
  V.path(WEDGE);
  c.fill();
  c.restore();
  stroke([...WINDOW, WINDOW[0]], bl(M, so, 0.4), 0.6, 0.8);
  if (door < 0.03)
    (stroke(
      [
        ...smooth([
          [593, 387],
          [540, 441],
          [487, 510],
        ]),
        ...smooth([
          [487, 510],
          [531, 592],
          [549, 668],
        ]),
      ],
      G0,
      0.62,
      0.85,
    ),
      stroke(
        M_([
          [1242, 327],
          [1130, 649],
        ]),
        G0,
        0.62,
        0.9,
      ));
  else {
    /* the opening: the frame is black, and behind it the seat and the screen are seen in warm light */
    c.fillStyle = css(bl(M, so, 0.45));
    V.path(DOOR);
    c.fill();
    c.save();
    V.path([
      ...smooth([
        [640, 392],
        [720, 318],
        [800, 264],
        [890, 230],
        [1000, 216],
        [1100, 220],
        [1180, 234],
      ]),
      ...M_([
        [1165, 340],
        [1075, 610],
      ]),
      ...smooth([
        [1075, 610],
        [860, 625],
        [660, 622],
        [600, 560],
        [640, 392],
      ]),
    ]);
    c.clip();
    c.fillStyle = lin(0, 62, 0, 20, [
      [0, bl(M, K.hor, 0.3)],
      [0.5, bl(M, K.hor, 0.42)],
      [1, bl(M, so, 0.2)],
    ]);
    c.fillRect(-40, 10, 90, 60);
    g = c.createRadialGradient(6, 46, 0, 6, 46, 38);
    g.addColorStop(0, css([1, 0.84, 0.6], 0.62 * door));
    g.addColorStop(1, css([1, 0.8, 0.5], 0));
    c.fillStyle = g;
    c.fillRect(-40, 5, 90, 64);
    c.fillStyle = css(bl(M, G, 0.12));
    V.path([
      ...smooth(
        [
          [800, 560],
          [850, 545],
          [960, 548],
          [1020, 420],
          [1070, 330],
          [1110, 262],
          [1150, 274],
          [1150, 370],
          [1100, 530],
          [1050, 608],
          [820, 604],
          [794, 585],
          [800, 560],
        ],
        4,
      ),
    ]);
    c.fill();
    stroke(
      smooth([
        [804, 558],
        [950, 544],
        [1012, 418],
        [1062, 326],
        [1104, 262],
      ]),
      bl(M, [1, 0.86, 0.66], 0.45),
      0.8,
      0.7 * door,
    );
    c.fillStyle = css(bl(M, so, 0.3));
    V.path(
      M_([
        [600, 420],
        [690, 398],
        [720, 450],
        [700, 490],
        [610, 500],
      ]),
    );
    c.fill();
    c.fillStyle = css([0.8, 0.92, 1], 0.85 * door);
    V.path(
      M_([
        [716, 378],
        [734, 375],
        [740, 452],
        [722, 456],
      ]),
    );
    c.fill();
    c.restore();
    /* the door itself: the hinge is at the windscreen, and you see the dark inside */
    const [hx, hy] = F(545, 440);
    V.at(hx, hy, -door * 1.1, () => {
      c.scale(1, 1 - 0.42 * door);
      c.translate(-hx, -hy);
      const v = Math.min(1, door * 2.4),
        q = c.createLinearGradient(0, 64, 0, 14);
      q.addColorStop(0, css(bl(G3, bl(M, him, 0.22), v)));
      q.addColorStop(0.42, css(bl(G, bl(M, him, 0.12), v)));
      q.addColorStop(1, css(bl(G1, bl(M, so, 0.2), v)));
      const R = [
        ...smooth([
          [610, 384],
          [660, 345],
          [730, 297],
          [805, 253],
          [885, 222],
          [952, 208],
          [1020, 204],
          [1100, 206],
          [1222, 218],
        ]),
        ...M_([
          [1184, 322],
          [900, 348],
          [680, 370],
        ]),
      ];
      c.fillStyle = q;
      c.beginPath();
      for (const P of [DOOR, R]) {
        P.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
        c.closePath();
      }
      c.fill('evenodd');
      c.fillStyle = css(bl(M, K.hor, 0.5), 0.34);
      V.path(R);
      c.fill();
      stroke([...DOOR, DOOR[0]], G3, 0.8, 0.9);
      stroke(
        M_([
          [640, 470],
          [1160, 410],
        ]),
        bl(M, him, 0.45),
        1,
        0.55,
      );
      stroke(
        M_([
          [660, 560],
          [1130, 540],
        ]),
        bl(M, him, 0.45),
        1,
        0.45,
      );
    });
  }
  /* the wheels: tyre with visible rubber, a sloping gold ring and a flat disc with a small hub */
  for (const [x, y, r, ry, ri] of HJ) {
    const sk = (q, L) => {
      c.fillStyle = lin(x - q * 0.5, y + q * 0.86, x + q * 0.5, y - q * 0.86, L);
      c.beginPath();
      c.arc(x, y, q, 0, 7);
      c.fill();
    };
    sk(r, [
      [0, bl(M, him, 0.22)],
      [0.4, bl(M, so, 0.1)],
      [1, bl(M, so, 0.45)],
    ]);
    c.strokeStyle = css(bl(M, so, 0.6), 0.8);
    c.lineWidth = 0.6;
    c.beginPath();
    c.arc(x, y, (r + ry) / 2 + 0.2, 0, 7);
    c.stroke();
    sk(ry, [
      [0, G3],
      [0.3, G],
      [0.62, G2],
      [1, G1],
    ]);
    sk(ri + 0.35, [
      [0, G1],
      [0.5, G2],
      [1, G3],
    ]);
    c.save();
    c.beginPath();
    c.arc(x, y, ri, 0, 7);
    c.clip();
    sk(ri, [
      [0, bl(G2, G1, 0.25)],
      [0.5, bl(G2, G, 0.55)],
      [1, G],
    ]);
    /* brushed metal: the light lies in a fan around the hub */ if (c.createConicGradient) {
      const o = c.createConicGradient(0, x, y);
      for (const [u, f, q] of [
        [0, G4, 0.1],
        [0.07, G1, 0.1],
        [0.16, G1, 0.22],
        [0.3, G1, 0.4],
        [0.4, G1, 0.12],
        [0.47, G4, 0.08],
        [0.62, G4, 0.1],
        [0.74, G4, 0.46],
        [0.8, G4, 0.4],
        [0.9, G4, 0.06],
        [1, G4, 0.1],
      ])
        o.addColorStop(u, css(f, q));
      c.fillStyle = o;
      c.fillRect(x - ri, y - ri, ri * 2, ri * 2);
    }
    c.restore();
    g = c.createRadialGradient(x - 0.5, y + 0.6, 0, x, y, 1.9);
    g.addColorStop(0, css(G4));
    g.addColorStop(1, css(G1));
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, 1.75, 0, 7);
    c.fill();
  }
  /* the headlamp: a narrow, dark eye with a razor-sharp strip of light, and at the back the red band at the top of the bumper */
  c.fillStyle = css(bl(M, so, 0.25));
  V.path(
    M_([
      [62, 531],
      [108, 505],
      [169, 497],
      [144, 526],
      [98, 536],
      [62, 541],
    ]),
  );
  c.fill();
  c.lineCap = 'round';
  const arc = (P, L) => {
    const q = smooth(P);
    for (const [w, f, a] of L) stroke(q, f, w, a);
  };
  arc(
    [
      [62, 533],
      [108, 512],
      [162, 500],
    ],
    [
      [4.8, [0.94, 0.98, 1], 0.05 + 0.3 * light],
      [2.4, [0.94, 0.98, 1], 0.12 + 0.4 * light],
      [0.62, [0.97, 0.99, 1], 0.95],
    ],
  );
  arc(
    [
      [1842, 574],
      [1900, 568],
      [1938, 563],
    ],
    [
      [4.2, [1, 0.2, 0.14], 0.05 + 0.3 * light],
      [1.0, bl([1, 0.22, 0.15], K.far('#5a1512', 0.05), 0.62 * (1 - light)), 0.95],
    ],
  );
  arc(
    [
      [1940, 392],
      [1938, 412],
    ],
    [
      [3.6, [1, 0.2, 0.14], 0.04 + 0.3 * light],
      [0.9, [1, 0.24, 0.17], 0.35 + 0.6 * light],
    ],
  );
  c.lineCap = 'butt';
  stroke(
    M_([
      [168, 584],
      [158, 668],
    ]),
    K.far('#c8641e', 0.05),
    1.3,
    0.9,
  );
}
/* the wedge of the headlights out over the road: long, low and soft, with a pool of light on the ground in front */
export function lights({ c }) {
  c.save();
  c.translate(128, -32);
  c.scale(135, 9);
  let g = c.createRadialGradient(-0.25, 0, 0, 0, 0, 1);
  g.addColorStop(0, 'rgba(255,240,208,.50)');
  g.addColorStop(0.5, 'rgba(255,236,200,.20)');
  g.addColorStop(1, 'rgba(255,232,195,0)');
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
  /* many thin layers, so that the cone has no edge */
  g = c.createRadialGradient(0, 0, 2, 0, 0, 285);
  for (const [u, a] of [
    [0, 0.075],
    [0.12, 0.052],
    [0.34, 0.026],
    [0.66, 0.008],
    [1, 0],
  ])
    g.addColorStop(u, `rgba(255,243,218,${a})`);
  c.fillStyle = g;
  for (let i = 0; i < 16; i++) {
    const u = (i + 1) / 16,
      h = 3 + 15 * u * u,
      n = 8 + 42 * u ** 1.5;
    V.path([
      [0, 0.5 + 1.1 * u],
      [285, h],
      [296, -n * 0.4, 285, -n],
      [0, -0.5 - 1.3 * u],
    ]);
    c.fill();
  }
}
