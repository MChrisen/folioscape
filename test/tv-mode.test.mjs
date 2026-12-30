// Pure unit tests for ?tv mode, ISO/IEC 18004 QR SVG generator, ?res= scaling, 5% overscan safe-area, and Screen Wake Lock.
// Run: node --test test/tv-mode.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { qrMatrix, qrSvg } from '../js/qr.js';
import { parseResScale, syncWakeLock, toggleFull, setup as setupScreen } from '../js/screen.js';
import { page } from './fake-page.mjs';

/* ---- Independent ISO/IEC 18004 QR decoder & Reed-Solomon verifier for round-trip proof ---- */
const GF_EXP = new Uint8Array(512),
  GF_LOG = new Uint8Array(256);
for (let x = 1, i = 0; i < 255; i++) {
  GF_EXP[i] = GF_EXP[i + 255] = x;
  GF_LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
const gfMul = (a, b) => (a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0);

const SPEC_L = {
  1: { size: 21, data: 19, blocks: 1, ec: 7, align: [] },
  2: { size: 25, data: 34, blocks: 1, ec: 10, align: [6, 18] },
  3: { size: 29, data: 55, blocks: 1, ec: 15, align: [6, 22] },
  4: { size: 33, data: 80, blocks: 1, ec: 20, align: [6, 26] },
  5: { size: 37, data: 108, blocks: 1, ec: 26, align: [6, 30] },
  6: { size: 41, data: 136, blocks: 2, ec: 18, align: [6, 34] },
};

const MASK_FNS = [
  (r, c) => ((r + c) & 1) === 0,
  (r) => (r & 1) === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (((r >> 1) + Math.floor(c / 3)) & 1) === 0,
  (r, c) => ((r * c) & 1) + ((r * c) % 3) === 0,
  (r, c) => ((((r * c) & 1) + ((r * c) % 3)) & 1) === 0,
  (r, c) => ((((r + c) & 1) + ((r * c) % 3)) & 1) === 0,
];

function decodeAndVerifyQr(qr) {
  const { version, size, modules } = qr,
    spec = SPEC_L[version],
    at = (r, c) => modules[r * size + c];
  assert.ok(spec, `unexpected version ${version}`);
  assert.equal(size, spec.size);
  assert.equal(modules.length, size * size);

  /* 1. Verify all three 7x7 finder patterns + 1-module light separators */
  for (const [r0, c0] of [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ]) {
    for (let dr = -1; dr <= 7; dr++) {
      const r = r0 + dr;
      if (r < 0 || r >= size) continue;
      for (let dc = -1; dc <= 7; dc++) {
        const c = c0 + dc;
        if (c < 0 || c >= size) continue;
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const expected =
          inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4))
            ? 1
            : 0;
        assert.equal(at(r, c), expected, `finder mismatch at (${r},${c})`);
      }
    }
  }

  /* 2. Verify horizontal and vertical timing patterns */
  for (let i = 8; i < size - 8; i++) {
    assert.equal(at(6, i), (i & 1) === 0 ? 1 : 0, `h-timing at ${i}`);
    assert.equal(at(i, 6), (i & 1) === 0 ? 1 : 0, `v-timing at ${i}`);
  }

  /* 3. Verify dark module at (4*V + 9, 8) */
  assert.equal(at(4 * version + 9, 8), 1, 'dark module');

  /* 4. Verify alignment pattern for Versions 2-6 */
  const fn = new Uint8Array(size * size);
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) fn[r * size + c] = 1;
  for (let r = 0; r < 9; r++) for (let c = size - 8; c < size; c++) fn[r * size + c] = 1;
  for (let r = size - 8; r < size; r++) for (let c = 0; c < 9; c++) fn[r * size + c] = 1;
  for (let i = 8; i < size - 8; i++) fn[6 * size + i] = fn[i * size + 6] = 1;
  for (const cr of spec.align) {
    for (const cc of spec.align) {
      if ((cr <= 8 && cc <= 8) || (cr <= 8 && cc >= size - 9) || (cr >= size - 9 && cc <= 8)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const expected = Math.max(Math.abs(dr), Math.abs(dc)) !== 1 ? 1 : 0;
          assert.equal(at(cr + dr, cc + dc), expected, `alignment mismatch at (${cr + dr},${cc + dc})`);
          fn[(cr + dr) * size + (cc + dc)] = 1;
        }
      }
    }
  }

  /* 5. Verify both copies of 15-bit BCH format info match and decode EC Level L + mask 0..7 */
  let fmt1 = 0,
    fmt2 = 0;
  for (let i = 0; i < 15; i++) {
    const r1 = i < 8 ? 8 : i === 8 ? 7 : 14 - i,
      c1 = i < 6 ? i : i === 6 ? 7 : 8;
    const r2 = i < 7 ? size - 1 - i : 8,
      c2 = i < 7 ? 8 : size - 15 + i;
    fmt1 = (fmt1 << 1) | at(r1, c1);
    fmt2 = (fmt2 << 1) | at(r2, c2);
  }
  assert.equal(fmt1, fmt2, 'both format info copies must be identical');
  const unmaskedFmt = fmt1 ^ 0x5412;
  let bch = unmaskedFmt;
  for (let i = 14; i >= 10; i--) if (bch & (1 << i)) bch ^= 0x537 << (i - 10);
  assert.equal(bch, 0, 'format info BCH(15, 5) remainder must be 0');
  const ecLevel = (unmaskedFmt >> 13) & 0b11,
    mask = (unmaskedFmt >> 10) & 0b111;
  assert.equal(ecLevel, 0b01, 'EC level must be L (01)');

  /* 6. Unmask and read codewords in standard zigzag order */
  const totalCw = spec.data + spec.blocks * spec.ec;
  const cw = new Uint8Array(totalCw);
  const maskFn = MASK_FNS[mask];
  let bitIdx = 0,
    up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (fn[r * size + c]) continue;
        const bit = at(r, c) ^ (maskFn(r, c) ? 1 : 0);
        if (bitIdx < totalCw * 8 && bit) cw[bitIdx >> 3] |= 1 << (7 - (bitIdx & 7));
        bitIdx++;
      }
    }
    up = !up;
  }

  /* 7. De-interleave blocks and verify every Reed-Solomon syndrome P(alpha^i) === 0 */
  const dataPerBlock = spec.data / spec.blocks;
  const dataStream = new Uint8Array(spec.data);
  for (let b = 0; b < spec.blocks; b++) {
    const block = new Uint8Array(dataPerBlock + spec.ec);
    for (let i = 0; i < dataPerBlock; i++) {
      const byte = cw[i * spec.blocks + b];
      block[i] = byte;
      dataStream[b * dataPerBlock + i] = byte;
    }
    for (let i = 0; i < spec.ec; i++) block[dataPerBlock + i] = cw[spec.data + i * spec.blocks + b];
    for (let root = 0; root < spec.ec; root++) {
      const alpha = GF_EXP[root];
      let val = 0;
      for (let i = 0; i < block.length; i++) val = gfMul(val, alpha) ^ block[i];
      assert.equal(val, 0, `RS syndrome non-zero for V${version} block ${b} root ${root}`);
    }
  }

  /* 8. Decode Byte-mode header and UTF-8 text */
  let pos = 0;
  const readBits = (n) => {
    let v = 0;
    for (let i = 0; i < n; i++, pos++) v = (v << 1) | ((dataStream[pos >> 3] >> (7 - (pos & 7))) & 1);
    return v;
  };
  assert.equal(readBits(4), 0b0100, 'mode indicator must be Byte (0100)');
  const len = readBits(8);
  const payload = new Uint8Array(len);
  for (let i = 0; i < len; i++) payload[i] = readBits(8);
  return new TextDecoder().decode(payload);
}

