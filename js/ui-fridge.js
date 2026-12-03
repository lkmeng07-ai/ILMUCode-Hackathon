// js/ui-fridge.js — Fridge view: add form, inline-edit list, delete (SPEC_v2.md §4.3)
import { t, getText } from './i18n.js';
import { INGREDIENTS } from './data.js';
import { escapeHtml, showToast } from './ui.js';

// eat_first = coral tint, fresh = light blue (SPEC §4.3, palette §2)
const STATUS_OPTIONS = [
  { value: 'eat_first', key: 'fridge.status.eat_first', background: 'var(--rose)' },
  { value: 'fresh', key: 'fridge.status.fresh', background: 'var(--blue)' },
];

const INGREDIENT_LIST = Object.values(INGREDIENTS);

const optionLabel = (ing, lang) => `${getText(ing.name, lang)} (${ing.unit})`;

function statusOptionHtml(status, lang) {
  return STATUS_OPTIONS.map((opt) =>
    `<option value="${opt.value}" ${opt.value === status ? 'selected' : ''}>${escapeHtml(t(lang, opt.key))}</option>`).join('');
}

function statusBadgeHtml(status, lang) {
  const opt = STATUS_OPTIONS.find((s) => s.value === status) || STATUS_OPTIONS[1];
  return `<span class="badge fridge-status-badge" style="background:${opt.background}">${escapeHtml(t(lang, opt.key))}</span>`;
}

function renderAddForm(lang) {
  const options = INGREDIENT_LIST.map((ing) =>
    `<option value="${escapeHtml(ing.id)}">${escapeHtml(optionLabel(ing, lang))}</option>`).join('');
  return `<section class="card" aria-label="${escapeHtml(t(lang, 'fridge.title'))}">
    <h2>${escapeHtml(t(lang, 'fridge.title'))}</h2>
    <p class="muted">${escapeHtml(t(lang, 'fridge.subtitle'))}</p>
    <form id="fridge-add-form" novalidate>
      <label for="fridge-ingredient">${escapeHtml(t(lang, 'fridge.ingredientLabel'))}</label>
      <select id="fridge-ingredient" required>${options}</select>
      <label for="fridge-qty">${escapeHtml(t(lang, 'fridge.qtyLabel'))}</label>
      <input id="fridge-qty" type="number" min="0.1" step="any" inputmode="decimal" required>
      <label for="fridge-status">${escapeHtml(t(lang, 'fridge.statusLabel'))}</label>
      <select id="fridge-status">${statusOptionHtml('fresh', lang)}</select>
      <button type="submit">${escapeHtml(t(lang, 'fridge.btn.add'))}</button>
    </form>
  </section>`;
}

function renderRow(entry, lang) {
  const ing = INGREDIENTS[entry.id];
  const name = ing ? optionLabel(ing, lang) : String(entry.id);
  const qtyLabel = `${t(lang, 'fridge.qtyLabel')} — ${name}`;
  return `<article class="card fridge-row" data-uid="${escapeHtml(entry.uid)}">
    <div class="fridge-row-main">
      <strong>${escapeHtml(name)}</strong>
      ${statusBadgeHtml(entry.status, lang)}
    </div>
    <div class="fridge-row-controls">
      <input type="number" min="0.1" step="any" inputmode="decimal" value="${entry.qty}"
        data-qty aria-label="${escapeHtml(qtyLabel)}">
      <select data-status aria-label="${escapeHtml(t(lang, 'fridge.statusLabel'))}">
        ${statusOptionHtml(entry.status, lang)}
      </select>
      <button type="button" class="secondary" data-action="delete-fridge"
        aria-label="${escapeHtml(t(lang, 'fridge.btn.delete'))} — ${escapeHtml(name)}">
        ${escapeHtml(t(lang, 'fridge.btn.delete'))}
      </button>
    </div>
  </article>`;
}

function bindFridgeEvents(container, state, handlers) {
  const form = container.querySelector('#fridge-add-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = form.querySelector('#fridge-ingredient').value;
      const qty = Number(form.querySelector('#fridge-qty').value);
      const status = form.querySelector('#fridge-status').value;
      if (!INGREDIENTS[id] || !(qty > 0) || !STATUS_OPTIONS.some((s) => s.value === status)) {
        showToast(t(state.lang, 'fridge.error.invalidQty'));
        return;
      }
      handlers.onFridgeAdd({ id, qty, status });
    });
  }

  // Guard: innerHTML re-renders don't remove container-level listeners; bind only once.
  // The form submit listener stays per-render because the form element is recreated.
  if (container.dataset.fridgeBound !== '1') {
    container.dataset.fridgeBound = '1';

    // Focus rule: qty edits persist directly — the focused input is never re-rendered.
    container.addEventListener('input', (e) => {
    if (!e.target.matches('[data-qty]')) return;
    const row = e.target.closest('[data-uid]');
    if (!row) return;
    const qty = Number(e.target.value);
    if (!(qty > 0)) return;
    handlers.onFridgeQtyChange(row.dataset.uid, qty);
  });

  // Status change updates the badge in place so the focused select is not re-rendered.
  container.addEventListener('change', (e) => {
    if (!e.target.matches('[data-status]')) return;
    const row = e.target.closest('[data-uid]');
    if (!row) return;
    const status = e.target.value;
    const badge = row.querySelector('.fridge-status-badge');
    const opt = STATUS_OPTIONS.find((s) => s.value === status);
    if (badge && opt) {
      badge.textContent = t(state.lang, opt.key);
      badge.style.background = opt.background;
    }
    handlers.onFridgeStatusChange(row.dataset.uid, status);
  });

  container.addEventListener('click', (e) => {
    const button = e.target.closest('[data-action="delete-fridge"]');
    if (!button) return;
    const row = button.closest('[data-uid]');
    if (row) handlers.onFridgeDelete(row.dataset.uid);
  });
  }
}

export function renderFridgeView(container, state, handlers) {
  const lang = state.lang;
  const entries = state.fridge || [];
  const list = entries.length === 0
    ? `<section class="card"><p class="muted">${escapeHtml(t(lang, 'fridge.emptyState'))}</p></section>`
    : entries.map((entry) => renderRow(entry, lang)).join('');

  container.innerHTML = `${renderAddForm(lang)}
    <h3 class="muted">${escapeHtml(t(lang, 'fridge.title'))}</h3>
    ${list}`;

  bindFridgeEvents(container, state, handlers);
}
