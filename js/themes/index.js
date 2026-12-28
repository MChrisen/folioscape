// The themes: one per stock in the portfolio. Full theme (uTheme) all day when the stock reports. Guest (uVisitor) when the stock has a day of at least +5%:
// then the landscape is the same as always, but something from the stock's world comes to visit. Who gets the day is decided in ../rules.js. Several can be visiting at once.
// Slots: one per own theme that the portfolio actually holds, followed by two for the general theme (general.js), which serves every other stock.
// Nothing else is compiled, so a portfolio without the four pays neither shader size nor compile time for them.
import { gl } from '../gl.js';
import { OWNED } from '../data.js';
import spacex from './spacex.js';
import tesla from './tesla.js';
import palantir from './palantir.js';
import anthropic from './anthropic.js';
import * as general from './general.js';
export const OWN = [spacex, tesla, palantir, anthropic];
const mine = OWN.filter((q) => OWNED.some((e) => e.t === q.ticker));
/* the general slots are left out while every stock has a world of its own. withGeneral() adds them later, for the demo buttons */
const asked = /(^|,)(after-|visit-)?sector-/.test(new URLSearchParams(location.search).get('special') || '');
export const THEMES = [...mine];
let first = -1;
export function withGeneral() {
  if (first >= 0) return false;
  first = THEMES.length;
  THEMES.push(...general.SLOTS);
  return true;
}
if (asked || OWNED.some((e) => !mine.some((q) => q.ticker === e.t))) withGeneral();
export const find = (id) => THEMES.findIndex((t) => t.id === id);
const Large = (s) => s[0].toUpperCase() + s.slice(1);
/* shader parts: the theme's glsl.<hook> must contain the function <id><Hook>(…,float a,float g). a: the theme's strength, g: the guest's strength */
/* each theme has its own plate and its own texture unit, so that several companies can be in the picture at once. In the theme's code it is simply called uPlate.
   The two general slots share one unit: a texture array with a layer each */
const UNIT = [9, 11, 12, 13];
export const PLATES = { ...Object.fromEntries(UNIT.map((e, i) => ['uPlate' + i, e])), uGenT: general.UNIT };
export const DECLARE = () =>
  `uniform float uTheme[${Math.max(1, THEMES.length)}],uVisitor[${Math.max(1, THEMES.length)}];uniform sampler2D ${UNIT.map((_, i) => 'uPlate' + i).join()};\n`;
export const code = (hook) =>
  mine.map((t, i) => (t.glsl?.[hook] || '').replaceAll('uPlate', 'uPlate' + i)).join('\n') +
  (first >= 0 ? general.GLSL[hook] || '' : '');
/* from: only the themes from this slot on */
export const call = (hook, out, arg, from = 0) =>
  mine
    .map((t, i) =>
      i >= from && t.glsl?.[hook]
        ? `if(uTheme[${i}]+uVisitor[${i}]>.004)${out}=${t.id}${Large(hook)}(${arg},uTheme[${i}],uVisitor[${i}]);`
        : '',
    )
    .join('') +
  (first >= 0 && general.GLSL[hook + 'Call']
    ? `for(int gi=0;gi<2;gi++){float ga=uTheme[${first}+gi],gg=uVisitor[${first}+gi];if(ga+gg>.004)${out}=general${Large(hook)}(${arg},gi,ga,gg);}`
    : '');
/* the plate: an image that the theme draws once with Canvas2D (plate:{w,h,draw(c)}). The shader reads it as uPlate, so that it can stand behind the ranges, in haze, and be reflected in the water */
const plates = [];
export function bindPlate(te, ge) {
  THEMES.forEach((t, i) => {
    if (te[i] + ge[i] > 0.004) low(i);
  });
}
/* the plates are heavy to draw. They are made one at a time just after start-up, so that the first switch of the day does not stutter */
export function prepare() {
  let i = 0;
  const n = () => {
    while (i < THEMES.length && (!THEMES[i].plate || plates[i])) i++;
    if (i < THEMES.length) {
      low(i);
      setTimeout(n, 700);
    }
  };
  setTimeout(n, 1200);
}
function low(b) {
  if (plates[b] || !THEMES[b].plate) return;
  {
    const p = THEMES[b].plate,
      c = document.createElement('canvas');
    c.width = p.w;
    c.height = p.h;
    p.draw(c.getContext('2d'));
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + UNIT[b]);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    plates[b] = t;
  }
}
