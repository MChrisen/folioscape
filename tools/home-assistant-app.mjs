#!/usr/bin/env node
// Starts the server in a container. Inside Home Assistant it runs as an app: then it finds out which address the house knows it by,
// and hands the integration a key of its own, so nobody has to type an address or a PIN. Without Home Assistant it is just the server.
import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const SUPERVISOR = process.env.FOLIOSCAPE_SUPERVISOR || 'http://supervisor';
/** The address other machines in the house can use, or '' when the port is closed. self, net, info: Supervisor's own answers */
export function addressOf({ self, net, info }) {
  const ports = self?.network,
    port = ports ? ports['8787/tcp'] : 8787;
  if (!port) return '';
  const first = (net?.interfaces || []).filter((i) => i.enabled !== false).sort((a, b) => !!b.primary - !!a.primary),
    ip = first.flatMap((i) => i.ipv4?.address || []).map((a) => String(a).split('/')[0])[0],
    host = ip || (info?.hostname ? info.hostname + '.local' : '');
  return host ? `http://${host}:${port}` : '';
}
/** Asks Supervisor. Returns null when there is no answer */
async function ask(token, p, body) {
  try {
    const r = await fetch(SUPERVISOR + p, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10e3),
    });
    return r.ok ? ((await r.json()).data ?? {}) : null;
  } catch {
    return null;
  }
}
/** The key is made once and kept with the portfolio */
async function ownKey(dir) {
  const file = path.join(dir, 'app.key'),
    old = (await fs.readFile(file, 'utf8').catch(() => '')).trim();
  if (/^[\w-]{43}$/.test(old)) return old;
  const key = randomBytes(32).toString('base64url');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(file, key + '\n', { mode: 0o600 });
  return key;
}
async function main() {
  const env = process.env,
    token = env.SUPERVISOR_TOKEN;
  env.FOLIOSCAPE_DATA ||= '/data';
  let self = null,
    key = '';
  if (token) {
    const [a, net, info] = await Promise.all([
      ask(token, '/addons/self/info'),
      ask(token, '/network/info'),
      ask(token, '/info'),
    ]);
    self = a;
    key = await ownKey(env.FOLIOSCAPE_DATA);
    env.FOLIOSCAPE_ADDRESS = addressOf({ self, net, info });
    env.FOLIOSCAPE_APP_KEY = key;
    env.FOLIOSCAPE_INGRESS_FROM ||= '172.30.32.2';
  } else env.FOLIOSCAPE_ANNOUNCE ??= '0'; /* a container does not know its own address */
  await import('../server.mjs');
  if (!token) return;
  const port = +env.PORT || 8787;
  for (let i = 0; i < 60; i++) {
    const up = await fetch(`http://127.0.0.1:${port}/api/health`).then(
      (r) => r.ok,
      () => false,
    );
    if (up) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  const host = self?.hostname || (await import('node:os')).hostname(),
    told = await ask(token, '/discovery', { service: 'folioscape', config: { host, port, key } });
  console.log(
    told
      ? 'Home Assistant knows that Folioscape is here. Install the integration to control it, see the documentation.'
      : 'Home Assistant did not accept the message that Folioscape is here. The board works, but the integration needs the address.',
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
