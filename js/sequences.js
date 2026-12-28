// The man's antics. Each antic is a pure function of the time t (seconds since the start), so a still frame can always be recreated.
// can(s): when he may do it · time: duration · step(t,A,s): sets A, see newWishes in sequence.js
// figure.js has his skeleton, gait and key poses. props.js has everything he handles.
import { cairn, swing } from './antics-build.js';
import { hunt, theHat, dance, paperPlane } from './antics-play.js';
import { ladder, balloon, christmasTree } from './antics-outdoors.js';
import { painter, stargazing, fireflies } from './antics-quiet.js';
import { swim, fisher } from './antics-water.js';
export const SEQUENCES = [
  cairn,
  swing,
  hunt,
  swim,
  ladder,
  balloon,
  christmasTree,
  fisher,
  stargazing,
  fireflies,
  painter,
  theHat,
  dance,
  paperPlane,
];
