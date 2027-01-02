// This screen switched on and off, and how bright it is, decided from the phone or Home Assistant. See tools/screens.mjs.
// Off is a black sheet that fades in over a second, and then nothing is drawn any more. With a helper beside the browser the display itself is switched off too.
// A touch, a click or a key lights it up again, so nobody is ever left standing in front of a board that will not wake.
import { hear } from './server-events.js';
import { request } from './request.js';
const FADE = 1200,
  KEY = 'folioscape-power';
let sheet = null,
  timer = 0,
  state = { id: '', on: true, brightness: 100, by: {} };
/** The darkness on top of the picture, 0 to 1. At 5 percent the land can still just be seen */
export const sheetAt = ({ on, brightness = 100, by = {} }) =>
  !on ? 1 : by.brightness ? 0 : Math.round((1 - Math.max(5, Math.min(100, brightness)) / 100) * 92) / 100;
export const isOn = () => state.on;
/* a board that is restarted in the night must not light up the room before the server has answered */
const remember = () => {
    try {
      if (sheetAt(state)) localStorage.setItem(KEY, JSON.stringify({ on: state.on, brightness: state.brightness }));
      else localStorage.removeItem(KEY);
    } catch {}
  },
  before = () => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      return typeof s?.on === 'boolean' && sheetAt(s) ? s : null;
    } catch {
      return null;
    }
  };
/** onSleep and onWake: when drawing may stop, and when it must start again */
export function setup({ onSleep, onWake }) {
  const show = () => {
    clearTimeout(timer);
    remember();
    const dark = sheetAt(state);
    if (!sheet) {
      if (!dark) return;
      sheet = document.createElement('div');
      sheet.id = 'power';
      sheet.setAttribute('aria-hidden', 'true');
      sheet.style.cssText = `position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity ${FADE}ms ease;z-index:60`;
      sheet.addEventListener('click', wake);
      document.body.append(sheet);
      void sheet.offsetWidth;
    }
    sheet.style.opacity = String(dark);
    sheet.style.pointerEvents = state.on ? 'none' : 'auto';
    sheet.style.cursor = state.on ? '' : 'none';
    if (state.on) onWake();
    else timer = setTimeout(onSleep, FADE + 100);
  };
  function wake() {
    if (state.on) return;
    state = { ...state, on: true };
    show();
    request('api/screens', { method: 'PUT', body: { ...(state.id ? { id: state.id } : {}), on: true } }).catch(
      () => {},
    );
  }
  addEventListener(
    'keydown',
    (e) => {
      if (state.on) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      wake();
    },
    true,
  );
  const last = before();
  if (last) {
    state = { ...state, ...last };
    show();
    sheet.style.transition = 'none';
    void sheet.offsetWidth;
    sheet.style.transition = `opacity ${FADE}ms ease`;
  }
  hear('screen', (m) => {
    try {
      const s = JSON.parse(m.data);
      if (typeof s?.on !== 'boolean') return;
      state = { id: '', by: {}, ...s };
      show();
    } catch {}
  });
}
