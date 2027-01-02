// The screens that show the board: which are on, how bright they are, and which are connected right now.
// A screen gets a name from its address (/?screen=Kitchen). Screens without a name follow the common state together.
// A screen can also have a helper beside the browser (tools/screen-helper.mjs), which can switch the display itself off.
// Kept in screens.json, so a restart in the middle of the night does not light up the living room.
import { createHash } from 'node:crypto';
import { readJson, writeJson } from './storage.mjs';
export const DIMMEST = 5,
  NAME_MAX = 30;
const MOST = 24,
  cleanName = (s) =>
    typeof s === 'string'
      ? s
          .replace(/[\u0000-\u001f\u007f<>]/g, '')
          .trim()
          .slice(0, NAME_MAX)
      : '';
/** "Stuen 1" → stuen-1. A name in other letters, or only a picture, gets a number made from it: リビング → s-3f2a91c4. Empty when there is no name */
export const screenId = (name) => {
  const clean = cleanName(name),
    plain = clean.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa').normalize('NFKD'),
    id = plain.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!clean || (id && !/[^\u0000-\u007f]/.test(plain.replace(/[^\p{L}\p{N}]/gu, '')))) return id;
  return (id || 's') + '-' + createHash('sha256').update(clean).digest('hex').slice(0, 8);
};
const brightness = (x) =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(100, Math.max(DIMMEST, Math.round(x))) : null;
/** tell(connection, state): to one screen · changed(): something the others may want to know */
export async function createScreens({ file, now = Date.now, tell = () => {}, changed = () => {} }) {
  const saved = await readJson(file),
    common = { on: saved?.on !== false, brightness: brightness(saved?.brightness) ?? 100 },
    named = new Map(),
    open = new Map(); /* connection → {id, helper, can} */
  let saving = Promise.resolve();
  for (const x of Array.isArray(saved?.screens) ? saved.screens.slice(0, MOST) : []) {
    const id = screenId(x?.id);
    if (id)
      named.set(id, {
        name: cleanName(x.name) || id,
        on: x.on !== false,
        brightness: brightness(x.brightness) ?? 100,
        seen: Number.isFinite(x.seen) ? x.seen : 0,
      });
  }
  const connections = (id) => [...open.entries()].filter(([, c]) => c.id === id),
    helperOf = (id) => {
      const can = connections(id)
        .filter(([, c]) => c.helper)
        .flatMap(([, c]) => c.can);
      return { power: can.includes('power'), brightness: can.includes('brightness') };
    },
    /** what one screen should look like. by: what the helper beside it takes care of */
    of = (id) => {
      const s = named.get(id) || common;
      return { id: named.has(id) ? id : '', on: s.on, brightness: s.brightness, by: helperOf(id) };
    },
    /* one at a time, so the newest state is the one that stays */
    save = () =>
      (saving = saving
        .then(() => writeJson(file, { ...common, screens: [...named].map(([id, s]) => ({ id, ...s })) }))
        .catch((e) => console.error('The state of the screens could not be saved (' + e.message + ').'))),
    tellAll = (id) => {
      for (const [l, c] of open) if (id === undefined || c.id === id) tell(l, of(c.id));
    };
  function list() {
    return [...named].map(([id, s]) => {
      const here = connections(id);
      return {
        id,
        name: s.name,
        on: s.on,
        brightness: s.brightness,
        connected: here.some(([, c]) => !c.helper),
        helper: here.some(([, c]) => c.helper),
        by: helperOf(id),
        seen: here.length ? now() : s.seen || null,
      };
    });
  }
  function state() {
    const all = [...named.values()];
    return {
      on: all.length ? all.some((s) => s.on) || (connections('').length > 0 && common.on) : common.on,
      brightness: all.length === 1 ? all[0].brightness : common.brightness,
      connected: [...open.values()].filter((c) => !c.helper).length,
      screens: list(),
    };
  }
  /** A connection has been opened. Returns a function to call when it closes */
  function attach(l, { name = '', helper = false, can = [], mayName = true } = {}) {
    let id = screenId(name);
    if (id && !named.has(id)) {
      /* full: the one that has been away longest makes room */
      if (mayName && named.size >= MOST) {
        const away = [...named].filter(([x]) => !connections(x).length).sort(([, a], [, b]) => a.seen - b.seen)[0];
        if (away) named.delete(away[0]);
      }
      if (!mayName || named.size >= MOST) id = '';
      else {
        named.set(id, { name: cleanName(name), on: true, brightness: 100, seen: now() });
        save();
      }
    }
    open.set(l, { id, helper, can: can.filter((x) => x === 'power' || x === 'brightness') });
    tellAll(id); /* the page beside a helper learns what it no longer has to do itself */
    changed();
    return () => {
      if (!open.delete(l)) return;
      if (named.has(id)) named.get(id).seen = now();
      if (helper) tellAll(id);
      changed();
    };
  }
  /** Changes one screen, or all of them when there is no id. Returns false for a screen nobody knows */
  async function set({ id, on, brightness: b, name }) {
    if (id && !named.has(id)) return false;
    const level = brightness(b);
    for (const s of id ? [named.get(id)] : [common, ...named.values()]) {
      if (typeof on === 'boolean') s.on = on;
      if (level !== null) s.brightness = level;
    }
    if (id && cleanName(name)) named.get(id).name = cleanName(name);
    tellAll(id || undefined);
    changed();
    await save();
    return true;
  }
  /** Forgets a screen that is no longer used. It comes back by itself if it is opened again */
  async function remove(id) {
    if (!named.delete(id)) return false;
    changed();
    await save();
    return true;
  }
  async function forget() {
    named.clear();
    Object.assign(common, { on: true, brightness: 100 });
    for (const c of open.values()) c.id = '';
    tellAll();
  }
  return { attach, state, set, remove, forget, of, has: (id) => named.has(id) };
}
