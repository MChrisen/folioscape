// Run: node --test test/rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { who, line, NEEDS, visit, rows as rowsFor, rowsBefore, LENGTH, lineBefore } from '../js/rules.js';
const K = ['A', 'B', 'C', 'D'],
  a = (t, pct = 0, good = false) => ({ t, pct, good }),
  T = { name: (t) => 'Firma ' + t, pct: (t) => '+7,4 %' },
  L = (o, x = {}) => line(o, { ...T, ...x });
test('the limit is 5 % for all shares', () => {
  assert.equal(NEEDS.up, 5);
  assert.ok(visit([0, 5, 5], 2));
  assert.ok(!visit([0, 4.99, 4.99, 4.99], 3));
});
test('a guest must be over the limit for two points in a row, and does not hop in and out', () => {
  const v = [0, 1, 5.2, 4.9, 5.1, 5.2, 4.8, 5.3, 4.6, 3.2, 5, 4.6, 4.4, 2];
  const s = v.map((_, k) => visit(v, k));
  assert.deepEqual(s, [false, false, false, false, false, true, true, true, true, true, true, true, false, false]);
});
test('a single odd point gives no visit, and a guest stays at least half an hour', () => {
  assert.ok(!visit([0, 0, 40, 0, 0], 4));
  const v = [0, 6, 6, 0, 0, 0, 0, 0, 0];
  assert.ok(visit(v, 7));
  assert.ok(!visit(v, 8));
});
test('two good days: both visit', () => {
  const h = who({ stocks: [a('A', 6, true), a('B', 12, true), a('C', 1)] });
  assert.deepEqual([h.theme, h.visitors, h.shown], [null, ['B', 'A'], ['B', 'A']]);
});
test('three good days: two at a time, and everyone gets a turn', () => {
  const o = { stocks: [a('A', 6, true), a('B', 12, true), a('C', 9, true)] },
    set = new Set();
  for (let turn = 0; turn < 3; turn++) {
    const f = who({ ...o, turn }).shown;
    assert.equal(f.length, 2);
    assert.equal(new Set(f).size, 2);
    f.forEach((t) => set.add(t));
  }
  assert.equal(set.size, 3);
});
test('two reports take turns with the landscape, and the other one visits', () => {
  const o = { stocks: [a('A'), a('B')], earnings: ['A', 'B'] };
  assert.deepEqual([who(o).theme, who(o).shown], ['A', ['B']]);
  assert.deepEqual([who({ ...o, part: 1 }).theme, who({ ...o, part: 1 }).shown], ['B', ['A']]);
});
test('a report from one and a good day for another', () => {
  const h = who({ stocks: [a('A'), a('B', 9, true)], earnings: ['A'] });
  assert.deepEqual([h.theme, h.shown], ['A', ['B']]);
});
test('the day after its report the share visits, also when it is down', () => {
  const h = who({ stocks: [a('A', -14)], after: ['A'] });
  assert.deepEqual([h.theme, h.shown], [null, ['A']]);
  assert.equal(L(h, { pct: () => '−14,5 %' }), 'Firma A −14,5 % · Efter regnskab');
});
test('a share that is not in the portfolio gives nothing', () => {
  const h = who({ stocks: [a('A')], earnings: ['B'], after: ['C'] });
  assert.deepEqual([h.theme, h.visitors], [null, []]);
});
test('teksten under uret', () => {
  assert.equal(L({}), '');
  assert.equal(L({ earnings: ['A'] }), 'Firma A: regnskab i dag');
  assert.equal(L({ earnings: ['A', 'B'] }), 'Firma A og Firma B: regnskab i dag');
  assert.equal(L({ good: ['A', 'B'] }), 'Firma A +7,4 % · Firma B +7,4 %');
  assert.equal(L({ good: ['A'] }, { yesterday: true }), 'Firma A i går +7,4 %');
  assert.equal(L({ earnings: ['A'], good: ['B'] }), 'Firma A: regnskab i dag · Firma B +7,4 %');
  assert.equal(L({ after: ['A'] }), 'Firma A +7,4 % · Efter regnskab');
  assert.equal(L({ after: ['A'] }, { name: () => 'Visa' }), 'Visa efter regnskab +7,4 %');
  assert.equal(L({ good: K }), '4 aktier mindst 5 % oppe');
});
test('the rows: companies first, then at most two facts', () => {
  const R = (o) => rowsFor(o, T);
  assert.deepEqual(R({ earnings: ['A'], good: ['B', 'C', 'D'] }), {
    firms: 'Firma A',
    rows: ['Regnskab i dag', '3 andre mindst 5 % oppe'],
  });
  assert.deepEqual(R({ earnings: ['A'], after: ['B'], good: ['C', 'D'] }), {
    firms: 'Firma A',
    rows: ['Regnskab i dag', 'Firma B efter regnskab'],
  });
  assert.deepEqual(R({ after: ['B'], good: ['A', 'C', 'D'] }), {
    firms: '',
    rows: ['Firma B efter regnskab', '3 andre mindst 5 % oppe'],
  });
  assert.deepEqual(rowsFor({ good: ['A', 'B'] }, { ...T, special: 'Vendt fra −3,4 %' }).rows, [
    'Vendt fra −3,4 %',
    'Firma A og Firma B stiger',
  ]);
});

