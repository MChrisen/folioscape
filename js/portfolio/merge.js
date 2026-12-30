// Two settings pages changed the same portfolio. The one that saves last lays its own changes on top of what the other one saved,
// instead of putting back everything as it was when the page was opened.
import { contains } from './engine.js';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b),
  MAPS = ['split', 'paid', 'price', 'became', 'seen', 'found'];
/** from: what both pages started with · mine: this page's draft · theirs: what is saved now
    → {state, clashes}. clashes: what both have changed, each in its own way: [{kind, key, name}]. Mine stands in the state, so nothing that was just typed is lost */
export function merge(from, mine, theirs) {
  const clashes = [];
  const map = (kind, a = {}, b = {}, c = {}, ask = true) => {
    const out = { ...c };
    for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
      if (same(a?.[k], b?.[k])) continue; /* not touched here */
      if (ask && !same(c?.[k], a?.[k]) && !same(c?.[k], b?.[k])) clashes.push({ kind, key: k });
      if (b?.[k] === undefined) delete out[k];
      else out[k] = b[k];
    }
    return out;
  };
  const byId = (l) => new Map((l || []).map((x) => [x.id, x])),
    A = byId(from.manual),
    B = byId(mine.manual),
    C = byId(theirs.manual);
  for (const id of new Set([...A.keys(), ...B.keys()])) {
    const a = A.get(id),
      b = B.get(id),
      c = C.get(id);
    if (same(a, b)) continue;
    if (!same(c, a) && !same(c, b)) clashes.push({ kind: 'manual', key: id, name: (b || c || a).name });
    b ? C.set(id, b) : C.delete(id);
  }
  /* a file is never changed, only read in and put aside, so its contents are its name */
  const has = (l, f) => l.some((x) => same(x, f)),
    gone = from.files.filter((f) => !has(mine.files, f)),
    added = mine.files.filter((f) => !has(from.files, f));
  let files = theirs.files.filter((f) => !has(gone, f));
  for (const f of added) {
    if (files.some((x) => contains(x, f))) continue;
    files = files.filter((x) => !contains(f, x));
    files.push(f);
  }
  const corrections = { ...theirs.corrections };
  for (const k of MAPS)
    corrections[k] = map(
      k,
      from.corrections[k],
      mine.corrections[k],
      theirs.corrections[k],
      !['seen', 'found'].includes(k),
    );
  return {
    state: {
      ...theirs,
      files,
      manual: [...C.values()],
      corrections,
      earnings: map('earnings', from.earnings, mine.earnings, theirs.earnings),
      hidden: map('hidden', from.hidden, mine.hidden, theirs.hidden),
      labels: map('labels', from.labels, mine.labels, theirs.labels),
      mappings: map('mappings', from.mappings, mine.mappings, theirs.mappings, false),
    },
    clashes,
  };
}
