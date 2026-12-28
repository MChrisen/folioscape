// Who is out on a Tesla day, and when. One robot at a time: either Optimus keeps the man company, or he tends a young tree further along the edge.
// The Cybercab is what moves him: it passes once per lap, picks him up at the man, and sets him down again on the next lap.
// The gardener and his tree stand where the cab drives, so they are only there between two passes.
import { smooth } from './relief-fine.js';
export const SPEED = 128,
  START = -150,
  PASSED = 2090; /* pixels a second, and where the cab enters and has left the picture */
const LAP = 300,
  FIRST = 150; /* seconds between two passes, and until the first */
const VISIT = {
  lap: 170,
  first: 83,
}; /* when Tesla only visits, the cab and Optimus are the whole visit, so they come more often */
/** T: seconds, manX: where the cab stops for him, guest: Tesla is only visiting. Gives the cab's x (null while it is away) and how much of each robot is seen */
export function visits(T, manX, guest = false) {
  const { lap, first } = guest ? VISIT : { lap: LAP, first: FIRST },
    n = Math.floor((T - first) / lap),
    t = T - first - n * lap,
    x = START + t * SPEED;
  const meet = (manX - START) / SPEED,
    on = smooth(meet - 0.35, meet + 0.35, t),
    fetched = n % 2 === 0; /* every other lap he gets in */
  return {
    cab: x < PASSED ? x : null,
    companion: fetched ? 1 - on : on,
    gardener: fetched && !guest ? smooth(24, 30, t) * (1 - smooth(lap - 18, lap - 12, t)) : 0,
    quiet: t > 20 && t < lap - 60,
  };
}
