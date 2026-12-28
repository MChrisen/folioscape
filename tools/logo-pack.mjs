// Builds js/logo-pack.js: lettering for the four companies in the example, so that the page can show them without a server too. Run: node tools/logo-pack.mjs
// Only files that Wikimedia Commons lists as public domain (text logos) are included. Source and licence are written beside each one. The names are still the companies' trademarks.
import { writeFileSync } from 'node:fs';
import { KNOWN } from '../js/portfolio/stocks.js';
import { findLogo } from './logo.mjs';
const out = {};
for (const s of ['SPCX', 'TSLA', 'PLTR', 'ANT']) {
  const k = KNOWN.find((a) => a.sym === s),
    r = await findLogo({ ticker: s, name: k.name, isin: k.isin });
  if (!r.svg || !/^(public domain|cc0)/i.test(r.licence)) {
    console.log(s, 'is left out:', r.refused || r.licence);
    process.exitCode = 1;
    continue;
  }
  out[s] = { name: k.name, source: r.side, licence: r.licence, svg: r.svg };
  console.log(s, r.file, r.ratio + ':1', r.licence);
}
if (!process.exitCode)
  writeFileSync(
    new URL('../js/logo-pack.js', import.meta.url),
    `// Built by tools/logo-pack.mjs on ${new Date().toISOString().slice(0, 10)}. The shapes are from Wikimedia Commons, where the files are listed as public domain.\n// Names and logos are trademarks belonging to the companies. They are only used to show who is reporting.\nexport const LOGO_PACK=${JSON.stringify(out, null, 1)};\n`,
  );
