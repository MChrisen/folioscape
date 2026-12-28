// The trees of the grove, painted once each. A tree is drawn as two pictures, the wood and the leaves, and not in real colours:
// red is light and shade, green is when a leaf falls (0 last, 1 first), and blue is the species. js/memory-grove.js gives them the light, the season and the wind.
// One and the same seed always gives the same tree, and a year older it is the same tree, only larger.
import { rng, clamp, mix, smooth } from './math.js';

export const CELL = { w: 176, h: 148, foot: 10, scale: 2 };
export const OAK = 0,
  BIRCH = 0.5,
  PINE = 1;
/* the fine twigs of all of them are grey-brown */
const TWIG = OAK;
const KINDS = [OAK, BIRCH, OAK, PINE, BIRCH, OAK, PINE, BIRCH];

export const seedOf = (text) => {
  let n = 2166136261;
  for (const c of String(text)) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
};
/* neighbours should not be the same kind, so the place has a say as well */
export const kindOf = (seed, place) => KINDS[(place + (seed % 3 ? 0 : 3)) % KINDS.length];

/** The height in pixels: a sapling reaches the man's knee, after a year his waist, and after six years well over his head */
export function heightAt(months, seed, size = 1) {
  const vigour = 0.86 + (0.16 * (seed % 97)) / 96;
  return 24 + (119 * size - 24) * vigour * (1 - Math.exp(-Math.max(0, months) / 34));
}

const code = (light, fall, kind) => `rgb(${[light, fall, kind].map((x) => Math.round(clamp(x) * 255)).join()})`;

/* a sapling is all twigs, and they have to be seen */
let finest = 0.09;
/* a branch: a soft curve that grows thinner. Returns the points along it */
function branch(c, a, b, bend, from, to, kind, light) {
  const n = 9,
    dx = b[0] - a[0],
    dy = b[1] - a[1],
    pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n,
      k = bend * 4 * f * (1 - f);
    pts.push([a[0] + dx * f - dy * k, a[1] + dy * f + dx * k]);
  }
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    c.lineWidth = Math.max(finest, mix(from, to, i / n)) * 2;
    c.strokeStyle = code(light, 0, kind);
    c.beginPath();
    c.moveTo(...pts[i]);
    c.lineTo(...pts[i + 1]);
    c.stroke();
  }
  return pts;
}
const along = (pts, f) => {
  const x = clamp(f) * (pts.length - 1),
    i = Math.min(pts.length - 2, Math.floor(x));
  return [mix(pts[i][0], pts[i + 1][0], x - i), mix(pts[i][1], pts[i + 1][1], x - i)];
};

/* where the clumps of leaves sit, for a tree one unit high: [x, y, size] */
const SHAPES = {
  [OAK]: (r) => {
    const out = [];
    const n = 19;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + r() * 0.5,
        d = Math.sqrt((i + 0.5) / n);
      out.push([
        Math.cos(a) * d * 0.37 * (0.88 + 0.24 * r()),
        0.645 + Math.sin(a) * d * 0.245 * (Math.sin(a) < 0 ? 0.85 : 1),
        0.098 + 0.04 * r(),
      ]);
    }
    return out;
  },
  [BIRCH]: (r) =>
    Array.from({ length: 24 }, (_, i) => {
      const f = i / 23,
        wide = 0.165 * Math.sin(Math.PI * Math.pow(1 - f, 0.72)) + 0.012;
      return [
        ((i % 3) - 1) * wide * (0.55 + 0.5 * r()) + (r() - 0.5) * 0.03,
        0.34 + 0.62 * f,
        0.068 + 0.026 * (1 - f) + 0.014 * r(),
      ];
    }),
  [PINE]: (r) =>
    [
      [0, 0.93, 0.085],
      [-0.1, 0.87, 0.085],
      [0.12, 0.85, 0.09],
      [-0.2, 0.76, 0.08],
      [0.05, 0.79, 0.09],
      [0.23, 0.72, 0.075],
      [-0.07, 0.69, 0.07],
      [-0.27, 0.64, 0.055],
      [0.16, 0.61, 0.055],
    ].map(([x, y, z]) => [x * (0.85 + 0.3 * r()), y + (r() - 0.5) * 0.03, z * (0.9 + 0.25 * r())]),
};

