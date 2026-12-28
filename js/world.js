// Things in the picture outside the man's own canvas: a dog, a boat, a robotaxi. Each thing has its own little canvas, which is moved to where it has to be.
// Called afresh in every frame. A thing that is not called disappears. If it has a key, it is only redrawn when the key or the light changes.
import { V, on, edgeLight } from './man.js';
const SS = 2,
  all = new Map();
let stage,
  before,
  now = {},
  trip = 0;
export function init(s, f) {
  stage = s;
  before = f;
}
export function start(o) {
  now = o;
  trip ^= 1;
  for (const t of all.values()) t.used = false;
}
/* id · w,h: size of the canvas · ox,oy: where (x,y) lies in it (oy measured from the top) · x,y: pixels on the screen, y omitted = on the land · draw(v): draws with y upwards from the point
   alpha, scale, mirror (flips it), edge (light along the edge, 0-1), key (only draw when it changes), clip (hide what lies behind the edge of the land), back (behind the man) */
export function thing(id, o) {
  let t = all.get(id);
  if (!t) {
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = o.w * SS;
      c.height = o.h * SS;
      return [c, c.getContext('2d')];
    };
    const [c, g] = mk(),
      [F, f] = mk(),
      [R, r] = mk();
    c.className = 'thing';
    c.setAttribute('aria-hidden', 'true');
    c.style.width = o.w + 'px';
    c.style.height = o.h + 'px';
    stage.insertBefore(c, o.behind ? document.getElementById('man') : before);
    t = { c, g, F, f, R, r, key: null };
    all.set(id, t);
  }
  const a = o.alpha ?? 1;
  if (a <= 0.003) return;
  t.used = true;
  const x = o.x,
    y = o.y ?? now.groundY(x),
    sk = o.scale ?? 1;
  const key =
    o.key === undefined ? null : o.key + '|' + now.lightKey + (o.clip ? '|' + Math.round(x) + '|' + Math.round(y) : '');
  if (now.atOnce || (key === null ? !now.fast || trip : key !== t.key) || t.new === undefined) {
    t.key = key;
    t.new = 1;
    const f = t.f;
    f.setTransform(1, 0, 0, 1, 0, 0);
    f.clearRect(0, 0, o.w * SS, o.h * SS);
    f.setTransform(SS, 0, 0, -SS, o.ox * SS, o.oy * SS);
    f.save();
    if (o.clip) {
      f.beginPath();
      const n = 32;
      f.moveTo(-o.ox, o.oy + 9);
      for (let i = 0; i <= n; i++) {
        const u = -o.ox + (o.w * i) / n;
        f.lineTo(u, (y - now.groundY(x + u * sk)) / sk);
      }
      f.lineTo(o.w - o.ox, o.oy + 9);
      f.closePath();
      f.clip();
    }
    if (o.mirror) f.scale(-1, 1);
    on(f, () => o.draw({ c: f, K: now.K, T: now.T, wind: now.wind, V }));
    f.restore();
    edgeLight(t.g, t.F, t.R, t.r, o.w * SS, o.h * SS, now.glow, (o.edge ?? 0.6) * now.strength);
  }
  t.c.style.transform = `translate(${(x - o.ox).toFixed(2)}px,${(y - o.oy).toFixed(2)}px) scale(${sk})`;
  t.c.style.transformOrigin = `${o.ox}px ${o.oy}px`;
  t.c.style.opacity = (a * now.fade).toFixed(3);
}
export function end() {
  for (const t of all.values()) if (!t.used) t.c.style.opacity = 0;
}
