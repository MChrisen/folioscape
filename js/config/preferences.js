// The lower part of the settings page: how the board looks and counts, special days, the PIN, and the backup. Every choice here takes effect at once.
import { t, LANGUAGES, clock, num, date as dateText } from '../i18n.js';
import { BASES } from '../currency.js';
import { FLAGS } from '../flags.js';
import { MARKET_CHOICES } from '../markets.js';
import * as settings from '../settings.js';
import { NAME_MAX, DIM_DEFAULT, clean } from '../settings-schema.js';
import { portfolioFault } from '../portfolio/validate.js';
import { times, nextDay, localTime } from '../time.js';
import { SERVER, setPin, forget } from '../portfolio/store.js';
import { qrSvg } from '../qr.js';
import { sheet, esc, options, download, reason } from './sheet.js';
const FLAG_ORDER = [
  'dk',
  'se',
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
  market: (v) => t('market.' + v),
  timeZone: zoneName,
  clock: (v) => t('clock.' + v),
  hemisphere: (v) => t('hemisphere.' + v),
  flag: (v) => t('flag.' + v),
};
const choices = {
  language: () => Object.keys(LANGUAGES),
  base: () => BASES,
  market: () => MARKET_CHOICES,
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
    id = 'p-' + k,
    autoLabel =
      k === 'market'
        ? t('market.auto')
        : t('automatic', { value: k === 'base' ? t('currency.' + a) : valueName[k](a) });
  return `<select id="${id}" data-f="${id}" data-pref="${k}">${options([['', autoLabel], ...choices[k]().map((v) => [v, valueName[k](v)])], c)}</select>`;
}
const clockFloat = (h) => clock(Math.floor(h) % 24, Math.round((h % 1) * 60)),
  DIM_START = [20, 21, 21.5, 22, 22.5, 23, 23.5, 0],
  DIM_END = [5, 5.5, 6, 6.5, 7, 7.5, 8],
  DIM_STRENGTH = [
    [0.35, 'dim.subtle'],
    [0.55, 'dim.medium'],
    [0.75, 'dim.deep'],
  ];
const dimValue = () => settings.get().dim || DIM_DEFAULT;
const row = (k, note = '') =>
  `<li><label for="p-${k}">${t('pref.' + k)}</label>${k === 'name' ? `<input id="p-name" data-f="p-name" data-pref="name" maxlength="${NAME_MAX}" autocomplete="off" placeholder="${esc(t('portfolio'))}" value="${esc(settings.chosen().name)}">` : select(k)}${note ? `<p class="muted">${esc(note)}</p>` : ''}</li>`;
