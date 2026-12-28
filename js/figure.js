// The man's movements in the little acts. A pose here is a few numbers: pelvis, lean of the back, hands and feet. Elbows and knees are calculated,
// so arms and legs always keep their length. Everything is pure functions of time.
// He always acts towards the right (+x). sd=-1 flips the whole act, but his scarf still follows the wind.
import { V } from './man.js';
const { clamp, mix, smooth } = V,
  PI = Math.PI;
/* bx,by: pelvis · lean: lean of the back in radians, + is forward · nod: the head's · v: 0 he is seen from behind, 1 from the side · lhx,lhy and rhx,rhy: hands measured from the neck
   lfx,lfy,rfx,rfy: feet · elbowL,elbowR: bend of the elbows (-1 flips it) · hem: length of the coat */
export const REST = {
  bx: 0,
  by: 41,
  lean: 0.012,
  nod: 0.01,
  v: 0,
  lhx: -7.6,
  lhy: -23.4,
  rhx: 7.6,
  rhy: -23.4,
  lfx: -4.9,
  lfy: 1.6,
  rfx: 5.3,
  rfy: 1.6,
  elbowL: 1,
  elbowR: 1,
  knee: 1,
  hem: 12.5,
};
export const neckOf = (p) => [p.bx + Math.sin(p.lean) * 25.5, p.by + Math.cos(p.lean) * 25.5];
/* a pose. LH and RH: the hands at a fixed point measured from the feet instead of from the neck */
export function pose(o = {}, b = REST) {
  const p = { ...b, ...o },
    n = neckOf(p);
  if (o.LH) {
    p.lhx = o.LH[0] - n[0];
    p.lhy = o.LH[1] - n[1];
  }
  if (o.RH) {
    p.rhx = o.RH[0] - n[0];
    p.rhy = o.RH[1] - n[1];
  }
  delete p.LH;
  delete p.RH;
  return p;
}
export const SIDE = pose({ v: 1, lean: 0.03, lhx: 1.5, lhy: -23, rhx: 4, rhy: -22.6, lfx: -2.6, rfx: 3.4 });
const EASE = {
  s: (x) => x * x * (3 - 2 * x),
  l: (x) => x,
  u: (x) => 1 - (1 - x) ** 3,
  i: (x) => x * x * x,
  f: (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2,
  q: (x) => x * x * x * (x * (x * 6 - 15) + 10),
};
export const ease = (n, x) => EASE[n](clamp(x));
export const blendPose = (a, b, q) => {
  const r = {};
  for (const k in a) r[k] = k in b ? mix(a[k], b[k], q) : a[k];
  for (const k in b) if (!(k in a)) r[k] = b[k];
  return r;
};
/* key poses: [[time, pose, easing]]. s soft, u quick in and soft out, i wind-up, f overshoots a little, l even */
export function keyframes(t, K) {
  if (t <= K[0][0]) return { ...K[0][1] };
  for (let i = 1; i < K.length; i++)
    if (t < K[i][0]) {
      const a = K[i - 1],
        b = K[i];
      return blendPose(a[1], b[1], EASE[b[2] || 's']((t - a[0]) / (b[0] - a[0])));
    }
  return { ...K.at(-1)[1] };
}
/* the same for a single number */
export function keyedNumber(t, K) {
  if (t <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++)
    if (t < K[i][0]) {
      const a = K[i - 1],
        b = K[i];
      return mix(a[1], b[1], EASE[b[2] || 's']((t - a[0]) / (b[0] - a[0])));
    }
  return K.at(-1)[1];
}
/* elbow or knee */
function bend(S, H, a, b, g) {
  const x = H[0] - S[0],
    y = H[1] - S[1],
    d = Math.hypot(x, y) || 0.01,
    m = Math.min(d, (a + b) * 0.998),
    q = (m * m + a * a - b * b) / (2 * m),
    h = Math.sqrt(Math.max(0, a * a - q * q)) * g,
    l = d > a + b ? (a / (a + b)) * d : q;
  return [S[0] + (x / d) * l + (y / d) * h, S[1] + (y / d) * l - (x / d) * h];
}
/* the numbers become the joints in man.js */
export function skeleton(p) {
  const s = clamp(p.v, -1, 1),
    a = Math.abs(s),
    r = s < 0 ? -1 : 1,
    sn = Math.sin(p.lean),
    cs = Math.cos(p.lean),
    neck = neckOf(p),
    head = [neck[0] + Math.sin(p.lean * 0.75 + p.nod) * 9.1 + s * 1.2, neck[1] + Math.cos(p.lean * 0.75 + p.nod) * 9.1],
    m = [neck[0] - sn * 3.3 - s * 0.8, neck[1] - cs * 3.3],
    w = mix(7.4, 0.5, a);
  const shoulderL = [m[0] - cs * w, m[1] + sn * w],
    shoulderR = [m[0] + cs * w, m[1] - sn * w],
    reach = (S, x, y) => {
      const X = neck[0] + x - S[0],
        Y = neck[1] + y - S[1],
        d = Math.hypot(X, Y),
        l = Math.min(1, 22.4 / d);
      return [S[0] + X * l, S[1] + Y * l];
    },
    handL = reach(shoulderL, p.lhx, p.lhy),
    handR = reach(shoulderR, p.rhx, p.rhy);
  const legs = (h, fx, fy, u) => {
    const A = [p.bx + h * 3.4 * (1 - a), p.by - 1],
      F = [fx, fy + 3];
    return bend(A, F, 18.4, 17.7, -mix(u * 0.42, r * p.knee, a));
  };
  return {
    neck,
    head,
    hip: [p.bx, p.by],
    shoulderL,
    shoulderR,
    elbowL: bend(shoulderL, handL, 11.6, 10.9, mix(1, r, a) * p.elbowL),
    elbowR: bend(shoulderR, handR, 11.6, 10.9, mix(-1, r, a) * p.elbowR),
    handL,
    handR,
    kneeL: legs(-1, p.lfx, p.lfy, -1),
    kneeR: legs(1, p.rfx, p.rfy, 1),
    footL: [p.lfx, p.lfy],
    footR: [p.rfx, p.rfy],
    hem: p.hem,
    v: s,
  };
}
/* mirrors the joints, so right and left are still right and left */
export const mirrored = (q) => {
  const m = (a) => [-a[0], a[1]];
  return {
    ...q,
    neck: m(q.neck),
    head: m(q.head),
    hip: m(q.hip),
    shoulderL: m(q.shoulderR),
    shoulderR: m(q.shoulderL),
    elbowL: m(q.elbowR),
    elbowR: m(q.elbowL),
    handL: m(q.handR),
    handR: m(q.handL),
    kneeL: m(q.kneeR),
    kneeR: m(q.kneeL),
    footL: m(q.footR),
    footR: m(q.footL),
    v: -q.v,
  };
};
/* ---- walking ----  route: [[time, x]], with soft start and stop. a: how much he walks, 0-1 */
export function route(t, K, ramp = 0.7) {
  if (t <= K[0][0]) return { x: K[0][1], a: 0, dir: 1, speed: 0 };
  const n = K.length;
  if (t >= K[n - 1][0]) return { x: K[n - 1][1], a: 0, dir: 1, speed: 0 };
  let i = 0;
  while (t >= K[i + 1][0]) i++;
  const [t0, x0] = K[i],
    [t1, x1, rp] = K[i + 1],
    D = t1 - t0,
    u = (t - t0) / D,
    r = Math.min(0.5, (rp ?? ramp) / D),
    m = 1 / (1 - r),
    dx = x1 - x0,
    q = u < r ? (m * u * u) / (2 * r) : u > 1 - r ? 1 - (m * (1 - u) ** 2) / (2 * r) : m * (u - r / 2),
    f = Math.abs(dx / D) * (u < r ? (m * u) / r : u > 1 - r ? (m * (1 - u)) / r : m);
  return { x: x0 + dx * q, a: smooth(2, 34, f), dir: Math.sign(dx) || 1, speed: f };
}
/* lays the walk on top of a pose. o.k: how frequent the steps are · o.arms: how much the arms swing · o.run: 0-1 · o.heavy: knees and back give way */
export function walk(p, g, o = {}) {
  const a = g.a;
  if (a < 0.004) return p;
  const L = o.run || 0,
    k = o.k ?? mix(0.115, 0.072, L),
    S = PI / 2 / k,
    d = g.dir,
    u0 = (g.x * d * k) / (2 * PI) + (o.phase || 0),
    H = mix(5.4, 13, L) * (o.lift ?? 1);
  const foot = (u) => {
      u -= Math.floor(u);
      if (u < 0.5) return [S * (1 - 4 * u), 0];
      const w = (u - 0.5) * 2;
      return [S * (-1 + 2 * smooth(0, 1, w)), Math.sin(PI * w ** mix(0.85, 0.62, L)) * H];
    },
    A = foot(u0),
    B = foot(u0 + 0.5),
    c = Math.cos(u0 * 2 * PI),
    b = (1 - Math.cos(u0 * 4 * PI)) * mix(0.85, 2.2, L),
    q = { ...p },
    M = (k2, v, f = a) => (q[k2] = mix(p[k2], v, f));
  M('lfx', d * A[0]);
  M('lfy', 1.6 + A[1]);
  M('rfx', d * B[0]);
  M('rfy', 1.6 + B[1]);
  q.by = p.by + a * (b - mix(1.1, 2.6, L));
  M('v', d);
  q.lean = p.lean + a * d * mix(0.075, 0.26, L);
  M('hem', 11);
  q.bx = p.bx * (1 - a * 0.6);
  const ar = a * (o.arms ?? 1);
  if (ar > 0.004) {
    if (L < 1) {
      const sw = S * 0.72 * c;
      q.lhx = mix(p.lhx, d * (-sw + 1.8), ar);
      q.lhy = mix(p.lhy, -23.4 + Math.abs(c) * 1.4, ar);
      q.rhx = mix(p.rhx, d * (sw + 1.8), ar);
      q.rhy = mix(p.rhy, -23.4 + Math.abs(c) * 1.4, ar);
    }
    if (L > 0) {
      const l = ar * L,
        sw = 11 * c;
      q.lhx = mix(q.lhx, d * (-sw + 3), l);
      q.lhy = mix(q.lhy, -15 - sw * 0.45, l);
      q.rhx = mix(q.rhx, d * (sw + 3), l);
      q.rhy = mix(q.rhy, -15 + sw * 0.45, l);
    }
  }
  return q;
}
/* ---- into place in the picture ---- */
export const groundAt = (s, X) => {
  const d = Math.abs(X - s.x);
  if (d < 0.5) return s.groundY(X);
  let y = 0;
  for (let i = -3; i <= 3; i++) y += (s.groundY(X + i * 4) * (4 - Math.abs(i))) / 16;
  return mix(s.groundY(s.x), y, smooth(0, 12, d));
};
/* sd: direction · x: how far from his place · y: height above the ground · p: pose · w: weights. In the last second he glides back into himself */
export function place(A, s, t, time, { sd = 1, x = 0, y = 0, p, w = {}, out = 1.2 }) {
  const X = s.x + sd * x;
  const above = Math.max(0, y - 55);
  A.abs = [X, groundAt(s, X) - above];
  A.y = y - above;
  A.walk = 0;
  if (t > time - out) {
    A.k = 4;
    return;
  }
  const q = skeleton(p);
  A.pose = sd < 0 ? mirrored(q) : q;
  A.k = mix(3.6, 34, smooth(0.2, 1.4, t));
  A.w = w;
}
/* drawn on his canvas in the act's own direction */
export const facing = (sd, fn) => (v) => {
  const c = v.c;
  c.save();
  if (sd < 0) c.scale(-1, 1);
  fn(sd < 0 ? { ...v, q: mirrored(v.q), sd } : { ...v, sd });
  c.restore();
};
/* may he? Special days and themes have their own things */
/* if Tesla is visiting, Optimus is standing right beside him: so only acts without big things (light) */
export const free = (s, light = false) =>
  !s.theme &&
  (!s.special || s.special === 'visitor' || s.special === 'christmas') &&
  (light || !(s.visitor || '').includes('tesla'));
