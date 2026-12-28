// The demo's stand-ins for stocks without a theme of their own, so every kind of company can be seen whatever the portfolio holds.
//   special=sector-chips: earnings today · special=visit-sector-chips: at least +5 % (at night: yesterday) · special=after-sector-chips: the day after earnings
import { sectorName } from './general-text.js';
const M = /^(?:visit-|after-)?sector-([a-z]+)$/;
/** the kind of company behind a demo choice or a demo ticker, or null */
export const DEMO = (k) => {
  const m = M.exec(k || '');
  return m && sectorName(m[1]) ? m[1] : null;
};
/** d: the day's result. The day after earnings follows its sign, so a bad report can be seen too */
export const demoStocks = (chosen, d, night) =>
  chosen.filter(DEMO).map((k) => {
    const s = DEMO(k),
      up = k.startsWith('visit-');
    return {
      t: 'sector-' + s,
      n: sectorName(s),
      pct: up ? 6.2 : k.startsWith('after-') ? (d < 0 ? -7.4 : 3.1) : d,
      good: up,
      yesterday: up && night,
    };
  });