const toggle = (k) => {
  const d = dimValue();
  return `<li><label class="toggle"><input type="checkbox" role="switch" data-f="p-${k}" data-pref="${k}"${settings.get()[k] ? ' checked' : ''}><span>${t('pref.' + k, { from: clockFloat(d.start), to: clockFloat(d.end) })}</span></label></li>`;
};
function dimControls() {
  if (!settings.get().nightDim) return '';
  const d = dimValue(),
    starts = DIM_START.includes(d.start) ? DIM_START : [d.start, ...DIM_START],
    ends = DIM_END.includes(d.end) ? DIM_END : [d.end, ...DIM_END],
    strengths = DIM_STRENGTH.some(([v]) => Math.abs(v - d.strength) < 0.01)
      ? DIM_STRENGTH
      : [[d.strength, ''], ...DIM_STRENGTH];
  return `<div class="dim-controls"><label><span>${t('dim.start')}</span><select data-f="dim-start" data-dim="start">${options(
    starts.map((h) => [h, clockFloat(h)]),
    d.start,
  )}</select></label><label><span>${t('dim.end')}</span><select data-f="dim-end" data-dim="end">${options(
    ends.map((h) => [h, clockFloat(h)]),
    d.end,
  )}</select></label><label><span>${t('dim.strength')}</span><select data-f="dim-strength" data-dim="strength">${options(
    strengths.map(([v, k]) => [v, k ? t(k) : `${Math.round(v * 100)}%`]),
    d.strength,
  )}</select></label></div>`;
}
/* one switch for each screen that has a name, or one for all of them when none has. Nothing to switch, nothing to show */
function screenSwitches(screens) {
  if (!screens || !(screens.screens?.length || screens.connected)) return '';
  const line = (id, name, on, away) =>
      `<li><label class="toggle"><input type="checkbox" role="switch" data-f="s-${esc(id)}" data-screen="${esc(id)}"${on ? ' checked' : ''}><span>${esc(name)}${away ? ` <span class="muted">${t('room.away')}</span>` : ''}</span></label></li>`,
    list = screens.screens || [];
  return `<ul class="toggle-list" aria-label="${t('room.screens')}">${
    list.length
      ? list.map((s) => line(s.id, t('room.named', { name: s.name }), s.on, !s.connected)).join('')
      : line('', t('room.screen'), screens.on, false)
  }</ul>`;
}
function roomControls({ screens = null, dimTonight = null, roomNote = null, roomBusy = false }) {
  if (!SERVER) return '';
  const dimmed = !!dimTonight?.on;
  return `<div class="room-controls">${screenSwitches(screens)}<p class="buttons"><button type="button" class="pill${dimmed ? ' is-active' : ''}" data-g="dimTonight" data-f="dimTonight" aria-pressed="${dimmed}"${roomBusy ? ' disabled' : ''}>${t(dimmed ? 'room.dimTonightOn' : 'room.dimTonight')}</button><button type="button" data-g="showWeekend" data-f="showWeekend"${roomBusy ? ' disabled' : ''}>${t('room.showWeekend')}</button></p>${noteHtml(roomNote)}</div>`;
}
const BACKUP_DAYS = 90;
export const isBackupDue = (lastBackup, now = Date.now()) => {
  if (!lastBackup) return true;
  const ms = Date.parse(lastBackup + 'T00:00Z');
  return !Number.isFinite(ms) || now - ms > BACKUP_DAYS * 864e5;
};

const span = (sec) => {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  if (s < 60) return t('health.lessMin');
  if (s < 3600) return t('time.m', { m: Math.floor(s / 60) });
  if (s < 86400) {
    const h = Math.floor(s / 3600),
      m = Math.floor((s % 3600) / 60);
    return m ? t('time.hm', { h, m }) : t('time.h', { h });
  }
  const d = Math.floor(s / 86400),
    h = Math.floor((s % 86400) / 3600);
  return h ? t('health.daysHours', { d, h }) : t('health.days', { d });
};
const priceAge = (yahoo, now) => {
  const at = Math.max(Number(yahoo?.lastQuoteAt) || 0, Number(yahoo?.lastSparkAt) || 0);
  if (!at) return t('health.pricesNone');
  const s = Math.max(0, Math.floor((now - at) / 1000));
  return s < 60 ? t('health.justNow') : t('health.ago', { time: span(s) });
};
const diskSize = (mb) => (mb >= 1024 ? `${num(mb / 1024, 1)}\u00a0GB` : `${num(mb, 0)}\u00a0MB`);
const noteHtml = (n) =>
  n ? `<p class="${n.error ? 'answer' : 'note muted'}" role="${n.error ? 'alert' : 'status'}">${esc(n.text)}</p>` : '';
export const phoneConfigUrl = (health) =>
  typeof health?.lanUrl === 'string' && /^https?:\/\//.test(health.lanUrl)
    ? `${health.lanUrl.replace(/\/+$/, '')}/config`
    : '';
