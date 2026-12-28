// The cairn, with one stone for every record day, and the milestone stone. Both are drawn in the light of the day like the man's own things.
import { V } from './man.js';
import { stone, tr } from './props.js';
import { heap, WIDE } from './memory-heap.js';
const { mix, css, bl } = V;

let known = { count: -1 };
const heapOf = (count) => (known.count === count ? known : (known = { count, ...heap(count) }));
export const stonesOf = (count) => heapOf(count).stones;
/** Half the width of the cairn at its foot */
export const widthOf = (count) => stonesOf(count).reduce((m, s) => Math.max(m, Math.abs(s.x) + s.w / 2), 0);

/* it stands a little way off, so there is some of the day's air in front of it. In fog the air is darker than the sky behind: no stone shines in fog */
const haze = ({ c, K }, a, fog = 0) => {
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = css(
    bl(K.hor, K.glow, 0.2 * (1 - fog)).map((x) => x * (1 - 0.24 * fog)),
    a,
  );
  c.fillRect(-90, -20, 180, 140);
  c.restore();
};
/* between the stones it is dark, not open air */
const shade = ({ c, K }, top) => {
  c.fillStyle = css(bl(K.far('#3a3a3e', 0.2), [0.05, 0.05, 0.07], 0.4));
  c.beginPath();
  c.moveTo(-WIDE, -4);
  for (let x = -WIDE + 4; x <= WIDE - 4; x++)
    c.lineTo(x, Math.min(...[-4, -2, 0, 2, 4].map((d) => top[x + d + WIDE])) - 2.5);
  c.lineTo(WIDE, -4);
  c.fill();
};
const lay = ({ c, K }, s, i) => V.at(s.x, s.y, s.turn, () => stone(c, K, s.w, s.h, i));
/* rain darkens the granite ~22% and leaves a subtle cool wet sheen along the top rim */
function wetStone({ c, K }, w, rimFn) {
  if (w < 0.02) return;
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = css([0.04, 0.05, 0.08], 0.24 * w);
  c.fillRect(-100, -30, 200, 150);
  const sheen = bl(bl(K.hor, [0.76, 0.84, 0.94], 0.45), K.glow, 0.15);
  rimFn(c, sheen, w);
  c.restore();
}
/* snow lies on the upper side of the stones that nothing lies on */
function snowOn({ c, K }, stones, snow) {
  if (snow < 0.02) return;
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.globalAlpha = snow;
  c.fillStyle = css(K.snow);
  for (const s of stones.slice(-26)) {
    c.beginPath();
    c.ellipse(s.x, s.y + s.h * 0.42, s.w * 0.4, s.h * 0.2, s.turn, 0, 7);
    c.fill();
  }
  c.restore();
}
/** Draws the cairn in the landscape. thing: the maker of props in world.js */
export function cairn(thing, { count, x, y, alpha, snow, fog = 0, wet }) {
  if (count < 1) return;
  const { stones, top } = heapOf(count);
  thing('cairn', {
    w: 164,
    h: 104,
    ox: 82,
    oy: 92,
    x,
    y,
    alpha,
    behind: true,
    clip: true,
    edge: 0.5 * (1 - 0.8 * fog),
    key: `${count}|${snow.toFixed(1)}|${fog.toFixed(1)}${wet !== undefined ? '|' + wet.toFixed(1) : ''}`,
    draw: (v) => {
      const w = wet ?? v.K.wet ?? 0;
      shade(v, top);
      stones.forEach((s, i) => lay(v, s, i));
      wetStone(v, w, (c, sheen, a) => {
        c.strokeStyle = css(sheen, 0.28 * a);
        c.lineWidth = 1.25;
        for (const s of stones.slice(-26)) {
          c.save();
          c.translate(s.x, s.y);
          c.rotate(s.turn);
          c.beginPath();
          c.ellipse(0, s.h * 0.08, s.w * 0.42, s.h * 0.4, 0, 0.22 * Math.PI, 0.78 * Math.PI);
          c.stroke();
          c.restore();
        }
      });
      haze(v, 0.2 + 0.5 * fog, fog);
      snowOn(v, stones, snow * 0.85 * (1 - 0.6 * fog));
    },
  });
}

/* ---- the milestone ---- a broad boulder by the path with the amount cut into it. Low and lying, so it is never taken for anything else */
const W = 96,
  H = 42;
