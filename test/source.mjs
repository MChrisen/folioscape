// The source of a file for tests that search in it, without the white space round the signs, so the layout of the code does not matter.
import { readFileSync } from 'node:fs';
export const dense = (file) =>
  readFileSync(file, 'utf8')
    .replace(/\s*([{}()[\],:;?=&|!<>])\s*/g, '$1')
    .replace(/,([}\])])/g, '$1');
