// js/ui-fridge.js — Fridge & Leftovers view: leftovers row, freshness split, add modal (SPEC_v2.md §4.3)
import { t, getText } from './i18n.js';
import { INGREDIENTS, RECIPES } from './data.js';
import { getScaledIngredients } from './logic.js';
import { escapeHtml, showToast } from './ui.js';

// eat_first = coral tint, fresh = light blue (SPEC §4.3, palette §2)
const STATUS_OPTIONS = [
  { value: 'eat_first', key: 'fridge.status.eat_first', background: 'var(--rose)' },
  { value: 'fresh', key: 'fridge.status.fresh', background: 'var(--blue)' },
];

const SLOTS = ['B', 'L', 'D'];
const RECIPE_BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
const INGREDIENT_LIST = Object.values(INGREDIENTS);

// Modal open state survives re-renders (the container itself is never replaced).
const modalState = { addOpen: false, addTab: 'raw', assignUid: null };

const optionLabel = (ing, lang) => `${getText(ing.name, lang)} (${ing.unit})`;

function statusOptionHtml(status, lang) {
  return STATUS_OPTIONS.map((opt) =>
    `<option value="${opt.value}" ${opt.value === status ? 'selected' : ''}>${escapeHtml(t(lang, opt.key))}</option>`).join('');
}

// kcal per person for one cooked recipe serving (scaled quantities already include family factor).
function recipeKcalPerPax(recipe, state) {
  if (!recipe) return 0;
  const total = getScaledIngredients(recipe, state)
    .reduce((sum, { id, scaledQty }) => {
      const ing = INGREDIENTS[id];
      return ing ? sum + (scaledQty / ing.packQty) * ing.perPack.kcal : sum;
    }, 0);
  return Math.round(total / Math.max(1, state.family || 1));
}

// ---- Modal shells (inline styles: no dedicated modal CSS exists in styles.css) ----

const BACKDROP_STYLE = 'position:fixed;inset:0;background:rgba(30,30,40,0.45);display:flex;align-items:center;justify-content:center;z-index:50;padding:16px;';
const SHEET_STYLE = 'background:#fff;border-radius:14px;max-width:420px;width:100%;max-height:85vh;overflow:auto;padding:18px;box-shadow:0 12px 32px rgba(0,0,0,0.18);';

function renderAddModal(lang) {
  const rawOptions = INGREDIENT_LIST.map((ing) =>
    `<option value="${escapeHtml(ing.id)}">${escapeHtml(optionLabel(ing, lang))}</option>`).join('');
  const recipeOptions = RECIPES.map((r) =>
    `<option value="${escapeHtml(r.id)}">${escapeHtml(`${r.emoji} ${getText(r.name, lang)}`)}</option>`).join('');
  const tabBtn = (id, key) =>
    `<button type="button" class="chip" data-action="add-tab" data-tab="${id}"
      aria-pressed="${modalState.addTab === id}" style="min-width:44px;${modalState.addTab === id ? 'background:var(--coral,#F2735E);color:#fff;' : ''}">
      ${escapeHtml(t(lang, key))}</button>`;
  const rawTab = `<form id="fridge-add-form" novalidate>
      <label for="fridge-ingredient">${escapeHtml(t(lang, 'fridge.ingredientLabel'))}</label>
      <select id="fridge-ingredient" required>${rawOptions}</select>
      <label for="fridge-qty">${escapeHtml(t(lang, 'fridge.qtyLabel'))}</label>
      <input id="fridge-qty" type="number" min="0.1" step="any" inputmode="decimal" required>
      <label for="fridge-status">${escapeHtml(t(lang, 'fridge.statusLabel'))}</label>
      <select id="fridge-status">${statusOptionHtml('fresh', lang)}</select>
      <button type="submit">${escapeHtml(t(lang, 'fridge.btn.add'))}</button>
    </form>`;
  const leftoverTab = `<form id="fridge-leftover-form" novalidate>
      <label for="fridge-leftover-recipe">${escapeHtml(t(lang, 'fridge.ingredientLabel'))}</label>
      <select id="fridge-leftover-recipe" required>${recipeOptions}</select>
      <label for="fridge-leftover-portions">${escapeHtml(t(lang, 'fridge.portionsRemaining'))}</label>
      <input id="fridge-leftover-portions" type="number" min="1" step="1" value="2" inputmode="numeric" required>
      <button type="submit">${escapeHtml(t(lang, 'fridge.btn.add'))}</button>
    </form>`;
  return `<div class="modal-backdrop" data-modal="add" style="${BACKDROP_STYLE}">
    <div class="modal-sheet" role="dialog" aria-modal="true" style="${SHEET_STYLE}">
      <h2>${escapeHtml(t(lang, 'fridge.addBtn'))}</h2>
      <div class="modal-tabs" role="group" style="display:flex;gap:8px;margin:10px 0 14px;">
        ${tabBtn('raw', 'fridge.addRawTab')}${tabBtn('leftover', 'fridge.addLeftoverTab')}
      </div>
      ${modalState.addTab === 'raw' ? rawTab : leftoverTab}
      <button type="button" class="secondary" data-action="close-modal" style="margin-top:12px;width:100%;">
        ${escapeHtml(t(lang, 'fridge.btn.cancel'))}</button>
    </div>
  </div>`;
}

