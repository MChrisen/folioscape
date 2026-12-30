// The themes: one per stock in the portfolio. Full theme (uTheme) all day when the stock reports. Guest (uVisitor) when the stock has a day of at least +5%:
// then the landscape is the same as always, but something from the stock's world comes to visit. Who gets the day is decided in ../rules.js. Several can be visiting at once.
// Slots: one per own theme that the portfolio actually holds, followed by two for the general theme (general.js), which serves every other stock.
// Nothing else is compiled, so a portfolio without the four pays neither shader size nor compile time for them.
import { gl } from '../gl.js';
import { OWNED, EXAMPLE } from '../data.js';
import spacex from './spacex.js';
import tesla from './tesla.js';
import palantir from './palantir.js';
import anthropic from './anthropic.js';
import apple from './apple.js';
import nvidia from './nvidia.js';
import google from './google.js';
import amazon from './amazon.js';
import * as general from './general.js';
export const OWN = [spacex, tesla, palantir, anthropic, apple, nvidia, google, amazon];
export const matchesTheme = (q, ticker) => !!q && (q.ticker === ticker || !!q.tickers?.includes(ticker));
const specialParam = new URLSearchParams(globalThis.location?.search || '').get('special') || '';
const askedIds = new Set(
  specialParam
    .split(',')
    .map((s) => s.replace(/^(?:visit-|after-)/, ''))
    .filter(Boolean),
);
const isDemo = typeof document !== 'undefined' && document.documentElement.dataset.server === undefined;
const mine = OWN.filter((q) => OWNED.some((e) => matchesTheme(q, e.t)) || askedIds.has(q.id) || (isDemo && EXAMPLE));
/* the general slots are left out while every stock has a world of its own. withGeneral() adds them later, for the demo buttons */
const asked = /(^|,)(after-|visit-)?sector-/.test(specialParam);
export const THEMES = [...mine];
let first = -1;
export function withGeneral() {
  if (first >= 0) return false;
  first = THEMES.length;
  THEMES.push(...general.SLOTS);
  return true;
}
if (asked || OWNED.some((e) => !mine.some((q) => matchesTheme(q, e.t)))) withGeneral();
export const find = (id) => THEMES.findIndex((t) => t.id === id);
const Large = (s) => s[0].toUpperCase() + s.slice(1);
/* shader parts: the theme's glsl.<hook> must contain the function <id><Hook>(…,float a,float g). a: the theme's strength, g: the guest's strength */
/* Dynamic plate slots: rules.js allows at most 2 companies on screen at once, plus 1 during a 2.2s visitor crossfade.
   Reusing 3 fixed sampler slots frees unit 13 permanently (staying under V3D/Pi 5's 16-unit hardware cap) and supports unlimited company themes in OWN.
   The two general slots share one unit: a texture array with a layer each */
export const SLOTS = [9, 11, 12];
const plateSlots = new Int32Array(Math.max(1, mine.length)).fill(-1),
  slotOwner = Array(SLOTS.length).fill(-1);
