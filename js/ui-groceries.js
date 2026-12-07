// js/ui-groceries.js — Groceries view: aisle groups, fridge badges, cart ticks, totals, Copy List (SPEC_v2.md §4.4)
import { t, getText } from './i18n.js';
import { INGREDIENTS } from './data.js';
import { calculateGroceryList } from './logic.js';
import { escapeHtml, showToast } from './ui.js';
import { displayMemberName, displayMemberNote } from './ui-plan.js';

const AISLE_ORDER = ['P', 'M', 'C', 'D', 'S'];

const fmtRM = (n) => `RM ${n.toFixed(2)}`;

function trimNum(n) {
  return String(Number.isInteger(n) ? n : +n.toFixed(2));
}

function trimQty(n) {
  return trimNum(Math.round(n * 10) / 10);
}

const packsLabel = (item, lang) =>
  t(lang, 'groceries.packsFormat', { packs: item.packs, packQty: trimNum(item.packQty), unit: item.unit });

function rowHtml(item, lang) {
  const ing = INGREDIENTS[item.id];
  const name = getText(ing?.name, lang);
  const inCart = item.inCart;
  const fridgeBadge = item.fridgeUsed > 0
    ? `<span class="badge fridge-deduct-badge">${escapeHtml(t(lang, 'groceries.fridgeDeducted', { qty: trimQty(item.fridgeUsed), unit: item.unit }))}</span>`
    : '';
  return `<li class="grocery-row${inCart ? ' in-cart' : ''}" data-grocery-row="${escapeHtml(item.id)}">
    <label class="checkbox grocery-check">
      <input type="checkbox" data-cart="${escapeHtml(item.id)}" ${inCart ? 'checked' : ''}
        aria-label="${escapeHtml(t(lang, 'groceries.inCartLabel'))}">
      <span class="grocery-name${inCart ? ' strike' : ''}">${escapeHtml(name)}</span>
    </label>
    <span class="muted grocery-packs">${escapeHtml(packsLabel(item, lang))}</span>
    ${fridgeBadge}
    <span class="grocery-cost">${escapeHtml(fmtRM(item.costRM))}</span>
  </li>`;
}

function totalsBar(grocery, lang) {
  return `<div class="grocery-totals">
    <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'groceries.total.estCheckout'))}</span>
      <strong>${escapeHtml(fmtRM(grocery.estCheckoutRM))}</strong></div>
    <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'groceries.total.inCart'))}</span>
      <strong>${escapeHtml(fmtRM(grocery.inCartRM))}</strong></div>
    <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'groceries.total.remaining'))}</span>
      <strong>${escapeHtml(fmtRM(grocery.remainingRM))}</strong></div>
    <button type="button" class="secondary" data-action="share-whatsapp">Share on WhatsApp</button>
    <button type="button" class="primary" data-action="copy-list">${escapeHtml(t(lang, 'groceries.btn.copy'))}</button>
  </div>`;
}

// Active member notes as one "Family Kitchen Notes" banner; empty when no notes exist.
function kitchenNotesBanner(state) {
  const members = (state.members || []).filter((m) => m.note && m.note.trim());
  if (members.length === 0) return '';
  const pills = members.map((m) =>
    `<span class="pill">${escapeHtml(displayMemberName(m.name, state.lang))}: ${escapeHtml(displayMemberNote(m.note.trim(), state.lang))}</span>`).join('');
  return `<div class="kitchen-notes-banner">
    <h3>${escapeHtml(t(state.lang, 'familyKitchenNotes'))}</h3>
    <div class="pill-row">${pills}</div>
  </div>`;
}

