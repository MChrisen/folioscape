// What the board starts with. The invented example is only for a page without a server, and for a server that says there is no portfolio yet:
// it must never stand in for a real one, just because the server is slow or away.
//   load()      → {state, prices, waiting}, see store.js; throws while the server cannot be reached
//   use(answer) → what the board needs, or null when there is not a single share in it
//   locked()    the device has to enter the PIN first · wait(n): called before every new try; resolves when it is time
export async function firstLoad({ load, use, server, locked, wait }) {
  for (let n = 1; ; n++) {
    try {
      return use(await load());
    } catch (e) {
      if (e.reason === 'locked') return locked();
      if (!server) return null;
      await wait(n, e);
    }
  }
}
