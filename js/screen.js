// The board as a picture on a wall: full picture without the demo buttons, a slow drift against burn-in, and a fresh start if the graphics are lost.
const KEY = 'folioscape-screen',
  store = (v) => {
    try {
      v === undefined ? 0 : v ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY);
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  };
const q = new URLSearchParams(globalThis.location?.search || ''),
  ASKED = q.has('screen'),
  SHOT = q.has('shot');
let wanted = store(),
  live = () => false,
  fit = () => {};
/* a browser that fills the whole screen (kiosk, F11) has no use for the buttons, as long as the board shows the real day */
const covers = () => innerWidth >= screen.width - 1 && innerHeight >= screen.height - 1,
  locked = () => ASKED || (live() && covers());
export function update() {
  if (SHOT) return;
  document.body.classList.toggle('fill', locked() || wanted);
  document.body.classList.toggle('screen', locked());
  fit();
}
/* a reload while the server is away would end on the browser's error page, and nobody is there to press the button */
const reachable = async () =>
  globalThis.location?.protocol === 'file:' ||
  !!(await fetch(location.href, { cache: 'no-store', signal: AbortSignal.timeout(8000) }).catch(() => null))?.ok;
let asking = false,
  wantQuiet = false;
/* a restart nobody should notice: said across the reload, and only to the next page */
const QUIET = 'folioscape-quiet';
export const quiet = (() => {
  try {
    const was = sessionStorage.getItem(QUIET) === '1';
    sessionStorage.removeItem(QUIET);
    return was;
  } catch {
    return false;
  }
})();
/** Start the page over, once the server answers. Retries until reachable. quietly: only the numbers are new, so the new page has nothing to show off */
export async function restart(quietly = false) {
  wantQuiet = wantQuiet || quietly;
  if (asking) return;
  asking = true;
  if (await reachable()) {
    try {
      if (wantQuiet) sessionStorage.setItem(QUIET, '1');
    } catch {}
    location.reload();
  } else {
    const t = setTimeout(() => {
      asking = false;
      restart(wantQuiet);
    }, 5000);
    t.unref?.();
  }
}
let glRecovering = false;
/** Delayed reload when WebGL2 failed to initialise at startup. Respects a 60s cooldown so a host without WebGL2 never tight-loops */
export function recoverGl(delay = 10e3) {
  if (SHOT || glRecovering) return;
  glRecovering = true;
  const attempt = async () => {
    if (document.body?.classList?.contains('settings-open')) {
      const t = setTimeout(attempt, 5e3);
      t.unref?.();
      return;
    }
    let last = 0;
    try {
      last = +sessionStorage.getItem('folioscape-gl') || 0;
    } catch {}
    const wait = 6e4 - (Date.now() - last);
    if (wait > 0) {
      const t = setTimeout(attempt, wait);
      t.unref?.();
      return;
    }
    if (await reachable()) {
      try {
        sessionStorage.setItem('folioscape-gl', String(Date.now()));
      } catch {}
      location.reload();
    } else {
      const t = setTimeout(attempt, 5e3);
      t.unref?.();
    }
  };
  const t = setTimeout(attempt, delay);
  t.unref?.();
}
/** the user asked for the full picture: remembered, so it is still there after the nightly reload */
export function full() {
  wanted = true;
  store(true);
  document
    .getElementById('frame')
    .requestFullscreen?.()
    .catch(() => {});
  update();
}
export function leave() {
  if (locked()) return;
  wanted = false;
  store(false);
  update();
}
export function setup(o) {
  live = o.live;
  fit = o.fit;
  addEventListener('resize', update);
  let was = false;
  document.addEventListener('fullscreenchange', () => {
    const now = !!document.fullscreenElement;
    if (was && !now) {
      wanted = false;
      store(false);
    }
    was = now;
    update();
  });
  let glTimer = 0,
    glChecking = false;
  const clearGlTimer = () => {
    if (!glTimer) return;
    clearInterval(glTimer);
    glTimer = 0;
  };
  const tryGlRestart = async () => {
    if (glChecking || document.body.classList.contains('settings-open')) return;
    let last = 0;
    try {
      last = +sessionStorage.getItem('folioscape-gl') || 0;
    } catch {}
    if (Date.now() - last < 6e4) return;
    glChecking = true;
    try {
      if (!(await reachable())) return;
      clearGlTimer();
      try {
        sessionStorage.setItem('folioscape-gl', String(Date.now()));
      } catch {}
      location.reload();
    } finally {
      glChecking = false;
    }
  };
  /* the graphics can be lost after weeks of running. The page starts over, at most once a minute, and never while the settings are open */
  o.canvas?.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (glTimer) return;
    glTimer = setInterval(tryGlRestart, 2000);
    glTimer.unref?.();
    tryGlRestart();
  });
  o.canvas?.addEventListener('webglcontextrestored', () => {
    clearGlTimer();
    if (!document.body.classList.contains('settings-open')) restart(true);
    else window.newPortfolio = true;
  });
  update();
}
/** The text moves a few pixels an hour, so it does not burn into the panel. The two directions have different periods, and the same spot does not come back for days */
export const drift = (ms) =>
  [6 * Math.sin((ms / 36e5 / 7.3) * 2 * Math.PI), 4 * Math.sin((ms / 36e5 / 5.1) * 2 * Math.PI)].map(
    (x) => +x.toFixed(2),
  );