function renderAssignModal(lang, state) {
  const dayOptions = Array.from({ length: Math.max(1, state.days || 1) }, (_, i) =>
    `<option value="${i}">${escapeHtml(t(lang, 'menu.dayLabel', { n: i + 1 }))}</option>`).join('');
  const slotOptions = SLOTS.map((s) =>
    `<option value="${s}">${escapeHtml(t(lang, `menu.slot.${s}`))}</option>`).join('');
  return `<div class="modal-backdrop" data-modal="assign" style="${BACKDROP_STYLE}">
    <div class="modal-sheet" role="dialog" aria-modal="true" style="${SHEET_STYLE}">
      <h2>${escapeHtml(t(lang, 'fridge.assignInMenu'))}</h2>
      <div style="display:grid;gap:10px;margin-top:12px;">
        <label for="assign-day">${escapeHtml(t(lang, 'menu.dayLabel', { n: '' })).trim()}</label>
        <select id="assign-day">${dayOptions}</select>
        <label for="assign-slot">${escapeHtml(t(lang, 'fridge.statusLabel')).trim()}</label>
        <select id="assign-slot">${slotOptions}</select>
        <button type="button" data-action="confirm-assign">${escapeHtml(t(lang, 'fridge.assignInMenu'))} →</button>
        <button type="button" class="secondary" data-action="close-modal">${escapeHtml(t(lang, 'fridge.btn.cancel'))}</button>
      </div>
    </div>
  </div>`;
}

// ---- Sections ----

function renderLeftoverCard(lo, lang, state) {
  const recipe = RECIPE_BY_ID.get(lo.recipeId);
  const title = recipe ? `${recipe.emoji} ${getText(recipe.name, lang)}` : String(lo.recipeId);
  const kcal = recipeKcalPerPax(recipe, state);
  const portions = Math.max(0, Number(lo.portions) || 0);
  return `<article class="card leftovers-row" data-lo-uid="${escapeHtml(lo.uid)}">
    <div style="display:flex;align-items:center;gap:8px;">
      <span class="badge" style="background:var(--coral,#F2735E);color:#fff;">${escapeHtml(t(lang, 'fridge.eatMeFirstBadge'))}</span>
      <span style="flex:1;"></span>
      <button type="button" class="secondary" data-action="delete-leftover" data-lo-uid="${escapeHtml(lo.uid)}"
        aria-label="${escapeHtml(t(lang, 'fridge.btn.delete'))} — ${escapeHtml(title)}" style="min-width:44px;min-height:44px;">X</button>
    </div>
    <strong>${escapeHtml(title)}</strong>
    <p class="muted" style="margin:4px 0;">${portions} ${escapeHtml(t(lang, 'fridge.portionsRemaining'))} · ${kcal} ${escapeHtml(t(lang, 'fridge.kcalPerPax'))}</p>
    <button type="button" class="assign-leftover-btn" data-action="open-assign" data-lo-uid="${escapeHtml(lo.uid)}"
      style="width:100%;min-height:44px;margin-top:6px;">
      ${escapeHtml(t(lang, 'fridge.assignInMenu'))} →</button>
  </article>`;
}

function renderLeftoversSection(lang, state) {
  const leftovers = state.leftovers || [];
  const cards = leftovers.length === 0
    ? `<p class="muted">${escapeHtml(t(lang, 'fridge.emptyState'))}</p>`
    : `<div class="leftovers-list">${leftovers.map((lo) => renderLeftoverCard(lo, lang, state)).join('')}</div>`;
  return `<section class="card" aria-label="${escapeHtml(t(lang, 'fridge.cookedLeftoversTitle'))}">
    <h2>${escapeHtml(t(lang, 'fridge.cookedLeftoversTitle'))}</h2>
    ${cards}
  </section>`;
}

