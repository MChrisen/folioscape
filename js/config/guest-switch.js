// Guest mode on the settings page: one switch near the top, optional indefinite duration, and a phone-only amount mask.
import { t, clock } from '../i18n.js';
import { localTime } from '../time.js';
import { isGuest, guestUntil, ENDS_AT, receive, setGuest } from '../guest.js';
import { hasPin } from '../settings.js';
import { SERVER } from '../portfolio/store.js';
import { request } from '../request.js';
const end = () => (guestUntil() ? localTime(guestUntil()).clock : clock(ENDS_AT));
export const isGuestIndefinite = () => isGuest() && !guestUntil();
/** Switches guest mode on or off, optionally indefinitely until turned off manually. */
export async function setGuestMode(on, { indefinite = false } = {}) {
  if (SERVER) {
    const body = on ? { on: true, indefinite: !!indefinite } : { on: false };
    const state = await request('api/guest', { method: 'PUT', body });
    receive(state);
    return state;
  }
  await setGuest(on, { indefinite: !!indefinite });
  return { on: isGuest(), until: guestUntil(), indefinite: isGuestIndefinite() };
}
/** open: may other devices on the network still see the amounts on this page? */
function meaning() {
  if (!isGuest()) return t('guest.off', { time: end() });
  const open = SERVER && !hasPin();
  const base = isGuestIndefinite() ? t('guest.onIndefinite') : t('guest.on', { time: end() });
  return base + (open ? ' ' + t('guest.noPin') : '');
}
export const guestSwitch = ({ hideLocal = false, showLocalToggle = true } = {}) => {
  const on = isGuest(),
    indef = isGuestIndefinite();
  const pills = on
    ? `<div class="guest-pills" role="group" aria-label="${t('guest.duration')}"><button type="button" class="pill${!indef ? ' is-active' : ''}" data-g="guestTimed" data-f="guestTimed" aria-pressed="${!indef}">${t('guest.tonight', { time: clock(ENDS_AT) })}</button><button type="button" class="pill${indef ? ' is-active' : ''}" data-g="guestIndefinite" data-f="guestIndefinite" aria-pressed="${indef}">${t('guest.indefinite')}</button></div>`
    : '';
  const local = showLocalToggle
    ? `<label class="toggle guest-local"><input type="checkbox" role="switch" data-hide-local data-f="hideLocal"${hideLocal ? ' checked' : ''}><span><b>${t('guest.local')}</b><small>${t('guest.local.hint')}</small></span></label>`
    : '';
  return `<div class="guest"><label class="toggle"><input type="checkbox" role="switch" data-guest data-f="guest"${on ? ' checked' : ''}><span><b>${t('guest')}</b><small>${meaning()}</small></span></label>${pills}${local}</div>`;
};
/** What the settings show on the board itself while guests are looking: no numbers, and the way back */
export const guestCover = () =>
  `<p class="large">${t('guest.cover')}</p><p class="help">${isGuestIndefinite() ? t('guest.onIndefinite') : t('guest.on', { time: end() })}</p><button class="primary" data-g="guestOff" data-f="guestOff">${t('guest.stop')}</button>`;