/** Draws one tree with its foot in (0,0) and y upwards. wood and leaves: two canvas contexts · h: the height in pixels */
export function paintTree(wood, leaves, { seed, kind, height: h }) {
  finest = h < 40 ? 0.32 : 0.09;
  const r = rng(seed),
    young = 1 - smooth(18, 85, h),
    lean = (r() - 0.5) * 0.07 * h,
    slim = mix(1, 0.66, young);
  const clumps = SHAPES[kind](r).map(([x, y, z]) => [x * h * slim + lean * y, y * h, z * h]);
  const thick =
    (kind === BIRCH ? 0.0135 : kind === PINE ? 0.017 : 0.025) * h * mix(1, 0.8, young) + (kind === BIRCH ? 0.55 : 0.35);
  const top = kind === OAK ? 0.6 : 0.95,
    bark = kind === BIRCH ? 0.74 : 0.4;
  const trunk = branch(
    wood,
    [0, -4],
    [lean * top, h * top],
    (r() - 0.5) * 0.1,
    thick,
    thick * (kind === OAK ? 0.45 : 0.14),
    kind === BIRCH && h < 62 ? TWIG : kind,
    kind === BIRCH && h < 62 ? 0.3 : bark,
  );
  /* the foot spreads into the ground */
  if (h > 45) {
    wood.fillStyle = code(bark * 0.85, 0, kind);
    wood.beginPath();
    wood.moveTo(-thick * 2.1, -5);
    wood.quadraticCurveTo(-thick, 0, -thick * 0.8, h * 0.06);
    wood.lineTo(thick * 0.8, h * 0.06);
    wood.quadraticCurveTo(thick, 0, thick * 2.1, -5);
    wood.fill();
  }
  if (kind === BIRCH && h > 40)
    for (let i = 0; i < h * 0.3; i++) {
      const [x, y] = along(trunk, 0.04 + 0.7 * r()),
        w = thick * (0.5 + r()) * (1 - (y / h) * 0.7);
      wood.strokeStyle = code(0.1, 0, kind);
      wood.lineWidth = 0.5 + 0.5 * r();
      wood.beginPath();
      wood.moveTo(x - w * r(), y);
      wood.lineTo(x + w * r() * 0.8, y);
      wood.stroke();
    }
  /* the shaded side of the trunk */
  wood.save();
  wood.globalAlpha = 0.5;
  wood.lineWidth = Math.max(0.4, thick * 0.7);
  wood.strokeStyle = code(bark * 0.45, 0, kind);
  wood.beginPath();
  trunk.forEach(([x, y], i) =>
    i ? wood.lineTo(x - thick * 0.55 * (1 - i / 10), y) : wood.moveTo(x - thick * 0.55, y),
  );
  wood.stroke();
  wood.restore();

  for (const [x, y, z] of clumps) {
    const start =
        kind === PINE
          ? clamp((y - 0.05 * h) / (h * top), 0.3, 0.97)
          : clamp((y / h - (kind === OAK ? 0.3 : 0.16)) / top, 0.22, 0.96),
      a = along(trunk, start);
    const limb = branch(
      wood,
      a,
      [x, y],
      (x < a[0] ? -1 : 1) * (0.08 + 0.12 * r()),
      thick * mix(0.44, 0.2, start),
      0.26,
      kind === BIRCH ? TWIG : kind,
      kind === BIRCH ? 0.34 : bark * 0.85,
    );
    /* the fine twigs, which are all that is left in the winter */
    if (kind !== PINE)
      for (let i = 0; i < 11; i++) {
        const s = along(limb, 0.35 + 0.65 * r()),
          v = Math.PI * (0.02 + 0.96 * r()),
          l = z * (0.55 + 0.75 * r()),
          droop = kind === BIRCH ? -0.55 : 0.15;
        const e = [s[0] + Math.cos(v) * l, s[1] + (Math.sin(v) + droop) * l * 0.85],
          tw = branch(wood, s, e, (r() - 0.5) * 0.3, 0.24, 0.13, TWIG, 0.42);
        if (h > 50)
          for (let k = 0; k < 3; k++) {
            const q = along(tw, 0.3 + 0.6 * r()),
              w = v + (r() - 0.5) * 1.5;
            branch(
              wood,
              q,
              [q[0] + Math.cos(w) * l * 0.5, q[1] + (Math.sin(w) + droop) * l * 0.5],
              0,
              0.15,
              0.09,
              TWIG,
              0.46,
            );
          }
      }
  }
  /* the leaves: every clump is dark below and light above, and the far ones are painted first */
  const order = clumps.map((q, i) => ({ q, far: r(), i })).sort((a, b) => a.far - b.far);
  for (const {
    q: [x, y, z],
    far,
  } of order) {
    const n = Math.round(mix(30, 104, smooth(20, 100, h)) * (kind === OAK ? 1.25 : 1)),
      dots = [];
    for (let i = 0; i < n; i++) {
      const stray = r() < 0.16,
        a = r() * 6.283,
        d = stray ? 0.95 + 0.45 * r() : Math.pow(r(), 0.6),
        px = Math.cos(a) * d,
        py = Math.sin(a) * d * (kind === PINE ? 0.52 : 0.82);
      const light = 0.34 + 0.34 * py + 0.16 * (y / h - 0.6) + 0.14 * far + (r() - 0.5) * 0.22 + px * 0.05;
      dots.push([x + px * z * 1.18, y + py * z * 1.12 - (kind === BIRCH ? d * z * 0.25 : 0), light, r(), r() * 3.14]);
    }
    dots.sort((a, b) => a[2] - b[2]);
    for (const [px, py, light, fall, turn] of dots) {
      const s = mix(0.62, 0.98, smooth(25, 110, h)) * (0.7 + 0.6 * fall);
      leaves.fillStyle = code(light, fall, kind);
      leaves.beginPath();
      if (kind === PINE) leaves.ellipse(px, py, s * 1.7, s * 0.62, turn * 0.3 - 0.45, 0, 7);
      else leaves.ellipse(px, py, s * 1.25, s * 0.85, turn, 0, 7);
      leaves.fill();
    }
  }
}
