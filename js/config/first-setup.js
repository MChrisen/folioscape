// One line while a portfolio is set up for the first time: a name for the board, and whether it should be dimmed at night. Both can be left alone, and both are in the settings afterwards.
import { t } from '../i18n.js';
import { esc } from './sheet.js';
import { NAME_MAX } from '../settings-schema.js';
import * as settings from '../settings.js';
export const firstSetup = () =>
  `<p class="first"><label for="s-name">${t('setup.name')}</label><input id="s-name" data-f="s-name" data-pref="name" maxlength="${NAME_MAX}" autocomplete="off" placeholder="${esc(t('setup.name.hint'))}" value="${esc(settings.chosen().name)}"><label class="toggle"><input type="checkbox" role="switch" data-f="s-dim" data-pref="nightDim"${settings.get().nightDim ? ' checked' : ''}><span>${t('setup.dim')}</span></label></p>`;