/* ---- 1. QR Code generator tests ---- */
test('qrMatrix encodes Versions 1-6 cleanly with valid ISO/IEC 18004 structure, RS syndromes, and exact round-trip', () => {
  const cases = [
    ['', 1, 21],
    ['http://10.0.0.5', 1, 21],
    ['a'.repeat(17), 1, 21],
    ['a'.repeat(18), 2, 25],
    ['http://192.168.1.9:8787/', 2, 25],
    ['a'.repeat(32), 2, 25],
    ['http://192.168.1.42:8787/config.html', 3, 29],
    ['a'.repeat(53), 3, 29],
    ['http://192.168.100.245:8787/config.html?lang=en&setup=1', 4, 33],
    ['a'.repeat(78), 4, 33],
    ['https://folioscape.local:8787/config.html?' + 'p=1&'.repeat(16), 5, 37],
    ['a'.repeat(106), 5, 37],
    ['https://folioscape.home.arpa:8787/config.html?' + 'x=1234&'.repeat(12), 6, 41],
    ['a'.repeat(134), 6, 41],
    ['http://192.168.1.42:8787/?n=Århus', 3, 29],
  ];
  for (const [text, expectedV, expectedSize] of cases) {
    const qr = qrMatrix(text);
    assert.equal(qr.version, expectedV, `version for len ${Buffer.byteLength(text)}`);
    assert.equal(qr.size, expectedSize);
    assert.equal(decodeAndVerifyQr(qr), text);
  }
  assert.throws(() => qrMatrix('a'.repeat(135)), RangeError);
});

