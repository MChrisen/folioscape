// The lower part of the settings page: how the board looks and counts, special days, the PIN, and the backup. Every choice here takes effect at once.
import { t, LANGUAGES, clock } from '../i18n.js';
import { BASES } from '../currency.js';
import { FLAGS } from '../flags.js';
import * as settings from '../settings.js';
import { NAME_MAX, clean } from '../settings-schema.js';
import { portfolioFault } from '../portfolio/validate.js';
import { times, nextDay, localTime } from '../time.js';
import { SERVER, setPin, forget } from '../portfolio/store.js';
import { sheet, esc, options, download, reason } from './sheet.js';
const FLAG_ORDER = [
  'dk',
  'look',
  'no',
  'fi',
  'is',
  'de',
  'nl',
  'be',
  'fr',
  'it',
  'ie',
  'pl',
  'at',
  'us',
  'plain',
  'none',
].filter((f) => f in FLAGS);
const zones = () => {
    try {
      return Intl.supportedValuesOf('timeZone');
    } catch {
      return [];
    }
  },
  zoneName = (z) => z.replace(/_/g, ' ');
export const currencyName = (c) => `${t('currency.' + c)} (${c})`;
const valueName = {
  language: (v) => LANGUAGES[v],
  base: currencyName,
  timeZone: zoneName,
  clock: (v) => t('clock.' + v),
  hemisphere: (v) => t('hemisphere.' + v),
  flag: (v) => t('flag.' + v),
};
const choices = {
  language: () => Object.keys(LANGUAGES),
  base: () => BASES,
  timeZone: () => {
    const now = settings.get().timeZone,
      z = zones();
    return z.includes(now) ? z : [now, ...z];
  },
  clock: () => ['24', '12'],
  hemisphere: () => ['north', 'south'],
  flag: () => FLAG_ORDER,
};
function select(k) {
  const c = settings.chosen()[k],
    a = settings.auto()[k],
    id = 'p-' + k;
  return `<select id="${id}" data-f="${id}" data-pref="${k}">${options([['', t('automatic', { value: k === 'base' ? t('currency.' + a) : valueName[k](a) })], ...choices[k]().map((v) => [v, valueName[k](v)])], c)}</select>`;
}
const row = (k, note = '') =>
  `<li><label for="p-${k}">${t('pref.' + k)}</label>${k === 'name' ? `<input id="p-name" data-f="p-name" data-pref="name" maxlength="${NAME_MAX}" autocomplete="off" placeholder="${esc(t('portfolio'))}" value="${esc(settings.chosen().name)}">` : select(k)}${note ? `<p class="muted">${esc(note)}</p>` : ''}</li>`;
const toggle = (k) =>
  `<li><label class="toggle"><input type="checkbox" role="switch" data-f="p-${k}" data-pref="${k}"${settings.get()[k] ? ' checked' : ''}><span>${t('pref.' + k, { from: clock(23), to: clock(6, 30) })}</span></label></li>`;

/** approx: {quantity, currencies} from the engine: how many trades had to be converted with a market rate */
export function preferencesHtml({ approx = null, problem = '' } = {}) {
  const opens = localTime(times(nextDay(new Date().toISOString().slice(0, 10))).open).clock;
  return `<section aria-labelledby="i-board" id="choice"><h2 id="i-board">${t('board')}</h2><div>${problem ? `<p class="answer" role="alert">${esc(problem)}</p>` : ''}<ul class="choices">${row('language')}${row('base', approx?.quantity ? t('pref.approx', { n: approx.quantity, currencies: approx.currencies.join(', ') }) : '')}${row('timeZone', t('pref.opens', { time: opens }))}${row('clock')}${row('name')}${row('hemisphere')}</ul><ul class="toggle-list">${toggle('nightDim')}</ul></div></section>
 <section aria-labelledby="i-days"><h2 id="i-days">${t('days')}</h2><div><ul class="toggle-list">${['visitors', 'antics', 'christmas'].map(toggle).join('')}</ul><ul class="choices">${row('flag')}</ul></div></section>
 ${SERVER ? `<section aria-labelledby="i-pin"><h2 id="i-pin">${t('pin')}</h2><div><p class="prose">${t(settings.hasPin() ? 'pin.on' : 'pin.off')}</p><p class="buttons"><button data-g="pin" data-f="pin">${t(settings.hasPin() ? 'pin.change' : 'pin.choose')}</button>${settings.hasPin() ? `<button class="text" data-g="pinoff">${t('pin.remove')}</button>` : ''}</p></div></section>` : ''}
 ${SERVER ? `<section aria-labelledby="i-copy"><h2 id="i-copy">${t('backup')}</h2><div><p class="prose">${t('backup.where.server')}</p><p class="buttons"><button data-g="copy">${t('backup.save')}</button><button data-g="fetchCopy">${t('backup.read')}</button><button class="text" data-g="deleteAll">${t('forget')}</button></p></div></section>` : ''}`;
}
/** Stores one choice. Returns a message when it could not be stored */
export async function choose(el) {
  const k = el.dataset.pref,
    v = el.type === 'checkbox' ? el.checked : k === 'name' ? el.value.trim() : el.value || null;
  try {
    await settings.save({ [k]: v });
    return '';
  } catch (e) {
    return reason(e);
  }
}

