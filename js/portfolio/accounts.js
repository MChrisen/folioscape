// Accounts: where a trade was made. Saxo and Nordnet keep the ids they have always had; any other account's id is simply its name.
import { t } from '../i18n.js';
export const OWN = 'own'; /* typed in by hand, with no account named */
export const accountName = (id) => ({ saxo: 'Saxo', nordnet: 'Nordnet', [OWN]: t('account.own') })[id] || id;
export const NAME_MAX = 30;
/** The id for a name someone has typed. Case and spaces make no difference to an account that is already known */
export function accountId(name, known = []) {
  const n = String(name ?? '')
      .replace(/[\u0000-\u001f<>|]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, NAME_MAX),
    k = n.toLowerCase();
  if (!n || k === accountName(OWN).toLowerCase()) return OWN;
  if (k === 'saxo' || k === 'saxo bank') return 'saxo';
  if (k === 'nordnet') return 'nordnet';
  return known.find((x) => x.toLowerCase() === k) || n;
}
/** Every account in a stored portfolio */
export const accountsIn = (state) => [
  ...new Set([
    ...(state.files || []).flatMap((f) => f.lines.map((l) => l.m)),
    ...(state.manual || []).map((m) => m.account),
  ]),
];
