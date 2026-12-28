// A dialog on the settings page, and small helpers the forms share.
import { t } from '../i18n.js';
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const newId = () =>
  Date.now().toString(36) + [...crypto.getRandomValues(new Uint8Array(6))].map((x) => x.toString(36)).join('');
/** What someone typed as a number: "1.234,50", "1,234.50", "12,5" and "12.5" all work. A single sign followed by three digits ("1.234") is a thousands sign only where the language says so. null when it is not a number */
export function typed(s, language = 'da') {
  s = String(s ?? '')
    .replace(/[\s\u00a0']/g, '')
    .replace(/^−/, '-');
  if (!/^-?[\d.,]*\d[\d.,]*$/.test(s)) return null;
  const c = s.lastIndexOf(','),
    d = s.lastIndexOf('.');
  let dec = '';
  if (c >= 0 && d >= 0) dec = c > d ? ',' : '.';
  else if (c >= 0 || d >= 0) {
    const sign = c >= 0 ? ',' : '.',
      parts = s.split(sign),
      home = language === 'da' ? ',' : '.';
    dec =
      parts.length > 2 ? '' : parts[1].length === 3 && sign !== home && /^-?[1-9]\d{0,2}$/.test(parts[0]) ? '' : sign;
  }
  const n = Number(
    s
      .split(dec || '\u0000')
      .map((x, i) => x.replace(/[.,]/g, ''))
      .join('.'),
  );
  return Number.isFinite(n) ? n : null;
}
/** Shows html in a dialog on top of the page. → {el, close, $}. onClose runs however it is closed */
export function sheet(root, html, { label, wide = false, onClose = () => {} } = {}) {
  const el = document.createElement('dialog');
  el.className = 'sheet' + (wide ? ' wide' : '');
  if (label) el.setAttribute('aria-label', label);
  el.innerHTML = html;
  root.append(el);
  const back = document.activeElement;
  const close = () => {
    if (!el.isConnected) return;
    el.close();
    el.remove();
    onClose();
    if (back?.isConnected) back.focus({ preventScroll: true });
  };
  el.addEventListener('cancel', (x) => {
    x.preventDefault();
    x.stopPropagation();
    close();
  });
  el.addEventListener('pointerdown', (x) => {
    if (x.target !== el) return;
    const r = el.getBoundingClientRect();
    if (x.clientX < r.left || x.clientX > r.right || x.clientY < r.top || x.clientY > r.bottom) close();
  });
  for (const k of ['click', 'change', 'submit', 'input', 'toggle'])
    el.addEventListener(k, (x) => x.stopPropagation()); /* the page behind has its own listeners */
  el.showModal();
  return { el, close, $: (q) => el.querySelector(q), $$: (q) => [...el.querySelectorAll(q)] };
}
export const options = (list, chosen) =>
  list
    .map(
      ([v, text]) =>
        `<option value="${esc(v)}"${String(v) === String(chosen ?? '') ? ' selected' : ''}>${esc(text)}</option>`,
    )
    .join('');
/** Hands the person a file */
export function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/** What to say when the server refused */
export const reason = (e) =>
  e?.reason === 'wait'
    ? t('pin.wait', { n: Math.max(1, Math.ceil((e.answer?.seconds || 60) / 60)) })
    : e?.reason === 'wrong'
      ? t('pin.wrong')
      : e?.reason === 'busy'
        ? t('error.busy')
        : e?.reason === 'locked'
          ? t('pin.needed')
          : t('error.offline');
