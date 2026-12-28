import test from 'node:test';
import assert from 'node:assert/strict';
import { besideCamp, campAt, campGround, FIRE, LEFT, RIGHT } from '../js/memory-camp.js';

const SPOTS = [196, 352, 146, 236, 384, 98, 170, 330],
  END = 436;

test('no tree is seen in the camp, wherever it is and however old the grove is', () => {
  for (let camp = 77; camp <= 420; camp += 1)
    for (const height of [24, 60, 118])
      for (const spot of SPOTS) {
        const { x, sight } = besideCamp(spot, height, camp, END),
          crown = height * 0.42;
        if (sight < 0.05) continue;
        assert.ok(x + crown <= camp - LEFT + 4 || x - crown >= camp + RIGHT - 4, `${spot} at ${x}, camp ${camp}`);
        assert.ok(x > -crown && x <= END + 1, `${spot} has left the picture: ${x}`);
      }
});

test('the trees keep their order, and most of them are in sight', () => {
  for (const camp of [160, 220, 268, 330, 400]) {
    const row = [...SPOTS].sort((a, b) => a - b).map((s) => besideCamp(s, 60, camp, END));
    const seen = row.filter((t) => t.sight > 0.5);
    assert.ok(seen.length >= 6, `${seen.length} at ${camp}`);
    seen.reduce((a, b) => (assert.ok(b.x >= a.x), b));
  }
});

test('as the night goes by, nothing jumps while it is in sight', () => {
  for (const spot of SPOTS) {
    let before = besideCamp(spot, 90, 77, END);
    for (let camp = 77.2; camp < 420; camp += 0.2) {
      const now = besideCamp(spot, 90, camp, END);
      assert.ok(Math.abs(now.sight - before.sight) < 0.08);
      if (Math.min(now.sight, before.sight) > 0.02) assert.ok(Math.abs(now.x - before.x) < 1.5, `${spot} at ${camp}`);
      before = now;
    }
  }
});

test('the camp stops before the stones and goes on when it is past them', () => {
  const cairn = [{ from: 450, to: 522 }];
  assert.equal(campAt(300, cairn), 300);
  assert.equal(campAt(480, cairn), 450 - RIGHT);
  assert.equal(campAt(580, cairn), 450 - RIGHT);
  assert.equal(campAt(700, cairn), 700);
  assert.equal(campAt(480, []), 480);
});

test('every part of the camp stands on the land', () => {
  const flat = campGround(600, () => 600);
  assert.deepEqual([flat.turn, flat.bag, flat.tent, flat.fire].map(Math.abs), [0, 0, 0, 0]);
  /* the land rises towards the right: the fire lies lower than he does, and the sleeping bag follows the slope */
  const up = campGround(600, (x) => 600 - x * 0.2);
  assert.ok(up.turn > 0.15 && up.turn < 0.24);
  assert.ok(Math.abs(up.fire + (FIRE + 7) * 0.2) < 0.01);
  assert.ok(up.tent < 0);
  const down = campGround(600, (x) => 600 + x * 0.2);
  assert.ok(down.turn < 0 && down.fire > 9);
});
