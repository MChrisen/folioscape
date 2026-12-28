// Zero-dependency ISO/IEC 18004 QR Code encoder (Byte mode, Error Correction Level L, Versions 1-6).
// Exports qrMatrix(text) and crisp inline SVG qrSvg(text, opts).

// [version, size, totalDataCodewords, blocks, ecPerBlock, alignmentCenters]
const VERSIONS = [
  [1, 21, 19, 1, 7, []],
  [2, 25, 34, 1, 10, [6, 18]],
  [3, 29, 55, 1, 15, [6, 22]],
  [4, 33, 80, 1, 20, [6, 26]],
  [5, 37, 108, 1, 26, [6, 30]],
  [6, 41, 136, 2, 18, [6, 34]],
];

/* ---- GF(256) with primitive polynomial 0x11d ---- */
const EXP = new Uint8Array(512),
  LOG = new Uint8Array(256);
for (let x = 1, i = 0; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
const gfMul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

const GEN_CACHE = new Map();
function rsGenerator(degree) {
  let g = GEN_CACHE.get(degree);
  if (g) return g;
  g = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) {
      next[j] ^= g[j];
      next[j + 1] ^= gfMul(g[j], EXP[i]);
    }
    g = next;
  }
  GEN_CACHE.set(degree, g);
  return g;
}

function rsRemainder(data, ecCount) {
  const gen = rsGenerator(ecCount),
    rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    if (factor) for (let j = 0; j < ecCount; j++) rem[j] ^= gfMul(gen[j + 1], factor);
  }
  return rem;
}

/* ---- Byte-mode bitstream + interleaved Reed-Solomon codewords ---- */
function buildCodewords(bytes, totalData, blocks, ecPerBlock) {
  const data = new Uint8Array(totalData);
  let bitPos = 0;
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) {
      if ((val >> i) & 1) data[bitPos >> 3] |= 1 << (7 - (bitPos & 7));
      bitPos++;
    }
  };
  pushBits(0b0100, 4); /* Byte mode */
  pushBits(bytes.length, 8); /* 8-bit length for Versions 1-9 */
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
  const terminator = Math.min(4, totalData * 8 - bitPos);
  bitPos += terminator;
  bitPos = (bitPos + 7) & ~7;
  for (let pad = 0; bitPos < totalData * 8; pad++) {
    data[bitPos >> 3] = pad & 1 ? 0x11 : 0xec;
    bitPos += 8;
  }

  const dataPerBlock = totalData / blocks;
  const dataBlocks = [],
    ecBlocks = [];
  for (let b = 0; b < blocks; b++) {
    const slice = data.subarray(b * dataPerBlock, (b + 1) * dataPerBlock);
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, ecPerBlock));
  }

  const out = new Uint8Array(totalData + blocks * ecPerBlock);
  let k = 0;
  for (let i = 0; i < dataPerBlock; i++) for (let b = 0; b < blocks; b++) out[k++] = dataBlocks[b][i];
  for (let i = 0; i < ecPerBlock; i++) for (let b = 0; b < blocks; b++) out[k++] = ecBlocks[b][i];
  return out;
}

/* ---- Format info: BCH(15, 5) for Level L (01) + 3-bit mask, XOR 0x5412 ---- */
function formatBits(mask) {
  const data = (0b01 << 3) | mask;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) if (rem & (1 << i)) rem ^= 0x537 << (i - 10);
  return ((data << 10) | rem) ^ 0x5412;
}

function writeFormat(mod, size, mask) {
  const bits = formatBits(mask);
  for (let i = 0; i < 15; i++) {
    const v = (bits >> (14 - i)) & 1;
    /* Copy 1 around top-left finder */
    const r1 = i < 6 ? 8 : i === 6 ? 8 : i === 7 ? 8 : i === 8 ? 7 : 14 - i;
    const c1 = i < 6 ? i : i === 6 ? 7 : 8;
    mod[r1 * size + c1] = v;
    /* Copy 2 along bottom-left and top-right finders */
    const r2 = i < 7 ? size - 1 - i : 8;
    const c2 = i < 7 ? 8 : size - 15 + i;
    mod[r2 * size + c2] = v;
  }
}

const MASKS = [
  (r, c) => ((r + c) & 1) === 0,
  (r) => (r & 1) === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (((r >> 1) + Math.floor(c / 3)) & 1) === 0,
  (r, c) => ((r * c) & 1) + ((r * c) % 3) === 0,
  (r, c) => ((((r * c) & 1) + ((r * c) % 3)) & 1) === 0,
  (r, c) => ((((r + c) & 1) + ((r * c) % 3)) & 1) === 0,
];