function renderFridgeItemCard(entry, lang) {
  const ing = INGREDIENTS[entry.id];
  const name = ing ? optionLabel(ing, lang) : String(entry.id);
  const qtyLabel = `${t(lang, 'fridge.qtyLabel')} — ${name}`;
  const unit = ing ? ing.unit : '';
  return `<article class="fridge-item-card" data-uid="${escapeHtml(entry.uid)}" style="display:flex;flex-direction:column;gap:6px;padding:10px;">
    <div style="display:flex;align-items:center;gap:8px;">
      <span class="fridge-item-name"><strong>${escapeHtml(name)}</strong></span>
      <button type="button" class="secondary" data-action="delete-fridge"
        aria-label="${escapeHtml(t(lang, 'fridge.btn.delete'))} — ${escapeHtml(name)}"
        style="min-width:44px;min-height:44px;margin-left:auto;">X</button>
    </div>
    <div style="display:flex;align-items:center;gap:8px;">
      <input type="number" min="0.1" step="any" inputmode="decimal" value="${entry.qty}" data-qty
        aria-label="${escapeHtml(qtyLabel)}" style="width:96px;text-align:center;">
      <select data-status aria-label="${escapeHtml(t(lang, 'fridge.statusLabel'))}" style="flex:1;min-width:0;">
        ${statusOptionHtml(entry.status, lang)}
      </select>
    </div>
    <p class="muted" style="margin:0;font-size:0.85em;">
      Stock: ${entry.qty} ${escapeHtml(unit)} (${escapeHtml(t(lang, 'fridge.autoDeductedHint'))})</p>
  </article>`;
}

function renderColumn(colClass, titleKey, status, entries, lang) {
  const items = entries.filter((e) => e.status === status);
  return `<section class="fridge-col ${colClass}" data-col="${status}">
    <h3>${escapeHtml(t(lang, titleKey))}
      <span class="pill" data-count-pill>${items.length} ${escapeHtml(t(lang, 'fridge.itemsCount'))}</span></h3>
    <div class="fridge-col-body" style="display:flex;flex-direction:column;gap:8px;">
      ${items.length === 0
        ? `<p class="muted">${escapeHtml(t(lang, 'fridge.emptyState'))}</p>`
        : items.map((entry) => renderFridgeItemCard(entry, lang)).join('')}
    </div>
  </section>`;
}

function renderFridgeSplit(lang, state) {
  const entries = state.fridge || [];
  return `<section class="fridge-split-grid" aria-label="${escapeHtml(t(lang, 'fridge.title'))}">
    ${renderColumn('fridge-col-urgent', 'fridge.eatMeFirstGroup', 'eat_first', entries, lang)}
    ${renderColumn('fridge-col-fresh', 'fridge.stillFreshGroup', 'fresh', entries, lang)}
  </section>`;
}

function renderHeader(lang) {
  return `<section class="card" aria-label="${escapeHtml(t(lang, 'fridge.fullTitle'))}">
    <div style="display:flex;align-items:flex-start;gap:10px;">
      <div style="flex:1;">
        <h2>${escapeHtml(t(lang, 'fridge.fullTitle'))}</h2>
        <p class="muted">${escapeHtml(t(lang, 'fridge.fullSubtitle'))}</p>
      </div>
      <button type="button" data-action="open-add" style="min-width:44px;min-height:44px;background:var(--coral,#F2735E);color:#fff;">
        ${escapeHtml(t(lang, 'fridge.addBtn'))}</button>
    </div>
  </section>`;
}

// ---- Events ----

// After a status change, move the card between the two columns in place (focused select is
// preserved) and refresh both count pills — no full re-render.
function moveCardBetweenColumns(row, status, lang) {
  const col = row.closest('.fridge-split-grid')?.querySelector(`.fridge-col[data-col="${status}"] .fridge-col-body`);
  if (!col) return;
  const empty = col.querySelector('p.muted');
  if (empty) empty.remove();
  col.appendChild(row);
  for (const pill of row.closest('.fridge-split-grid').querySelectorAll('.fridge-col')) {
    const count = pill.querySelectorAll('[data-uid]').length;
    const pillEl = pill.querySelector('[data-count-pill]');
    if (pillEl) pillEl.textContent = `${count} ${t(lang, 'fridge.itemsCount')}`;
  }
}

