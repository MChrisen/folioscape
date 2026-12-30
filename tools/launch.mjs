// Helpers for desktop and terminal launch: LAN URL selection, --open flag, and OS browser launch.
import { isLocalHost } from './access.mjs';
import os from 'node:os';
import { spawn } from 'node:child_process';

function addressRank(ip) {
  const [a, b] = ip.split('.').map(Number);
  if (a === 192 && b === 168) return 0;
  if (a === 10) return 1;
  if (a === 172 && b >= 16 && b <= 31) return 2;
  if (a === 169 && b === 254) return 4;
  return 3;
}

/** Non-internal IPv4 URLs sorted with standard RFC1918 home LAN addresses first. */
export function pickLanUrls(interfaces = os.networkInterfaces(), port = 8787) {
  const ips = [];
  const seen = new Set();
  for (const list of Object.values(interfaces || {})) {
    if (!Array.isArray(list)) continue;
    for (const info of list) {
      if (!info || info.internal) continue;
      if (info.family !== 'IPv4' && info.family !== 4) continue;
      if (!isLocalHost(info.address) || seen.has(info.address))
        continue; /* never an address the server itself would refuse */
      seen.add(info.address);
      ips.push(info.address);
    }
  }
  ips.sort((a, b) => addressRank(a) - addressRank(b));
  return ips.map((ip) => `http://${ip}:${port}`);
}

/** True when --open is passed or FOLIOSCAPE_OPEN is set to 1 or true. */
export function wantsOpen(argv = process.argv.slice(2), env = process.env) {
  return Boolean(
    (Array.isArray(argv) && argv.includes('--open')) || env?.FOLIOSCAPE_OPEN === '1' || env?.FOLIOSCAPE_OPEN === 'true',
  );
}

/** OS command to open a URL in the user's default browser. */
export function browserCommand(url, platform = process.platform) {
  if (platform === 'darwin') return { cmd: 'open', args: [url] };
  if (platform === 'win32') return { cmd: 'cmd', args: ['/c', 'start', '', url] };
  return { cmd: 'xdg-open', args: [url] };
}

/** True when Folioscape is already responding with { ok: true } on /api/health. */
export async function alreadyRunning(baseUrl, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(`${String(baseUrl).replace(/\/+$/, '')}/api/health`, {
      signal: AbortSignal.timeout(1500),
    });
    if (!res?.ok) return false;
    const data = await res.json();
    return data?.ok === true;
  } catch {
    return false;
  }
}

/** Spawns the OS default browser detached without crashing if no launcher exists. */
export function openBrowser(url, platform = process.platform, spawnImpl = spawn) {
  const { cmd, args } = browserCommand(url, platform);
  try {
    const child = spawnImpl(cmd, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
    return child;
  } catch {
    return null;
  }
}
