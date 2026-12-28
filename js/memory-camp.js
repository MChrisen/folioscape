// Room for the night camp: the grove gives way to it, and he camps before the cairn and not in it. Only sums, no drawing. All numbers are pixels.
import { clamp, smooth } from './math.js';

/* what the camp takes up on either side of the man: the fire with a little air on the left, the rucksack under his head on the right */
export const FIRE = 58,
  LEFT = FIRE + 16,
  RIGHT = 46;
/* the crown of a tree reaches this far out, as a part of its height */
const CROWN = 0.42;

/** Where he camps when it is x on the clock. stones: [{from, to}], the ground that is taken, from left to right */
export function campAt(x, stones) {
  const inTheWay = stones.filter((s) => x - LEFT < s.to && x + RIGHT > s.from);
  if (!inTheWay.length) return x;
  return Math.max(LEFT, Math.min(x, stones[0].from - RIGHT));
}

/** Where a tree stands while there is a camp at `camp`: {x, sight}. The trees on either side move closer together, and none is left in the clearing.
    end: how far right the grove may reach. A tree in the middle of the camp changes sides as the night goes on, and is out of sight while it does */
export function besideCamp(x, height, camp, end) {
  const crown = height * CROWN,
    centre = camp - (LEFT - RIGHT) / 2;
  if (x < centre) {
    const edge = camp - LEFT - crown;
    return { x: (x * edge) / centre, sight: smooth(1, 7, centre - x) * smooth(-crown, 4 - crown, edge) };
  }
  const edge = camp + RIGHT + crown,
    squeeze = clamp((end - edge) / Math.max(1, end - centre));
  return { x: end - (end - x) * squeeze, sight: smooth(1, 7, x - centre) * smooth(0, 6, end - edge) };
}

/** How the camp lies on the land: the sleeping bag along the slope, the tent level on the lower side, the fire at its own height.
    y: the screen's y where he stands · landY(x): the screen's y of the land x pixels from him. The answers are pixels upwards from y, and turn is an angle */
export function campGround(y, landY) {
  const at = (x) => y - landY(x),
    left = at(-32),
    right = at(34);
  return {
    turn: clamp(Math.atan2(right - left, 66), -0.24, 0.24),
    bag: clamp((left + right) / 2, -16, 16),
    tent: clamp(Math.min(at(-40), at(40)) + 3, -20, 0),
    fire: clamp(Math.min(at(-FIRE - 7), at(7 - FIRE)), -40, 60),
  };
}
