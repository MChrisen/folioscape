// Guest mode on the settings page: one switch near the top, and what it means right now.
import { t, clock } from '../i18n.js';
import { localTime } from '../time.js';
import { isGuest, guestUntil, ENDS_AT } from '../guest.js';
import { hasPin } from '../settings.js';
import { SERVER } from '../portfolio/store.js';
const end = () => (guestUntil() ? localTime(guestUntil()).clock : clock(ENDS_AT));
/** open: may other devices on the network still see the amounts on this page? */
function meaning() {
  if (!isGuest()) return t('guest.off', { time: end() });
  const open = SERVER && !hasPin();
  return t('guest.on', { time: end() }) + (open ? ' ' + t('guest.noPin') : '');
}
export const guestSwitch = () =>
  `<div class="guest"><label class="toggle"><input type="checkbox" role="switch" data-guest data-f="guest"${isGuest() ? ' checked' : ''}><span><b>${t('guest')}</b><small>${meaning()}</small></span></label></div>`;
/** What the settings show on the board itself while guests are looking: no numbers, and the way back */
export const guestCover = () =>
  `<p class="large">${t('guest.cover')}</p><p class="help">${t('guest.on', { time: end() })}</p><button class="primary" data-g="guestOff" data-f="guestOff">${t('guest.stop')}</button>`;
