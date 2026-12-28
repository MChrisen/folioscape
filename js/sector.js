// Which kind of company is it? Pure rules without network, shared by the server (tools/sector.mjs) and the page.
// The answer is one of the pictures in js/themes/general/sectors.js, 'neutral' when nobody knows, or 'fund' for things that have no earnings (funds, crypto, currency).
/* a few that Yahoo files under something the picture would get wrong */
const OVERRIDE = {
  'VWS.CO': 'energy',
  'NDX1.DE': 'energy',
  'ENR.DE': 'energy',
  GEV: 'energy',
  BE: 'energy',
  COIN: 'finance',
  MSTR: 'finance',
  HOOD: 'finance',
  XYZ: 'finance',
  'NSIS-B.CO': 'materials',
};
/* industry decides first, because the sectors are broad: "Technology" is both chips and software */
const INDUSTRY = [
  [
    /semiconductor|computer hardware|consumer electronics|electronic components|communication equipment|electronics & computer|scientific & technical/i,
    'chips',
  ],
  [/solar|renewable|uranium/i, 'energy'],
  [/oil|gas(?!oline)|coal/i, 'oil'],
  [/auto manufacturers|auto parts|truck|railroad|marine|airlines|aerospace/i, 'industry'],
  [/reit|real estate/i, 'finance'],
  [/drug|biotech|medical|health|diagnostics/i, 'health'],
  [/building|lumber|steel|mining|gold|copper|chemical|paper/i, 'materials'],
];
const SECTOR = {
  technology: 'software',
  'communication services': 'software',
  healthcare: 'health',
  'financial services': 'finance',
  'real estate': 'finance',
  energy: 'oil',
  utilities: 'energy',
  industrials: 'industry',
  'consumer cyclical': 'consumer',
  'consumer defensive': 'consumer',
  'basic materials': 'materials',
};
/** raw: {type, sector, industry} as Yahoo's search gives them, or null when it has not been looked up */
export function kindOf(sym, raw) {
  if (OVERRIDE[sym]) return OVERRIDE[sym];
  if (!raw) return 'neutral';
  if (raw.type && raw.type !== 'EQUITY') return 'fund';
  /* gas utilities are utilities, not oil */ const i = raw.industry || '',
    s = (raw.sector || '').toLowerCase();
  if (s === 'utilities') return 'energy';
  for (const [r, k] of INDUSTRY) if (r.test(i)) return k;
  return SECTOR[s] || 'neutral';
}
/* well-known shares, for the page without a server */
const KNOWN = {
  chips: 'NVDA AMD AVGO TSM ASML ASML.AS INTC QCOM MU ARM AAPL',
  software: 'MSFT GOOGL GOOG META NFLX SNOW CRWD SPOT DIS AMC ORCL ADBE CRM SAP.DE',
  health: 'NOVO-B.CO NVO LLY JNJ PFE MRK UNH GMAB.CO COLO-B.CO',
  finance: 'BRK-B JPM V MA PYPL SOFI LMND DANSKE.CO O OHI BAC GS',
  energy: 'ORSTED.CO NEE ENPH FSLR',
  oil: 'XOM CVX SHEL BP EQNR.OL',
  industry: 'MAERSK-B.CO DSV.CO UBER CAT BA GE NIO F GM',
  consumer: 'AMZN KO PEP COST ABNB GME PTON CARL-B.CO PNDORA.CO WMT MCD NKE',
  materials: 'MP LIN FCX RIO',
  fund: 'SPIUSGKL.CO SPIDJWKL.CO SPIEMIKL.CO SPIC25KL.CO QDVE.DE IUSA.DE SXR8.DE EUNL.DE BTC-USD ETH-USD',
};
const TABLE = new Map(Object.entries(KNOWN).flatMap(([k, l]) => l.split(' ').map((s) => [s, k])));
export const known = (sym) => OVERRIDE[sym] || TABLE.get(sym) || null;
