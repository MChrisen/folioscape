// Loaded before server.mjs in the tests: a small invented Yahoo and a fast clock, so nothing leaves the machine.
// FAKE is a JSON file, read again at every call: {syms:{SYM:{close,price,cur,report:{at: 'ISO time', out: 'ISO time or missing'}}}, mode:{quote|spark|chart: 'ok'|'429'|'403'|'empty'}, ahead: ms the server's clock is ahead of Yahoo's}. Every call is logged to FAKE.log
import { readFileSync, appendFileSync } from 'node:fs';
const START = Date.parse(process.env.FAKE_NOW),
  SPEED = +process.env.FAKE_SPEED || 1,
  ahead = () => JSON.parse(readFileSync(process.env.FAKE, 'utf8')).ahead || 0,
  real = () => START + (performance.now() - t0) * SPEED,
  t0 = performance.now(),
  now = () => real() + ahead(),
  st = setTimeout,
  si = setInterval;
Date.now = () => Math.floor(now());
globalThis.setTimeout = (f, t, ...a) => st(f, t / SPEED, ...a);
globalThis.setInterval = (f, t, ...a) => si(f, t / SPEED, ...a);
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'set-cookie': 'A=1' } }),
  CUR = /=X$/;
globalThis.fetch = async (url) => {
  const u = new URL(url),
    { syms, mode = {} } = JSON.parse(readFileSync(process.env.FAKE, 'utf8')),
    rawKind = ['spark', 'quoteSummary', 'quote', 'chart', 'getcrumb'].find((k) => u.pathname.includes(k)) || 'cookie',
    kind =
      rawKind === 'quoteSummary' && u.searchParams.get('modules') === 'calendarEvents' ? 'calendarEvents' : rawKind,
    m = mode[kind] || 'ok',
    ask = (u.searchParams.get('symbols') || '').split(',').filter(Boolean),
    find = (s) => syms[s] || (CUR.test(s) ? { close: 7, price: 7, cur: 'DKK' } : null),
    s = Math.floor(real() / 1000);
  appendFileSync(process.env.FAKE + '.log', `${kind} ${m} ${ask.length}\n`);
  if (kind === 'cookie') return J({});
  if (kind === 'getcrumb') return new Response('crumb');
  if (m === '429') return J({}, 429);
  if (m === '403') return new Response('<html>no</html>', { status: 403 });
  if (m === 'empty') return J({ spark: { result: [] }, quoteResponse: { result: [] }, chart: { result: [] } });
  const known = ask.map((n) => [n, find(n)]).filter((x) => x[1]);
  if (kind === 'spark')
    return ask.length > 20
      ? J({ spark: { result: null, error: { code: 'Bad Request' } } }, 400)
      : J({
          spark: {
            result: known.map(([symbol, x]) => ({
              symbol,
              response: [
                {
                  meta: {
                    currency: x.cur || 'USD',
                    instrumentType: CUR.test(symbol) ? 'CURRENCY' : 'EQUITY',
                    regularMarketTime: s,
                    regularMarketPrice: x.price,
                    previousClose: x.close,
                  },
                  timestamp: [s - 864e2, s - 600],
                  indicators: { quote: [{ close: [x.close, x.price] }] },
                },
              ],
            })),
          },
        });
  if (kind === 'calendarEvents') {
    const x = find(decodeURIComponent(u.pathname.split('/').at(-1)));
    return J({
      quoteSummary: {
        result: [
          {
            calendarEvents: {
              earnings: {
                earningsDate: x?.report?.at ? [{ raw: Date.parse(x.report.at) / 1000 }] : [],
                isEarningsDateEstimate: false,
              },
            },
          },
        ],
      },
    });
  }
  if (kind === 'quoteSummary') {
    const x = find(decodeURIComponent(u.pathname.split('/').at(-1))),
      out = x?.report?.out;
    return J({
      quoteSummary: {
        result: [
          {
            earnings: {
              earningsChart: {
                quarterly:
                  out && Date.parse(out) <= now()
                    ? [{ actual: { raw: 1 }, reportedDate: { raw: Date.parse(out) / 1000 } }]
                    : [],
              },
            },
          },
        ],
      },
    });
  }
  const report = (x) =>
    x.report
      ? {
          earningsTimestamp: Date.parse(x.report.at) / 1000,
          earningsTimestampStart: Date.parse(x.report.at) / 1000,
          isEarningsDateEstimate: false,
        }
      : {};
  if (kind === 'quote')
    return J({
      quoteResponse: {
        result: known.map(([symbol, x]) => ({
          symbol,
          currency: x.cur || 'USD',
          quoteType: CUR.test(symbol) ? 'CURRENCY' : 'EQUITY',
          regularMarketPrice: x.price,
          regularMarketTime: s,
          regularMarketPreviousClose: x.close,
          ...report(x),
        })),
      },
    });
  const x = find(decodeURIComponent(u.pathname.split('/').at(-1)));
  if (!x) return J({ chart: { result: null, error: { code: 'Not Found' } } }, 404);
  return J({
    chart: {
      result: [
        {
          meta: { currency: x.cur || 'USD', gmtoffset: 0, regularMarketPrice: x.price, regularMarketTime: s },
          timestamp: [s - 14 * 864e2, s - 7 * 864e2, s],
          indicators: { quote: [{ close: [x.close, x.close, x.price] }] },
          events: { splits: x.split ? { a: { date: s, numerator: x.split, denominator: 1 } } : {} },
        },
      ],
    },
  });
};