export const PLATES = {
  ...Object.fromEntries(SLOTS.map((e, i) => ['uPlateS' + i, e])),
  uPlateSlot: plateSlots,
  uGenT: general.UNIT,
};
export const DECLARE = () => {
  const n = Math.max(1, THEMES.length),
    m = Math.max(1, mine.length);
  return (
    `uniform float uTheme[${n}],uVisitor[${n}];` +
    `uniform sampler2D ${SLOTS.map((_, i) => 'uPlateS' + i).join()};` +
    `uniform int uPlateSlot[${m}];\n` +
    `vec4 samplePlateLod(int s,vec2 p,float l){${SLOTS.map((_, i) => `if(s==${i})return textureLod(uPlateS${i},p,l);`).join('')}return vec4(0.);}\n` +
    `vec4 samplePlate(int s,vec2 p){${SLOTS.map((_, i) => `if(s==${i})return texture(uPlateS${i},p);`).join('')}return vec4(0.);}\n`
  );
};
export const rewritePlate = (src, i) =>
  src
    .replace(/\btextureLod\(\s*uPlate\s*,/g, `samplePlateLod(uPlateSlot[${i}],`)
    .replace(/\btexture\(\s*uPlate\s*,/g, `samplePlate(uPlateSlot[${i}],`);
/* On-demand GLSL compilation: company themes are only compiled into SKY/COAST once active (or requested via ?special=).
   This shrinks the startup fragment shader by ~80% on Windows ANGLE/FXC and Raspberry Pi 5 VideoCore VII */
const plates = [],
  compiled = new Set(mine.map((t, i) => (askedIds.has(t.id) ? i : -1)).filter((i) => i >= 0));
/** wanted: the themes that are about to come on, the one of the day first, then the visitors. → true when some of them are new, so the shaders have to be built again. Their plates are drawn now, before anything moves */
export function ensureCompiled(wanted) {
  let added = false;
  for (const i of wanted) {
    if (!mine[i] || compiled.has(i)) continue;
    compiled.add(i);
    added = true;
    if (i === wanted[0] || mine[i].guestPlate) bakeAhead(i);
  }
  return added;
}
/* a plate takes a good while to draw, on a Pi perhaps seconds. A board on the wall draws those of its own stocks one at a time just after start-up,
   so nothing stands still when a stock comes to visit in the middle of the day. The demo on the web only draws what is asked for */
export function prepare(each = 1500) {
  const next = mine.findIndex((t, i) => t.plate && !plates[i]);
  if (!gl || next < 0) return;
  setTimeout(() => {
    bakeAhead(next);
    prepare(each);
  }, each);
}
function bakeAhead(i) {
  if (!gl || !mine[i].plate || plates[i]) return;
  bakePlate(i, SLOTS[0]);
  /* the drawing borrowed the first slot */
  if (plates[slotOwner[0]]) bind(SLOTS[0], plates[slotOwner[0]]);
}
export const code = (hook) =>
  mine.map((t, i) => (compiled.has(i) ? rewritePlate(t.glsl?.[hook] || '', i) : '')).join('\n') +
  (first >= 0 ? general.GLSL[hook] || '' : '');
/* from: only the themes from this slot on */
export const call = (hook, out, arg, from = 0) =>
  mine
    .map((t, i) =>
      i >= from && compiled.has(i) && t.glsl?.[hook]
        ? `if(uTheme[${i}]+uVisitor[${i}]>.004)${out}=${t.id}${Large(hook)}(${arg},uTheme[${i}],uVisitor[${i}]);`
        : '',
    )
    .join('') +
  (first >= 0 && general.GLSL[hook + 'Call']
    ? `for(int gi=0;gi<2;gi++){float ga=uTheme[${first}+gi],gg=uVisitor[${first}+gi];if(ga+gg>.004)${out}=general${Large(hook)}(${arg},gi,ga,gg);}`
    : '');
/* Pure dynamic slot allocator: releases inactive owners, keeps already-bound active themes in place, assigns free slots (or evicts lowest-priority owner) */
export function assignPlateSlots(priorities, owners, slots) {
  const bound = [];
  for (let s = 0; s < owners.length; s++) {
    const o = owners[s];
    if (o >= 0 && !(priorities[o] > 0)) {
      owners[s] = -1;
      slots[o] = -1;
    }
  }
  const active = [];
  for (let i = 0; i < priorities.length; i++) if (priorities[i] > 0) active.push(i);
  active.sort((a, b) => priorities[b] - priorities[a]);
  for (const i of active) {
    if (slots[i] >= 0) continue;
    let s = owners.indexOf(-1);
    if (s < 0) {
      let low = -1;
      for (let k = 0; k < owners.length; k++) if (low < 0 || priorities[owners[k]] < priorities[owners[low]]) low = k;
      if (low >= 0 && priorities[i] > priorities[owners[low]]) {
        slots[owners[low]] = -1;
        owners[low] = -1;
        s = low;
      }
    }
    if (s >= 0) {
      owners[s] = i;
      slots[i] = s;
      bound.push([s, i]);
    }
  }
  return bound;
}
/* the plate: an image that the theme draws once with Canvas2D (plate:{w,h,draw(c)}). Baked lazily on first use, never eagerly at startup */
export function bindPlate(te, ge) {
  if (!gl || !mine.length) return;
  const priorities = mine.map((t, i) => {
    if (!t.plate) return 0;
    const a = te[i] || 0,
      g = ge[i] || 0;
    return a > 0.004 ? 2 + a : t.guestPlate && g > 0.004 ? g : 0;
  });
  for (const [s, i] of assignPlateSlots(priorities, slotOwner, plateSlots)) {
    const unit = SLOTS[s];
    if (!plates[i]) bakePlate(i, unit);
    else bind(unit, plates[i]);
  }
}
function bind(unit, plate) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, plate);
}
function bakePlate(b, unit) {
  const p = THEMES[b].plate,
    c = document.createElement('canvas');
  c.width = p.w;
  c.height = p.h;
  p.draw(c.getContext('2d'));
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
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
  c.width = 0;
  c.height = 0;
  plates[b] = t;
}