function phoneQrSection({ health }) {
  const url = SERVER ? phoneConfigUrl(health) : '';
  if (!url) return '';
  let svg = '';
  try {
    svg = qrSvg(url, { size: 156 });
  } catch {
    return '';
  }
  return `<section aria-labelledby="i-phone" class="phone-qr-section" id="phone-qr"><h2 id="i-phone">${t('phone.title')}</h2><div class="phone-qr-card"><div class="phone-qr-code" aria-hidden="true">${svg}</div><div class="phone-qr-meta"><p class="prose">${t('phone.text')}</p><p class="phone-qr-url">${esc(url.replace(/^https?:\/\//, ''))}</p></div></div></section>`;
}
export function phoneQrSheet(root, url) {
  let svg = '';
  try {
    svg = qrSvg(url, { size: 184 });
  } catch {
    return;
  }
  const D = sheet(
    root,
    `<h2>${t('phone.title')}</h2><p>${t('phone.text')}</p><div class="phone-qr-sheet"><div class="phone-qr-code" aria-hidden="true">${svg}</div><p class="phone-qr-url">${esc(url.replace(/^https?:\/\//, ''))}</p></div><div class="bottom"><span><button type="button" class="primary" data-cancel>${t('close')}</button></span></div>`,
    { label: t('phone.title') },
  );
  D.$('[data-cancel]').onclick = D.close;
  D.$('[data-cancel]').focus();
}
function healthSection({ health, reloadNote, systemOpen, reloading }) {
  if (!SERVER || !health) return '';
  const now = Date.now(),
    up = span(health.uptime),
    waitMs = (Number(health.yahoo?.rateLimitedUntil) || 0) - now,
    summary = [
      t('health.up', { time: up }),
      ...(health.screens != null ? [t('health.screensCount', { n: health.screens })] : []),
      ...(health.piTempC != null ? [`${num(health.piTempC, 0)}\u00a0°C`] : []),
    ].join(' · '),
    rows = [
      [t('health.prices'), priceAge(health.yahoo, now)],
      ...(health.memMB != null ? [[t('health.memory'), `${num(health.memMB, 0)}\u00a0MB`]] : []),
      ...(health.diskFreeMB != null ? [[t('health.disk'), diskSize(health.diskFreeMB)]] : []),
      ...(health.piTempC != null ? [[t('health.temp'), `${num(health.piTempC, 1)}\u00a0°C`]] : []),
    ];
  return `<section aria-labelledby="i-system"><h2 id="i-system">${t('health.title')}</h2><details data-d="system"${systemOpen ? ' open' : ''}><summary data-f="system">${esc(summary)}</summary><dl class="health">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${waitMs > 0 ? `<p class="notice" role="status">${t('health.rateLimited', { n: Math.max(1, Math.ceil(waitMs / 60000)) })}</p>` : ''}${health.piThrottled === true ? `<p class="notice" role="status">${t('health.throttled')}</p>` : ''}<p class="buttons"><button data-g="reloadBoard" data-f="reloadBoard"${reloading ? ' disabled' : ''}>${t('health.reload')}</button></p>${noteHtml(reloadNote)}</details></section>`;
}

