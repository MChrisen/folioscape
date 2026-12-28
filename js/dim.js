// Night dimming: between 23 and 6.30 in the chosen time zone the picture is darkened, slowly, by a black sheet on top. Off unless it is chosen in the settings.
import * as settings from './settings.js';
import { localTime } from './time.js';
import { clock } from './feed.js';
const FROM = 23,
  TO = 6.5,
  DARK = 0.55;
let sheet = null,
  last = '';
/** 0 by day, 1 in the middle of the night, half an hour to change */
export const nightAt = (h) => {
  const into = (h - FROM + 24) % 24,
    left = (TO - h + 24) % 24,
    length = (TO - FROM + 24) % 24;
  return into < length ? Math.min(1, into * 2, left * 2) : 0;
};
function tick() {
  if (globalThis.document?.hidden) return;
  const on = settings.get().nightDim,
    { h, m } = localTime(clock()),
    a = on ? nightAt(h + m / 60) * DARK : 0,
    v = a.toFixed(3);
  if (!sheet) {
    if (!a) return;
    sheet = document.createElement('div');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.style.cssText =
      'position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity 20s linear;z-index:5';
    document.getElementById('frame')?.append(sheet);
    void sheet.offsetWidth;
  } else if (a > 0 && sheet.hidden) {
    sheet.hidden = false;
    void sheet.offsetWidth;
  } else if (!a && last === '0.000') {
    sheet.hidden = true;
    return;
  }
  if (v !== last) {
    last = v;
    sheet.style.opacity = v;
  }
}
if (!new URLSearchParams(globalThis.location?.search).has('shot')) {
  settings.load().then(tick);
  const timer = setInterval(tick, 3e4);
  timer.unref?.();
  settings.on(tick);
  globalThis.document?.addEventListener?.('visibilitychange', () => {
    if (!document.hidden) tick();
  });
}
