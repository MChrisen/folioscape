// The weekend has no weather of its own, but a portfolio below its purchase price gets a greyer, quieter sky.
const FROM = 2,
  FULL = 15; /* loss since purchase, in percent */
/* how far the weekend goes towards the grey sky of a day at -2 % */
const MOST = 0.85;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** How grey the sky is: 0 for every portfolio in profit and down to a loss of 2 %, then gradually more until 15 %. */
export const weekendGrey = ({ total, cost }) => (cost > 0 ? MOST * smooth(FROM, FULL, (1 - total / cost) * 100) : 0);
/** The colours of a clear sky, pulled towards the grey ones. Whatever the grey sky does not change stays as it is. */
export function greyer(clear, grey, amount, blend) {
  if (!amount) return clear;
  const mixed = { ...clear };
  for (const k in clear) if (k in grey && clear[k] !== grey[k]) mixed[k] = blend(clear[k], grey[k], amount);
  return mixed;
}
/** The layers under the sky lose some of their colour too, but none of their brightness: there is text on them. rgb(c) gives [r,g,b] */
export function muted(theme, amount, blend, rgb) {
  if (!amount) return theme;
  const mixed = { ...theme };
  for (const k of ['rear', 'deep', 'near', 'mist'])
    if (theme[k]) {
      const [r, g, b] = rgb(theme[k]),
        y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      mixed[k] = blend(theme[k], [y, y, y], amount * 0.6);
    }
  return mixed;
}
