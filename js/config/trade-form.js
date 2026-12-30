// The form for one trade typed in by hand: bought, sold, or "I own this many".
import { t, lang, num, date as dateText, shares } from '../i18n.js';
import { money, getBase, symbol, BASES, pair, homeCurrency } from '../currency.js';
import { search, close as closing, prices } from '../portfolio/store.js';
import { accountId, accountName, OWN, NAME_MAX } from '../portfolio/accounts.js';
import { shareId, splitFactor, tradeFaults } from '../portfolio/manual.js';
import { known, shortName } from '../portfolio/stocks.js';
import { sheet, esc, newId, typed, options } from './sheet.js';
const today = () => new Date().toLocaleDateString('sv-SE'),
  plain = (x, most) =>
    num(x, 0, most)
      .replace(lang() === 'da' ? /\./g : /,/g, '')
      .replace('−', '-');
/** Current held quantity for a share from the owned list, or 0 when not held */
export function heldFor(share, owned = []) {
  if (!share) return 0;
  const hit = owned.find((o) => (share.isin && o.isin === share.isin) || (share.sym && o.sym && o.sym === share.sym));
  const q = Number(hit?.quantity ?? share.quantity ?? 0);
  return Number.isFinite(q) && q > 0 ? q : 0;
}
/** What "Sell all" can offer on a date: one entry per account that holds the share, [] when the share was traded later than the date */
export function sellable(share, owned = [], date = '') {
  if (!share) return [];
  const hit = owned.find((o) => (share.isin && o.isin === share.isin) || (share.sym && o.sym && o.sym === share.sym));
  if (!hit || (date && hit.since > date)) return [];
  return hit.accounts?.length ? hit.accounts : hit.quantity > 0 ? [{ m: OWN, quantity: hit.quantity }] : [];
}
/** opts: {market, accounts: [ids], owned: [{sym, name, isin, quantity}], trade: one to change, preset: {kind, share, date, account}, save(trade), remove(id)} */
export function tradeForm(root, { market, accounts = [], owned = [], trade = null, preset = {}, save, remove }) {
  const base = getBase(),
    old = trade,
    S = {
      kind: old?.kind || preset.kind || 'buy',
      share: old ? { sym: old.sym, name: old.name, isin: old.isin } : preset.share || null,
      currency: old?.currency || null,
      touched: { price: !!old, rate: !!old?.rate },
      hits: [],
      at: -1,
      found: 0,
      note: {},
    };
  const named = accounts.filter((a) => a !== OWN),
    account = old?.account || preset.account || OWN,
    more = !!(old && (old.fee || old.account !== OWN)) || account !== OWN;
  const D = sheet(
    root,
    `<form novalidate autocomplete="off"><h2>${t(old ? 'trade.edit' : 'trade.new')}</h2>
  <div class="choice" role="radiogroup" aria-label="${t('trade.kind')}">${['buy', 'sell', 'hold'].map((k) => `<label><input type="radio" name="kind" value="${k}"${S.kind === k ? ' checked' : ''}><span>${t('trade.' + k)}</span></label>`).join('')}</div>
  <p class="muted" data-holdhint hidden>${t('trade.hold.hint')}</p>
  <div class="field search"><label for="tf-q">${t('trade.share')}</label><div data-share></div><span class="answer" data-err="share" role="alert"></span></div>
  <div class="three"><div class="field" data-datebox><label for="tf-date"></label><input id="tf-date" name="date" type="date" max="${today()}" min="1950-01-01" value="${esc(old ? old.date || '' : preset.date || (S.kind === 'hold' ? '' : today()))}"><span class="answer" data-err="date" role="alert"></span></div>
   <div class="field"><label for="tf-n">${t('trade.quantity')}</label><input id="tf-n" name="quantity" inputmode="decimal" value="${old ? plain(old.quantity, 10) : ''}"><span class="held-hint muted" data-held hidden></span><span class="answer" data-err="quantity" role="alert"></span></div>
   <div class="field"><label for="tf-p"></label><span class="together"><input id="tf-p" name="price" inputmode="decimal" value="${old ? plain(old.price, 8) : ''}"><select name="currency" aria-label="${t('trade.currency')}"></select></span><span class="answer" data-err="price" role="alert"></span></div></div>
  <p class="muted hint" data-hint></p>
  <details${more ? ' open' : ''}><summary>${t('trade.more')}</summary><div class="three"><div class="field"><label for="tf-f">${t('trade.fee')}</label><span class="together"><input id="tf-f" name="fee" inputmode="decimal" value="${old?.fee ? plain(old.fee, 4) : ''}"><select name="feeCurrency" aria-label="${t('trade.feeCurrency')}"></select></span><span class="answer" data-err="fee" role="alert"></span></div>
   <div class="field" data-ratebox><label for="tf-r"></label><input id="tf-r" name="rate" inputmode="decimal" value="${old?.rate && old.rateTo === base ? plain(old.rate, 6) : ''}"><span class="answer" data-err="rate" role="alert"></span></div>
   <div class="field"><label for="tf-a">${t('trade.account')}</label><input id="tf-a" name="account" maxlength="${NAME_MAX}" list="tf-al" placeholder="${esc(accountName(OWN))}" value="${account === OWN ? '' : esc(accountName(account))}"><datalist id="tf-al">${named.map((a) => `<option value="${esc(accountName(a))}">`).join('')}</datalist></div></div></details>
  <p class="sum" aria-live="polite" data-sum></p>
  <div class="bottom">${old ? `<button type="button" class="text" data-remove>${t('trade.delete')}</button>` : ''}<span><button type="button" data-cancel>${t('cancel')}</button>${old ? '' : `<button type="submit" name="again" value="1">${t('trade.addMore')}</button>`}<button type="submit" class="primary">${t(old ? 'trade.save' : 'trade.add')}</button></span></div></form>`,
    { label: t(old ? 'trade.edit' : 'trade.new') },
  );
  const f = D.$('form'),
    E = f.elements,
    err = (k, text) => {
      const s = D.$(`[data-err=${k}]`);
      if (!s) return;
      s.textContent = text;
      const i = { share: D.$('#tf-q'), date: E.date, quantity: E.quantity, price: E.price, fee: E.fee, rate: E.rate }[
        k
      ];
      i?.toggleAttribute('aria-invalid', !!text);
      if (text) i?.setAttribute('aria-invalid', 'true');
    },
    clear = () => ['share', 'date', 'quantity', 'price', 'fee', 'rate'].forEach((k) => err(k, ''));
  const cur = () => E.currency.value || S.currency || base,
    series = () => (S.share?.sym ? market.series(S.share.sym) : null),
    own = () => series()?.v || S.currency || homeCurrency(S.share?.sym) || base;

  /* ---- which share ---- */
  function drawShare(focus = false) {
    const box = D.$('[data-share]');
    if (S.share) {
      box.innerHTML = `<p class="chosen"><b>${esc(S.share.name)}</b> <span class="muted">${esc([S.share.sym, S.share.exchange, S.loading ? t('trade.fetching') : ''].filter(Boolean).join(' · '))}</span><button type="button" class="text" data-change>${t('change')}</button></p>`;
      D.$('[data-change]').onclick = () => {
        S.share = null;
        if (!S.touched.price) E.price.value = '';
        drawShare(true);
        refresh();
      };
      if (focus) E.quantity.focus();
      return;
    }
    box.innerHTML = `<input id="tf-q" role="combobox" aria-expanded="false" aria-controls="tf-list" aria-autocomplete="list" placeholder="${esc(t('trade.search'))}" autocapitalize="off" spellcheck="false"><ul id="tf-list" role="listbox" aria-label="${t('trade.share')}" hidden></ul>`;
    const q = D.$('#tf-q'),
      ul = D.$('#tf-list');
    let timer = 0;
    const draw = (state = '') => {
      const word = q.value.trim();
      ul.hidden = !word;
      q.setAttribute('aria-expanded', String(!!word));
      if (!word) return;
      S.at = Math.min(S.at, S.hits.length);
      ul.innerHTML =
        S.hits
          .map(
            (h, i) =>
              `<li role="option" id="tf-o${i}" aria-selected="${i === S.at}" data-pick="${i}"><b>${esc(h.name)}</b><span class="muted">${esc([h.sym, h.exchange].filter(Boolean).join(' · '))}</span></li>`,
          )
          .join('') +
        (state ? `<li class="muted" aria-disabled="true">${esc(state)}</li>` : '') +
        (word.length > 1
          ? `<li role="option" id="tf-o${S.hits.length}" aria-selected="${S.at === S.hits.length}" data-pick="own"><span>${esc(t('trade.unlisted', { name: word }))}</span></li>`
          : '');
      q.setAttribute('aria-activedescendant', S.at >= 0 ? 'tf-o' + S.at : '');
      ul.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
    };
    const mine = (w) =>
        owned.filter((o) => o.name.toLowerCase().includes(w) || o.sym?.toLowerCase().startsWith(w)).slice(0, 3),
      look = async () => {
        const word = q.value.trim(),
          n = ++S.found;
        S.at = -1;
        if (!word) {
          S.hits = [];
          return draw();
        }
        const first = mine(word.toLowerCase());
        S.hits = first;
        draw(t('trade.searching'));
        try {
          const r = await search(word);
          if (n !== S.found) return;
          S.hits = [...first, ...r.filter((x) => !first.some((o) => o.sym === x.sym))];
          if (S.hits.length) S.at = 0;
          draw(S.hits.length ? '' : t('trade.noHits'));
        } catch (e) {
          if (n === S.found) draw(t(e.reason === 'busy' ? 'error.busy' : 'trade.noSearch'));
        }
      };
    q.oninput = () => {
      clearTimeout(timer);
      S.found++;
      err('share', '');
      const w = q.value.trim().toLowerCase();
      S.hits = w ? mine(w) : [];
      S.at = -1;
      draw(w ? t('trade.searching') : '');
      timer = setTimeout(look, 250);
    };
    q.onkeydown = (e) => {
      const last = S.hits.length + (q.value.trim().length > 1 ? 0 : -1);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        S.at = Math.min(last, S.at + 1);
        draw();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        S.at = Math.max(0, S.at - 1);
        draw();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (S.at >= 0) pick(S.at === S.hits.length ? 'own' : S.at);
      } else if (e.key === 'Escape' && !ul.hidden) {
        e.preventDefault();
        e.stopPropagation();
        q.value = '';
        S.hits = [];
        draw();
      }
    };
    ul.onpointerdown = (e) => {
      const l = e.target.closest('[data-pick]');
      e.preventDefault();
      if (l) pick(l.dataset.pick);
    };
    if (focus) q.focus();
  }
  async function pick(i) {
    if (i === 'own') {
      const name = D.$('#tf-q').value.trim().slice(0, 80);
      S.share = { sym: null, name, isin: shareId(null, name) };
    } else {
      const h = S.hits[i];
      S.share = {
        sym: h.sym,
        exchange: h.exchange,
        name: h.isin ? h.name : shortName(h.name, null, h.sym),
        isin: h.isin || shareId(h.sym, h.name),
      };
    }
    S.changed = true;
    /* the currency follows the share */ S.currency = null;
    S.touched.price = !!E.price.value && S.touched.price;
    const s = S.share;
    if (s.sym && !market.series(s.sym)) {
      S.loading = true;
      drawShare(true);
      try {
        market.lay(await prices([s.sym]));
      } catch {}
      S.loading = false;
      if (S.share !== s || !D.el.isConnected) return;
      drawShare();
    } else drawShare(true);
    refresh();
  }

  /* ---- currencies, suggested price and rate ---- */
  function currencies() {
    const o = own(),
      list = S.share && !S.share.sym ? BASES : [...new Set([o, base])],
      keep = E.currency.value || old?.currency;
    E.currency.innerHTML = options(
      list.map((c) => [c, symbol(c)]),
      list.includes(keep) && !S.changed ? keep : o,
    );
    const c = cur(),
      fees = [...new Set([c, base])],
      k = E.feeCurrency.value || old?.feeCurrency;
    E.feeCurrency.innerHTML = options(
      fees.map((c) => [c, symbol(c)]),
      fees.includes(k) && !S.changed ? k : c,
    );
  }
  async function suggest() {
    const day = E.date.value,
      sym = S.share?.sym,
      c = cur(),
      run = (S.run = (S.run || 0) + 1);
    S.note = {};
    const factor = sym && day ? splitFactor(market, sym, day) : 1;
    if (S.kind !== 'hold' && sym && day && !S.touched.price && series()) {
      let p = market.price(sym, day),
        exact = false;
      const show = () => {
        if (p == null) return;
        const v = p * factor * (c === series().v ? 1 : market.rate(series().v, c, day) || NaN);
        if (!Number.isFinite(v)) return;
        E.price.value = plain(+v.toPrecision(6), v < 10 ? 4 : 2);
        S.note.price = t(exact ? 'trade.closed' : 'trade.closedWeek', { date: dateText(exact || day, 'day') });
      };
      show();
      hints();
      const r = await closing(sym, day);
      if (run !== S.run) return;
      if (r && !S.touched.price) {
        p = r.price;
        exact = r.date;
        show();
      }
    }
    if (c !== base && (day || S.kind === 'hold') && !S.touched.rate) {
      const d = day || today(),
        w = market.rate(c, base, d);
      if (w) E.rate.value = plain(+w.toPrecision(6), 6);
      const y = pair(c, base);
      if (y) {
        const r = await closing(y, d);
        if (run !== S.run) return;
        if (r && !S.touched.rate) {
          const v = y.startsWith(c) ? r.price : 1 / r.price;
          E.rate.value = plain(+v.toPrecision(6), 6);
        }
      }
    }
    if (run === S.run) hints();
  }
  function hints() {
    const day = E.date.value,
      sym = S.share?.sym,
      n = typed(E.quantity.value, lang()),
      fac = sym && day && S.kind !== 'hold' ? splitFactor(market, sym, day) : 1,
      h = [];
    if (S.note.price && !S.touched.price) h.push(S.note.price);
    if (fac !== 1)
      h.push(
        t(fac > 1 ? 'trade.split' : 'trade.merge', { name: S.share.name, ratio: shares(fac > 1 ? fac : 1 / fac) }) +
          (n > 0 ? ' ' + t('trade.splitNow', { from: shares(n), to: shares(n * fac) }) : ''),
      );
    if (S.kind === 'hold' && !day) h.push(t('trade.noDate') + (cur() !== base ? ' ' + t('trade.noDateRate') : ''));
    D.$('[data-hint]').textContent = h.join(' ');
    sum();
  }
  function sum() {
    const n = typed(E.quantity.value, lang()),
      p = typed(E.price.value, lang()),
      fee = typed(E.fee.value, lang()) || 0,
      c = cur(),
      r = c === base ? 1 : typed(E.rate.value, lang()),
      fr = E.feeCurrency.value === c ? r : E.feeCurrency.value === base ? 1 : null,
      el = D.$('[data-sum]');
    if (!(n > 0 && p >= 0)) {
      el.textContent = '';
      return;
    }
    const total = n * p + (E.feeCurrency.value === c ? (S.kind === 'sell' ? -fee : fee) : 0),
      inBase = r && fr !== null ? n * p * r + (S.kind === 'sell' ? -1 : 1) * fee * fr : null;
    el.textContent = [
      money(total, { cur: c, digits: c === base ? 0 : 2 }),
      c !== base && inBase !== null ? money(inBase) : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  function updateHeld() {
    const box = D.$('[data-held]');
    if (!box) return;
    const held = !old && S.kind === 'sell' ? heldFor(S.share, owned) : 0,
      all = held > 0 ? sellable(S.share, owned, E.date.value) : [];
    box.hidden = !(held > 0);
    box.innerHTML =
      held > 0
        ? `<span>${esc(t('trade.held', { count: shares(held) }))}</span> ${all
            .map(
              (v, i) =>
                `<button type="button" class="text sell-all" data-sell-all="${i}">${esc(all.length > 1 ? t('trade.sellAllAt', { account: accountName(v.m), count: shares(v.quantity) }) : t('trade.sellAll'))}</button>`,
            )
            .join(' ')}`
        : '';
  }
  function refresh() {
    S.kind = E.kind.value;
    const hold = S.kind === 'hold';
    D.$('[data-holdhint]').hidden = !hold;
    D.$('label[for=tf-date]').textContent = t(hold ? 'trade.dateOptional' : 'trade.date');
    D.$('label[for=tf-p]').textContent = t(hold ? 'trade.average' : 'trade.price');
    updateHeld();
    currencies();
    S.changed = false;
    const c = cur();
    D.$('[data-ratebox]').hidden = c === base;
    D.$('label[for=tf-r]').textContent = t('trade.rate', { from: symbol(c), to: symbol(base) });
    suggest();
  }
  f.addEventListener('click', (e) => {
    const button = e.target?.closest?.('[data-sell-all]');
    if (!button) return;
    const v = !old && S.kind === 'sell' ? sellable(S.share, owned, E.date.value)[+button.dataset?.sellAll || 0] : null;
    if (!v) return;
    E.quantity.value = plain(v.quantity, 10);
    E.account.value = v.m === OWN ? '' : accountName(v.m); /* the sale belongs where the shares are */
    err('quantity', '');
    hints();
    E.quantity.focus();
  });
  f.addEventListener('change', (e) => {
    const n = e.target.name;
    if (n === 'kind') {
      const k = E.kind.value;
      if (k === 'hold' && !old && E.date.value === today()) E.date.value = '';
      if (k !== 'hold' && !E.date.value) E.date.value = today();
      if (k === 'hold' && !S.touched.price) E.price.value = '';
      refresh();
    } else if (n === 'date') {
      S.touched.rate = false;
      err('date', '');
      refresh();
    } else if (n === 'currency') {
      S.touched.rate = false;
      E.rate.value = '';
      S.currency = E.currency.value;
      if (!S.touched.price) E.price.value = '';
      E.feeCurrency.value = '';
      refresh();
    } else if (n === 'feeCurrency') sum();
  });
  f.addEventListener('input', (e) => {
    const n = e.target.name;
    if (n === 'price') {
      S.touched.price = !!e.target.value;
      err('price', '');
      hints();
    } else if (n === 'rate') {
      S.touched.rate = !!e.target.value;
      err('rate', '');
      sum();
    } else if (n === 'quantity') {
      err('quantity', '');
      hints();
    } else if (n === 'fee') {
      err('fee', '');
      sum();
    }
  });
  D.$('[data-cancel]').onclick = D.close;
  if (old)
    D.$('[data-remove]').onclick = () => {
      D.close();
      remove(old.id);
    };
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    clear();
    const n = (x) => typed(E[x].value, lang()),
      c = cur(),
      fee = E.fee.value.trim() ? n('fee') : 0,
      rate = c !== base && E.rate.value.trim() ? n('rate') : null;
    const x = {
      id: old?.id || newId(),
      kind: S.kind,
      date: E.date.value || null,
      added: old?.added || today(),
      isin: S.share?.isin,
      sym: S.share?.sym || null,
      name: S.share?.name,
      quantity: n('quantity'),
      price: n('price'),
      currency: c,
      fee,
      feeCurrency: E.feeCurrency.value || c,
      rate: rate ?? null,
      rateTo: rate ? base : null,
      account: accountId(E.account.value, accounts),
    };
    const bad = tradeFaults(x, today()),
      say = {
        share: 'trade.err.share',
        date: 'trade.err.date',
        quantity: 'trade.err.quantity',
        price: 'trade.err.price',
        fee: 'trade.err.fee',
        rate: 'trade.err.rate',
      };
    if (c !== base && E.rate.value.trim() && rate === null && !bad.includes('rate')) bad.push('rate');
    if (bad.length) {
      for (const b of bad) if (say[b]) err(b, t(say[b]));
      if (bad.includes('fee') || bad.includes('rate')) D.$('details').open = true;
      D.$('[aria-invalid=true]')?.focus();
      return;
    }
    save(x);
    if (e.submitter?.name === 'again') {
      S.share = null;
      S.touched = {};
      for (const k of ['quantity', 'price', 'fee', 'rate']) E[k].value = '';
      E.currency.innerHTML = '';
      drawShare(true);
      refresh();
      D.$('[data-sum]').textContent = t('trade.added', { name: x.name });
    } else D.close();
  });
  drawShare();
  refresh();
  if (!S.share) D.$('#tf-q').focus();
  else E.quantity.focus();
  return D;
}
