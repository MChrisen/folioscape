// Days for js/memory.js: which days the followed exchange was open.
export { tradingDay } from './time.js';
export const plusDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
