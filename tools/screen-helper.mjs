#!/usr/bin/env node
// Runs beside the browser on the machine the screen is connected to, and switches the display itself off and on when the board is told to.
// A web page can only turn black. This puts the monitor to sleep, and sets its own brightness if it can be reached over the cable (DDC/CI).
//   node tools/screen-helper.mjs --server http://homeassistant.local:8787 --screen Wall
//   FOLIOSCAPE_PIN=…                          only the first time, when there is a PIN. After that the helper has a key of its own
//   FOLIOSCAPE_ON, FOLIOSCAPE_OFF             your own commands, for example for a TV. Otherwise wlopm or wlr-randr is used
//   FOLIOSCAPE_BRIGHTNESS='my-command {}'     {} is a number from 5 to 100. Otherwise ddcutil is used, if the monitor answers
import { execFile } from 'node:child_process';
import { promises as fs, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { screenId } from './screens.mjs';
const exec = promisify(execFile),
  SILENT = 75e3,
  /* the picture fades to black before the display goes */
  AFTER_FADE = 1500;
/** Cuts a stream of server-sent events into [name, data]. Returns a function to feed with text */
export function reader(tell) {
  let rest = '';
  return (text) => {
    rest += text;
    for (let i; (i = rest.indexOf('\n\n')) >= 0; rest = rest.slice(i + 2)) {
      const part = rest.slice(0, i),
        get = (k) => new RegExp(`^${k}: ?(.*)$`, 'm').exec(part)?.[1];
      if (get('event')) tell(get('event'), get('data') || '');
    }
  };
}
/** Finds out how this machine's display is switched. run(command, args) → what it wrote, or an error */
export async function findDisplay(env = process.env, run = (c, a) => exec(c, a, { timeout: 8000, env })) {
  const has = (c, ...a) =>
      run(c, a).then(
        () => true,
        (e) => e?.code !== 'ENOENT' && e?.code !== 'EACCES',
      ),
    shell = (line) => run('sh', ['-c', line]),
    out = { how: '', power: null, brightness: null };
  if (env.FOLIOSCAPE_ON && env.FOLIOSCAPE_OFF) {
    out.how = 'your own commands';
    out.power = (on) => shell(on ? env.FOLIOSCAPE_ON : env.FOLIOSCAPE_OFF);
  } else if (await has('wlopm')) {
    out.how = 'wlopm';
    out.power = (on) => run('wlopm', [on ? '--on' : '--off', env.FOLIOSCAPE_OUTPUT || '*']);
  } else if (await has('wlr-randr')) {
    out.how = 'wlr-randr';
    out.power = async (on) => {
      const all = String((await run('wlr-randr', [])).stdout || '')
        .split('\n')
        .filter((l) => /^\S/.test(l))
        .map((l) => l.split(' ')[0]);
      for (const o of env.FOLIOSCAPE_OUTPUT ? [env.FOLIOSCAPE_OUTPUT] : all)
        await run('wlr-randr', ['--output', o, on ? '--on' : '--off']);
    };
  }
  const ddc = env.FOLIOSCAPE_DDC_DISPLAY ? ['--display', env.FOLIOSCAPE_DDC_DISPLAY] : [];
  if (env.FOLIOSCAPE_BRIGHTNESS)
    out.brightness = (n) => shell(env.FOLIOSCAPE_BRIGHTNESS.replaceAll('{}', String(Math.round(n))));
  else if (
    await run('ddcutil', [...ddc, 'getvcp', '10']).then(
      () => true,
      () => false,
    )
  )
    out.brightness = (n) => run('ddcutil', [...ddc, 'setvcp', '10', String(Math.round(n))]);
  return out;
}
/** Does what the server says, one thing at a time, and only when something has changed */
export function follower(display, { wait = AFTER_FADE, log = () => {}, again = 3000 } = {}) {
  let on = null,
    level = null /* what the display is known to have */,
    wanted = null,
    timer = 0,
    queue = Promise.resolve();
  const does = (what, job) =>
    (queue = queue.then(job).catch((e) => log(`${what} did not work: ${String(e.message).trim().split('\n')[0]}`)));
  const light = (n) => {
    if (!display.brightness || n === (wanted ?? level) || !Number.isFinite(n)) return;
    wanted = n;
    does('Brightness', async () => {
      /* a display that has just been woken does not answer for the first few seconds */
      for (let tries = 1; wanted === n && on; tries++)
        try {
          await display.brightness(n);
          level = n;
          break;
        } catch (e) {
          if (tries === 4) {
            wanted = null;
            throw e;
          }
          await new Promise((r) => setTimeout(r, again));
        }
      if (wanted === n) wanted = null;
    });
  };
  return (s) => {
    if (typeof s?.on !== 'boolean') return;
    clearTimeout(timer);
    if (!s.on) {
      if (on !== false)
        timer = setTimeout(() => {
          on = false;
          if (display.power) does('Switching off', () => display.power(false));
        }, wait);
      return;
    }
    if (on !== true) {
      on = true;
      if (display.power) does('Switching on', () => display.power(true));
    }
    light(s.brightness);
  };
}
/** Trades the PIN for a key, and never makes the same mistake twice: wrong guesses are counted for the whole house, and would lock the phones out too.
    Returns a function that gives the key, or throws with the reason */
export function unlocker({ base, pin, client, get = fetch, now = Date.now }) {
  let wrong = false,
    until = 0;
  return async () => {
    if (!pin) throw new Error('There is a PIN. Start the helper once with FOLIOSCAPE_PIN=…');
    if (wrong) throw new Error('The PIN is wrong. Start the helper again with the right one');
    if (now() < until) throw new Error('Too many wrong PINs. Waiting before the next try');
    const r = await get(base + '/api/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: base },
        body: JSON.stringify({ pin, client }),
        signal: AbortSignal.timeout(8000),
      }),
      a = await r.json();
    if (a.key) return a.key;
    if (r.status === 403 || a.tried) wrong = true;
    if (r.status === 429 && !wrong) {
      until = now() + (a.seconds || 60) * 1000;
      throw new Error('Too many wrong PINs. Waiting before the next try');
    }
    throw new Error(wrong ? 'The PIN is wrong. Start the helper again with the right one' : 'The PIN was not accepted');
  };
}
/* a service that starts before or outside the desktop does not know where the desktop is */
function wayland(env) {
  const dir = env.XDG_RUNTIME_DIR || `/run/user/${process.getuid?.() ?? 1000}`;
  let found;
  try {
    found = readdirSync(dir).find((f) => /^wayland-\d+$/.test(f));
  } catch {}
  return { ...env, XDG_RUNTIME_DIR: dir, ...(env.WAYLAND_DISPLAY || !found ? {} : { WAYLAND_DISPLAY: found }) };
}
async function main() {
  const given = (n, d) => {
      const i = process.argv.indexOf('--' + n);
      return i > 0 ? process.argv[i + 1] : process.env['FOLIOSCAPE_' + n.toUpperCase()] || d;
    },
    base = new URL(given('server', 'http://127.0.0.1:8787')).origin,
    screen = given('screen', 'Wall'),
    log = (t) => console.log(t),
    file = path.join(os.homedir(), '.config', 'folioscape', `helper-${screenId(screen)}.key`);
  let key = (await fs.readFile(file, 'utf8').catch(() => '')).trim();
  const env = wayland(process.env),
    display = await findDisplay(env),
    can = ['power', 'brightness'].filter((k) => display[k]),
    follow = follower(display, { log });
  if (!can.length) {
    console.error(
      'No way to switch this display was found. Install wlopm (sudo apt install wlopm), or set FOLIOSCAPE_ON and FOLIOSCAPE_OFF.',
    );
    process.exit(1);
  }
  log(
    `Folioscape screen helper: "${screen}" on ${base}, ${can.join(' and ')}${display.how ? ' with ' + display.how : ''}`,
  );
  const ask = unlocker({ base, pin: process.env.FOLIOSCAPE_PIN, client: 'helper ' + screen });
  async function unlock() {
    key = await ask();
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, key + '\n', { mode: 0o600 });
  }
  let quietUntil = '';
  for (;;) {
    const stop = new AbortController();
    let silent = setTimeout(() => stop.abort(), SILENT);
    try {
      const r = await fetch(`${base}/api/events?helper=${can.join()}&screen=${encodeURIComponent(screen)}`, {
        headers: { 'X-Folioscape': '1', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
        signal: stop.signal,
      });
      if (r.status === 401) await unlock();
      else if (!r.ok) throw new Error('The server answered ' + r.status);
      else {
        quietUntil = '';
        const feed = reader((name, data) => name === 'screen' && follow(JSON.parse(data))),
          text = new TextDecoder();
        for await (const b of r.body) {
          clearTimeout(silent);
          silent = setTimeout(() => stop.abort(), SILENT);
          feed(text.decode(b, { stream: true }));
        }
      }
    } catch (e) {
      /* said once, not every five seconds all night */
      const why = e.cause?.code || e.message;
      if (why !== quietUntil) log('Waiting for Folioscape: ' + why);
      quietUntil = why;
    }
    clearTimeout(silent);
    await new Promise((r) => setTimeout(r, 5000));
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
