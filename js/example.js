// A made-up example that the board shows until you have added your own files. It goes through the same engine as the real files.
import { fridayOf, weekNr } from './portfolio/prices.js';
import { setBase } from './currency.js';
import { parseTickerParam, buildTickerPortfolio } from './demo-tickers.js';
/* [ISIN, symbol, [[date, number of shares], …]]: minus is a sale. The prices are invented too, see tools/example-prices.mjs */
const TRADES = [
  [
    'US88160R1014',
    'TSLA',
    [
      ['2020-10-16', 27],
      ['2021-03-12', 27],
      ['2021-11-26', 12],
      ['2022-05-27', 36],
      ['2022-10-21', 24],
      ['2023-01-06', 30],
      ['2023-06-02', 18],
      ['2024-04-19', 30],
      ['2024-11-01', 20],
      ['2025-03-14', 60],
      ['2025-06-06', 22],
      ['2026-06-19', -24],
      ['2026-11-06', -20],
    ],
  ],
  [
    'US69608A1088',
    'PLTR',
    [
      ['2021-02-19', 120],
      ['2021-11-12', 60],
      ['2022-05-13', 90],
      ['2023-05-19', -110],
      ['2024-10-04', -50],
      ['2025-08-22', -35],
    ],
  ],
  [
    'US84615Q1031',
    'SPCX',
    [
      ['2026-06-19', 80],
      ['2026-08-14', 70],
      ['2026-11-06', 75],
    ],
  ],
  ['US03703U1079', 'ANT', [['2026-12-11', 30]]],
  [
    'US0378331005',
    'AAPL',
    [
      ['2020-09-11', 40],
      ['2021-07-16', 20],
      ['2022-10-21', -60],
    ],
  ],
  [
    'US67066G1040',
    'NVDA',
    [
      ['2020-12-04', 48],
      ['2021-12-03', -24],
      ['2022-01-14', -24],
    ],
  ],
  [
    'US2546871060',
    'DIS',
    [
      ['2021-01-15', 30],
      ['2022-04-22', -30],
    ],
  ],
  [
    'US70450Y1038',
    'PYPL',
    [
      ['2021-03-19', 18],
      ['2022-02-11', -18],
    ],
  ],
];
export function example(market) {
  const isServer = globalThis.document?.documentElement.dataset.server !== undefined;
  if (!isServer) {
    const custom = parseTickerParam(globalThis.location?.search || '');
    if (custom) {
      if (custom.currency) {
        setBase(custom.currency);
        market.base = custom.currency;
      }
      return buildTickerPortfolio(market, custom);
    }
  }
  const lines = [];
  let id = 0;
  for (const [isin, sym, h] of TRADES) {
    const s = market.series(sym);
    for (const [date, n] of h) {
      const price = market.price(sym, date),
        money = Math.abs(n) * price * market.rate(s.v, 'DKK', date);
      lines.push({
        m: sym === 'PLTR' ? 'nordnet' : 'saxo',
        account: 'example',
        id: String(++id),
        date,
        kind: n > 0 ? 'buy' : 'sell',
        isin,
        sym: sym + ':xnas',
        quantity: Math.abs(n),
        price,
        currency: s.v,
        money: n > 0 ? -money * 1.001 : money * 0.999,
        text: 'Example ' + id,
      });
    }
  }
  return {
    version: 1,
    files: [
      { broker: 'saxo', from: '2020-09-11', to: fridayOf(weekNr('2026-12-11')), rows: lines.length, others: [], lines },
    ],
    corrections: {},
    earnings: {},
  };
}