/* any stock, any number of them */
const LONG = [
  'Berkshire Hathaway B',
  'Taiwan Semiconductor Manufacturing',
  'Microsoft',
  'Meta',
  'O',
  'Internationale Transportmaskinerforsikring',
  'Novo Nordisk',
  'Johnson & Johnson',
  'Occidental Petroleum',
  'Mærsk B',
];
const many = (n) => Array.from({ length: n }, (_, i) => a('S' + i, ((i * 7.3) % 19) - 6, ((i * 7.3) % 19) - 6 >= 5)),
  name = (t) => LONG[+t.slice(1) % LONG.length];
test('no row grows past its limit, for 1 to 25 stocks in any mix', () => {
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 1; n <= 25; n++)
    for (let k = 0; k < 160; k++) {
      const A = many(n),
        pick = (p) => A.filter(() => r() < p).map((x) => x.t),
        earnings = pick(r()),
        after = pick(r() * 0.6);
      for (const x of A) x.good = r() < 0.4;
      const h = who({ stocks: A, earnings, after, part: k % 4, turn: k });
      for (const special of ['', 'Højeste værdi nogensinde', 'Vendt fra −3,4 %'])
        for (const yesterday of [false, true]) {
          const { firms, rows } = rowsFor(h, { name: name, pct: () => '−123,4 %', special, yesterday });
          for (const s of [firms, ...rows]) assert.ok(s.length <= LENGTH, s.length + ': ' + s);
          assert.ok(rows.length <= 2);
          if (h.theme || h.visitors.length) assert.ok(rows.length > 0);
          if (!h.theme) assert.equal(firms, '');
        }
    }
});
test('nine earnings on one day: the first names and how many others', () => {
  const names = ['Microsoft', 'Meta', 'Apple', 'Amazon', 'Visa', 'Intel', 'AMD', 'Uber', 'Coca-Cola'],
    s = line({ earnings: names }, { name: (t) => t, pct: () => '' });
  assert.equal(s, 'Microsoft, Meta og 7 andre: regnskab i dag');
});
test('one long name is shortened, not cut off by the screen', () => {
  const f = (n) => rowsFor({ earnings: ['x'] }, { name: () => n, pct: () => '' }).firms;
  assert.equal(f(LONG[5]), 'Internationale');
  assert.equal(f(LONG[1]), 'Taiwan Semiconductor');
  assert.equal(f('X'.repeat(80)).length, LENGTH);
});
test('many good days: names while they fit, then the number', () => {
  const o = { name: (t) => t, pct: () => '+6 %' };
  assert.equal(line({ good: ['Visa', 'Meta', 'Uber'] }, o), 'Visa, Meta og Uber stiger');
  assert.equal(line({ good: ['Visa', 'Meta', 'Uber', 'AMD'] }, o), '4 aktier mindst 5 % oppe');
  assert.equal(line({ good: Array.from({ length: 6 }, (_, i) => 'Novo Nordisk ' + i) }, o), '6 aktier mindst 5 % oppe');
  assert.equal(
    line({ good: Array.from({ length: 12 }, (_, i) => 'Novo Nordisk ' + i) }, { ...o, yesterday: true }),
    '12 aktier mindst 5 % i går',
  );
});
test('any owned stock can have the day, never more than two are seen, and everyone gets a turn', () => {
  for (let n = 1; n <= 25; n++) {
    const A = many(n).map((x) => ({ ...x, good: true })),
      seen = new Set();
    for (let turn = 0; turn < n + 1; turn++) {
      const h = who({ stocks: A, turn });
      assert.ok(h.shown.length <= 2);
      assert.equal(new Set(h.shown).size, h.shown.length);
      h.shown.forEach((t) => seen.add(t));
    }
    assert.equal(seen.size, n);
  }
  for (let part = 0; part < 4; part++) {
    const h = who({
      stocks: many(25),
      earnings: many(25)
        .slice(0, 6)
        .map((x) => x.t),
      part,
    });
    assert.ok(h.theme && h.shown.length === 1 && h.shown[0] !== h.theme);
  }
});
test('biggest movers first, also among the day-after stocks', () => {
  const h = who({ stocks: [a('A', -2), a('B', -14), a('C', 7, true), a('D', 12, true)], after: ['A', 'B'] });
  assert.deepEqual(h.visitors, ['B', 'A', 'D', 'C']);
});
test('two prices passing each other do not change who is on show in the middle of a turn', () => {
  const o = (x, y, z) => [a('A', x, true), a('B', y, true), a('C', z, true)],
    h1 = who({ stocks: o(9, 8, 7), turn: 4 }),
    h2 = who({ stocks: o(7, 8, 9), turn: 4, before: h1 });
  assert.deepEqual(h2.shown, h1.shown);
  assert.equal(new Set([...h1.shown, ...who({ stocks: o(7, 8, 9), turn: 5, before: h2 }).shown]).size, 3);
});

