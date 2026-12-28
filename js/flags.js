// The flag the man raises at a new record. Only flags that can be read at the size of a stamp: crosses, stripes, and one plain pennant.
// A flag is a function of (x, y), both 0 to 1 from the top left at the pole, giving one of its colours. No drawing here; js/man.js paints it in thin waving strips.
const cross = (field, arm, inner, { x = [12, 16], w = 37, h = 28 } = {}) => ({
  ratio: h / w,
  bands: (u) => {
    const p = u * w,
      m = h / 2,
      t = (x[1] - x[0]) / 2,
      i = inner ? t / 2 : 0,
      c = (x[0] + x[1]) / 2;
    if (inner && Math.abs(p - c) < i) return [[0, 1, inner]];
    if (p >= x[0] && p < x[1])
      return inner
        ? [
            [0, (m - i) / h, arm],
            [(m - i) / h, (m + i) / h, inner],
            [(m + i) / h, 1, arm],
          ]
        : [[0, 1, arm]];
    return [
      [0, (m - t) / h, field],
      [(m - t) / h, (m + t) / h, arm],
      ...(inner ? [[(m - i) / h, (m + i) / h, inner]] : []),
      [(m + t) / h, 1, field],
    ];
  },
});
const across = (...c) => ({ ratio: 2 / 3, bands: () => c.map((k, i) => [i / c.length, (i + 1) / c.length, k]) }),
  upright = (...c) => ({ ratio: 2 / 3, bands: (u) => [[0, 1, c[Math.min(c.length - 1, Math.floor(u * c.length))]]] });
const W = '#ffffff',
  stripes = {
    ratio: 0.6,
    bands: (u) =>
      Array.from({ length: 13 }, (_, i) => [
        i / 13,
        (i + 1) / 13,
        u < 0.4 && i < 7 ? '#2b3f6b' : i % 2 ? W : '#b3263a',
      ]),
  };
/* null: the red and white the man already has in his palette, so the Danish flag looks exactly as it always did */
export const FLAGS = {
  dk: null,
  se: cross('#1c5f9e', '#f5c518', null, { x: [10, 14], w: 32, h: 20 }),
  no: cross('#b8233a', W, '#1c2f5c', { x: [12, 20], w: 44, h: 32 }),
  fi: cross(W, '#1d3f8a', null, { x: [10, 16], w: 36, h: 22 }),
  is: cross('#1d4f9c', W, '#cf2f3c', { x: [14, 22], w: 50, h: 36 }),
  de: across('#22242a', '#c8262f', '#f2c230'),
  nl: across('#ae2a37', W, '#24478a'),
  fr: upright('#23418f', W, '#d3303f'),
  it: upright('#23804c', W, '#c5303c'),
  ie: upright('#22875a', W, '#ef8a3e'),
  be: upright('#22242a', '#f3cf3a', '#d8303f'),
  pl: across(W, '#cf2b45'),
  at: across('#d0303a', W, '#d0303a'),
  us: stripes,
  plain: { ratio: 2 / 3, bands: () => [[0, 1, '#e8a04a']] },
  none: null,
};
export const hasFlag = (id) => id in FLAGS && id !== 'none';
