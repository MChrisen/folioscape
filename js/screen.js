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
const q = new URLSearchParams(location.search),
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
  !!(await fetch(location.href, { cache: 'no-store', signal: AbortSignal.timeout(8000) }).catch(() => null))?.ok;
let asking = false;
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
/** Start the page over, once the server answers. Call it again until it happens. quietly: only the numbers are new, so the new page has nothing to show off */
export async function restart(quietly = false) {
  if (asking) return;
  asking = true;
  if (await reachable()) {
    try {
      if (quietly) sessionStorage.setItem(QUIET, '1');
    } catch {}
    location.reload();
  } else setTimeout(() => (asking = false), 5000);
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
  /* the graphics can be lost after weeks of running. The page starts over, at most once a minute, and never while the settings are open */
  o.canvas.addEventListener('webglcontextlost', () => {
    const t = setInterval(async () => {
      if (document.body.classList.contains('settings-open')) return;
      let last = 0;
      try {
        last = +sessionStorage.getItem('folioscape-gl') || 0;
      } catch {}
      if (Date.now() - last < 6e4) return;
      if (!(await reachable())) return;
      clearInterval(t);
      try {
        sessionStorage.setItem('folioscape-gl', Date.now());
      } catch {}
      location.reload();
    }, 2000);
  });
  update();
}
/** The text moves a few pixels an hour, so it does not burn into the panel. The two directions have different periods, and the same spot does not come back for days */
export const drift = (ms) =>
  [6 * Math.sin((ms / 36e5 / 7.3) * 2 * Math.PI), 4 * Math.sin((ms / 36e5 / 5.1) * 2 * Math.PI)].map(
    (x) => +x.toFixed(2),
  );
