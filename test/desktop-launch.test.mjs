// Run: node --test test/desktop-launch.test.mjs. Pure unit tests for desktop launch helpers and OS launcher scripts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickLanUrls, wantsOpen, browserCommand, alreadyRunning, openBrowser } from '../tools/launch.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/* ---- pickLanUrls ---- */
test('pickLanUrls filters internal and IPv6 addresses and sorts RFC1918 home LAN ranges first', () => {
  const ifaces = {
    lo0: [
      { address: '127.0.0.1', family: 'IPv4', internal: true },
      { address: '::1', family: 'IPv6', internal: true },
    ],
    utun4: [{ address: '100.88.12.3', family: 'IPv4', internal: false }],
    awdl0: [{ address: '169.254.10.20', family: 'IPv4', internal: false }],
    public0: [{ address: '198.51.100.7', family: 'IPv4', internal: false }],
    docker0: [{ address: '172.17.0.1', family: 'IPv4', internal: false }],
    en1: [
      { address: 'fe80::1234', family: 'IPv6', internal: false },
      { address: '10.0.0.15', family: 'IPv4', internal: false },
    ],
    en0: [
      { address: '2001:db8::1', family: 'IPv6', internal: false },
      { address: '192.168.1.42', family: 'IPv4', internal: false },
      { address: '192.168.1.42', family: 'IPv4', internal: false },
    ],
  };

  assert.deepEqual(pickLanUrls(ifaces, 8787), [
    'http://192.168.1.42:8787',
    'http://10.0.0.15:8787',
    'http://172.17.0.1:8787',
    'http://100.88.12.3:8787',
    'http://198.51.100.7:8787',
    'http://169.254.10.20:8787',
  ]);
});

test('pickLanUrls respects 172.16-31 RFC1918 boundaries, custom ports, and empty inputs', () => {
  const ifaces = {
    a: [{ address: '172.15.0.1', family: 'IPv4', internal: false }],
    b: [{ address: '172.32.0.1', family: 'IPv4', internal: false }],
    c: [{ address: '172.31.255.1', family: 'IPv4', internal: false }],
    d: [{ address: '172.16.0.1', family: 'IPv4', internal: false }],
  };
  assert.deepEqual(pickLanUrls(ifaces, 9000), [
    'http://172.31.255.1:9000',
    'http://172.16.0.1:9000',
    'http://172.15.0.1:9000',
    'http://172.32.0.1:9000',
  ]);
  assert.deepEqual(pickLanUrls({}, 8787), []);
  assert.deepEqual(pickLanUrls(null, 8787), []);
});

/* ---- wantsOpen ---- */
test('wantsOpen checks --open in argv and FOLIOSCAPE_OPEN in env', () => {
  assert.equal(wantsOpen(['--open'], {}), true);
  assert.equal(wantsOpen(['--other', '--open'], {}), true);
  assert.equal(wantsOpen([], { FOLIOSCAPE_OPEN: '1' }), true);
  assert.equal(wantsOpen([], { FOLIOSCAPE_OPEN: 'true' }), true);

  assert.equal(wantsOpen([], {}), false);
  assert.equal(wantsOpen(['--open-other'], {}), false);
  assert.equal(wantsOpen([], { FOLIOSCAPE_OPEN: '0' }), false);
  assert.equal(wantsOpen([], { FOLIOSCAPE_OPEN: 'false' }), false);
  assert.equal(wantsOpen([], { FOLIOSCAPE_OPEN: '' }), false);
});

/* ---- browserCommand & openBrowser ---- */
test('browserCommand chooses the OS default browser command without targeting Chrome directly', () => {
  const url = 'http://localhost:8787/';
  assert.deepEqual(browserCommand(url, 'darwin'), { cmd: 'open', args: [url] });
  assert.deepEqual(browserCommand(url, 'win32'), { cmd: 'cmd', args: ['/c', 'start', '', url] });
  assert.deepEqual(browserCommand(url, 'linux'), { cmd: 'xdg-open', args: [url] });
  assert.deepEqual(browserCommand(url, 'freebsd'), { cmd: 'xdg-open', args: [url] });
  for (const p of ['darwin', 'win32', 'linux']) {
    const out = browserCommand(url, p);
    assert.doesNotMatch(JSON.stringify(out), /chrome/i);
  }
});

