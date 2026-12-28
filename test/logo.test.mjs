// Tests of the logos. All companies, ISINs and drawings are made up, and nothing is fetched from the net. Run: node --test test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { clean, findLogo, findCompany, candidates, Logos, company } from '../tools/logo.mjs';
import { goal } from '../js/logo.js';
/* five "letters": four posts and a ring, all 10 high */
const I = (x) => `<rect x="${x}" y="5" width="4" height="10"/>`,
  WORD = [0, 10, 20, 30].map(I).join('') + '<path fill-rule="evenodd" d="M40 5h10v10H40zM43 8v4h4V8z"/>',
  S = (body, a = 'viewBox="0 0 60 20"') => `<svg xmlns="http://www.w3.org/2000/svg" ${a}>${body}</svg>`;
const near = (a, b, d = 1) => assert.ok(Math.abs(a - b) <= d, `${a} is not close to ${b}`);

test('a wordmark is cropped and set on the line: letters from 0 to 100', () => {
  const r = clean(S(WORD));
  assert.ok(r.svg, r.refused);
  near(r.ratio, 5, 0.05);
  const m = goal(r.svg);
  near(m.b, 5, 0.05);
  near(m.over, 0, 0.02);
  near(m.under, 0, 0.02);
  assert.match(m.url, /^data:image\/svg\+xml,/);
});
test('what sticks out above and below does not move the baseline', () => {
  const m = goal(
    clean(S(WORD + '<rect x="52" y="-5" width="2" height="20"/><rect x="56" y="5" width="2" height="14"/>')).svg,
  );
  near(m.over, 1, 0.06);
  near(m.under, 0.4, 0.06);
});
test('all kinds of shapes and transforms end in the same place', () => {
  const a = clean(S(WORD)),
    b = clean(S(`<g transform="translate(5 3) scale(2)">${WORD}</g>`, 'viewBox="0 0 200 90"'));
  near(a.ratio, b.ratio, 0.05);
  const c = clean(
    S(
      '<circle cx="5" cy="5" r="5"/><ellipse cx="17" cy="5" rx="5" ry="5"/><polygon points="24,10 29,0 34,10"/><path d="M36 10V0h4a5 5 0 010 10z"/><path d="M50 0q5 0 5 5t-5 5z"/><path fill="none" stroke="#123" stroke-width="2" d="M58 0V10"/>',
    ),
  );
  assert.ok(c.svg, c.refused);
  near(c.ratio, 5.9, 0.15);
  assert.match(c.svg, /stroke-width/);
});
test('nothing from the foreign file is passed on', () => {
  const r = clean(
    '<?xml version="1.0"?><!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/svg11.dtd">' +
      S(
        `<title>secret</title><style>.a{fill:#123}</style><metadata>x</metadata><g class="a" onclick="alert(1)" data-x="javascript:1">${WORD}</g>`,
        'viewBox="0 0 60 20" onload="alert(2)"',
      ),
  );
  assert.ok(r.svg, r.refused);
  assert.doesNotMatch(r.svg, /on\w+=|script|secret|DOCTYPE|data-|class|style|href/i);
  assert.match(
    r.svg,
    /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[-\d. ]+" width="[\d.]+" height="[\d.]+">(<path fill="#fff"( fill-rule="evenodd")? d="[MLCZ\d. -]+"\/>)+<\/svg>$/,
  );
});
test('dangerous or unintelligible content is refused altogether', () => {
  for (const [n, k] of Object.entries({
    script: '<script>alert(1)</script>',
    foreign: '<foreignObject><p>x</p></foreignObject>',
    picture: '<image href="http://x.test/a.png"/>',
    animation: '<animate attributeName="d"/>',
    outside: '<use href="http://x.test/a.svg#b"/>',
    course: '<rect width="9" height="9" style="fill:url(http://x.test/#a)"/>',
    text: '<text>Fjeldtop</text>',
    filter: '<g filter="url(#f)"><rect width="9" height="9"/></g>',
  }))
    assert.ok(clean(S(WORD + k)).refused, n);
  assert.match(clean('<!DOCTYPE svg [<!ENTITY a "aaaa">]>' + S(WORD)).refused, /entities/);
  assert.match(clean(S(WORD + '<!--' + 'x'.repeat(4e5) + '-->')).refused, /large/);
  for (const x of ['', 'hello', '<html></html>', S(''), S('<path d="M0 0L1e999 5Z"/>'), S('<g>'.repeat(200))])
    assert.ok(clean(x).refused);
});
test('a file that refers to itself does not hang', () =>
  assert.ok(clean(S('<g id="a"><use href="#a"/><use href="#a"/></g>')).refused));
