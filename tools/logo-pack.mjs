// Builds js/logo-pack.js: lettering for the companies with custom themes, so that the page can show them without a server too. Run: node tools/logo-pack.mjs
// Only files that Wikimedia Commons lists as public domain (text logos) are included. Source and licence are written beside each one. The names are still the companies' trademarks.
import { writeFileSync } from 'node:fs';
import { KNOWN } from '../js/portfolio/stocks.js';
import { findLogo, clean, UA } from './logo.mjs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/* Public-domain Wikimedia Commons wordmark fallbacks when Wikidata's primary P154 candidate is non-PD (e.g. NVDA's Apache-licensed eye+text file vs its PD text wordmark) */
const PD_FILE = {
  NVDA: 'Nvidia_logo.svg',
};

async function fetchCommonsPd(file) {
  const h = { 'User-Agent': UA };
  const u =
    'https://commons.wikimedia.org/w/api.php?format=json&formatversion=2&action=query&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiextmetadatafilter=License|LicenseShortName&titles=' +
    encodeURIComponent('File:' + file);
  const j = await (await fetch(u, { headers: h })).json();
  const info = j.query?.pages?.[0]?.imageinfo?.[0];
  if (!info?.url) return { refused: 'missing on Commons' };
  const licence = info.extmetadata?.LicenseShortName?.value || info.extmetadata?.License?.value || '';
  if (!/^(public domain|cc0)/i.test(licence)) return { refused: licence || 'not PD' };
  const svg = await (await fetch(info.url, { headers: h })).text();
  const c = clean(svg);
  if (c.refused) return c;
  return {
    ...c,
    file,
    side: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file),
    licence,
  };
}

const out = {};
for (const s of ['SPCX', 'TSLA', 'PLTR', 'ANT', 'NVDA', 'GOOGL', 'GOOG', 'AMZN']) {
  const k = KNOWN.find((a) => a.sym === s);
  let r = PD_FILE[s]
    ? await fetchCommonsPd(PD_FILE[s])
    : await findLogo({ ticker: s, name: k.name, isin: k.isin });
  if (!r.svg || !/^(public domain|cc0)/i.test(r.licence)) {
    console.log(s, 'is left out:', r.refused || r.licence);
    process.exitCode = 1;
    continue;
  }
  out[s] = { name: k.name, source: r.side, licence: r.licence, svg: r.svg };
  console.log(s, r.file, r.ratio + ':1', r.licence);
  await wait(1200);
}
if (!process.exitCode)
  writeFileSync(
    new URL('../js/logo-pack.js', import.meta.url),
    `// Built by tools/logo-pack.mjs on ${new Date().toISOString().slice(0, 10)}. The shapes are from Wikimedia Commons, where the files are listed as public domain.\n// Names and logos are trademarks belonging to the companies. They are only used to show who is reporting.\nexport const LOGO_PACK=${JSON.stringify(out, null, 1)};\n`,
  );
