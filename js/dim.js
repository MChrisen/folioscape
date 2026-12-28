// Night dimming: between 23 and 6.30 (or a custom schedule in settings.dim) the picture is darkened, slowly, by a black sheet on top.
// Also supports temporary "Dim tonight" / cinema dim via setDimTonight({ on, until }).
import * as settings from './settings.js';
import { localTime } from './time.js';
import { clock } from './feed.js';
export const FROM = 23,
  TO = 6.5,
  DARK = 0.55;
let sheet = null,
  last = '',
  tonight = { on: false, until: null },
  tonightTimer = 0;

function parseHour(v, fallback) {
  if (typeof v === 'number' && Number.isFinite(v)) return ((v % 24) + 24) % 24;
  if (typeof v === 'string') {
    const m = /^(\d{1,2}):(\d{2})$/.exec(v.trim());
    if (m) return (((+m[1] + +m[2] / 60) % 24) + 24) % 24;
  }
  return fallback;
}

/** Resolves optional customizable schedule settings.dim ({ start, end, strength }) with safe defaults */
export function dimConfig(s = settings.get()) {
  const d = s?.dim && typeof s.dim === 'object' ? s.dim : null,
    start = parseHour(d?.start, FROM),
    end = parseHour(d?.end, TO),
    raw = d?.strength,
    strength = typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(0.9, raw)) : DARK;
  return { on: !!s?.nightDim, start, end, strength };
}

/** 0 by day, 1 in the middle of the night, half an hour to change */
export const nightAt = (h, from = FROM, to = TO) => {
  const into = (h - from + 24) % 24,
    left = (to - h + 24) % 24,
    length = (to - from + 24) % 24;
  return into < length ? Math.min(1, into * 2, left * 2) : 0;
};

/** Computes the active dim overlay opacity for a timestamp, schedule config, and temporary cinema dim state */
export function dimAlpha(nowMs = clock(), cfg = dimConfig(), tonightState = tonight) {
  const { h, m } = localTime(nowMs),
    sched = cfg.on ? nightAt(h + m / 60, cfg.start, cfg.end) * cfg.strength : 0,
    cinema =
      tonightState?.on && (tonightState.until == null || tonightState.until > nowMs)
        ? Math.max(cfg.strength, DARK)
        : 0;
  return Math.max(sched, cinema);
}

/** Current temporary "Dim tonight" / cinema dim state */
export const getDimTonight = () => ({ ...tonight });

const isShot = () => new URLSearchParams(globalThis.location?.search).has('shot');

function apply(fast = false) {
  if (isShot() || globalThis.document?.hidden) return;
  const nowMs = clock();
  if (tonight.on && tonight.until != null && tonight.until <= nowMs) tonight = { on: false, until: null };
  const a = dimAlpha(nowMs, dimConfig(), tonight),
    v = a.toFixed(3),
    dur = fast ? '2.5s ease' : '20s linear';
  if (!sheet) {
    if (!a) return;
    sheet = document.createElement('div');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.style.cssText = `position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity ${dur};z-index:5`;
    document.getElementById('frame')?.append(sheet);
    void sheet.offsetWidth;
  } else {
    sheet.style.transition = `opacity ${dur}`;
    if (a > 0 && sheet.hidden) {
      sheet.hidden = false;
      void sheet.offsetWidth;
    } else if (!a && last === '0.000') {
      sheet.hidden = true;
      return;
    }
  }
  if (v !== last) {
    last = v;
    sheet.style.opacity = v;
  }
}

/** Enables or disables temporary "Dim tonight" / cinema dim until `until` (ms) or toggled off */
export function setDimTonight(state) {
  clearTimeout(tonightTimer);
  tonightTimer = 0;
  const nowMs = clock(),
    on = !!state?.on,
    until = on && typeof state?.until === 'number' && Number.isFinite(state.until) ? state.until : null;
  if (on && (until === null || until > nowMs)) {
    tonight = { on: true, until };
    if (until !== null) {
      tonightTimer = setTimeout(() => apply(true), Math.min(2147483647, Math.max(0, until - nowMs)));
      tonightTimer.unref?.();
    }
  } else {
    tonight = { on: false, until: null };
  }
  apply(true);
  return getDimTonight();
}

const tick = () => apply(false);

if (!isShot()) {
  settings.load().then(tick);
  const timer = setInterval(tick, 3e4);
  timer.unref?.();
  settings.on(tick);
  globalThis.document?.addEventListener?.('visibilitychange', () => {
    if (!document.hidden) tick();
  });
}
