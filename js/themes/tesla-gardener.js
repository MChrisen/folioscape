// The gardener: an Optimus tending a young tree. He straightens a leaf, stands still looking at it, and starts over.
import { V } from '../man.js';
import { optimus } from './optimus.js';
const { clamp, mix, smooth, css, bl } = V;
const STAND = {
  elbowL: [-10.9, 52.6],
  handL: [-8.8, 42.6],
  elbowR: [10.9, 52.6],
  handR: [8.8, 42.6],
  footL: [-5.2, 1.6],
  footR: [5.8, 1.6],
};
/* the crown: small leaves in three layers, darkest innermost. The same tree every time. rim: in winter the leaves are white with frost */
const LEAVES = (() => {
  let s = 77;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647,
    L = [];
  for (let i = 0; i < 230; i++) {
    const a = r() * 6.283,
      q = Math.sqrt(r()),
      x = Math.cos(a) * q * (13 + 3 * r()),
      y = Math.sin(a) * q * 19;
    L.push([x * (1 - 0.012 * y), y, 1.1 + 1.5 * r(), r() * 3.14, r(), (y / 19 + 1) / 2]);
  }
  return L.sort((a, b) => a[4] - b[4]);
})();
function tree({ c, K }, rim) {
  const pose = K.far('#6b5a46', 0.12),
    gr = K.far('#6f8f55', 0.1),
    ly = K.far('#c6d28c', 0.05),
    mo = K.far('#2f4a32', 0.16);
  c.strokeStyle = css(pose);
  c.lineCap = 'round';
  for (const [w, P] of [
    [2.1, [0, 0, 0.8, 20, 0.3, 44]],
    [1.1, [0.4, 38, -3, 48, -7, 57]],
    [1.1, [0.4, 40, 4, 50, 7, 62]],
    [1, [0.3, 44, 0.4, 56, -0.6, 70]],
  ]) {
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(P[0], P[1]);
    c.quadraticCurveTo(...P.slice(2));
    c.stroke();
  }
  for (const [x, y, r, v, d, h] of LEAVES) {
    c.fillStyle = css(
      bl(
        bl(bl(mo, gr, clamp(d * 1.3)), ly, clamp((h - 0.35) * 1.1) * d),
        K.far('#eef3f2', 0.04),
        rim * (0.25 + 0.6 * h),
      ),
      0.93,
    );
    c.save();
    c.translate(x, y + 58);
    c.rotate(v);
    c.scale(1, 0.55);
    c.beginPath();
    c.arc(0, 0, r, 0, 7);
    c.fill();
    c.restore();
  }
}
/* sd: which side of the robot the tree is on · alpha: how visible they are */
export function gardener(k, x, sd, alpha) {
  const u = (((k.T + 9) % 26) + 26) % 26,
    calm = k.d < -1.2,
    v = calm ? 0 : smooth(1, 3.4, u) * (1 - smooth(12, 14.6, u)),
    correct = v * Math.sin(u * 1.7),
    step = Math.round(v * 24) + '|' + Math.round(correct * 10);
  k.thing('gardener', {
    w: 170,
    h: 150,
    ox: 85,
    oy: 136,
    x,
    scale: 0.94,
    alpha,
    behind: true,
    edge: 0.6,
    key: 'g' + sd + (k.snow || k.christmas ? 'r' : '') + step,
    draw: (o) => {
      const q = V.pose('stand'),
        r = structuredClone({ ...q, ...STAND }),
        n = sd > 0 ? 'R' : 'L';
      const g = o.c.createRadialGradient(0, 0, 0, 0, 0, 1);
      o.c.save();
      o.c.translate(sd * 10, 0.4);
      o.c.scale(34, 3);
      g.addColorStop(0, css(bl(o.K.land, [0, 0, 0], 0.4), 0.5));
      g.addColorStop(1, css(o.K.land, 0));
      o.c.fillStyle = g;
      o.c.fillRect(-1, -1, 2, 2);
      o.c.restore();
      o.c.save();
      o.c.translate(sd * 32, 0);
      o.c.scale(1.28, 1.28);
      tree(o, k.snow || k.christmas ? 1 : 0);
      o.c.restore();
      r['elbow' + n] = [mix(r['elbow' + n][0], sd * 15.5, v), mix(r['elbow' + n][1], 55, v)];
      r['hand' + n] = [mix(r['hand' + n][0], sd * (21 + correct), v), mix(r['hand' + n][1], 64 + correct * 2.2, v)];
      r.head = [r.head[0] + sd * 1.2, r.head[1] - 0.5 * v];
      optimus({ ...o, q: r }, sd, false);
    },
  });
}
