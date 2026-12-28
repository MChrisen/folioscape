// What was on its way when everything was deleted must not leave anything behind, and a short file from an unknown broker can still be read.
// Run: node --test test/forget.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sectors } from '../tools/sector.mjs';
import { Logos } from '../tools/logo.mjs';
import { readFile } from '../js/portfolio/import.js';
import { bytes } from './helpers.mjs';

const folder = () => fs.mkdtemp(path.join(os.tmpdir(), 'folioscape-'));
const slow = () => {
  let open;
  const gate = new Promise((r) => (open = r));
  return { gate, open };
};

test('an industry being looked up is not kept, and the old ones do not come back', async () => {
  const dir = await folder(),
    { gate, open } = slow(),
    get = async (u) => {
      const s = /q=(\w+)/.exec(u)[1];
      if (s === 'SLOW') await gate;
      return { ok: true, json: async () => ({ quotes: [{ symbol: s, quoteType: 'EQUITY', sector: 'Energy' }] }) };
    },
    q = await sectors(dir, { get, pause: 0 });
  await q.ask(['AAA']);
  const late = q.ask(['SLOW']);
  await q.forget();
  open();
  await late;
  await assert.rejects(fs.readFile(path.join(dir, 'sectors.json')));
  await q.ask(['NEW']);
  assert.deepEqual(Object.keys(JSON.parse(await fs.readFile(path.join(dir, 'sectors.json'), 'utf8'))), ['NEW']);
  await fs.rm(dir, { recursive: true });
});

test('a logo being looked for is not kept', async () => {
  const dir = await folder(),
    { gate, open } = slow(),
    logos = new Logos(path.join(dir, 'logos'), async () => (await gate, { svg: '<svg/>' }));
  const late = logos.load({ ticker: 'AAA', name: 'A', isin: '' });
  await new Promise((r) => setTimeout(r, 20));
  await logos.forget();
  open();
  await late;
  assert.deepEqual(await fs.readdir(path.join(dir, 'logos')), []);
  await fs.rm(dir, { recursive: true });
});

test('headings in unknown words lead to the step where the person points out the columns, also with two trades', async () => {
  for (const n of [2, 4, 9]) {
    const rows = Array.from({ length: n }, (_, i) => `${i + 10}.03.2025;Bought;Fjeldtop;${10 + i};80,5;USD`),
      r = await readFile('x.csv', bytes(['When;What;Stock;Pieces;Each;Cur', ...rows].join('\n')));
    assert.ok(r.guess, `${n} trades`);
    assert.equal(r.guess.columns.date, 0);
  }
});