test('qrSvg produces crisp standalone SVG with quiet zone and single combined dark path', () => {
  const url = 'http://192.168.1.42:8787/config.html';
  const svg = qrSvg(url);
  assert.match(svg, /^<svg[^>]+viewBox="0 0 37 37"[^>]+width="160" height="160"[^>]*>/);
  assert.match(svg, /shape-rendering="crispEdges"/);
  assert.match(svg, /role="img" aria-label="QR"/);
  assert.match(svg, /<rect width="37" height="37" fill="#fff"\/>/);
  assert.equal((svg.match(/<path /g) || []).length, 1);
  assert.match(svg, /<\/svg>$/);

  const custom = qrSvg('hi', { quiet: 2, size: 200 });
  assert.match(custom, /viewBox="0 0 25 25"/);
  assert.match(custom, /width="200" height="200"/);
});

/* ---- 2. ?res= resolution parser ---- */
test('parseResScale maps pixel heights and scale factors cleanly and clamps to [0.5, 1]', () => {
  const s720 = parseResScale('?res=720');
  assert.equal(Math.round(1920 * s720), 1280);
  assert.equal(Math.round(1080 * s720), 720);

  const s900 = parseResScale('?tv&res=900');
  assert.equal(Math.round(1920 * s900), 1600);
  assert.equal(Math.round(1080 * s900), 900);

  assert.equal(parseResScale('?res=1080'), 1);
  assert.equal(parseResScale('?res=540'), 0.5);
  assert.equal(parseResScale('?res=240'), 0.5);
  assert.equal(parseResScale('?res=480'), 0.5);
  assert.equal(parseResScale('?res=2160'), 1);

  assert.equal(parseResScale('?res=0.75'), 0.75);
  assert.equal(parseResScale('?res=1'), 1);
  assert.equal(parseResScale('?res=0.2'), 0.5);

  for (const empty of ['', '?', '?tv', '?res=', '?res=0', '?res=-720', '?res=abc', '?res=100', null, undefined]) {
    assert.equal(parseResScale(empty), null, `expected null for ${String(empty)}`);
  }
});

/* ---- 3. 5% TV overscan safe-area & columnLayout ---- */
page({});
delete document.documentElement.dataset.server;
const { safeLayout, columnLayout } = await import('../js/layers.js');

