// The names and symbols of the stocks. The ISIN is the identity; the symbol is only for looking up prices.

// Known stocks: ISIN, symbol at Yahoo, the name people use. Public information, a broad selection.
const LIST = `US88160R1014 TSLA Tesla
US69608A1088 PLTR Palantir
US84615Q1031 SPCX SpaceX
US03703U1079 ANT Anthropic
US0079031078 AMD AMD
US67066G1040 NVDA NVIDIA
US0378331005 AAPL Apple
US5949181045 MSFT Microsoft
US0231351067 AMZN Amazon
US02079K3059 GOOGL Alphabet A
US02079K1079 GOOG Alphabet C
US30303M1027 META Meta
US64110L1061 NFLX Netflix
US11135F1012 AVGO Broadcom
US8740391003 TSM TSMC
USN070592100 ASML ASML
NL0010273215 ASML.AS ASML
US4581401001 INTC Intel
US7475251036 QCOM Qualcomm
US5951121038 MU Micron
US0420682058 ARM Arm
US0846707026 BRK-B Berkshire B
US46625H1005 JPM JPMorgan
US92826C8394 V Visa
US57636Q1040 MA Mastercard
US1912161007 KO Coca-Cola
US7134481081 PEP PepsiCo
US4781601046 JNJ Johnson & Johnson
US22160K1051 COST Costco
US2546871060 DIS Disney
US70450Y1038 PYPL PayPal
US19260Q1076 COIN Coinbase
US90353T1007 UBER Uber
US0090661010 ABNB Airbnb
LU1778762911 SPOT Spotify
US8334451098 SNOW Snowflake
US22788C1053 CRWD CrowdStrike
US7707001027 HOOD Robinhood
US36467W1099 GME GameStop
US00165C3025 AMC AMC
US83406F1021 SOFI SoFi
US8522341036 XYZ Block
US52567D1072 LMND Lemonade
US5533681012 MP MP Materials
US62914V1061 NIO Nio
US70614W1009 PTON Peloton
US7561091049 O Realty Income
US6819361006 OHI Omega Healthcare
DK0062498333 NOVO-B.CO Novo Nordisk
DK0010244508 MAERSK-B.CO Mærsk B
DK0060079531 DSV.CO DSV
DK0061539921 VWS.CO Vestas
DK0060094928 ORSTED.CO Ørsted
DK0010274414 DANSKE.CO Danske Bank
DK0010181759 CARL-B.CO Carlsberg
DK0060252690 PNDORA.CO Pandora
DK0010272202 GMAB.CO Genmab
DK0060448595 COLO-B.CO Coloplast
DK0060336014 NSIS-B.CO Novonesis
DK0010298272 SPIUSGKL.CO Sparindex USA Growth
DK0010297464 SPIDJWKL.CO Sparindex World
DK0060300762 SPIEMIKL.CO Sparindex Emerging Markets
DK0060442556 SPIC25KL.CO Sparindex C25
IE00B3WJKG14 QDVE.DE iShares S&P 500 IT
IE0031442068 IUSA.DE iShares S&P 500
IE00B5BMR087 SXR8.DE iShares Core S&P 500
IE00B4L5Y983 EUNL.DE iShares Core MSCI World`;
export const KNOWN = LIST.split('\n').map((l) => {
  const [isin, sym, ...n] = l.split(' ');
  return { isin, sym, name: n.join(' ') };
});
const FROM_ISIN = new Map(KNOWN.map((a) => [a.isin, a])),
  FROM_SYM = new Map(KNOWN.map((a) => [a.sym, a]));
export const known = (isin, sym) => FROM_ISIN.get(isin) || FROM_SYM.get(sym) || null;

// ISIN changes that the broker writes nothing about: old, new, new shares per old. Mergers and the other changes are found by working it out, see engine.js.
export const SHIFT = [['DK0060534915', 'DK0062498333', 2]];

// Saxo's exchange codes and the suffix Yahoo uses
const SUFFIX = {
    xetr: '.DE',
    xfra: '.F',
    xcse: '.CO',
    xsto: '.ST',
    xosl: '.OL',
    xhel: '.HE',
    xams: '.AS',
    xpar: '.PA',
    xbru: '.BR',
    xlis: '.LS',
    xmil: '.MI',
    xmad: '.MC',
    xlon: '.L',
    xswx: '.SW',
    xvtx: '.SW',
    xtse: '.TO',
    xhkg: '.HK',
  },
  USA = new Set(['xnas', 'xnys', 'xase', 'arcx', 'bats', 'xngs', 'xnms', 'xncm']);
/** TSLA:xnas → TSLA · NOVOb:xcse → NOVO-B.CO · TL0:xetr → TL0.DE */
export function yahoo(sym) {
  if (!sym) return null;
  let [t, b = ''] = sym.trim().split(':');
  b = b.toLowerCase();
  if (!t || /[/\s]/.test(t)) return null;
  t = t
    .replace(/^([A-Z0-9]+)([a-z])$/, '$1-$2')
    .replace(/[._]/g, '-')
    .toUpperCase();
  return USA.has(b) || !b ? t : SUFFIX[b] ? t + SUFFIX[b] : null;
}
export const american = (sym) => USA.has((sym || '').split(':')[1]?.toLowerCase());

/** Saxo writes a new symbol and delisting into the name itself: "**See XYZ:xnys (Block Inc.)", "*Delisted 20250303 (Matterport Inc.)" */
export function namePlate(raw) {
  const s = (raw || '').trim(),
    m = s.match(/^\*+\s*(See\s+(\S+)|Delisted\s+(\d{4})(\d{2})(\d{2}))?\s*\(?(.*?)\)?$/i);
  if (!s.startsWith('*') || !m) return { name: s };
  return {
    name: m[6] || s.replace(/^\*+/, ''),
    newestSym: m[2] || null,
    delisted: m[3] ? `${m[3]}-${m[4]}-${m[5]}` : null,
  };
}
const HALE =
  /[\s,]+(inc|incorporated|corp|corporation|co|company|ltd|limited|plc|pbc|a\/s|ab|asa|oyj|n\.?v|s\.?a|se|ag|holdings?|hold|group|technologies|kl|adr|class [a-c]|common stock)\.?$/i;
/** "Space Exploration Technologies Corp. - SpaceX" → SpaceX · "Peloton Interactive Inc." → Peloton Interactive */
export function shortName(full, isin, sym) {
  const k = known(isin, sym);
  if (k) return k.name;
  let s = namePlate(full).name.replace(/\s+-\s+(adr|gdr|class\s\w)\b.*$/i, '');
  const d = s.split(/\s+-\s+/);
  if (d.length === 2 && d[1].length < d[0].length && d[1].length > 2) s = d[1];
  for (let i = 0; i < 4; i++) {
    const t = s.replace(HALE, '').trim();
    if (t === s || t.length < 2) break;
    s = t;
  }
  return s || sym || isin || 'Ukendt aktie';
}