export function renderGroceriesView(container, state, handlers) {
  const lang = state.lang;
  const grocery = calculateGroceryList(state);
  grocery.items.forEach((item) => { item.inCart = !!(state.inCart && state.inCart[item.id]); });

  const disclaimer = `<p class="muted disclaimer">${escapeHtml(t(lang, 'disclaimer.prices'))}</p>`;

  if (grocery.items.length === 0) {
    container.innerHTML = `<section class="card" aria-label="${escapeHtml(t(lang, 'groceries.title'))}">
      <h2>${escapeHtml(t(lang, 'groceries.title'))}</h2>
      <p class="muted">${escapeHtml(t(lang, 'groceries.emptyState'))}</p>
      ${disclaimer}
    </section>`;
    return;
  }

  const sections = AISLE_ORDER
    .filter((aisle) => grocery.byAisle[aisle]?.length)
    .map((aisle) => {
      const rows = grocery.byAisle[aisle].map((item) => rowHtml(item, lang)).join('');
      return `<section class="card grocery-section" data-aisle="${escapeHtml(aisle)}">
        <h3>${escapeHtml(t(lang, `aisle.${aisle}`))}</h3>
        <ul class="grocery-list">${rows}</ul>
      </section>`;
    }).join('');

  container.innerHTML = `<div class="groceries-view" data-view="groceries">
    <section class="card" aria-label="${escapeHtml(t(lang, 'groceries.title'))}">
      <h2>${escapeHtml(t(lang, 'groceries.title'))}</h2>
      ${totalsBar(grocery, lang)}
      ${kitchenNotesBanner(state)}
      ${disclaimer}
    </section>
    ${sections}
  </div>`;

  // Bind once on the persistent container (delegation) so listeners never stack across renders.
  if (container.dataset.groceriesBound !== '1') {
    container.dataset.groceriesBound = '1';
    // Every view renders into this same shared container and its listeners are never
    // removed, so this view guards itself: once activeTab moves on, all grocery
    // events are inert.
    const isActive = () => state.activeTab === 'groceries';
    container.addEventListener('change', (e) => {
      if (!isActive()) return;
      const checkbox = e.target.closest('input[type="checkbox"][data-cart]');
      if (checkbox) handlers.onToggleCart(checkbox.dataset.cart, checkbox.checked);
    });
    container.addEventListener('click', (e) => {
      if (!isActive()) return;
      if (e.target.closest('[data-action="share-whatsapp"]')) {
        const shareText = buildGroceryText(state, calculateGroceryList(state), state.lang);
        window.open('https://wa.me/?text=' + encodeURIComponent(shareText), '_blank');
        return;
      }
      if (!e.target.closest('[data-action="copy-list"]')) return;
      const text = buildGroceryText(state, calculateGroceryList(state), state.lang);
      navigator.clipboard.writeText(text)
        .then(() => showToast(t(state.lang, 'alert.copied')))
        .catch(() => showToast(t(state.lang, 'alert.copyFailed')));
    });
  }
}

export function buildGroceryText(state, grocery, lang) {
  const lines = [];
  for (const aisle of AISLE_ORDER) {
    const items = grocery.byAisle[aisle];
    if (!items?.length) continue;
    lines.push(t(lang, `aisle.${aisle}`));
    for (const item of items) {
      const name = getText(INGREDIENTS[item.id]?.name, lang);
      const mark = state.inCart && state.inCart[item.id] ? '[x]' : '[ ]';
      const fridge = item.fridgeUsed > 0
        ? ` · ${t(lang, 'groceries.fridgeDeducted', { qty: trimQty(item.fridgeUsed), unit: item.unit })}`
        : '';
      lines.push(`${mark} ${name} · ${packsLabel(item, lang)} · ${fmtRM(item.costRM)}${fridge}`);
    }
    lines.push('');
  }
  lines.push(`${t(lang, 'groceries.total.estCheckout')}: ${fmtRM(grocery.estCheckoutRM)}`);
  lines.push(`${t(lang, 'groceries.total.inCart')}: ${fmtRM(grocery.inCartRM)}`);
  lines.push(`${t(lang, 'groceries.total.remaining')}: ${fmtRM(grocery.remainingRM)}`);
  lines.push('');
  lines.push(t(lang, 'disclaimer.prices'));
  return lines.join('\n');
}
