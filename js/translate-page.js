// Fills in the fixed texts of a page: data-t="key" is the text of an element, data-t-label="key" its name for a screen reader.
// The HTML itself is in English, so the page is readable before the settings are loaded.
import { t } from './i18n.js';
export function translatePage(root = document) {
  for (const e of root.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of root.querySelectorAll('[data-t-label]')) e.setAttribute('aria-label', t(e.dataset.tLabel));
}
