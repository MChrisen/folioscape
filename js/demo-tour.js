// The two things the demo can play: an ordinary trading day from night to evening, and the scale from the worst day to the best.
import { clamp, smooth } from './math.js';
/* [hour on the board's day, percent]. The board's day begins at 3, New York opens at 15.5 and closes at 22 */
const DAY = [
    [3, 0],
    [7, 0.15],
    [10, -0.2],
    [13, -0.55],
    [15.5, -0.4],
    [16.6, -0.9],
    [18, -0.35],
    [19.3, 0.5],
    [20.3, 0.35],
    [22, 1.35],
    [24, 1.5],
    [26, 1.45],
  ],
  /* [share of the time, hour]: he walks at nearly the same pace all day, a little slower while the exchange is open */
  PACE = [
    [0, 6.4],
    [0.16, 10],
    [0.38, 15.5],
    [0.82, 22],
    [1, 24.4],
  ];
/* a soft curve through the points that never swings past them */
function through(P, x) {
  if (x <= P[0][0]) return P[0][1];
  const n = P.length;
  if (x >= P[n - 1][0]) return P[n - 1][1];
  const s = (i) => (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]),
    m = (i) => {
      if (i === 0) return s(0);
      if (i === n - 1) return s(n - 2);
      const a = s(i - 1),
        b = s(i);
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    };
  let i = 0;
  while (x > P[i + 1][0]) i++;
  const w = P[i + 1][0] - P[i][0],
    u = (x - P[i][0]) / w;
  return (
    P[i][1] * (1 + 2 * u) * (1 - u) ** 2 +
    m(i) * w * u * (1 - u) ** 2 +
    P[i + 1][1] * u * u * (3 - 2 * u) +
    m(i + 1) * w * u * u * (u - 1)
  );
}
/** the ordinary day: percent at an hour of the board's day */
export const typicalDay = (h) => through(DAY, h);
/** seconds the day takes, and the hour after s seconds */
export const DAY_LENGTH = 30,
  hourAfter = (s) => through(PACE, clamp(s / DAY_LENGTH));
/** which part of the day an hour belongs to */
export const partOf = (h) => (h < 10 ? 'night' : h < 15.5 ? 'morning' : h < 22 ? 'day' : 'evening');

/** the scale: it stops at each of these, so the numbers can be read */
export const SCALE = [-8, -5, -3, -1.5, 1.5, 3, 5, 8],
  STOP = 2;
const MOVE = 1.3,
  LEG = STOP + MOVE;
export const SCALE_LENGTH = SCALE.length * LEG - MOVE;
/** after s seconds: the result, and the number of the stop it stands still at, or null on the way to the next */
export function scaleAfter(s) {
  const i = Math.min(SCALE.length - 1, Math.floor(s / LEG)),
    u = smooth(STOP, LEG, s - i * LEG);
  return { result: SCALE[i] + ((SCALE[i + 1] ?? SCALE[i]) - SCALE[i]) * u, stop: u === 0 ? i : null };
}
