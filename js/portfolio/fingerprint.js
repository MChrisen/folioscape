// A keyed fingerprint of an account number: HMAC-SHA-256 with a random salt that belongs to one installation.
// Without the salt the number cannot be found by trying them all, which takes seconds for the short plain hash earlier versions stored.
// The input is that old hash ("raw"), so a stored portfolio can be converted without reading any file again. Written out here because the browser only offers its own SHA-256 on https and localhost.
const K = [],
  H0 = [];
{
  const prime = (n) => {
      for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
      return true;
    },
    frac = (x) => ((x - Math.floor(x)) * 2 ** 32) | 0;
  for (let n = 2; K.length < 64; n++)
    if (prime(n)) {
      if (H0.length < 8) H0.push(frac(Math.sqrt(n)));
      K.push(frac(Math.cbrt(n)));
    }
}
const rot = (x, n) => (x >>> n) | (x << (32 - n));
export function sha256(bytes) {
  const n = bytes.length,
    m = new Uint8Array(((n + 9 + 63) >> 6) << 6),
    v = new DataView(m.buffer),
    h = H0.slice(),
    w = new Int32Array(64);
  m.set(bytes);
  m[n] = 128;
  v.setUint32(m.length - 8, Math.floor(n / 2 ** 29));
  v.setUint32(m.length - 4, n << 3);
  for (let o = 0; o < m.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = v.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15],
        b = w[i - 2];
      w[i] = (w[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + w[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) | 0;
    }
    let [a, b, c, d, e, f, g, p] = h;
    for (let i = 0; i < 64; i++) {
      const x = (p + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0,
        y = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      p = g;
      g = f;
      f = e;
      e = (d + x) | 0;
      d = c;
      c = b;
      b = a;
      a = (x + y) | 0;
    }
    [a, b, c, d, e, f, g, p].forEach((x, i) => (h[i] = (h[i] + x) | 0));
  }
  const out = new Uint8Array(32),
    o = new DataView(out.buffer);
  h.forEach((x, i) => o.setInt32(i * 4, x));
  return out;
}
export function hmac(key, data) {
  if (key.length > 64) key = sha256(key);
  const pad = (x) => {
      const p = new Uint8Array(64).fill(x);
      key.forEach((k, i) => (p[i] ^= k));
      return p;
    },
    join = (a, b) => {
      const c = new Uint8Array(a.length + b.length);
      c.set(a);
      c.set(b, a.length);
      return c;
    };
  return sha256(join(pad(0x5c), sha256(join(pad(0x36), data))));
}
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
export const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const PREFIX = 'k_';
export const isKeyed = (x) => /^k_[0-9a-f]{24}$/.test(x);
/** The same salt and the same account always give the same fingerprint */
export const fingerprint = (salt, raw) =>
  isKeyed(raw)
    ? raw
    : PREFIX +
      hex(hmac(new Uint8Array(salt.match(/../g).map((x) => parseInt(x, 16))), new TextEncoder().encode(raw))).slice(
        0,
        24,
      );
/** Replaces every plain hash in a portfolio */
export const keyState = (state, salt) => ({
  ...state,
  files: state.files.map((f) => ({
    ...f,
    lines: f.lines.map((l) =>
      (l.account && !isKeyed(l.account)) || (l.voucher && !isKeyed(l.voucher))
        ? {
            ...l,
            ...(l.account ? { account: fingerprint(salt, l.account) } : {}),
            ...(l.voucher ? { voucher: fingerprint(salt, l.voucher) } : {}),
          }
        : l,
    ),
  })),
});
export const needsKeys = (state) =>
  state.files.some((f) =>
    f.lines.some((l) => (l.account && !isKeyed(l.account)) || (l.voucher && !isKeyed(l.voucher))),
  );
/** After a backup has been moved to another machine, the same account has a new fingerprint. Rows that are in both the new file and the old ones show which is which; the old ones are given the new name */
export function alignAccounts(files, file) {
  const key = (l) => `${l.id}|${l.date}|${l.isin || ''}|${l.quantity || 0}`,
    now = new Map(file.lines.filter((l) => l.m === 'nordnet' && l.id && l.account).map((l) => [key(l), l.account])),
    rename = new Map();
  if (!now.size) return files;
  for (const f of files)
    for (const l of f.lines)
      if (l.m === 'nordnet' && l.id && now.has(key(l)) && now.get(key(l)) !== l.account)
        rename.set(l.account, now.get(key(l)));
  return rename.size
    ? files.map((f) => ({
        ...f,
        lines: f.lines.map((l) => (rename.has(l.account) ? { ...l, account: rename.get(l.account) } : l)),
      }))
    : files;
}
