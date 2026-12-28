import test from 'node:test';
import assert from 'node:assert/strict';
import { weekendGrey, greyer, muted } from '../js/weekend-loss.js';
const at = (percent) => weekendGrey({ total: 100 + percent, cost: 100 }),
  half = (a, b, f) => a + (b - a) * f;

test('a portfolio in profit, or barely below its purchase price, keeps the clear weekend sky', () => {
  for (const percent of [73, 5, 0, -1, -1.9]) assert.equal(at(percent), 0);
  assert.equal(weekendGrey({ total: 0, cost: 0 }), 0);
});

test('the sky turns greyer the larger the loss is, and stops at 15 %', () => {
  const steps = [-2, -4, -7, -10, -15].map(at);
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i] > steps[i - 1]);
  assert.equal(at(-15), at(-60));
  assert.ok(at(-15) < 1);
});

test('clear colours are the very same object without a loss, and only shared keys are pulled', () => {
  const clear = { g: 1, sky: 2, near: 3 };
  assert.equal(greyer(clear, { g: 0 }, 0, half), clear);
  assert.deepEqual(greyer(clear, { g: 0, sky: 2 }, 0.5, half), { g: 0.5, sky: 2, near: 3 });
});

test('the layers keep their brightness when their colour fades', () => {
  const mix = (a, b, f) => a.map((x, i) => half(x, b[i], f)),
    light = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b,
    theme = { near: [0.1, 0.3, 0.5] };
  assert.equal(
    muted(theme, 0, mix, (x) => x),
    theme,
  );
  const { near } = muted(theme, 0.85, mix, (x) => x);
  assert.ok(Math.abs(light(near) - light(theme.near)) < 1e-9);
  assert.ok(near[2] - near[0] < 0.4);
});
