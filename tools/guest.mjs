// Guest mode on the server: one moment in time, when it ends. Kept in guest.json, so a restart in the middle of the evening does not bring the amounts back.
import { promises as fs } from 'node:fs';
import { readJson, writeJson } from './storage.mjs';
import { nextAt } from '../js/time.js';
import { ENDS_AT } from '../js/guest.js';
const CHECK = 5e3;
/** file: where it is kept · zone(): the time zone the board shows · now(): the server's clock · tell(state): called when it changes */
export async function createGuest({ file, zone, now, tell }) {
  const saved = (await readJson(file))?.until;
  let until = Number.isFinite(saved) ? saved : 0;
  const state = () => {
    const on = until > now();
    return { on, until: on ? until : null };
  };
  async function set(on) {
    until = on ? nextAt(now(), ENDS_AT, zone()) : 0;
    /* the screens come first: a full or read-only card must not leave the amounts standing in front of the guests */
    tell(state());
    try {
      if (on) await writeJson(file, { until });
      else await fs.rm(file, { force: true });
    } catch (e) {
      console.error('Guest mode could not be saved (' + e.message + '). It is forgotten if the server is restarted.');
    }
    return state();
  }
  setInterval(() => {
    if (until && now() >= until) set(false).catch(() => {});
  }, CHECK).unref();
  return { state, set };
}
