// Run: node --test test/server-prices.test.mjs. The real server against an invented Yahoo (fake-yahoo.mjs). 120 times real speed: half a minute between two calls is a quarter of a second
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)),
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
let port = 18800 + (process.pid % 900);
async function run(
  syms,
  fn,
  { mode, ahead, portfolio = Object.keys(syms).filter((s) => !s.includes('=')), speed = 120 } = {},
) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'folioscape-test-')),
    fake = path.join(dir, 'fake.json'),
    data = path.join(dir, 'data'),
    P = ++port,
    base = `http://127.0.0.1:${P}`;
  /* put in place in one go, for the server reads it all the time */
  const set = async (s, m, ahead) => {
    await fs.writeFile(fake + '.new', JSON.stringify({ syms: s, mode: m, ahead }));
    await fs.rename(fake + '.new', fake);
  };
  await set(syms, mode, ahead);
  await fs.writeFile(fake + '.log', '');
  let child;
  const start = async () => {
      child = spawn(
        process.execPath,
        ['--import', path.join(HERE, 'fake-yahoo.mjs'), path.join(HERE, '../server.mjs')],
        {
          env: {
            ...process.env,
            FAKE: fake,
            FAKE_NOW: '2027-01-20T17:00:00Z',
            FAKE_SPEED: speed,
            PORT: P,
            HOST: '127.0.0.1',
            FOLIOSCAPE_DATA: data,
            FOLIOSCAPE_NOW: '',
          },
          stdio: 'ignore',
        },
      );
      for (let i = 0; i < 60; i++) {
        await wait(50);
        if (
          await fetch(base + '/api/day').then(
            (r) => r.ok,
            () => false,
          )
        )
          return;
      }
      throw new Error('no server');
    },
    stop = () =>
      new Promise((r) => {
        child.once('exit', r);
        child.kill();
      });
  const get = (p) => fetch(base + p).then((r) => r.json()),
    save = (symbols = portfolio, sold = []) =>
      fetch(base + '/api/portfolio', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', origin: base },
        body: JSON.stringify({
          version: 1,
          files: [
            {
              broker: 'saxo',
              from: '2026-06-01',
              to: '2026-06-01',
              rows: 1,
              others: [],
              lines: symbols.map((sym, i) => ({
                m: 'saxo',
                account: 'k',
                id: String(i + 1),
                date: '2026-06-01',
                kind: 'buy',
                sym,
                name: sym,
                quantity: 1,
                price: 90,
                currency: 'USD',
                money: -600,
              })),
            },
          ],
          corrections: {},
          earnings: {},
          mark: symbols.join(),
          symbols: [...symbols, 'USDDKK=X'],
          sold,
        }),
      }),
    calls = async () =>
      (await fs.readFile(fake + '.log', 'utf8'))
        .trim()
        .split('\n')
        .reduce((o, l) => {
          const k = l.split(' ')[0];
          o[k] = (o[k] || 0) + 1;
          return o;
        }, {});
  const log = async () => (await fs.readFile(fake + '.log', 'utf8')).trim().split('\n');
  /** the events of a kind, as they come, until stop() */
  const listen = (name) => {
    const c = new AbortController(),
      got = [];
    (async () => {
      try {
        let text = '';
        for await (const b of (await fetch(base + '/api/events', { signal: c.signal })).body) {
          text += Buffer.from(b);
          const whole = text.split('\n\n');
          text = whole.pop();
          for (const m of whole) if (m.startsWith('event: ' + name + '\n')) got.push(m);
        }
      } catch {}
    })();
    return { got, stop: () => c.abort() };
  };
  const until = async (f, ms = 6000) => {
      for (const e = Date.now() + ms; Date.now() < e; await wait(60)) {
        const x = await f().catch(() => null);
        if (x) return x;
      }
      assert.fail('waited too long for ' + f);
    },
    day = (s) => async () => (await get('/api/day')).day?.stocks[s];
  try {
    await start();
    await save();
    await fn({ set, get, save, calls, log, listen, until, day, data, start, stop, base });
  } finally {
    await stop();
    await fs.chmod(data, 0o700).catch(() => {});
    await fs.rm(dir, { recursive: true, force: true });
  }
}
const X = { close: 100, price: 102 };
/* four servers at a time: most of a test is waiting */
describe('prices on a real server', { concurrency: 4 }, () => {
  test('a block page from Yahoo never wipes the saved prices, and neither does a delisting', () =>
    run({ AAA: X }, async ({ set, get, until, data }) => {
      const file = path.join(data, 'prices/AAA.json'),
        read = () => fs.readFile(file, 'utf8').then(JSON.parse);
      await until(async () => (await read()).a);
      const old = async () => {
        const c = await read();
        await fs.writeFile(file, JSON.stringify({ ...c, fetched: 0 }));
      };
      await set({ AAA: X }, { chart: '403' });
      await old();
      await get('/api/prices?s=AAA');
      assert.equal((await read()).a.last, 102);
      await set({ BBB: X });
      await old();
      assert.equal((await get('/api/prices?s=AAA')).stocks.AAA.last, 102);
      assert.deepEqual((await get('/api/prices?s=ZZZ')).missing, ['ZZZ']);
    }));
  test('a stock that has been sold gets its history, but no prices of the day', () =>
    run(
      { AAA: X, OLD: X },
      async ({ save, get, until, day }) => {
        await save(['AAA'], ['OLD']);
        await until(day('AAA'));
        /* the clock is fast, so the server only waits 25 ms for it */
        await until(async () => (await get('/api/portfolio')).prices.OLD?.k.length);
        assert.equal(await day('OLD')(), undefined);
      },
      { portfolio: ['AAA'] },
    ));
  test('26 symbols: the curve comes in groups of 20, and the dollar is there', () => {
    const s = Object.fromEntries(Array.from({ length: 25 }, (_, i) => ['S' + (i + 10), X]));
    return run(s, async ({ until, day, log }) => {
      await until(day('S34'));
      assert.ok(await day('USDDKK=X')());
      assert.ok((await day('S34')()).p.length > 1);
      const groups = (await log()).filter((l) => l.startsWith('spark')).map((l) => +l.split(' ')[2]);
      assert.ok(groups.length >= 2);
      groups.forEach((n, i) => assert.equal(n, i % 2 ? 6 : 20, groups.join()));
    });
  });
  test('no prices to be had: the board is answered at once, and hears it when they come', () =>
    run(
      { AAA: X },
      async ({ set, get, listen, until }) => {
        const t = performance.now(),
          first = await get('/api/portfolio');
        assert.ok(performance.now() - t < 2000, 'it took ' + (performance.now() - t));
        assert.equal(first.state.mark, 'AAA');
        assert.deepEqual(first.waiting.sort(), ['AAA', 'USDDKK=X']);
        assert.deepEqual(first.prices, {});
        const l = listen('prices');
        await set({ AAA: X });
        await until(() => Promise.resolve(l.got.length), 15000);
        const then = await until(async () => {
          const r = await get('/api/portfolio');
          return !r.waiting.length && r;
        }, 15000);
        assert.equal(then.prices.AAA.last, 102);
        l.stop();
      },
      { mode: { chart: '429' }, speed: 20 },
    ));
  test('a board that was given old prices hears it when the fresh ones are here, and only then', () =>
    run({ AAA: X }, async ({ set, get, listen, until, data }) => {
      const file = path.join(data, 'prices/AAA.json'),
        read = () => fs.readFile(file, 'utf8').then(JSON.parse),
        old = async () => fs.writeFile(file, JSON.stringify({ ...(await read()), fetched: 0 }));
      await until(async () => (await read()).a);
      await until(async () => !(await get('/api/portfolio')).waiting.length);
      await wait(300);
      const l = listen('prices');
      await wait(200);
      await old();
      await get('/api/portfolio');
      await until(async () => (await read()).fetched);
      await wait(200);
      assert.equal(l.got.length, 0, 'the same price is no news');
      await set({ AAA: { close: 100, price: 160 } });
      await old();
      assert.equal((await get('/api/portfolio')).prices.AAA.last, 102, 'nobody waits for it');
      await until(() => Promise.resolve(l.got.length));
      assert.equal((await get('/api/portfolio')).prices.AAA.last, 160);
      l.stop();
    }));
  test('a clock that is set back does not stop the prices', () =>
    run(
      { AAA: X },
      async ({ set, until, day }) => {
        await until(day('AAA'));
        await wait(1000);
        await set({ AAA: { close: 100, price: 111 } }, { quote: 'empty' });
        await until(async () => (await day('AAA')()).price === 111, 8000);
      },
      { ahead: 6 * 36e5 },
    ));
  test('empty answers grow old', () =>
    run({ AAA: X }, async ({ set, until, day, get }) => {
      await until(day('AAA'));
      await set({ AAA: X }, { quote: 'empty', spark: 'empty' });
      await wait(500);
      const a = (await get('/api/day')).day.fetched;
      await wait(1500);
      const o = await get('/api/day');
      assert.equal(o.day.fetched, a);
      assert.ok(o.clock - a > 12e4);
    }));
  test('when the quick prices are refused, Yahoo is asked less and not more', () =>
    run(
      { AAA: X },
      async ({ until, day, calls }) => {
        await until(day('AAA'));
        await wait(5000);
        const c = await calls();
        assert.ok(c.quote <= 6, 'quote ' + c.quote);
        assert.ok(c.spark <= 9, 'spark ' + c.spark);
      },
      { mode: { quote: '429' } },
    ));
  test('an unknown symbol does not make the server ask all the time', () =>
    run(
      { AAA: X },
      async ({ until, day, calls }) => {
        await until(day('AAA'));
        await wait(4000);
        assert.ok((await calls()).spark <= 4);
      },
      { portfolio: ['AAA', 'GONE'] },
    ));
  test('a real halving is shown, and a split on the list is not', () =>
    run({ AAA: { close: 100, price: 50 }, BBB: { close: 300, price: 100, split: 3 } }, async ({ until, day }) => {
      await until(async () => (await day('AAA')())?.price === 50);
      const b = await day('BBB')();
      assert.equal(b.price, 300);
      assert.ok(b.split);
    }));
  test('a damaged portfolio file: the previous one is used and is not lost', () =>
    run({ AAA: X }, async ({ save, get, stop, start, data }) => {
      await save();
      await stop();
      const f = path.join(data, 'portfolio.json');
      await fs.writeFile(f, (await fs.readFile(f, 'utf8')).slice(0, 40));
      await start();
      assert.equal((await get('/api/portfolio')).state.mark, 'AAA');
      await save(['AAA', 'BBB']);
      assert.equal(JSON.parse(await fs.readFile(path.join(data, 'portfolio.previous.json'), 'utf8')).mark, 'AAA');
    }));
  test('a card that cannot be written to does not stop the screens', () =>
    run({ AAA: X }, async ({ until, day, data, base }) => {
      await until(day('AAA'));
      await wait(300);
      await fs.chmod(data, 0o500);
      const c = new AbortController();
      setTimeout(() => c.abort(), 2000);
      let n = 0;
      try {
        for await (const b of (await fetch(base + '/api/events', { signal: c.signal })).body)
          n += (
            Buffer.from(b)
              .toString()
              .match(/event: day/g) || []
          ).length;
      } catch {}
      assert.ok(n >= 3, 'got ' + n);
    }));
  test('a report is out when Yahoo has the result, and not before', () =>
    run(
      { AAA: { close: 100, price: 102, report: { at: '2027-01-20T21:00:00Z' } }, BBB: X },
      async ({ until, get, set, day, calls }) => {
        await until(day('AAA'));
        const see = async () => (await get('/api/day')).day;
        assert.equal((await see()).earnings.AAA.when, 'after');
        await wait(1000);
        assert.equal((await calls()).quoteSummary, undefined, 'nobody asks before the close');
        await until(async () => (await calls()).quoteSummary >= 1, 9000);
        assert.deepEqual((await see()).out, {});
        await set({
          AAA: { close: 100, price: 91, report: { at: '2027-01-20T21:00:00Z', out: '2027-01-20T21:01:00Z' } },
          BBB: X,
        });
        const d = await until(async () => {
          const d = await see();
          return d.out?.AAA && d;
        }, 9000);
        assert.equal(d.out.AAA, Date.parse('2027-01-20T21:01:00Z'));
        assert.equal(d.out.BBB, undefined);
        const n = (await calls()).quoteSummary;
        await wait(1500);
        assert.equal((await calls()).quoteSummary, n, 'and never again');
      },
      { speed: 1800 },
    ));
  test('sold-only stocks stay cached for 7 days while active holdings refresh after 6 hours', () =>
    run(
      { AAA: X, OLD: X },
      async ({ save, set, get, until, data }) => {
        await save(['AAA'], ['OLD']);
        const file = (s) => path.join(data, `prices/${s}.json`),
          read = (s) => fs.readFile(file(s), 'utf8').then(JSON.parse);
        await until(async () => (await read('AAA')).a && (await read('OLD')).a);
        const now = (await read('AAA')).fetched;
        /* age both: AAA to 7h (stale for active 6h TTL), OLD to 1d (still fresh for sold 7d TTL) */
        await fs.writeFile(file('AAA'), JSON.stringify({ ...(await read('AAA')), fetched: now - 7 * 36e5 }));
        await fs.writeFile(file('OLD'), JSON.stringify({ ...(await read('OLD')), fetched: now - 24 * 36e5 }));
        await set({ AAA: { close: 100, price: 155 }, OLD: { close: 100, price: 188 } });
        await get('/api/portfolio');
        await until(async () => (await read('AAA')).a.last === 155);
        await wait(250);
        assert.equal((await read('OLD')).a.last, 102, 'sold symbol kept cached under 7d TTL');
      },
      { portfolio: ['AAA'] },
    ));
  test('SSE streams send real ping events every 30s', () =>
    run({ AAA: X }, async ({ listen, until }) => {
      const l = listen('ping');
      await until(() => Promise.resolve(l.got.length > 0), 4000);
      assert.equal(l.got[0], 'event: ping\ndata: 1');
      l.stop();
    }));
});