const EDGE = [
  [-0.53, -0.4],
  [-0.525, 0.1],
  [-0.49, 0.33],
  [-0.445, 0.43],
  [-0.405, 0.66],
  [-0.36, 0.74],
  [-0.31, 0.93],
  [-0.2, 0.975],
  [-0.1, 1],
  [0.03, 0.95],
  [0.15, 0.915],
  [0.215, 0.82],
  [0.33, 0.75],
  [0.385, 0.6],
  [0.455, 0.52],
  [0.5, 0.27],
  [0.53, 0.16],
  [0.545, -0.4],
];
function outline(c) {
  /* worn corners: every edge is straight for a while and then turns softly */
  const P = EDGE.map(([x, y]) => [x * W, y * H]),
    at = (a, b, f) => [mix(a[0], b[0], f), mix(a[1], b[1], f)];
  c.beginPath();
  c.moveTo(...P[0]);
  for (let i = 1; i < P.length - 1; i++) {
    c.lineTo(...at(P[i], P[i - 1], 0.36));
    c.quadraticCurveTo(...P[i], ...at(P[i], P[i + 1], 0.36));
  }
  c.lineTo(...P.at(-1));
  c.closePath();
}
const stoneColour = (K) => bl(K.far('#c4bdb0', 0.14), K.hor, 0.1);
function boulder({ c, K }) {
  const stone = stoneColour(K),
    dark = bl(stone, [0.07, 0.08, 0.12], 0.4),
    light = bl(bl(stone, [1, 1, 1], 0.22), K.glow, 0.28);
  const g = c.createLinearGradient(-12, H, 10, -22);
  g.addColorStop(0, css(light));
  g.addColorStop(0.3, css(stone));
  g.addColorStop(1, css(dark));
  c.fillStyle = g;
  outline(c);
  c.fill();
  c.save();
  outline(c);
  c.clip();
  /* the broken sides turn away from the light, softly */
  const side = (x0, x1, a) => {
    const q = c.createLinearGradient(x0 * W, 0, x1 * W, 6);
    q.addColorStop(0, css(dark, 0));
    q.addColorStop(0.35, css(dark, a));
    q.addColorStop(1, css(dark, a * 1.3));
    c.fillStyle = q;
    c.fillRect(-W, -20, W * 2, H + 30);
  };
  side(0.18, 0.56, 0.34);
  side(-0.34, -0.56, 0.24);
  for (let i = 0; i < 26; i++) {
    const x = (tr(i, 31) - 0.5) * W,
      y = tr(i, 32) * H,
      r = 5 + 13 * tr(i, 33);
    c.fillStyle = css(tr(i, 34) > 0.5 ? light : dark, 0.09);
    c.beginPath();
    c.moveTo(x - r, y - 1);
    c.lineTo(x - r * 0.3, y + r * 0.22);
    c.lineTo(x + r, y + 2);
    c.lineTo(x + r * 0.2, y - r * 0.2);
    c.closePath();
    c.fill();
  }
  for (let i = 0; i < 420; i++) {
    c.fillStyle = css(tr(i, 23) > 0.5 ? light : dark, 0.1 + 0.18 * tr(i, 24));
    c.fillRect((tr(i, 21) - 0.5) * W * 1.1, tr(i, 22) * H, 0.5 + 1.2 * tr(i, 25), 0.4 + 0.6 * tr(i, 26));
  }
  c.strokeStyle = css(dark, 0.55);
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(-W * 0.3, H * 0.8);
  c.lineTo(-W * 0.34, H * 0.58);
  c.lineTo(-W * 0.42, H * 0.4);
  c.stroke();
  c.beginPath();
  c.moveTo(W * 0.33, H * 0.74);
  c.lineTo(W * 0.37, H * 0.5);
  c.lineTo(W * 0.43, H * 0.3);
  c.stroke();
  for (const [x, y, r] of [
    [-0.43, 0.22, 3.6],
    [-0.38, 0.12, 2.4],
    [0.45, 0.16, 3],
    [0.18, 0.86, 2.6],
  ]) {
    c.fillStyle = css(K.far('#b0a86e', 0.1), 0.4);
    c.beginPath();
    c.ellipse(x * W, y * H, r, r * 0.55, 0.3, 0, 7);
    c.fill();
  }
  c.restore();
}
/* The figures are cut into the stone. Each one is a little different: not quite level, not quite as deep.
   What light there is comes from above, so the upper side of the cut lies in shadow, and its lower edge catches the light */
