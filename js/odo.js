// Numbers that roll like an odometer, with a little spring.
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
// narrow digits such as 1 get less space, so the number looks typeset and not lined up
let W = Array(10).fill(0.6);
const cx = document.createElement('canvas').getContext('2d');
export function measure(font) {
  cx.font = `300 200px "${font}"`;
  const w = [...'0123456789'].map((c) => cx.measureText(c).width / 200),
    m = Math.max(...w);
  W = w.map((x) => Math.max(x + 0.012, m * 0.74));
}
export class Odo {
  constructor(el, get, fmt) {
    Object.assign(this, { el, get, fmt, ds: [], pat: '' });
    el.classList.add('odo');
    el.setAttribute('role', 'img');
    this.set(true);
  }
  set(now) {
    const v = this.get(),
      s = this.fmt(v),
      pat = s.replace(/\d/g, '0').replace(/[−+]/g, '±'),
      up = this.v === undefined || v >= this.v;
    this.el.setAttribute('aria-label', s);
    if (pat !== this.pat) {
      this.pat = pat;
      const old = this.ds;
      this.ds = [];
      this.el.textContent = '';
      this.ch = [...s].map((c) => {
        const e = document.createElement('span');
        if (/\d/.test(c)) {
          e.className = 'd';
          const i = document.createElement('i');
          for (const d of DIGITS) {
            const row = document.createElement('span');
            row.textContent = d;
            i.append(row);
          }
          e.append(i);
          const o = { i, p: +c, g: 0, w: 0, a: false };
          this.ds.push(o);
          this.put(o);
        } else e.textContent = c;
        this.el.append(e);
        return e;
      });
      for (let a = old.length - 1, b = this.ds.length - 1; a >= 0 && b >= 0; a--, b--) {
        this.ds[b].p = old[a].p;
        this.put(this.ds[b]);
      }
      this.ds.forEach((o) => (o.g = Math.round(o.p)));
    }
    let n = 0;
    [...s].forEach((c, j) => {
      if (/\d/.test(c)) {
        const o = this.ds[n++],
          cur = ((o.g % 10) + 10) % 10,
          t = +c;
        o.i.parentNode.style.width = W[t].toFixed(3) + 'em';
        if (t !== cur) o.g += up ? (t - cur + 10) % 10 : -((cur - t + 10) % 10);
        if (now) {
          o.p = o.g;
          o.w = 0;
          this.setActive(o, false);
          this.put(o);
        }
      } else if (this.ch[j].textContent !== c) this.ch[j].textContent = c;
    });
    this.v = v;
  }
  setActive(o, on) {
    if (o.a === on) return;
    o.a = on;
    o.i.style.willChange = on ? 'transform' : '';
    o.i.parentNode?.classList?.toggle('roll', on);
  }
  settling() {
    return this.ds.some((o) => o.a || o.p !== o.g);
  }
  /* percentage of the 11-row reel eliminates browser line-height rounding drift on scaled/mobile screens */
  put(o) {
    const slot = ((o.p % 10) + 10) % 10;
    o.i.style.transform = `translate3d(0,${((-slot * 100) / DIGITS.length).toFixed(4)}%,0)`;
  }
  step(dt, quick) {
    const L = this.ds.length,
      total = Math.min(Math.max(dt || 0, 0), 0.1),
      steps = Math.max(1, Math.ceil(total / 0.02)),
      h = total / steps;
    this.ds.forEach((o, j) => {
      let e = o.g - o.p;
      if (Math.abs(e) < 0.002 && Math.abs(o.w) < 0.02) {
        if (o.p !== o.g) {
          o.p = o.g;
          this.put(o);
        }
        this.setActive(o, false);
        return;
      }
      this.setActive(o, true);
      const k = quick ? 420 : 130 * Math.pow(0.62, L - 1 - j) + 5;
      for (let s = 0; s < steps; s++) {
        e = o.g - o.p;
        o.w += (e * k - o.w * 2 * Math.sqrt(k) * 0.95) * h;
        o.p += o.w * h;
      }
      if (Math.abs(o.g - o.p) < 0.002 && Math.abs(o.w) < 0.02) {
        o.p = o.g;
        o.w = 0;
        this.setActive(o, false);
      }
      this.put(o);
    });
  }
}
