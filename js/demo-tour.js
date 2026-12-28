// The day the demo plays: short clips from an ordinary trading day, each at its natural pace. Nothing is speeded up.
/* [hour on the board's day, percent]. The board's day begins at 3, New York opens at 15.5 and closes at 22 */
const DAY = [
  [3, 0],
  [7, 0.15],
  [10, -0.1],
  [13, -0.2],
  [15.5, -0.3],
  [16.6, -0.9],
  [18, -0.35],
  [19.3, 0.5],
  [20.3, 0.35],
  [22, 1.35],
  [24, 1.5],
  [26, 1.45],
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
/** The clips. h: the hour on the board's day, s: seconds, antic: what the man gets up to meanwhile, from: how far into it the clip begins */
export const CLIPS = [
  { h: 7.9, s: 5 },
  { h: 13.5, s: 5.5 },
  { h: 16.7, s: 4.5 },
  { h: 19.4, s: 10, antic: 'theHat', from: 2.4 },
  { h: 23.4, s: 9, antic: 'dance', from: 11.5 },
];
/** which part of the day an hour belongs to */
export const partOf = (h) => (h < 10 ? 'night' : h < 15.5 ? 'morning' : h < 22 ? 'day' : 'evening');