function carve({ c, K }, text, fontFamily) {
  let size = 20;
  const font = () => {
      c.font = `700 ${size}px ${fontFamily}`;
    },
    letters = [...text],
    lineWidth = () => c.measureText(text).width + 0.5 * letters.length;
  c.save();
  c.scale(1, -1);
  c.rotate(-0.012);
  c.textBaseline = 'middle';
  font();
  while (size > 9 && lineWidth() > W * 0.7) {
    size -= 0.5;
    font();
  }
  const stone = stoneColour(K),
    deep = bl(stone, [0.02, 0.02, 0.04], 0.9),
    floor = bl(stone, [0.02, 0.02, 0.04], 0.68),
    edge = bl(bl(stone, [1, 1, 1], 0.5), K.glow, 0.25),
    draw = (dx, dy, colour) => {
      let x = -2 - lineWidth() / 2;
      letters.forEach((l, i) => {
        c.save();
        c.translate(x + dx, -H * 0.46 + dy + (tr(i, 41) - 0.5) * 0.9);
        c.rotate((tr(i, 42) - 0.5) * 0.045);
        c.fillStyle = colour(i);
        c.fillText(l, 0, 0);
        c.restore();
        x += c.measureText(l).width + 0.5;
      });
    };
  /* the face was ground smooth before it was carved, so it takes a little more light. It shows when the stone is dark, and the figures can be read at night too */
  const dark = Math.min(1, Math.max(0, (0.62 - (stone[0] * 0.3 + stone[1] * 0.59 + stone[2] * 0.11)) / 0.3));
  if (dark > 0.02) {
    const face = bl(stone, bl([1, 1, 1], K.glow, 0.35), 0.55),
      q = c.createRadialGradient(0, 0, 0.25, 0, 0, 1);
    q.addColorStop(0, css(face, 0.62 * dark));
    q.addColorStop(1, css(face, 0));
    c.save();
    c.translate(-2, -H * 0.46);
    c.scale(W * 0.47, H * 0.4);
    c.fillStyle = q;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  draw(0.45, 0.95, () => css(edge, 0.75));
  draw(0, 0, (i) => {
    const q = c.createLinearGradient(0, -size * 0.42, 0, size * 0.4);
    q.addColorStop(0, css(deep, 0.92 + 0.08 * tr(i, 43)));
    q.addColorStop(1, css(floor, 0.92));
    return q;
  });
  c.restore();
}
export function milestone(thing, { text, x, y, alpha, snow, fog = 0, wet, fontFamily }) {
  thing('milestone', {
    w: 130,
    h: 66,
    ox: 65,
    oy: 56,
    x,
    y,
    alpha,
    behind: true,
    clip: true,
    edge: 0.55 * (1 - 0.8 * fog),
    key: `${text}|${snow.toFixed(1)}|${fog.toFixed(1)}${wet !== undefined ? '|' + wet.toFixed(1) : ''}`,
    draw: (v) => {
      const { c, K } = v,
        w = wet ?? K.wet ?? 0;
      boulder(v);
      wetStone(v, w, (c, sheen, a) => {
        c.save();
        c.beginPath();
        c.rect(-W, H * 0.62, W * 2, H);
        c.clip();
        const q = c.createLinearGradient(0, H, 0, H * 0.62);
        q.addColorStop(0, css(sheen, 0.34 * a));
        q.addColorStop(1, css(sheen, 0));
        c.strokeStyle = q;
        c.lineWidth = 3.2;
        outline(c);
        c.stroke();
        c.restore();
      });
      if (snow > 0.02) {
        c.save();
        outline(c);
        c.clip();
        c.strokeStyle = css(K.snow, snow * 0.9);
        c.lineWidth = 6;
        c.beginPath();
        c.rect(-W, H * 0.74, W * 2, H);
        c.clip();
        outline(c);
        c.stroke();
        c.restore();
      }
      if (fog > 0.02) haze(v, 0.4 * fog, fog);
      if (text) carve(v, text, fontFamily);
      if (fog > 0.02) haze(v, 0.35 * fog, fog);
    },
  });
}
