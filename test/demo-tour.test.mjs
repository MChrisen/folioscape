// Run: node --test test/demo-tour.test.mjs. What the demo plays: an ordinary day and the whole scale, and what a visitor meets first
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page } from './fake-page.mjs';
import { typicalDay, hourAfter, partOf, scaleAfter, DAY_LENGTH, SCALE, SCALE_LENGTH, STOP } from '../js/demo-tour.js';
page({});
/* the demo has no server */ delete document.documentElement.dataset.server;
const D = await import('../js/data.js'),
  settings = await import('../js/settings.js');

test('the ordinary day stays ordinary, and runs from night to evening without a jump', () => {
  let was = typicalDay(3);
  for (let h = 3; h <= 26; h += 0.05) {
    const x = typicalDay(h);
    assert.ok(Math.abs(x) <= 1.5, 'calm at ' + h);
    assert.ok(Math.abs(x - was) < 0.1, 'smooth at ' + h);
    was = x;
  }
  const parts = [];
  let before = 0;
  for (let s = 0; s <= DAY_LENGTH; s += 0.1) {
    const h = hourAfter(s);
    assert.ok(h > before, 'the clock only goes forwards');
    before = h;
    if (parts.at(-1) !== partOf(h)) parts.push(partOf(h));
  }
  assert.deepEqual(parts, ['night', 'morning', 'day', 'evening']);
});
test('the scale goes from -8 to +8 and stands still at every stop', () => {
  assert.equal(SCALE[0], -8);
  assert.equal(SCALE.at(-1), 8);
  const stops = new Map();
  let was = -8;
  for (let s = 0; s <= SCALE_LENGTH; s += 0.05) {
    const { result, stop } = scaleAfter(s);
    assert.ok(result >= was - 1e-9);
    was = result;
    if (stop !== null) stops.set(SCALE[stop], (stops.get(SCALE[stop]) || 0) + 0.05);
  }
  assert.deepEqual([...stops.keys()], SCALE);
  for (const [r, s] of stops) assert.ok(s > STOP - 0.2, 'time to read ' + r);
});
test('the stocks of a played day add up to the portfolio', () => {
  D.setWholeDay(typicalDay);
  for (const h of [4, 10, 15.5, 18, 22, 24]) {
    const sum = D.HOLD.reduce((s, _, i) => s + D.pctAt(i, h) * D.SHARE[i], 0);
    assert.ok(Math.abs(sum - typicalDay(h)) < 0.02, String(h));
  }
});
test('a visitor meets few choices, and the rest is one button away', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'),
    [first, more] = html.split('<div id="extra" hidden>');
  assert.ok(more, 'the rest is hidden at first');
  assert.ok((first.match(/<button/g) || []).length <= 7);
  for (const [, id] of more.matchAll(/aria-controls="(\w+)"/g)) assert.ok(more.includes(`id="${id}"`), id);
});
test('the demo is in English and in dollars, also for a visitor from Denmark', () => {
  const { language, base, timeZone, hour12 } = settings.get();
  assert.deepEqual([language, base, timeZone, hour12], ['en', 'USD', 'America/New_York', true]);
});
