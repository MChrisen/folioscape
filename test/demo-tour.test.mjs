// Run: node --test test/demo-tour.test.mjs. What the demo plays, and what a visitor meets first
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { page } from './fake-page.mjs';
import { typicalDay, partOf, CLIPS } from '../js/demo-tour.js';
page({});
/* the demo has no server */ delete document.documentElement.dataset.server;
const D = await import('../js/data.js'),
  settings = await import('../js/settings.js'),
  { SEQUENCES } = await import('../js/sequences.js'),
  { clusters } = await import('../js/cumulus.js');

test('the ordinary day stays ordinary, and has no jumps', () => {
  let was = typicalDay(3);
  for (let h = 3; h <= 26; h += 0.05) {
    const x = typicalDay(h);
    assert.ok(Math.abs(x) <= 1.5, 'calm at ' + h);
    assert.ok(Math.abs(x - was) < 0.1, 'smooth at ' + h);
    was = x;
  }
});
test('the clips go through the day, long enough to be seen, and the man does something in two of them', () => {
  assert.deepEqual(
    CLIPS.map((c) => partOf(c.h)),
    ['night', 'morning', 'day', 'day', 'evening'],
  );
  for (const [i, c] of CLIPS.entries()) {
    assert.ok(c.s >= 4 && (!i || c.h > CLIPS[i - 1].h));
    if (c.antic)
      assert.ok(
        SEQUENCES.some((q) => q.id === c.antic && q.time > c.from + c.s),
        c.antic,
      );
  }
  assert.equal(CLIPS.filter((c) => c.antic).length, 2);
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
  assert.ok((first.match(/<button/g) || []).length <= 9);
  for (const [, id] of more.matchAll(/aria-controls="(\w+)"/g)) assert.ok(more.includes(`id="${id}"`), id);
});
test('the demo is in English and in dollars, also for a visitor from Denmark', () => {
  const { language, base, timeZone, hour12 } = settings.get();
  assert.deepEqual([language, base, timeZone, hour12], ['en', 'USD', 'America/New_York', true]);
});
test('the board itself can be read by the browser', () => {
  /* no other test loads main.js, because it needs a graphics card */
  execFileSync(process.execPath, ['--check', fileURLToPath(new URL('../js/main.js', import.meta.url))], {
    stdio: 'pipe',
  });
});
test('after a cut the clouds of the new hour are there at once, otherwise they rise slowly', () => {
  const at = (t, T, snap) => clusters(1.5, t, 0.88, T, 1, snap).uClouds.map((x) => +x.toFixed(3));
  at('day', 0, true);
  const cut = at('evening', 0.03, true),
    next = at('evening', 0.06, false);
  /* small clouds drift ~0.00002 between T=0.03 and 0.06, which can cross a .xxx5 rounding boundary on some calendar dates */
  assert.ok(next.every((v, i) => Math.abs(v - cut[i]) <= 0.002));
  assert.notDeepEqual(at('day', 0.09, false), at('day', 9, true));
});