test('malicious files are refused quickly', () => {
  const n = 28e4,
    x = (s, l = n) => s.repeat(Math.floor(l / s.length)),
    whole =
      [...Array(30)].map((_, i) => `<g id="a${i}"><use href="#a${i + 1}"/><use href="#a${i + 1}"/></g>`).join('') +
      '<g id="a30"/>';
  for (const s of [
    x('<a "'),
    x('<!--'),
    x('<?'),
    x('<!DOCTYPE '),
    x('<![CDATA['),
    '<svg ' + x('a'),
    S('<style>' + x('a') + '</style>'),
    S('<style>' + x('/*') + '</style>'),
    S(`<g transform="${x('a(')}"/>`),
    S(`<path d="${x('M0 0')}"/>`),
    S(whole),
    S(`<path id="p" d="M0 0${x('L9 9L0 5', 2e4)}"/>` + x('<use href="#p"/>', 2e4)),
  ]) {
    const t = performance.now();
    assert.ok(clean(s).refused);
    assert.ok(performance.now() - t < 1500, s.slice(0, 30) + ' took ' + Math.round(performance.now() - t) + ' ms');
  }
});
test('symbols are not wordmarks', () => {
  assert.match(clean(S('<rect width="10" height="12"/>')).refused, /symbol/);
  assert.match(clean(S('<path d="M0 10C20 16 40 8 60 0C40 6 20 10 8 6Z"/>')).refused, /no letters/);
});
test('one colour: the box behind the name is removed, and white on top of colour becomes holes', () => {
  const box = clean(S(`<rect width="60" height="20" fill="#c00"/><g fill="#fff">${WORD}</g>`));
  assert.ok(box.svg, box.refused);
  near(box.ratio, 5, 0.05);
  assert.doesNotMatch(box.svg, /mask/);
  const hole = clean(
    S(
      `<g fill="#036">${WORD}<rect x="54" y="5" width="6" height="10"/></g><rect x="56" y="7" width="2" height="6" fill="white"/>`,
    ),
  );
  assert.match(hole.svg, /<mask/);
  assert.equal(hole.holes, 2);
  assert.match(
    clean(S('<rect width="40" height="20" rx="2"/>' + I(44) + I(50) + I(56) + '<circle cx="62" cy="10" r="1"/>'))
      .refused,
    /block/,
  );
  assert.match(
    clean(S(WORD + '<circle cx="62" cy="10" r="10" fill="#e00"/><circle cx="72" cy="10" r="10" fill="#fa0"/>')).refused,
    /the colours/,
  );
  assert.ok(clean(S(`<g fill="#fff">${WORD}</g>`)).svg, 'a white logo is a logo too');
});
test('clip paths: one that does not cut makes no difference, one that does is refused', () => {
  const k = (b) => S(`<clipPath id="k"><path d="M0 0h${b}v20H0z"/></clipPath><g clip-path="url(#k)">${WORD}</g>`);
  assert.ok(clean(k(60)).svg);
  assert.match(clean(k(25)).refused, /clip path/);
});

/* ---- lookups against a made-up Wikidata ---- */
const logo = (n, q = {}, rank = 'normal') => ({ rank, mainsnak: { datavalue: { value: n } }, qualifiers: q }),
  season = (a) => [{ datavalue: { value: { time: `+${a}-00-00T00:00:00Z` } } }];
const thing = (id, name, P154 = [], exchanges = true) => ({
  id,
  labels: { en: { value: name } },
  aliases: {},
  claims: { ...(exchanges ? { P414: [{}] } : {}), P154 },
});
function wiki({ isin = {}, symbol = {}, name = {}, thing: T = {}, files = {} }, call = []) {
  return async (u) => {
    call.push(u);
    const x = new URL(u),
      p = x.searchParams;
    if (x.host === 'upload.wikimedia.org') return files[decodeURIComponent(x.pathname.slice(1))].svg;
    const q = p.get('srsearch');
    if (q) {
      const m = /P946=(\w+)/.exec(q),
        t = /P249=([^\]]+)/.exec(q);
      return JSON.stringify({
        query: { search: (m ? isin[m[1]] : symbol[t[1]] || [] || [])?.map((title) => ({ title })) || [] },
      });
    }
    if (p.get('action') === 'wbsearchentities')
      return JSON.stringify({ search: (name[p.get('search')] || []).map((id) => ({ id })) });
    if (p.get('action') === 'wbgetentities')
      return JSON.stringify({
        entities: Object.fromEntries(
          p
            .get('ids')
            .split('|')
            .map((i) => [i, T[i]]),
        ),
      });
    return JSON.stringify({
      query: {
        pages: p
          .get('titles')
          .split('|')
          .map((t) => {
            const f = files[t.slice(5)];
            return {
              title: t,
              imageinfo: f && [
                {
                  size: f.svg.length,
                  mime: 'image/svg+xml',
                  url: (f.host || 'https://upload.wikimedia.org') + '/' + encodeURIComponent(t.slice(5)),
                  extmetadata: { LicenseShortName: { value: 'Public domain' } },
                },
              ],
            };
          }),
      },
    });
  };
}
const FJ = { ticker: 'FJLD', name: 'Fjeldtop', isin: 'US0000000001' };
test('the ISIN settles who it is, and two answers are not an answer', async () => {
  const T = { Q1: thing('Q1', 'Fjeldtop Inc.'), Q2: thing('Q2', 'Fjeldtop') };
  assert.equal((await findCompany(FJ, wiki({ isin: { US0000000001: ['Q1'] }, thing: T }))).e.id, 'Q1');
  assert.match((await findCompany(FJ, wiki({ isin: { US0000000001: ['Q1', 'Q2'] }, thing: T }))).refused, /several/);
});
test('same symbol, another company: then rather nothing', async () => {
  const T = { Q3: thing('Q3', 'Bangbang Airways'), Q1: thing('Q1', 'Fjeldtop') };
  assert.ok((await findCompany({ ...FJ, isin: '' }, wiki({ symbol: { FJLD: ['Q3'] }, thing: T }))).refused);
  assert.equal(
    (await findCompany({ ...FJ, isin: '' }, wiki({ symbol: { FJLD: ['Q1'] }, thing: T }))).via,
    'symbol and name',
  );
});
test('the name alone: only the one listed company with exactly that name', async () => {
  const T = {
      Q1: thing('Q1', 'Fjeldtop'),
      Q4: thing('Q4', 'Fjeldtop', [], false),
      Q5: thing('Q5', 'Fjeldtop Brewery'),
      Q6: thing('Q6', 'Fjeldtop'),
    },
    a = { ...FJ, isin: '' };
  assert.equal((await findCompany(a, wiki({ name: { Fjeldtop: ['Q4', 'Q1', 'Q5'] }, thing: T }))).e.id, 'Q1');
  assert.match((await findCompany(a, wiki({ name: { Fjeldtop: ['Q1', 'Q6'] }, thing: T }))).refused, /several/);
  assert.ok((await findCompany(a, wiki({ name: { Fjeldtop: ['Q5'] }, thing: T }))).refused);
});
test('old logos are passed over; the preferred one first, then the newest', () =>
  assert.deepEqual(
    candidates([
      logo('Gl.svg', { P582: season(2010) }),
      logo('A.svg', { P580: season(2001) }),
      logo('B.svg', { P580: season(2020) }),
      logo('X (1990-2004).svg'),
      logo('P.svg', {}, 'preferred'),
      logo('Q.png'),
      logo('D.svg', {}, 'deprecated'),
    ]),
    ['P.svg', 'B.svg', 'A.svg'],
  ));