test('safeLayout leaves normal board 100% untouched and keeps TV text inside 5% overscan safe-area', () => {
  assert.deepEqual(safeLayout(false), { side: 72, top: 50, clockTop: 52, bottom: 46, yearY: 1050 });
  const tv = safeLayout(true);
  assert.deepEqual(tv, { side: 96, top: 56, clockTop: 58, bottom: 64, yearY: 1024 });

  /* 5% of 1920 = 96px horizontal; 5% of 1080 = 54px vertical */
  assert.ok(tv.side >= 96);
  assert.ok(tv.top >= 54);
  assert.ok(tv.clockTop >= 54);
  assert.ok(tv.bottom >= 54);
  assert.ok(tv.yearY <= 1080 - 54);

  /* WebGL2 #gl stays 100% edge-to-edge in style.css (zero black borders) */
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.match(css, /#gl,\s*#sv\s*\{[^}]*inset:\s*0;\s*width:\s*1920px;\s*height:\s*1080px;/);
});

test('columnLayout preserves normal margins for tv=false and enforces >=96px safe margins for tv=true', () => {
  for (let cols = 1; cols <= 9; cols++) {
    const normal = columnLayout(cols, false);
    const tv = columnLayout(cols, true);
    assert.ok(tv.margin >= 96, `tv cols=${cols} margin=${tv.margin}`);
    assert.ok(tv.colW > 170, `tv cols=${cols} colW=${tv.colW}`);
    const usedNormal = normal.cols * normal.colW + (normal.cols - 1) * normal.gap + 2 * normal.margin;
    const usedTv = tv.cols * tv.colW + (tv.cols - 1) * tv.gap + 2 * tv.margin;
    assert.ok(Math.abs(usedNormal - 1920) < 0.01);
    assert.ok(Math.abs(usedTv - 1920) < 0.01);
  }
  /* the columns always start level with the total above them */
  for (const cols of [1, 4, 6, 8, 9]) assert.equal(columnLayout(cols, false).margin, 72);
});

/* ---- 4. Screen Wake Lock API & toggleFull ---- */
test('syncWakeLock safely handles missing API, sync throws, async rejections, acquire/release, and visibility re-acquire', async () => {
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const setWakeLock = (wl) =>
    Object.defineProperty(globalThis, 'navigator', {
      value: wl === undefined ? {} : { wakeLock: wl },
      configurable: true,
    });
  document.hidden = false;
  try {
    /* Absent navigator.wakeLock */
    setWakeLock(undefined);
    assert.equal(await syncWakeLock(true), false);
    assert.equal(await syncWakeLock(false), false);

    /* Synchronous throw */
    setWakeLock({
      request() {
        throw new Error('blocked');
      },
    });
    assert.equal(await syncWakeLock(true), false);

    /* Async rejection (e.g. insecure HTTP LAN page) */
    setWakeLock({
      async request() {
        throw new DOMException('NotAllowedError');
      },
    });
    assert.equal(await syncWakeLock(true), false);

    /* Working Wake Lock sentinel: acquire once, release cleanly, re-acquire on visibilitychange */
    let requests = 0,
      releases = 0;
    const sentinels = [];
    setWakeLock({
      async request(type) {
        assert.equal(type, 'screen');
        requests++;
        const s = new EventTarget();
        s.release = async () => {
          releases++;
          s.dispatchEvent(new Event('release'));
        };
        sentinels.push(s);
        return s;
      },
    });
    setupScreen({ live: () => false, fit: () => {} });
    assert.equal(await syncWakeLock(true), true);
    assert.equal(requests, 1);
    /* Already held -> no duplicate request */
    assert.equal(await syncWakeLock(true), true);
    assert.equal(requests, 1);

    /* Simulated OS/tab-switch release followed by returning visible -> re-acquires */
    document.hidden = true;
    sentinels[0].dispatchEvent(new Event('release'));
    document.hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(requests, 2);

    /* Release when leaving screen mode */
    assert.equal(await syncWakeLock(false), false);
    assert.equal(releases, 1);

    /* Pending request cancelled before resolving -> releases immediately instead of leaking */
    let resolvePending;
    setWakeLock({
      request() {
        requests++;
        return new Promise((r) => (resolvePending = r));
      },
    });
    const pending = syncWakeLock(true);
    await syncWakeLock(false);
    let leakedReleased = false;
    resolvePending({
      release: async () => {
        leakedReleased = true;
      },
    });
    assert.equal(await pending, false);
    assert.equal(leakedReleased, true);
  } finally {
    await syncWakeLock(false);
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
    else delete globalThis.navigator;
  }
});

test('toggleFull enters fullscreen when inactive and exits when active', () => {
  let entered = 0,
    exited = 0;
  document.getElementById('frame').requestFullscreen = () => {
    entered++;
    return Promise.resolve();
  };
  document.exitFullscreen = () => {
    exited++;
    return Promise.resolve();
  };
  document.fullscreenElement = null;
  toggleFull();
  assert.equal(entered, 1);
  assert.equal(exited, 0);

  document.fullscreenElement = document.getElementById('frame');
  toggleFull();
  assert.equal(exited, 1);
  document.fullscreenElement = null;
});

test('?tv&res=720 sets TV=true, RES_SCALE=2/3, locks full-screen classes, and ignores leave()', async () => {
  const prevLoc = globalThis.location;
  const classes = new Map();
  const prevClassList = document.body.classList;
  document.body.classList = {
    toggle: (k, v) => classes.set(k, !!v),
    contains: (k) => !!classes.get(k),
  };
  try {
    globalThis.location = new URL('http://board.test/?tv&res=720');
    const tvScreen = await import('../js/screen.js?tv-query-test');
    assert.equal(tvScreen.TV, true);
    assert.equal(Math.round(1920 * tvScreen.RES_SCALE), 1280);
    assert.equal(Math.round(1080 * tvScreen.RES_SCALE), 720);
    tvScreen.update();
    assert.equal(classes.get('fill'), true);
    assert.equal(classes.get('screen'), true);
    assert.equal(classes.get('tv'), true);
    tvScreen.leave();
    assert.equal(classes.get('fill'), true, 'leave() must not exit locked ?tv mode');
    assert.equal(classes.get('screen'), true);
    await tvScreen.syncWakeLock(false);
  } finally {
    document.body.classList = prevClassList;
    globalThis.location = prevLoc;
  }
});