test('a tiny position has the same rights as a big one: its visit, its day after and its earnings day', () => {
  const big = many(12).map((x) => ({ ...x, pct: 1, good: false, share: 0.0909 })),
    tiny = (o) => ({ t: 'TINY', share: 0.0001, pct: 0, good: false, ...o });
  assert.deepEqual(who({ stocks: [...big, tiny({ pct: 5.1, good: true })] }).shown, ['TINY']);
  assert.equal(who({ stocks: [...big, tiny({ pct: 0.1 })], earnings: ['TINY'] }).theme, 'TINY');
  assert.deepEqual(who({ stocks: [...big, tiny({ pct: -3 })], after: ['TINY'] }).shown, ['TINY']);
  /* and it goes first when it moves the most */ assert.equal(
    who({ stocks: [...big.map((x) => ({ ...x, pct: 6, good: true })), tiny({ pct: 9, good: true })] }).shown[0],
    'TINY',
  );
});
test('neither the value nor the order of the positions decides anything', () => {
  const A = many(9).map((x) => ({ ...x, good: true, pct: x.pct + 20 })),
    R = ['S2', 'S5', 'S7'],
    f = (l) => {
      const h = who({ stocks: l, earnings: R, after: ['S1', 'S3'], part: 1, turn: 2 });
      return [h.theme, h.visitors, h.shown];
    };
  assert.deepEqual(f(A), f(A.slice().reverse()));
  assert.deepEqual(
    who({ stocks: A, earnings: R }).earnings,
    who({ stocks: A, earnings: R.slice().reverse() }).earnings,
  );
});
test('everyone with earnings gets the landscape during the day, however many they are and however the prices move', () => {
  for (let n = 1; n <= 14; n++) {
    let before = null;
    const had = new Set();
    for (let k = 0; k <= 276; k++) {
      const A = many(n).map((x, i) => ({ ...x, pct: Math.sin(k * 0.13 + i * 2.1) * 8 })),
        h = 3 + k / 12,
        part = h < 10 ? 0 : h < 15.5 ? 1 : h < 22 ? 2 : 3;
      before = who({ stocks: A, earnings: A.map((x) => x.t), part, partOfDay: k / 276, before });
      had.add(before.theme);
    }
    assert.equal(had.size, n);
  }
});

test('the rows the day before are as short, however many report tomorrow', () => {
  for (let n = 1; n <= 25; n++)
    for (const next of [true, false]) {
      const { firms, rows } = rowsBefore(
        many(n).map((x) => name(x.t)),
        next,
      );
      for (const s of [firms, ...rows]) assert.ok(s.length <= LENGTH, s);
    }
  assert.equal(lineBefore(['Visa', 'Meta'], true), 'Visa og Meta: regnskab i morgen');
});
