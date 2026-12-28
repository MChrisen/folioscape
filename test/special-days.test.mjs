// Run: node --test test/special-days.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { rule } from '../js/special-days.js';
import { reportsOn } from '../js/reports.js';
const run = (l, low) => {
  let now = '';
  return l.map((d) => (now = rule({ d, low: low ?? d, calm: 9, now }, (x) => x)[0]));
};
test('the tornado does not flicker around -7 %', () =>
  assert.deepEqual(run([-6.9, -7.02, -6.98, -7.01, -6.6, -6.4, -6.9]), [
    '',
    'waterspout',
    'waterspout',
    'waterspout',
    'waterspout',
    '',
    '',
  ]));
test('the tornado follows the number on the board', () =>
  assert.deepEqual(
    [-6.994, -6.995001, -7].map((d) => run([d])[0]),
    ['', 'waterspout', 'waterspout'],
  ));
test('the rainbow comes at +0.1 and goes at 0', () =>
  assert.deepEqual(run([0.09, 0.11, 0.08, 0.02, -0.01, 0.05, 0.12], -1.2), [
    '',
    'rainbow',
    'rainbow',
    'rainbow',
    '',
    '',
    'rainbow',
  ]));
const W = '2027-01-20',
  Y = (date, o = {}) => ({ date, estimate: false, before: false, ...o });
test('a date the user has set wins until it is over', () => {
  assert.ok(reportsOn(W, { own: W, yahoo: Y('2027-01-27') }));
  assert.ok(!reportsOn(W, { own: '2027-01-27', yahoo: Y(W) }));
  assert.ok(!reportsOn(W, { own: '2027-01-19', yahoo: Y(W) }));
  assert.ok(reportsOn(W, { own: '2026-10-21', yahoo: Y(W) }));
  assert.ok(reportsOn('2027-01-19', { own: '2027-01-19', after: true }));
});
test('Yahoo counts when the date is confirmed, and a report before the opening has no day after', () => {
  assert.ok(reportsOn(W, { yahoo: Y(W) }));
  assert.ok(!reportsOn(W, { yahoo: Y(W, { estimate: true }) }));
  assert.ok(!reportsOn(W, { yahoo: Y(W, { before: true }), after: true }));
  assert.ok(!reportsOn(W, {}));
});
test('an own date on a Saturday is shown on Monday, once', () => {
  assert.ok(reportsOn('2027-01-25', { own: '2027-01-23' }));
  assert.ok(!reportsOn('2027-01-25', { own: '2027-01-23', after: true }));
  assert.ok(!reportsOn('2027-01-22', { own: '2027-01-23' }));
});
