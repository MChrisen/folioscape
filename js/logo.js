// The company's own lettering in one colour. With a server they come from api/logo, without a server from the small bundled pack.
// The file is only used as a mask in CSS, never as part of the page. The measurements are arranged by tools/logo.mjs: the letters run from y=0 to y=100.
const SERVER = typeof document !== 'undefined' && document.documentElement.hasAttribute('data-server'),
  known = new Map();
/** From SVG text to {url, b: width, over, under, ratio}. All measurements relative to the height of the letters */
export function goal(svg, url) {
  const m = /^<svg\b[^>]*\bviewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/.exec(svg || '');
  if (!m) return null;
  const [, , y, b, h] = m.map(Number);
  if (!(b > 0 && h > 0)) return null;
  return {
    url: url || 'data:image/svg+xml,' + encodeURIComponent(svg),
    b: b / 100,
    over: -y / 100,
    under: (h + y) / 100 - 1,
    ratio: b / h,
  };
}
/** symbol: as it appears in the portfolio (HOLD.sym), or the ticker. The answer is null when there is no certain logo. A network error is retried after ten minutes */
export function fetchLogo(symbol) {
  if (!symbol) return Promise.resolve(null);
  let k = known.get(symbol);
  if (!k || (k.again && Date.now() > k.again)) {
    k = { again: 0 };
    k.answer = load(symbol).catch(() => {
      k.again = Date.now() + 6e5;
      return null;
    });
    known.set(symbol, k);
  }
  return k.answer;
}
async function pack(s) {
  const { LOGO_PACK } = await import('./logo-pack.js');
  return Object.hasOwn(LOGO_PACK, s) ? goal(LOGO_PACK[s].svg) : null;
}
async function load(s) {
  if (!SERVER) return pack(s);
  const u = 'api/logo?s=' + encodeURIComponent(s),
    r = await fetch(u);
  if (r.status === 404) return null;
  if (!r.ok) {
    const p = await pack(s);
    if (p) return p;
    /* the server has not found it yet */ throw new Error(r.status);
  }
  return goal(await r.text(), u);
}
/** An element that sits on the text line like a word. capHeight: height of the letters in px, max: maximum width. What sticks out above and below the letters does not move the line.
    If a logo is very tall (Coca-Cola's swoosh) or very long, it gets smaller. The colour follows the text. el: an element to be reused */
export function logoEl(l, { capHeight = 22, max = 340, name = '', el = document.createElement('span') } = {}) {
  capHeight = Math.min(capHeight, max / l.b, (capHeight * 1.42) / (1 + l.over + l.under));
  const e = (x) => +(x * capHeight).toFixed(2) + 'px',
    m = `url("${l.url}") 0 0/100% 100% no-repeat`;
  el.className = 'logo';
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', name);
  /* an empty inline-block sits with the bottom edge of its margin on the baseline, so normal descenders are pulled down,
     while deep swooshes/underlines (like Amazon's arrow) stay capped so they never collide with the line above or below */
  const underPull = Math.min(l.under, 0.22);
  Object.assign(el.style, {
    display: 'inline-block',
    width: e(l.b),
    height: e(1 + l.over + l.under),
    margin: `${e(-l.over)} 0 ${e(-underPull)}`,
    background: 'currentColor',
    webkitMask: m,
    mask: m,
  });
  return el;
}
const stands = new WeakMap();
/** The space under the clock. rows: {firms, rows} from rules.js. companies: [{sym, name}], those with earnings today, in the same order. If they all have a logo (at most two), the logos appear instead
    of the names. Each piece of information has its own short line. May be called for every frame: something only happens when the text is different */
export function setLine(e, { firms, rows }, companies = []) {
  const key = firms + '\n' + rows.join('\n');
  if (!e || stands.get(e) === key) return;
  stands.set(e, key);
  const line = (name, ...b) => {
      const x = document.createElement('div');
      x.className = name;
      x.append(...b);
      return x;
    },
    under = () => rows.map((t) => line('under', t));
  e.replaceChildren(...(firms ? [line('names', firms)] : []), ...under());
  areas.delete(e);
  if (!firms || !companies.length || companies.length > 2) return;
  Promise.all(companies.map((s) => fetchLogo(s.sym))).then((L) => {
    if (stands.get(e) !== key || L.some((l) => !l)) return;
    e.replaceChildren(
      line(
        'logos',
        ...L.map((l, i) =>
          jerk(
            logoEl(l, { name: companies[i].name, ...size(l, L.length) }),
            i === L.length - 1 ? FOOT[companies[i].sym] : 1,
          ),
        ),
      ),
      ...under(),
    );
    areas.delete(e);
  });
}
/* where the rows are, measured once each time they change */
const areas = new WeakMap();
/** The rows' {left, bottom} in the 1920 × 1080 picture, so the sky can be kept dark behind exactly them. e: the element setLine fills */
export function rowsArea(e) {
  const fontsReady = document.fonts.status === 'loaded',
    known = areas.get(e);
  if (known?.fontsReady === fontsReady) return known;
  const box = e.getBoundingClientRect(),
    scale = e.offsetWidth / box.width || 1,
    range = document.createRange();
  range.selectNodeContents(e);
  const lefts = [...e.children].map((row) => {
    range.selectNodeContents(row);
    return range.getBoundingClientRect().left;
  });
  const right = 1920 - parseFloat(getComputedStyle(e.offsetParent).right),
    area = {
      left: right - (box.right - Math.min(...lefts)) * scale,
      bottom: e.offsetParent.offsetTop + e.offsetTop + e.offsetHeight,
      fontsReady,
    };
  areas.set(e, area);
  return area;
}
/* special rule: SpaceX's long stroke points out beyond the text. When the logo is at the far right, it is the foot of the X that aligns with the text below. The number is the position of the foot within the logo's width */
const FOOT = { SPCX: 0.8316 };
const jerk = (el, foot = 1) => {
  if (foot < 1) el.style.marginRight = (-parseFloat(el.style.width) * (1 - foot)).toFixed(2) + 'px';
  return el;
};
/** Long, thin lettering must be lower than short lettering to take up equal space to the eye */
export const size = (l, quantity) => ({
  capHeight: (quantity > 1 ? 29 : 35) * Math.min(1.15, Math.max(0.8, (5.5 / l.b) ** 0.35)),
  max: quantity > 1 ? 250 : 390,
});