test('openBrowser spawns detached with stdio ignore, unrefs, and swallows spawn errors', () => {
  const calls = [];
  let unreffed = false;
  let fakeChild = null;
  const fakeSpawn = (cmd, args, opts) => {
    calls.push({ cmd, args, opts });
    fakeChild = Object.assign(new EventEmitter(), {
      unref() {
        unreffed = true;
      },
    });
    return fakeChild;
  };

  openBrowser('http://localhost:8787/', 'darwin', fakeSpawn);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].cmd, 'open');
  assert.deepEqual(calls[0].args, ['http://localhost:8787/']);
  assert.deepEqual(calls[0].opts, { detached: true, stdio: 'ignore' });
  assert.equal(unreffed, true);
  assert.equal(fakeChild.listenerCount('error'), 1);
  assert.doesNotThrow(() => fakeChild.emit('error', new Error('ENOENT')));

  assert.doesNotThrow(() =>
    openBrowser('http://localhost:8787/', 'linux', () => {
      throw new Error('spawn failed');
    }),
  );
});

/* ---- alreadyRunning ---- */
test('alreadyRunning returns true only when /api/health succeeds with { ok: true }', async () => {
  const seen = [];
  const okFetch = async (url, opts) => {
    seen.push({ url, signal: opts?.signal });
    return { ok: true, json: async () => ({ ok: true, uptime: 12 }) };
  };
  assert.equal(await alreadyRunning('http://127.0.0.1:8787', okFetch), true);
  assert.equal(seen[0].url, 'http://127.0.0.1:8787/api/health');
  assert.ok(seen[0].signal instanceof AbortSignal);

  assert.equal(await alreadyRunning('http://127.0.0.1:8787/', okFetch), true);
  assert.equal(seen[1].url, 'http://127.0.0.1:8787/api/health');

  assert.equal(
    await alreadyRunning('http://127.0.0.1:8787', async () => ({
      ok: false,
      status: 503,
      json: async () => ({ ok: true }),
    })),
    false,
  );
  assert.equal(
    await alreadyRunning('http://127.0.0.1:8787', async () => ({ ok: true, json: async () => ({ ok: false }) })),
    false,
  );
  assert.equal(
    await alreadyRunning('http://127.0.0.1:8787', async () => ({ ok: true, json: async () => ({ status: 'other' }) })),
    false,
  );
  assert.equal(
    await alreadyRunning('http://127.0.0.1:8787', async () => ({
      ok: true,
      json: async () => {
        throw new SyntaxError('not json');
      },
    })),
    false,
  );
  assert.equal(
    await alreadyRunning('http://127.0.0.1:8787', async () => {
      throw new Error('ECONNREFUSED');
    }),
    false,
  );
});

/* ---- Double-click OS launchers ---- */
test('Start Folioscape.command exists, is executable, and passes bash -n syntax check', async () => {
  const file = path.join(ROOT, 'Start Folioscape.command');
  const [stat, text] = await Promise.all([fs.stat(file), fs.readFile(file, 'utf8')]);
  assert.ok(stat.isFile());
  if (process.platform !== 'win32') assert.notEqual(stat.mode & 0o111, 0, 'must be executable');

  assert.ok(text.startsWith('#!/bin/bash\n'));
  assert.match(text, /cd "\$\(dirname "\$0"\)" \|\| exit 1/);
  assert.match(text, /command -v node/);
  assert.match(text, /\/opt\/homebrew\/bin\/node/);
  assert.match(text, /\/usr\/local\/bin\/node/);
  assert.match(text, /\.nvm\/versions\/node/);
  assert.match(text, /-ge 22/);
  assert.match(text, /https:\/\/nodejs\.org\//);
  assert.match(text, /"\$NODE" server\.mjs --open/);
  assert.doesNotMatch(text, /Google Chrome/i);

  execFileSync('bash', ['-n', file], { stdio: 'pipe' });
});

test('Start Folioscape.bat exists and passes structural batch checks', async () => {
  const file = path.join(ROOT, 'Start Folioscape.bat');
  const text = await fs.readFile(file, 'utf8');
  assert.match(text, /^@echo off\r?\n/i);
  assert.match(text, /\bsetlocal\b/i);
  assert.match(text, /cd \/d "%~dp0"/i);
  assert.match(text, /where node >nul 2>&1/i);
  assert.match(text, /node -p "parseInt\(process\.versions\.node,10\)"/);
  assert.match(text, /\bLSS 22\b/i);
  assert.match(text, /https:\/\/nodejs\.org\//);
  assert.match(text, /node server\.mjs --open/);
  assert.match(text, /\bpause\b/i);
  assert.match(text, /exit \/b 1/i);
  assert.doesNotMatch(text, /chrome/i);

  /* Every goto :label points to an actual :label definition in the batch script */
  const labels = new Set([...text.matchAll(/^:([A-Za-z0-9_]+)/gm)].map((m) => m[1].toLowerCase()));
  const gotos = [...text.matchAll(/\bgoto\s+:?([A-Za-z0-9_]+)/gi)].map((m) => m[1].toLowerCase());
  assert.ok(gotos.length > 0);
  for (const target of gotos) assert.ok(labels.has(target), `missing batch label :${target}`);
});
