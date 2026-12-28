// Run: node --test test/general.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dense } from './source.mjs';
import { kindOf } from '../js/sector.js';
import { SECTORS as KINDS, sectorName } from '../js/general-text.js';
import { SECTORS, FALLBACK } from '../js/themes/general/sectors.js';
import { lookup, sectors } from '../tools/sector.mjs';
import { DEMO, demoStocks } from '../js/general-demo.js';
/* the pictures need a browser, so only their names are read here */ const PICTURES =
  /export const PICTURES=\{([^}]*)\}/
    .exec(dense(new URL('../js/themes/general/pictures.js', import.meta.url)))[1]
    .split(',');
const raw = (sector, industry = '', type = 'EQUITY') => ({ type, sector, industry });
test('every kind of company has a picture and a name', () => {
  assert.deepEqual(Object.keys(SECTORS).sort(), KINDS.slice().sort());
  for (const k of KINDS) assert.ok(sectorName(k));
  assert.equal(sectorName('x'), null);
  assert.ok(SECTORS[FALLBACK]);
  for (const s of Object.values(SECTORS)) {
    assert.ok(PICTURES.includes(s.picture));
    for (const c of [s.tint[0], s.ground[0], s.lamp]) assert.match(c, /^#[0-9a-f]{6}$/);
  }
});
test('industry first, then sector, and never a guess', () => {
  const k = (...a) => kindOf('X', raw(...a));
  assert.equal(k('Technology', 'Semiconductors'), 'chips');
  assert.equal(k('Technology', 'Software - Infrastructure'), 'software');
  assert.equal(k('Healthcare', 'Drug Manufacturers - General'), 'health');
  assert.equal(k('Financial Services', 'Banks - Diversified'), 'finance');
  assert.equal(k('Energy', 'Oil & Gas Integrated'), 'oil');
  assert.equal(k('Utilities', 'Utilities - Renewable'), 'energy');
  assert.equal(k('Industrials', 'Railroads'), 'industry');
  assert.equal(k('Consumer Defensive', 'Discount Stores'), 'consumer');
  assert.equal(k('Basic Materials', 'Gold'), 'materials');
  assert.equal(k('Real Estate', 'REIT - Office'), 'finance');
  assert.equal(k('Something new', 'Something else'), 'neutral');
  assert.equal(k('', ''), 'neutral');
  assert.equal(kindOf('X', null), 'neutral');
  assert.equal(k('', '', 'ETF'), 'fund');
  assert.equal(kindOf('VWS.CO', raw('Industrials', 'Specialty Industrial Machinery')), 'energy');
  assert.equal(kindOf('COIN', raw('Technology', 'Software - Application')), 'finance');
});
const answer = (q) => ({ ok: true, json: async () => ({ quotes: q }) });
test('only an exact symbol counts', async () => {
  assert.equal(
    await lookup('MET', async () => answer([{ symbol: 'META', quoteType: 'EQUITY', sector: 'Technology' }])),
    null,
  );
  assert.equal(
    (
      await lookup('META', async () =>
        answer([{ symbol: 'META', quoteType: 'EQUITY', sector: 'Communication Services' }]),
      )
    ).sector,
    'Communication Services',
  );
});
test('each share is looked up once and remembered; exchange rates never are; no answer means again in an hour', async () => {
  const d = await fs.mkdtemp(path.join(os.tmpdir(), 'sector-'));
  try {
    let t = 1e12,
      down = false;
    const asked = [],
      get = async (u) => {
        const s = new URL(u).searchParams.get('q');
        asked.push(s);
        if (down) throw new Error('offline');
        return answer([{ symbol: s, quoteType: 'EQUITY', sector: 'Healthcare', industry: '' }]);
      },
      o = { get, now: () => t, pause: 0 };
    let a = await sectors(d, o);
    await a.ask(['NOVO-B.CO', 'USDDKK=X']);
    await a.ask(['NOVO-B.CO']);
    assert.deepEqual(asked, ['NOVO-B.CO']);
    assert.deepEqual(a.of(['NOVO-B.CO', 'USDDKK=X', 'PFE']), { 'NOVO-B.CO': 'health' });
    a = await sectors(d, o);
    await a.ask(['NOVO-B.CO']);
    assert.equal(asked.length, 1); /* still known after a restart */
    down = true;
    await a.ask(['PFE']);
    await a.ask(['PFE']);
    assert.equal(asked.length, 2);
    t += 2 * 36e5;
    down = false;
    await a.ask(['PFE']);
    assert.deepEqual(a.of(['PFE']), { PFE: 'health' });
    t += 181 * 864e5;
    down = true;
    await a.ask(['PFE']);
    assert.deepEqual(a.of(['PFE']), { PFE: 'health' }); /* the old answer stays when a refresh fails */
  } finally {
    await fs.rm(d, { recursive: true });
  }
});
test('the demo knows its own names only', () => {
  assert.equal(DEMO('sector-chips'), 'chips');
  assert.equal(DEMO('visit-sector-oil'), 'oil');
  assert.equal(DEMO('sector-nonsense'), null);
  assert.equal(DEMO('tesla'), null);
  const [x] = demoStocks(['after-sector-oil'], -2, false);
  assert.ok(x.pct < 0 && !x.good);
});
