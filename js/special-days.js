// Which special element belongs to the day. A pure function, so it can be tried out in test/special-days.test.mjs. The drawing is in special.js.
import { t } from './i18n.js';
/* P: writes a percentage · x: d (result now), low (the day's lowest so far), record, earnings, night, calm (the swing since the open, only after two hours),
   now: the element already on show. It stays a little past its limit, so a day that hovers around it does not switch the element on and off */
export function rule(x, P) {
  if (Math.round(x.d * 100) <= -700 || (x.now === 'waterspout' && x.d <= -6.5))
    /* the limit counts for the number people read: -6.996 is shown as -7.00 */ return [
      'waterspout',
      t('event.waterspout'),
    ];
  if (x.record && (x.d > 0 || x.night)) return ['record', t('event.record')];
  if (x.low <= -1 && (x.d >= 0.1 || (x.now === 'rainbow' && x.d > 0)) && !x.night)
    return ['rainbow', t('event.rainbow', { percent: P(x.low) })];
  if (x.christmas) return ['christmas', t('event.christmas')];
  if (x.earnings) return ['earnings', ''];
  if (Math.abs(x.d) < 0.15 && x.calm < 0.5) return ['fog', t('event.fog')];
  return ['', ''];
}