test('when the first logo is a symbol the next is tried, and only files from Commons are fetched', async () => {
  const T = { Q1: thing('Q1', 'Fjeldtop', [logo('Symbol.svg', {}, 'preferred'), logo('Ord.svg')]) },
    w = { isin: { US0000000001: ['Q1'] }, thing: T },
    sym = S('<rect width="9" height="9"/>');
  const r = await findLogo(FJ, wiki({ ...w, files: { 'Symbol.svg': { svg: sym }, 'Ord.svg': { svg: S(WORD) } } }));
  assert.equal(r.file, 'Ord.svg');
  assert.match(r.side, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:Ord\.svg$/);
  const call = [],
    x = await findLogo(
      FJ,
      wiki(
        { ...w, files: { 'Symbol.svg': { svg: sym }, 'Ord.svg': { svg: S(WORD), host: 'https://evil.test' } } },
        call,
      ),
    );
  assert.ok(!x.svg);
  assert.ok(!call.some((u) => u.includes('evil.test')));
});
test('the answer is stored, also when there is nothing, but a network error is not remembered as nothing', async () => {
  const d = await mkdtemp(path.join(os.tmpdir(), 'folioscape-logo-'));
  try {
    let n = 0,
      answer = { svg: '<svg/>' };
    const L = () =>
      new Logos(path.join(d, 'l'), async () => {
        n++;
        if (answer instanceof Error) throw answer;
        return answer;
      });
    const l = L();
    assert.deepEqual(await Promise.all([l.load(FJ), l.load(FJ)]), ['<svg/>', '<svg/>']);
    assert.equal(n, 1);
    assert.equal(await L().load(FJ), '<svg/>');
    assert.equal(n, 1);
    answer = { refused: 'x' };
    const B = { ...FJ, ticker: 'BIRK' };
    assert.equal(await l.load(B), null);
    assert.equal(await L().load(B), null);
    assert.equal(n, 2);
    answer = new Error('gone');
    const C = { ...FJ, ticker: 'CCC' },
      m = L();
    assert.equal(await m.load(C), undefined);
    assert.equal(await m.load(C), undefined);
    assert.equal(n, 3, 'it waits before trying again');
    await assert.rejects(readFile(path.join(d, 'l', 'CCC.json')));
  } finally {
    await rm(d, { recursive: true });
  }
});
test('only symbols in the stored portfolio, and never currencies', () => {
  const t = {
    symbols: ['FJLD', 'TSLA', 'USDDKK=X'],
    files: [
      {
        lines: [
          { isin: 'US0000000009', sym: 'FJLD:xnas', name: 'Old Inc.', date: '2020-01-01' },
          { isin: 'US0000000001', sym: 'FJLD:xnas', name: 'Fjeldtop Corp.', date: '2024-01-01' },
        ],
      },
    ],
  };
  assert.deepEqual(company(t, 'FJLD'), FJ);
  assert.equal(company(t, 'TSLA').isin, 'US88160R1014');
  for (const s of ['USDDKK=X', 'NVDA', '', '../x']) assert.equal(company(t, s), null);
  assert.equal(company(null, 'TSLA'), null);
});
