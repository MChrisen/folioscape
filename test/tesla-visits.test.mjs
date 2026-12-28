import test from 'node:test';
import assert from 'node:assert/strict';
import { visits, START, PASSED } from '../js/themes/tesla-visits.js';
const MAN = [269, 893, 1267, 1833],
  LAPS = 1500; /* where he stands in the four sessions, and five laps of seconds */
const every = (f, guest) => {
  for (const x of MAN) for (let T = 0; T < LAPS; T += 0.25) f(visits(T, x, guest), T, x);
};
test('there is never more than one robot out on a Tesla day', () =>
  every((v, T, x) => assert.ok(Math.min(v.companion, v.gardener) < 0.001, `T ${T}, man at ${x}`)));
test('the cab never drives while the gardener and his tree are there', () =>
  every((v, T, x) => assert.ok(v.cab === null || v.gardener === 0, `T ${T}, man at ${x}`)));
test('the cab is only seen now and then, and stays inside its stretch', () => {
  let n = 0,
    all = 0;
  every((v) => {
    all++;
    if (v.cab === null) return;
    n++;
    assert.ok(v.cab >= START && v.cab < PASSED);
  });
  assert.ok(n / all < 0.07, `seen ${((n / all) * 100).toFixed(1)} % of the time`);
});
test('each robot gets a fair share of the day', () => {
  let a = 0,
    b = 0;
  every((v) => {
    a += v.companion;
    b += v.gardener;
  });
  assert.ok(a > b * 0.8 && b > a * 0.5);
});
test('as a visitor Tesla brings no gardener, and comes by more often', () => {
  let n = 0,
    m = 0;
  every((v) => {
    assert.equal(v.gardener, 0);
    n += v.cab !== null;
  }, true);
  every((v) => {
    m += v.cab !== null;
  });
  assert.ok(n > m);
});
