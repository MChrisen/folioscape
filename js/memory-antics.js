// The two things the man does himself for the landscape that remembers: he lays a stone on the cairn, and he plants a tree.
// Like all his doings they are pure functions of the time t. They are never picked at random: js/memory-view.js starts them.
import { V } from './man.js';
import { REST, SIDE, pose, neckOf, keyframes, route, walk as walkTime, groundAt, place, facing } from './figure.js';
import { stone } from './props.js';
const { mix, smooth, css, bl } = V;

/** Where the work is, set by memory-view.js: stone {x, y (from the top), size {w, h, turn}, n} and tree {x, height, evergreen, bare} */
export const work = { stone: null, tree: null };
/** How far he is: the new stone lies there from laid on, and the new tree from planted on */
export const done = { stone: true, tree: true };

const PACE = 88,
  BEND = pose({ v: 1, bx: -9, by: 21, lean: 1.22, nod: -0.5, lfx: -8, rfx: 7, LH: [13, 5], RH: [20, 5] });
const PROUD = pose({ by: 41, lean: -0.05, nod: -0.05, lhx: -11, lhy: -24.5, rhx: 11, rhy: -24.5 }),
  HAT = pose({ ...PROUD, rhx: 8.5, rhy: 8, nod: 0.1, lean: 0.05 });
/* both hands around something held in p.sx, p.sy, counted from his feet */
function around(p, w, h, q) {
  if (q <= 0) return p;
  const n = neckOf(p),
    put = (k, v) => {
      p[k] = mix(p[k], v, q);
    };
  put('lhx', p.sx - w * 0.3 - n[0]);
  put('lhy', p.sy - h * 0.3 - n[1]);
  put('rhx', p.sx + w * 0.3 - n[0]);
  put('rhy', p.sy - h * 0.35 - n[1]);
  return p;
}
/* the way there and back: which way he faces, how far it is, and how long it takes */
function trip(s, x, reach) {
  const sd = x < s.x ? -1 : 1,
    far = Math.max(0, Math.abs(x - s.x) - reach);
  return { sd, far, walk: 1.2 + far / PACE };
}

/* ---- the stone ---- */
const FETCH = 3.4,
  LAY = 3.0,
  LOOK = 3.6;
const stoneTrip = (s) => trip(s, work.stone?.x ?? s.x - 200, 25);
let lengthOf = 30;
export const layStone = {
  id: 'laystone',
  get time() {
    return lengthOf;
  },
  demo: { special: 'cairn', result: 2.4 },
  can: () => false,
  step(t, A, s) {
    const W = work.stone;
    if (!W) {
      done.stone = true;
      return;
    }
    const { sd, far, walk } = stoneTrip(s),
      there = FETCH + walk,
      laid = there + 1.7,
      back = there + LAY + LOOK;
    lengthOf = back + walk + 1.4;
    const { w, h, turn } = W.size,
      X = W.x - sd * 25,
      up = Math.max(3, groundAt(s, X) - W.y),
      g = route(t, [
        [0, 0],
        [FETCH, 0],
        [there, far],
        [back, far],
        [back + walk, 0],
      ]);
    const HELD = pose({ ...SIDE, by: 39.5, bx: -1.5, lean: -0.04, nod: 0.1, sx: 15.5, sy: 41 }),
      low = Math.min(1, up / 40);
    const LAID = pose({
      ...SIDE,
      bx: mix(-8, -3, low),
      by: mix(25, 39, low),
      lean: mix(0.95, 0.3, low),
      nod: mix(-0.35, 0, low),
      lfx: -7,
      rfx: 6,
      sx: 25,
      sy: up,
    });
    const p = walkTime(
      keyframes(t, [
        [0, REST],
        [0.8, SIDE],
        [1.7, { ...BEND, sx: 17, sy: 2 }],
        [2.1, { ...BEND, sx: 17, sy: 2 }],
        [3.2, HELD],
        [there + 0.1, HELD],
        [there + 1.4, { ...LAID, sy: up + 2.5 }],
        [laid, LAID],
        [laid + 0.5, LAID],
        [there + LAY, pose({ ...SIDE, v: 0.7 })],
        [there + LAY + 0.9, PROUD],
        [there + LAY + 1.7, HAT],
        [there + LAY + 2.5, HAT],
        [back - 0.2, pose({ ...SIDE, v: 0.5 })],
        [back + walk, SIDE],
        [back + walk + 0.8, REST],
      ]),
      g,
      { arms: t > 1.6 && t < there + 1 ? 0 : 1 },
    );
    around(p, w, h, smooth(1.2, 1.8, t) * (1 - smooth(laid + 0.3, laid + 1, t)));
    done.stone = t >= laid;
    const big = mix(
      Math.max(1, 13 / w),
      1,
      smooth(there + 0.2, laid - 0.2, t),
    ); /* a pebble could not be seen in his hands */
    place(A, s, t, lengthOf, { sd, x: g.x, p });
    if (t > 1.9 && t < laid)
      A.before = facing(sd, (v) =>
        V.at(p.sx, p.sy, smooth(there + 0.4, laid, t) * turn * sd, () => stone(v.c, v.K, w * big, h * big, W.n)),
      );
  },
};