function penalty(mod, size) {
  let score = 0,
    dark = 0;
  /* Rule 1 (runs >= 5) and Rule 3 (finder-like 1:1:3:1:1 with 4 light) for rows and columns */
  for (let i = 0; i < size; i++) {
    let rRun = 1,
      cRun = 1,
      rPrev = mod[i * size],
      cPrev = mod[i],
      rBits = rPrev,
      cBits = cPrev;
    dark += rPrev;
    for (let j = 1; j < size; j++) {
      const rv = mod[i * size + j],
        cv = mod[j * size + i];
      dark += rv;
      if (rv === rPrev) rRun++;
      else {
        if (rRun >= 5) score += rRun - 2;
        rRun = 1;
        rPrev = rv;
      }
      if (cv === cPrev) cRun++;
      else {
        if (cRun >= 5) score += cRun - 2;
        cRun = 1;
        cPrev = cv;
      }
      rBits = ((rBits << 1) | rv) & 0x7ff;
      cBits = ((cBits << 1) | cv) & 0x7ff;
      if (j >= 10) {
        if (rBits === 0x5d0 || rBits === 0x05d) score += 40;
        if (cBits === 0x5d0 || cBits === 0x05d) score += 40;
      }
    }
    if (rRun >= 5) score += rRun - 2;
    if (cRun >= 5) score += cRun - 2;
  }
  /* Rule 2: 2x2 same-color blocks */
  for (let r = 0; r < size - 1; r++) {
    const row = r * size;
    for (let c = 0; c < size - 1; c++) {
      const v = mod[row + c];
      if (v === mod[row + c + 1] && v === mod[row + size + c] && v === mod[row + size + c + 1]) score += 3;
    }
  }
  /* Rule 4: dark/light balance */
  const total = size * size;
  score += Math.floor(Math.abs(dark * 20 - total * 10) / total) * 10;
  return score;
}

const encoder = new TextEncoder();

/** Encode text as an ISO/IEC 18004 QR matrix (Level L, Byte mode, Versions 1-6). */
export function qrMatrix(text) {
  const bytes = encoder.encode(String(text));
  const spec = VERSIONS.find(([, , totalData]) => bytes.length <= totalData - 2);
  if (!spec) throw new RangeError(`QR text too long (${bytes.length} bytes, max 134)`);
  const [version, size, totalData, blocks, ecPerBlock, align] = spec;

  const base = new Uint8Array(size * size),
    fn = new Uint8Array(size * size);
  const put = (r, c, dark) => {
    base[r * size + c] = dark ? 1 : 0;
    fn[r * size + c] = 1;
  };

  /* Finder patterns (7x7) and 1-module separators */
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
        const dark =
          inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        put(r, c, dark);
      }
    }
  }

  /* Timing patterns */
  for (let i = 8; i < size - 8; i++) {
    put(6, i, (i & 1) === 0);
    put(i, 6, (i & 1) === 0);
  }

  /* Alignment patterns (Versions 2-6) */
  for (const cr of align) {
    for (const cc of align) {
      if ((cr <= 8 && cc <= 8) || (cr <= 8 && cc >= size - 9) || (cr >= size - 9 && cc <= 8)) continue;
      for (let dr = -2; dr <= 2; dr++)
        for (let dc = -2; dc <= 2; dc++) put(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }
  }

  /* Reserve format info strips and place fixed dark module */
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      fn[8 * size + i] = 1;
      fn[i * size + 8] = 1;
    }
  }
  for (let i = size - 8; i < size; i++) {
    fn[8 * size + i] = 1;
    fn[i * size + 8] = 1;
  }
  put(4 * version + 9, 8, true);

  /* Place data + EC bits in standard upward/downward 2-column zigzag skipping column 6 */
  const codewords = buildCodewords(bytes, totalData, blocks, ecPerBlock);
  const totalBits = codewords.length * 8;
  let bitIdx = 0,
    up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (fn[r * size + c]) continue;
        base[r * size + c] = bitIdx < totalBits ? (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1 : 0;
        bitIdx++;
      }
    }
    up = !up;
  }

  /* Evaluate all 8 masks and pick the lowest penalty */
  let best = null,
    bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const cand = base.slice(),
      maskFn = MASKS[m];
    for (let r = 0; r < size; r++) {
      const row = r * size;
      for (let c = 0; c < size; c++) if (!fn[row + c] && maskFn(r, c)) cand[row + c] ^= 1;
    }
    writeFormat(cand, size, m);
    const sc = penalty(cand, size);
    if (sc < bestScore) {
      bestScore = sc;
      best = cand;
    }
  }

  return { version, size, modules: best };
}

/** Render text as a crisp inline SVG QR code with white quiet zone and a single dark <path>. */
export function qrSvg(text, { quiet = 4, size = 160 } = {}) {
  const { size: n, modules } = qrMatrix(text),
    dim = n + 2 * quiet;
  let d = '';
  for (let r = 0; r < n; r++) {
    const row = r * n;
    for (let c = 0; c < n; ) {
      if (!modules[row + c]) {
        c++;
        continue;
      }
      let run = 1;
      while (c + run < n && modules[row + c + run]) run++;
      d += `M${c + quiet} ${r + quiet}h${run}v1h-${run}z`;
      c += run;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="${dim}" height="${dim}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