/** Asks for a new PIN. done() is called when it is in force */
export function pinSheet(root, done) {
  const D = sheet(
      root,
      `<form novalidate autocomplete="off"><h2>${t('pin.choose')}</h2><p>${t('pin.explain')}</p><div class="field"><label for="pf">${t('pin.new')}</label><input id="pf" name="pin" inputmode="numeric" autocomplete="off" minlength="4" maxlength="64"><span class="answer" role="alert"></span></div><p class="muted">${t('pin.forgot')}</p><div class="bottom"><span><button type="button" data-cancel>${t('cancel')}</button><button type="submit" class="primary">${t('pin.use')}</button></span></div></form>`,
      { label: t('pin.choose') },
    ),
    i = D.$('#pf'),
    say = (s) => {
      D.$('.answer').textContent = s;
      i.setAttribute('aria-invalid', 'true');
      i.focus();
    };
  D.$('[data-cancel]').onclick = D.close;
  D.$('form').onsubmit = async (e) => {
    e.preventDefault();
    const pin = i.value.trim();
    if (pin.length < 4) return say(t('pin.short'));
    try {
      await setPin(pin);
      settings.setHasPin(true);
      D.close();
      done();
    } catch (x) {
      say(reason(x));
    }
  };
  i.focus();
}
export async function removePin() {
  await setPin(null);
  settings.setHasPin(false);
}

/** Two steps before everything is gone, and the first one offers a copy */
export function forgetSheet(root, { copy, done }) {
  const D = sheet(
    root,
    `<h2>${t('forget.title')}</h2><p>${t(SERVER ? 'forget.text.server' : 'forget.text.browser')}</p><p class="answer" role="alert"></p><div class="bottom"><button type="button" data-copy class="text">${t('backup.save')}</button><span><button type="button" data-cancel>${t('cancel')}</button><button type="button" class="primary" data-yes>${t('forget')}</button></span></div>`,
    { label: t('forget.title') },
  );
  D.$('[data-cancel]').onclick = D.close;
  D.$('[data-copy]').onclick = copy;
  D.$('[data-yes]').onclick = async () => {
    try {
      await forget();
      settings.setHasPin(false);
      settings.reset();
      D.close();
      done();
    } catch (e) {
      D.$('.answer').textContent = reason(e);
    }
  };
  D.$('[data-cancel]').focus();
}

/* ---- the backup: one JSON file with the trades and the settings, and no PIN ---- */
export function backup(portfolio) {
  const now = new Date().toISOString();
  download(
    `portfolio-${now.slice(0, 10)}.json`,
    JSON.stringify(
      { kind: 'portfolio-backup', version: 1, saved: now, portfolio, settings: settings.chosen() },
      null,
      1,
    ),
    'application/json',
  );
}
/** → {portfolio, settings} or null when it is something else. Also reads a portfolio file taken straight from the data folder */
export function readBackup(text) {
  let o;
  try {
    o = JSON.parse(text.replace(/^\ufeff/, ''));
  } catch {
    return null;
  }
  const p = o?.kind === 'portfolio-backup' && o.version === 1 ? o.portfolio : o;
  if (portfolioFault(p)) return null;
  return { portfolio: p, settings: p === o || !o.settings ? null : clean(o.settings) };
}