/* ---- the tree ---- a sapling with earth around its root, in the light of the day */
function sapling({ c, K }, { height, evergreen, bare }, root) {
  const h = height,
    bark = K.far('#5d4c3e', 0.12),
    leaf = K.far(evergreen ? '#2c4433' : '#3f5a2a', 0.1);
  if (root > 0) {
    c.fillStyle = css(K.far('#4a3526', 0.1), root);
    c.beginPath();
    c.ellipse(0, -1.5, 3.6, 3, 0, 0, 7);
    c.fill();
  }
  c.strokeStyle = css(bark);
  c.lineCap = 'round';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(0.6, h * 0.5, 0, h);
  c.stroke();
  for (let i = 0; i < 9; i++) {
    const f = 0.36 + (0.64 * i) / 8,
      a = i % 2 ? 1 : -1,
      l = h * (0.3 - 0.16 * f),
      x = a * l,
      y = h * f + l * 0.5;
    c.lineWidth = 0.5;
    c.strokeStyle = css(bark);
    c.beginPath();
    c.moveTo(0, h * f);
    c.lineTo(x, y);
    c.stroke();
    if (!bare || evergreen)
      for (const q of [0.5, 0.8, 1.05]) {
        c.fillStyle = css(bl(leaf, K.glow, 0.03 * (i % 3)));
        c.beginPath();
        c.ellipse(x * q, mix(h * f, y, q), 2.1, 1.4, a * 0.6, 0, 7);
        c.fill();
      }
  }
}
const DIG = 3.2,
  SET = 2.2,
  PRESS = 3.2,
  ADMIRE = 4;
const KNEEL = pose({ v: 1, bx: -7, by: 17, lean: 0.52, nod: 0.05, lfx: -13, rfx: 6 }),
  DOWN = (x, y, o = {}) => pose({ ...KNEEL, ...o, LH: [x - 2, y], RH: [x + 3, y] }, KNEEL);
let plantLength = 34;
export const plantTree = {
  id: 'planttree',
  get time() {
    return plantLength;
  },
  demo: { special: '', result: 0.7, time: 'day' },
  can: () => false,
  step(t, A, s) {
    const T = work.tree;
    if (!T) {
      done.tree = true;
      return;
    }
    const { sd, far, walk } = trip(s, T.x, 19),
      there = 1.6 + walk,
      cloth = there + 1.2 + DIG,
      set = cloth + SET,
      pressed = set + PRESS,
      back = pressed + ADMIRE;
    plantLength = back + walk + 1.4;
    const g = route(t, [
        [0, 0],
        [1.6, 0],
        [there, far],
        [back, far],
        [back + walk, 0],
      ]),
      CARRY = pose({ ...SIDE, sx: 10, sy: 40, rhx: 10, rhy: -21, lhx: 5, lhy: -20 });
    const K = [
      [0, REST],
      [1.4, CARRY],
      [there + 0.1, CARRY],
      [there + 1.2, DOWN(15, 4)],
    ];
    for (let i = 0; i < 4; i++) {
      const a = there + 1.2 + (i * DIG) / 4;
      K.push([a + DIG / 9, DOWN(19, 1.5, { lean: 0.62 })], [a + DIG / 5, DOWN(13, 5)]);
    }
    K.push([cloth + 0.1, DOWN(12, 9)], [set - 0.4, DOWN(19, 5, { lean: 0.6 })], [set, DOWN(19, 4, { lean: 0.6 })]);
    for (let i = 0; i < 3; i++) {
      const a = set + (i * PRESS) / 3.6;
      K.push([a + 0.35, DOWN(18, 5.5)], [a + 0.65, DOWN(18, 2.2, { lean: 0.64 })]);
    }
    K.push(
      [pressed, DOWN(15, 8)],
      [pressed + 1.1, pose({ ...SIDE, v: 0.8 })],
      [pressed + 2, PROUD],
      [back - 0.2, pose({ ...PROUD, nod: 0.12 })],
      [back + walk, SIDE],
      [back + walk + 0.8, REST],
    );
    const p = walkTime(keyframes(t, K), g, { arms: t < there + 1 ? 0.25 : 1 }),
      n = neckOf(p);
    done.tree = t >= set;
    place(A, s, t, plantLength, { sd, x: g.x, p });
    if (t < set && t > 0.5) {
      /* carried in the hand, laid down while he digs, and then set */
      const lying = smooth(there + 0.4, there + 1.2, t) * (1 - smooth(cloth, cloth + 0.7, t)),
        standing = smooth(cloth + 0.5, set - 0.4, t),
        hand = [n[0] + p.rhx, n[1] + p.rhy];
      const x = mix(mix(hand[0], 27, lying), 19, standing),
        y = mix(mix(hand[1] - 2, 2, lying), 0, standing),
        turn = mix(mix(-0.35, -1.35, lying), 0, standing);
      A.before = facing(sd, (v) => {
        v.c.save();
        v.c.globalAlpha = smooth(0.5, 1.2, t);
        V.at(x, y, turn, () => sapling(v, T, 1 - standing));
        v.c.restore();
      });
    }
  },
};
export const ANTICS = [layStone, plantTree];
