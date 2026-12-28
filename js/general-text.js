// The words the board uses about earnings and big days, in the chosen language. The texts themselves are in js/i18n/board-*.js.
// Everything is looked up when it is asked for, because the language is not known yet when this file is read.
import { t, has } from './i18n.js';
export const SECTORS = [
  'chips',
  'software',
  'health',
  'finance',
  'energy',
  'oil',
  'industry',
  'consumer',
  'materials',
  'neutral',
];
/** "Oil and gas" for 'oil', null for a kind nobody knows */
export const sectorName = (k) => (SECTORS.includes(k) ? t('sector.' + k) : null);
/* the rows under the clock, at most about 26 characters each. n: a name or a number, p: a percentage as text */
export const CAPTION = {
  get today() {
    return t('row.today');
  },
  get tomorrow() {
    return t('row.tomorrow');
  },
  get next() {
    return t('row.next');
  },
  /* how far today's reports are. s: 'out', 'before', 'after' or null, see report-status.js */
  status: (s, n) =>
    s === 'out'
      ? t('row.out', { n })
      : t(s === 'before' ? 'row.beforeOpen' : s === 'after' ? 'row.afterClose' : 'row.today'),
  someOut: (k, n) => t('row.someOut', { k, n }),
  firm: (name, s) => (s ? t('row.firm.' + s, { name }) : name),
  firmShort: (name, s) => t(s === 'out' ? 'row.firm.outShort' : 'row.firm.' + s, { name }),
  sinceClose: (percent) => t('row.sinceClose', { percent }),
  firmSinceClose: (name, percent) => t('row.firm.sinceClose', { name, percent }),
  day: (day) => t('row.day', { day }),
  later: (n) => t('row.later', { n }),
  after: (name, percent) => t('row.after', { name, percent }),
  afterShort: (name) => t('row.afterShort', { name }),
  get afterAlone() {
    return t('row.afterAlone');
  },
  manyAfter: (n, others) => t(others ? 'row.afterOthers' : 'row.afterStocks', { n }),
  one: (name, percent, yesterday) => t(yesterday ? 'row.upYesterday' : 'row.up', { name, percent }),
  rising: (names, yesterday) => t(yesterday ? 'row.rose' : 'row.rising', { names }),
  manyUp: (n, yesterday, others) =>
    t(yesterday ? (others ? 'row.othersRose' : 'row.manyRose') : others ? 'row.othersUp' : 'row.manyUp', { n }),
  companies: (n) => t('row.companies', { n }),
  and: (list, last) => t('row.and', { list, last }),
  others: (n) => t('row.others', { n }),
};
/** 'Femte dag i plus', and from the eleventh on '11. dag i plus' or '11 days up in a row' */
export const streakLine = (n) =>
  has('nth.' + n) ? t('row.streak', { nth: t('nth.' + n) }) : t('row.streakLong', { n });