function bindFridgeEvents(container, state, handlers) {
  // All listeners bound once on the persistent container (delegation) so they never
  // stack across innerHTML re-renders; forms are read via e.target at submit time.
  if (container.dataset.fridgeBound === '1') return;
  container.dataset.fridgeBound = '1';
  const rerender = () => renderFridgeView(container, state, handlers);

  container.addEventListener('submit', (e) => {
    const rawForm = e.target.closest('#fridge-add-form');
    if (rawForm) {
      e.preventDefault();
      const id = rawForm.querySelector('#fridge-ingredient').value;
      const qty = Number(rawForm.querySelector('#fridge-qty').value);
      const status = rawForm.querySelector('#fridge-status').value;
      if (!INGREDIENTS[id] || !(qty > 0) || !STATUS_OPTIONS.some((s) => s.value === status)) {
        showToast(t(state.lang, 'fridge.error.invalidQty'));
        return;
      }
      modalState.addOpen = false;
      handlers.onFridgeAdd({ id, qty, status });
      return;
    }
    const loForm = e.target.closest('#fridge-leftover-form');
    if (loForm) {
      e.preventDefault();
      const recipeId = loForm.querySelector('#fridge-leftover-recipe').value;
      const portions = Math.max(1, Math.floor(Number(loForm.querySelector('#fridge-leftover-portions').value) || 0));
      if (!RECIPE_BY_ID.has(recipeId) || !(portions > 0)) {
        showToast(t(state.lang, 'fridge.error.invalidQty'));
        return;
      }
      modalState.addOpen = false;
      handlers.onAddLeftover?.(recipeId, portions);
    }
  });

  // Focus rule: qty edits persist directly — the focused input is never re-rendered.
  container.addEventListener('input', (e) => {
    if (!e.target.matches('[data-qty]')) return;
    const row = e.target.closest('[data-uid]');
    if (!row) return;
    const qty = Number(e.target.value);
    if (!(qty > 0)) return;
    handlers.onFridgeQtyChange(row.dataset.uid, qty);
    // Keep the "Stock: X unit" hint in sync without touching the focused input.
    const hint = row.parentElement?.querySelector('.muted');
    if (hint) hint.textContent = `Stock: ${qty} ${INGREDIENTS[state.fridge.find((f) => f.uid === row.dataset.uid)?.id]?.unit || ''} (${t(state.lang, 'fridge.autoDeductedHint')})`;
  });

  // Status change moves the card between columns in place so the focused select survives.
  container.addEventListener('change', (e) => {
    if (!e.target.matches('[data-status]')) return;
    const row = e.target.closest('[data-uid]');
    if (!row) return;
    const status = e.target.value;
    if (!STATUS_OPTIONS.some((s) => s.value === status)) return;
    handlers.onFridgeStatusChange(row.dataset.uid, status);
    moveCardBetweenColumns(row, status, state.lang);
  });

  container.addEventListener('click', (e) => {
    const delFridge = e.target.closest('[data-action="delete-fridge"]');
    if (delFridge) {
      const row = delFridge.closest('[data-uid]');
      if (row) handlers.onFridgeDelete(row.dataset.uid);
      return;
    }
    const delLo = e.target.closest('[data-action="delete-leftover"]');
    if (delLo) {
      handlers.onDeleteLeftover?.(delLo.dataset.loUid);
      return;
    }
    const openAdd = e.target.closest('[data-action="open-add"]');
    if (openAdd) {
      modalState.addOpen = true;
      rerender();
      return;
    }
    const tab = e.target.closest('[data-action="add-tab"]');
    if (tab) {
      modalState.addTab = tab.dataset.tab;
      rerender();
      return;
    }
    const openAssign = e.target.closest('[data-action="open-assign"]');
    if (openAssign) {
      modalState.assignUid = openAssign.dataset.loUid;
      rerender();
      return;
    }
    const confirmAssign = e.target.closest('[data-action="confirm-assign"]');
    if (confirmAssign) {
      const modal = container.querySelector('[data-modal="assign"]');
      const dayIdx = Number(modal?.querySelector('#assign-day')?.value || 0);
      const slot = modal?.querySelector('#assign-slot')?.value || 'B';
      const uid = modalState.assignUid;
      modalState.assignUid = null;
      handlers.onAssignLeftover?.(uid, dayIdx, slot);
      showToast(t(state.lang, 'fridge.leftoverAssignedToast'));
      return;
    }
    if (e.target.closest('[data-action="close-modal"]') || e.target.classList.contains('modal-backdrop')) {
      modalState.addOpen = false;
      modalState.assignUid = null;
      rerender();
    }
  });
}

export function renderFridgeView(container, state, handlers) {
  const lang = state.lang;
  const modals = `${modalState.addOpen ? renderAddModal(lang) : ''}
    ${modalState.assignUid ? renderAssignModal(lang, state) : ''}`;

  container.innerHTML = `${renderHeader(lang)}
    ${renderLeftoversSection(lang, state)}
    ${renderFridgeSplit(lang, state)}
    ${modals}`;

  bindFridgeEvents(container, state, handlers);
}
