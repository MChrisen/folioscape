// Guest mode on the server: either until 03:00 or indefinitely. Kept in guest.json, so a restart does not bring the amounts back.
import { promises as fs } from 'node:fs';
import { readJson, writeJson } from './storage.mjs';
import { nextAt } from '../js/time.js';
import { ENDS_AT } from '../js/guest.js';
const CHECK = 5e3;
/** file: where it is kept · zone(): the time zone the board shows · now(): the server's clock · tell(state): called when it changes */
export async function createGuest({ file, zone, now, tell, check = CHECK }) {
  const saved = await readJson(file);
  let until = saved?.indefinite === true ? Infinity : Number.isFinite(saved?.until) ? saved.until : 0;
  const state = () => {
    if (until === Infinity) return { on: true, until: null, indefinite: true };
    const on = until > now();
    return { on, until: on ? until : null, indefinite: false };
  };
  /** minutes: how long, instead of until 03:00 */
  async function set(on, { indefinite = false, minutes = 0 } = {}) {
    until = !on ? 0 : indefinite ? Infinity : minutes > 0 ? now() + minutes * 6e4 : nextAt(now(), ENDS_AT, zone());
    /* the screens come first: a full or read-only card must not leave the amounts standing in front of the guests */
    tell(state());
    try {
      if (on) await writeJson(file, indefinite ? { indefinite: true } : { until });
      else await fs.rm(file, { force: true });
    } catch (e) {
      console.error('Guest mode could not be saved (' + e.message + '). It is forgotten if the server is restarted.');
    }
    return state();
  }
  setInterval(() => {
    if (until && until !== Infinity && now() >= until) set(false).catch(() => {});
  }, check).unref();
  return { state, set };
}