/** approx: {quantity, currencies} from the engine: how many trades had to be converted with a market rate */
export function preferencesHtml({
  approx = null,
  problem = '',
  health = null,
  pinNote = null,
  reloadNote = null,
  roomNote = null,
  newYork = true,
  dimTonight = null,
  screens = null,
  roomBusy = false,
  backupDue = false,
  systemOpen = false,
  clearing = false,
  reloading = false,
} = {}) {
  const opens = localTime(times(nextDay(new Date().toISOString().slice(0, 10))).open).clock,
    lastBackup = settings.get().lastBackup || '';
  return `<section aria-labelledby="i-board" id="choice"><h2 id="i-board">${t('board')}</h2><div>${problem ? `<p class="answer" role="alert">${esc(problem)}</p>` : ''}<ul class="choices">${row('language')}${row('base', approx?.quantity ? t('pref.approx', { n: approx.quantity, currencies: approx.currencies.join(', ') }) : '')}${row('market')}${row('timeZone', newYork ? t('pref.opens', { time: opens }) : '')}${row('clock')}${row('name')}${row('hemisphere')}</ul><ul class="toggle-list">${toggle('nightDim')}</ul>${dimControls()}${roomControls({ screens, dimTonight, roomNote, roomBusy })}</div></section>
 <section aria-labelledby="i-days"><h2 id="i-days">${t('days')}</h2><div><ul class="toggle-list">${['visitors', 'antics', 'christmas'].map(toggle).join('')}</ul><ul class="choices">${row('flag')}</ul></div></section>
 ${phoneQrSection({ health })}
 ${SERVER ? `<section aria-labelledby="i-pin"><h2 id="i-pin">${t('pin')}</h2><div><p class="prose">${t(settings.hasPin() ? 'pin.on' : 'pin.off')}</p><p class="buttons"><button data-g="pin" data-f="pin">${t(settings.hasPin() ? 'pin.change' : 'pin.choose')}</button>${settings.hasPin() ? `<button class="text" data-g="clearSessions" data-f="clearSessions"${clearing ? ' disabled' : ''}>${t('pin.clearOthers')}</button><button class="text" data-g="pinoff">${t('pin.remove')}</button>` : ''}</p>${noteHtml(pinNote)}</div></section>` : ''}
 ${SERVER ? `<section aria-labelledby="i-copy"><h2 id="i-copy">${t('backup')}</h2><div><p class="prose">${t('backup.where.server')}</p>${backupDue ? `<p class="muted backup-reminder">${lastBackup ? t('backup.old', { date: dateText(lastBackup, 'short') }) : t('backup.never')}</p>` : ''}<p class="buttons"><button data-g="copy">${t('backup.save')}</button><button data-g="fetchCopy">${t('backup.read')}</button><button class="text" data-g="deleteAll">${t('forget')}</button></p></div></section>` : ''}${healthSection({ health, reloadNote, systemOpen, reloading })}`;
}
/** Stores one choice. Returns a message when it could not be stored */
export async function choose(el) {
  if (el.dataset.dim) {
    const k = el.dataset.dim,
      v = Number(el.value),
      cur = settings.get().dim || DIM_DEFAULT;
    try {
      await settings.save({ dim: { ...cur, [k]: v } });
      return '';
    } catch (e) {
      return reason(e);
    }
  }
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
      `<form novalidate autocomplete="off"><h2>${t('pin.choose')}</h2><p>${t('pin.explain')}</p><div class="field"><label for="pf">${t('pin.new')}</label><span class="pin-wrap"><input id="pf" name="pin" type="password" autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false" minlength="4" maxlength="64"><button type="button" class="text pin-eye" aria-controls="pf" aria-label="${t('pin.showLabel')}">${t('pin.show')}</button></span><span class="answer" role="alert"></span></div><p class="muted">${t('pin.forgot')}</p><div class="bottom"><span><button type="button" data-cancel>${t('cancel')}</button><button type="submit" class="primary">${t('pin.use')}</button></span></div></form>`,
      { label: t('pin.choose') },
    ),
    i = D.$('#pf'),
    eye = D.$('.pin-eye'),
    say = (s) => {
      D.$('.answer').textContent = s;
      i.setAttribute('aria-invalid', 'true');
      i.focus();
    };
  eye.onclick = () => {
    const shown = i.type === 'password';
    i.type = shown ? 'text' : 'password';
    eye.textContent = t(shown ? 'pin.hide' : 'pin.show');
    eye.setAttribute('aria-label', t(shown ? 'pin.hideLabel' : 'pin.showLabel'));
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
export async function backup(portfolio) {
  const now = new Date().toISOString(),
    day = now.slice(0, 10),
    name = `portfolio-${day}.json`,
    json = JSON.stringify(
      { kind: 'portfolio-backup', version: 1, saved: now, portfolio, settings: settings.chosen() },
      null,
      1,
    );
  let shared = false;
  if (typeof File === 'function' && globalThis.navigator?.canShare) {
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Folioscape' });
        shared = true;
      } catch (e) {
        if (e?.name === 'AbortError') return { shared: false, cancelled: true };
      }
    }
  }
  if (!shared) download(name, json, 'application/json');
  try {
    await settings.save({ lastBackup: day });
  } catch {
    /* backup file itself already succeeded */
  }
  return { shared, cancelled: false, date: day };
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
