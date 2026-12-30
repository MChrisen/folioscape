// "What is what in the file?": shown when a file is not one the page knows. The guess is filled in; the person corrects it and sees at once how the trades will be read.
import { t, date, shares, lang } from '../i18n.js';
import { BASES, price } from '../currency.js';
import { FIELDS } from '../portfolio/generic.js';
import { readGuess, remember } from '../portfolio/import.js';
import { accountName, OWN, NAME_MAX } from '../portfolio/accounts.js';
import { sheet, esc, options } from './sheet.js';
const SHOWN = FIELDS.filter((f) => f !== 'account'),
  WORDS = ['', 'buy', 'sell', 'dividend', 'ignore'],
  CORE_NEEDS = ['date', 'type', 'symbol', 'isin', 'name', 'quantity', 'price', 'amount', 'currency'],
  VALID_WORDS = new Set(['buy', 'sell', 'dividend', 'ignore']);
const scrub = (s, max = 60) =>
    String(s ?? '')
      .replace(/[\r\n\t\u0000-\u001f]+/g, ' ')
      .replace(/\d{6,}/g, '#')
      .trim()
      .slice(0, max),
  csvCell = (v) => (/[",\n;]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v)),
  fmtNum = (n, dec) => (dec === 'da' ? n.replace('.', ',') : n),
  fmtDate = (y, m, d, order) =>
    order === 'dmy' ? `${d}-${m}-${y}` : order === 'mdy' ? `${m}/${d}/${y}` : `${y}-${m}-${d}`;
/** Builds a guaranteed zero-PII FORMATS entry + 2-row synthetic CSV sample from column headers and mapping choices only. Never reads guess.rows. */
export function anonymizedFormat(guess, brokerName = '') {
  const account = scrub(brokerName, NAME_MAX) || 'MyBroker',
    id = account.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'mybroker',
    headers = Array.isArray(guess?.header) ? guess.header.map((h) => scrub(h, 60)) : [],
    decimal = guess?.decimal === 'da' ? 'da' : 'en',
    dateOrder = ['dmy', 'mdy', 'ymd'].includes(guess?.dateOrder) ? guess.dateOrder : 'ymd',
    currency = typeof guess?.currency === 'string' && /^[A-Z]{3}$/.test(guess.currency) ? guess.currency : null,
    cols = {},
    colIdx = {};
  for (const field of SHOWN) {
    const idx = guess?.columns?.[field];
    if (Number.isInteger(idx) && idx >= 0 && idx < headers.length && headers[idx]) {
      cols[field] = headers[idx].toLowerCase();
      colIdx[field] = idx;
    }
  }
  const needs = [...new Set(CORE_NEEDS.map((k) => cols[k]).filter(Boolean))];
  const words = {};
  for (const [k, v] of Object.entries(guess?.words || {})) {
    const cleanWord = scrub(k, 40);
    if (cleanWord && VALID_WORDS.has(v)) words[cleanWord] = v;
  }
  const entry = {
    id,
    account,
    needs,
    columns: cols,
    decimal,
    dateOrder,
    ...(currency && !cols.currency ? { currency } : {}),
    ...(Object.keys(words).length ? { words } : {}),
  };
  const buyWord = Object.entries(words).find(([, v]) => v === 'buy')?.[0] || 'Buy',
    sellWord = Object.entries(words).find(([, v]) => v === 'sell')?.[0] || 'Sell',
    cur = currency || 'USD';
  const synthRow = (isSell) => {
    const vals = {
      date: isSell ? fmtDate('2025', '02', '20', dateOrder) : fmtDate('2025', '01', '15', dateOrder),
      type: isSell ? sellWord : buyWord,
      symbol: 'EXMP',
      isin: 'US0000000001',
      name: 'Example Corp',
      quantity: isSell ? '5' : '10',
      price: fmtNum(isSell ? '140.00' : '123.45', decimal),
      currency: cur,
      fee: fmtNum('1.50', decimal),
      feeCurrency: cur,
      amount: fmtNum(isSell ? '698.50' : '1236.00', decimal),
      amountCurrency: cur,
      id: isSell ? 'SYN-002' : 'SYN-001',
    };
    return headers
      .map((_, i) => {
        const field = Object.keys(colIdx).find((k) => colIdx[k] === i);
        return csvCell(field ? vals[field] : '');
      })
      .join(',');
  };
  const js = JSON.stringify(entry, null, 2)
    .replace(/"([a-zA-Z_$][\w$]*)":/g, '$1:')
    .replace(/"/g, "'");
  const sample = [headers.map(csvCell).join(','), synthRow(false), synthRow(true)].join('\n');
  return `// Folioscape broker format (anonymized — no real trades)\n${js},\n\n// Synthetic sample CSV (invented data):\n// ${sample.replace(/\n/g, '\n// ')}`;
}
async function copyText(text) {
  if (globalThis.navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.append(ta);
  ta.select?.();
  document.execCommand?.('copy');
  ta.remove();
}
/** Resolves to {file, signature, mapping}, or null when it was cancelled */
export const mappingForm = (root, { guess, name }, { accounts = [] } = {}) =>
  new Promise((done) => {
    let result = null;
    const g = { ...guess, columns: { ...guess.columns }, words: { ...guess.words } },
      width = g.header.length,
      rows = g.rows.slice(0, 4),
      numbers =
        lang() === 'da'
          ? [
              ['da', '1.234,56'],
              ['en', '1,234.56'],
            ]
          : [
              ['en', '1,234.56'],
              ['da', '1.234,56'],
            ];
    const D = sheet(
      root,
      `<form novalidate autocomplete="off"><h2>${t('map.title')}</h2><p>${esc(t('map.lead', { file: name }))}</p>
  <div class="table" tabindex="0" role="region" aria-label="${t('map.preview')}"><table><thead><tr>${g.header.map((h, i) => `<th scope="col"><select data-col="${i}" aria-label="${esc(t('map.column', { name: h || String(i + 1) }))}"></select><span>${esc(h) || '&nbsp;'}</span></th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${g.header.map((_, i) => `<td>${esc(String(r[i] ?? '').slice(0, 60))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <div class="three"><div class="field"><label for="mf-a">${t('map.account')}</label><input id="mf-a" name="account" maxlength="${NAME_MAX}" list="mf-al" placeholder="${esc(t('map.account.example'))}"><datalist id="mf-al">${accounts
    .filter((a) => a !== OWN)
    .map((a) => `<option value="${esc(accountName(a))}">`)
    .join('')}</datalist></div>
   <div class="field"><label for="mf-n">${t('map.numbers')}</label><select id="mf-n" name="decimal">${options(numbers, g.decimal)}</select></div>
   <div class="field"><label for="mf-d">${t('map.dates')}</label><select id="mf-d" name="dateOrder">${options(
     [
       ['dmy', t('map.dmy')],
       ['mdy', t('map.mdy')],
       ['ymd', t('map.ymd')],
     ],
     g.dateOrder,
   )}</select></div>
   <div class="field" data-cur><label for="mf-c">${t('map.currency')}</label><select id="mf-c" name="currency">${options([['', t('map.choose')], ...BASES.map((c) => [c, c])], g.currency)}</select></div></div>
  <div class="three" data-words></div>
  <h3>${t('map.result')}</h3><div data-result aria-live="polite"></div>
  <div class="bottom"><button type="button" class="text" data-copy-format hidden>${t('map.copyFormat')}</button><span><button type="button" data-cancel>${t('cancel')}</button><button type="submit" class="primary">${t('map.read')}</button></span></div></form>`,
      { label: t('map.title'), wide: true, onClose: () => done(result) },
    );
    const f = D.$('form'),
      E = f.elements,
      copyBtn = D.$('[data-copy-format]'),
      fieldOf = (i) => Object.keys(g.columns).find((k) => g.columns[k] === i) || '';
    let file = null,
      copyTimer = 0;
    function draw() {
      D.$$('[data-col]').forEach((s, i) => {
        const v = fieldOf(i);
        s.innerHTML = options([['', t('map.skip')], ...SHOWN.map((k) => [k, t('field.' + k)])], v);
        s.classList.toggle('is-set', !!v);
      });
      D.$('[data-cur]').hidden = g.columns.currency !== undefined;
      const c = g.columns.type,
        words =
          c === undefined
            ? []
            : [...new Set(g.rows.map((r) => String(r[c] ?? '').trim()).filter(Boolean))]
                .filter((w) => g.strange.includes(w) || g.words[w])
                .slice(0, 9);
      D.$('[data-words]').innerHTML = words
        .map(
          (w, i) =>
            `<div class="field"><label for="mf-w${i}">${esc(t('map.word', { word: w.slice(0, 40) }))}</label><select id="mf-w${i}" data-word="${esc(w)}">${options(
              WORDS.map((k) => [k, t('word.' + (k || 'none'))]),
              g.words[w],
            )}</select></div>`,
        )
        .join('');
      result_();
    }
    function result_() {
      file = null;
      const missing = [
          g.columns.date === undefined && 'date',
          g.columns.quantity === undefined && 'quantity',
          g.columns.price === undefined && g.columns.amount === undefined && 'price',
          ['isin', 'symbol', 'name'].every((k) => g.columns[k] === undefined) && 'name',
        ].filter(Boolean),
        R = D.$('[data-result]');
      if (missing.length) {
        R.innerHTML = `<p>${esc(t('map.missing', { fields: missing.map((m) => t('field.' + m).toLowerCase()).join(', ') }))}</p>`;
        D.$('.primary').disabled = true;
        if (copyBtn) copyBtn.hidden = true;
        return;
      }
      try {
        file = readGuess(g, E.account.value, accounts);
      } catch (e) {
        R.innerHTML = `<p>${esc(e.name === 'FileError' ? t('map.nothing') : t('file.unreadable'))}</p>`;
        D.$('.primary').disabled = true;
        if (copyBtn) copyBtn.hidden = true;
        return;
      }
      const trades = file.lines.filter((l) => l.kind === 'buy' || l.kind === 'sell'),
        div = file.lines.filter((l) => l.kind === 'dividend').length,
        rest = file.lines.length - trades.length - div + file.others.reduce((s, a) => s + a.quantity, 0);
      D.$('.primary').disabled = !trades.length;
      if (copyBtn) copyBtn.hidden = !trades.length;
      R.innerHTML =
        (trades.length
          ? `<ul class="read">${trades
              .slice(0, 3)
              .map(
                (l) =>
                  `<li><time>${date(l.date, 'short')}</time> ${esc(t(l.kind === 'buy' ? 'map.bought' : 'map.sold', { count: shares(l.quantity), name: l.name, price: price(l.price, l.currency) }))}</li>`,
              )
              .join('')}</ul>`
          : '') +
        `<p>${esc([t('map.trades', { n: trades.length }), div ? t('map.dividends', { n: div }) : '', rest ? t('map.rest', { n: rest }) : ''].filter(Boolean).join(', '))}.</p>`;
    }
    f.addEventListener('change', (e) => {
      const s = e.target;
      if (s.dataset.col !== undefined) {
        const i = +s.dataset.col,
          was = fieldOf(i);
        if (was) delete g.columns[was];
        if (s.value) g.columns[s.value] = i;
        draw();
        D.$(`[data-col="${i}"]`).focus();
      } else if (s.dataset.word !== undefined) {
        if (s.value) g.words[s.dataset.word] = s.value;
        else delete g.words[s.dataset.word];
        result_();
      } else if (s.name === 'currency') {
        g.currency = s.value || null;
        result_();
      } else if (s.name === 'decimal' || s.name === 'dateOrder') {
        g[s.name] = s.value;
        result_();
      }
    });
    D.$('[data-cancel]').onclick = D.close;
    if (copyBtn)
      copyBtn.onclick = async () => {
        try {
          await copyText(anonymizedFormat(g, E.account.value.trim()));
          copyBtn.textContent = t('map.copied');
          clearTimeout(copyTimer);
          copyTimer = setTimeout(() => {
            if (copyBtn.isConnected) copyBtn.textContent = t('map.copyFormat');
          }, 2500);
          copyTimer.unref?.();
        } catch {}
      };
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      result_();
      if (!file || D.$('.primary').disabled) return;
      result = { file, signature: g.signature, mapping: remember(g, E.account.value.trim().slice(0, NAME_MAX)) };
      D.close();
    });
    draw();
    E.account.focus();
  });