/* ---- frame timing (?bench) and gentle adaptive #gl render scale (?screen) ---- */
export const SCALE_STEPS = [1, 0.85, 0.75, 0.7];
/** Rolling frame timing summary in ms from an array of frame deltas */
export function frameStats(deltas) {
  const valid = deltas.filter((d) => Number.isFinite(d) && d > 0);
  if (!valid.length) return { count: 0, p50: 0, p95: 0, avg: 0, fps: 0 };
  const s = valid.slice().sort((a, b) => a - b),
    at = (p) => s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))],
    avg = s.reduce((a, b) => a + b, 0) / s.length;
  return {
    count: s.length,
    p50: +at(0.5).toFixed(1),
    p95: +at(0.95).toFixed(1),
    avg: +avg.toFixed(1),
    fps: +(avg > 0 ? 1000 / avg : 0).toFixed(1),
  };
}
/** Monitors rolling p95 frame time and steps render scale down when sustained > downMs, or back up cautiously when sustained < upMs */
export function createScaler({
  steps = SCALE_STEPS,
  downMs = 38,
  upMs = 22,
  downHold = 10e3,
  upHold = 30e3,
  windowSize = 120,
  minSamples = 30,
  sampleInterval = 500,
} = {}) {
  let idx = 0,
    downSince = null,
    upSince = null,
    lastEval = -Infinity,
    stats = frameStats([]);
  const deltas = [];
  return {
    get scale() {
      return steps[idx];
    },
    get stats() {
      return stats;
    },
    reset() {
      deltas.length = 0;
      downSince = null;
      upSince = null;
      lastEval = -Infinity;
    },
    /** Feed a frame delta (ms) and monotonic timestamp (ms). Returns { evaluated, scaleChanged, scale, stats } */
    push(deltaMs, nowMs, adaptive = false) {
      if (deltaMs > 0 && deltaMs < 1000) {
        deltas.push(deltaMs);
        if (deltas.length > windowSize) deltas.shift();
      }
      if (nowMs - lastEval < sampleInterval) return { evaluated: false, scaleChanged: false, scale: steps[idx], stats };
      lastEval = nowMs;
      stats = frameStats(deltas);
      let scaleChanged = false;
      if (adaptive && deltas.length >= minSamples) {
        if (stats.p95 > downMs && idx < steps.length - 1) {
          upSince = null;
          if (downSince === null) downSince = nowMs;
          else if (nowMs - downSince >= downHold) {
            idx++;
            downSince = null;
            upSince = null;
            deltas.length = 0;
            scaleChanged = true;
          }
        } else if (stats.p95 < upMs && idx > 0) {
          downSince = null;
          if (upSince === null) upSince = nowMs;
          else if (nowMs - upSince >= upHold) {
            idx--;
            upSince = null;
            downSince = null;
            deltas.length = 0;
            scaleChanged = true;
          }
        } else {
          downSince = null;
          upSince = null;
        }
      }
      return { evaluated: true, scaleChanged, scale: steps[idx], stats };
    },
  };
}
