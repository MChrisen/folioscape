// How the stones of the cairn lie. Only sums, no drawing: stone by stone, each on the lowest quiet spot of the heap so far.
import { clamp } from './math.js';
const tr = (i, n = 0) => {
  const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const WIDE = 80;
const MOST = 400;
/* the first stones are carried, the later ones are picked up along the way: so the heap grows ever more slowly */
const widthOf = (n) => Math.max(5, 18.5 * Math.pow(n + 1, -0.29)) * (0.72 + 0.62 * tr(n, 11) ** 1.4);

/** Where every stone lies: {stones: [{x, y, w, h, turn}], top} with y the middle of the stone and top the height of the heap at every x from -80.
    Stone number n lies in the same place however many come after it */
export function heap(count) {
  const top = new Float32Array(WIDE * 2 + 1),
    stones = [],
    n = Math.min(count, MOST);
  const under = (x, w) => {
    let y = 0;
    for (let i = Math.max(-WIDE, Math.ceil(x - w * 0.36)); i <= Math.min(WIDE, x + w * 0.36); i++)
      y = Math.max(y, top[i + WIDE]);
    return y;
  };
  for (let i = 0; i < n; i++) {
    const w = widthOf(i) * (i < 2 ? 1.12 : 1),
      h = w * (i < 2 ? 0.6 : 0.36 + 0.26 * tr(i, 5));
    let best = 0,
      low = Infinity;
    for (let x = -58; x <= 58; x += 1) {
      const y = under(x, w),
        cost = y + Math.abs(x + 4) * (x < -4 ? 0.82 : 0.96) + tr(i * 97 + x, 3) * 5;
      if (cost < low) {
        low = cost;
        best = x;
      }
    }
    const y = under(best, w),
      side = (f) => top[clamp(Math.round(best + f * w * 0.4), -WIDE, WIDE) + WIDE];
    const turn = clamp(Math.atan2(side(1) - side(-1), w * 0.8) * 0.55, -0.38, 0.38) + (tr(i, 7) - 0.5) * 0.16;
    stones.push({ x: best, y: y + h * 0.5 - (i ? h * 0.13 : 0), w, h, turn });
    for (let k = Math.ceil(best - w / 2); k <= best + w / 2; k++)
      if (Math.abs(k) <= WIDE) {
        const q = (k - best) / (w / 2);
        top[k + WIDE] = Math.max(top[k + WIDE], y + h * (0.8 * Math.sqrt(Math.max(0, 1 - q * q)) + 0.07));
      }
  }
  return { stones, top };
}
/** The height of a heap in pixels */
export const heapHeight = (stones) => stones.reduce((m, s) => Math.max(m, s.y + s.h / 2), 0);
