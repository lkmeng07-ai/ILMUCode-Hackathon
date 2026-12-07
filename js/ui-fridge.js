// js/ui-fridge.js — Fridge & Leftovers view: leftovers row, freshness split, add modal (SPEC_v2.md §4.3)
import { t, getText } from './i18n.js';
import { INGREDIENTS } from './data.js';
import { getScaledIngredients, getRecipeById, getAllRecipes } from './logic.js';
import { escapeHtml, showToast } from './ui.js';

// eat_first = coral tint, fresh = light blue (SPEC §4.3, palette §2)
const STATUS_OPTIONS = [
  { value: 'eat_first', key: 'fridge.status.eat_first', background: 'var(--rose)' },
  { value: 'fresh', key: 'fridge.status.fresh', background: 'var(--blue)' },
];

const SLOTS = ['B', 'L', 'D'];
const INGREDIENT_LIST = Object.values(INGREDIENTS);

// Modal open state survives re-renders (the container itself is never replaced).
const modalState = { addOpen: false, addTab: 'raw', assignUid: null };

// Leftover-tab labels kept local (i18n-strings.js is auto-generated, so it stays untouched).
const DISH_RECIPE_LABEL = { en: 'Dish / Recipe', zh: '菜品 / 食谱', bm: 'Hidangan / Resipi' };
const PORTIONS_LABEL = { en: 'Portions remaining', zh: '剩余份数', bm: 'Hidangan baki' };
const LEFTOVER_MAX_HINT = {
  en: 'Max {n}, same as people cooked for',
  zh: '最多 {n} 份，与烹饪人数相同',
  bm: 'Maks {n}, sama dengan bilangan orang dimasak',
};
// Stepper aria-labels for the Add-modal quantity control (kept local, like the labels above).
const QTY_STEP_DOWN_LABEL = { en: 'Decrease quantity', zh: '减少数量', bm: 'Kurangkan kuantiti' };
const QTY_STEP_UP_LABEL = { en: 'Increase quantity', zh: '增加数量', bm: 'Tambah kuantiti' };

// Leftover portions are capped at the household size (what was actually cooked).
function leftoverPortionsMax(state) {
  const family = Number(state.family);
  return Number.isFinite(family) && family >= 1 ? Math.floor(family) : 1;
}

const optionLabel = (ing, lang) => `${getText(ing.name, lang)} (${ing.unit})`;

// Quantity input adapts to the ingredient's unit: g/ml take coarse numeric steps,
// countable units (pcs, slices, …) take half-piece steps.
const isGramUnit = (unit) => unit === 'g' || unit === 'ml';
const qtyInputAttrs = (unit) => isGramUnit(unit)
  ? { min: 10, step: 10, placeholder: 'e.g. 200' }
  : { min: 0.5, step: 0.5, placeholder: 'e.g. 2' };
// Sensible default shown when the modal opens or the ingredient changes, so stepping
// and submitting never start from an empty field.
const defaultQtyForUnit = (unit) => (isGramUnit(unit) ? 200 : 2);

// "Quantity (g)" — the base fridge.qtyLabel string is already localized (en/zh/bm).
const qtyLabelWithUnit = (lang, unit) => `${t(lang, 'fridge.qtyLabel')} (${unit})`;

function applyQtyUnit(input, label, ing) {
  if (!input || !ing) return;
  const { min, step, placeholder } = qtyInputAttrs(ing.unit);
  input.min = min;
  input.step = step;
  input.placeholder = placeholder;
  // Ingredient changed → prefill a sensible default (dataset.ing tracks the last one
  // applied; the input itself is never re-rendered, so a typed value survives until
  // the user actually picks a different ingredient).
  if (input.dataset.ing !== ing.id) {
    input.value = defaultQtyForUnit(ing.unit);
    input.dataset.ing = ing.id;
  }
  input.dataset.unit = ing.unit;
  // data-qty-lang (not data-lang): main.js's chrome click handler treats any click on
  // [data-lang] as a language-switch chip, which would re-render the open modal and
  // wipe a typed quantity. The prefixed name never matches that selector.
  if (label) label.textContent = qtyLabelWithUnit(input.dataset.qtyLang || 'en', ing.unit);
}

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

function renderAddModal(lang, state) {
  const rawOptions = INGREDIENT_LIST.map((ing) =>
    `<option value="${escapeHtml(ing.id)}">${escapeHtml(optionLabel(ing, lang))}</option>`).join('');
  const recipeOptions = getAllRecipes(state).map((r) =>
    `<option value="${escapeHtml(r.id)}">${escapeHtml(`${r.emoji} ${getText(r.name, lang)}`)}</option>`).join('');
  // data-fridge-modal-tab (not data-tab) so the global nav listener in main.js
  // ([data-tab] closest) can never match these modal tab buttons.
  const tabBtn = (id, key) =>
    `<button type="button" class="chip" data-fridge-modal-tab="${id}"
      aria-pressed="${modalState.addTab === id}" style="min-width:44px;${modalState.addTab === id ? 'background:var(--coral,#F2735E);color:#fff;' : ''}">
      ${escapeHtml(t(lang, key))}</button>`;
  const field = (id, labelText, control) =>
    `<div class="fridge-field">
      <label for="${id}">${escapeHtml(labelText)}</label>
      ${control}
    </div>`;
  const rawTab = `<form id="fridge-add-form" class="fridge-modal-form" novalidate>
      ${field('fridge-ingredient', t(lang, 'fridge.ingredientLabel'),
        `<select id="fridge-ingredient" required>${rawOptions}</select>`)}
      ${field('fridge-qty', qtyLabelWithUnit(lang, INGREDIENT_LIST[0].unit),
        `<div class="fridge-qty-stepper">
          <button type="button" class="fridge-qty-step-btn" data-fridge-qty-step="-1"
            aria-label="${escapeHtml(getText(QTY_STEP_DOWN_LABEL, lang))}">−</button>
          <input id="fridge-qty" type="number" min="10" step="10" placeholder="e.g. 200"
            inputmode="decimal" value="${defaultQtyForUnit(INGREDIENT_LIST[0].unit)}"
            data-ing="${escapeHtml(INGREDIENT_LIST[0].id)}" data-unit="${escapeHtml(INGREDIENT_LIST[0].unit)}"
            data-qty-lang="${escapeHtml(lang)}" required>
          <button type="button" class="fridge-qty-step-btn" data-fridge-qty-step="1"
            aria-label="${escapeHtml(getText(QTY_STEP_UP_LABEL, lang))}">+</button>
        </div>`)}
      ${field('fridge-status', t(lang, 'fridge.statusLabel'),
        `<select id="fridge-status">${statusOptionHtml('fresh', lang)}</select>`)}
      <div class="fridge-modal-actions">
        <button type="submit">${escapeHtml(t(lang, 'fridge.btn.add'))}</button>
      </div>
    </form>`;
  const portionsMax = leftoverPortionsMax(state);
  const leftoverTab = `<form id="fridge-leftover-form" class="fridge-modal-form" novalidate>
      ${field('fridge-leftover-recipe', getText(DISH_RECIPE_LABEL, lang),
        `<select id="fridge-leftover-recipe" required>${recipeOptions}</select>`)}
      ${field('fridge-leftover-portions', getText(PORTIONS_LABEL, lang),
        `<input id="fridge-leftover-portions" type="number" min="1" max="${portionsMax}" step="1" value="${Math.min(2, portionsMax)}" inputmode="numeric" required>
        <p class="muted small">${escapeHtml(getText(LEFTOVER_MAX_HINT, lang).replace('{n}', portionsMax))}</p>`)}
      <div class="fridge-modal-actions">
        <button type="submit">${escapeHtml(t(lang, 'fridge.btn.add'))}</button>
      </div>
    </form>`;
  return `<div class="modal-backdrop" data-modal="add" style="${BACKDROP_STYLE}">
    <div class="modal-sheet" role="dialog" aria-modal="true" style="${SHEET_STYLE}">
      <h2>${escapeHtml(t(lang, 'fridge.addBtn'))}</h2>
      <div class="fridge-modal-tabs" role="group">
        ${tabBtn('raw', 'fridge.addRawTab')}${tabBtn('leftover', 'fridge.addLeftoverTab')}
      </div>
      ${modalState.addTab === 'raw' ? rawTab : leftoverTab}
      <div class="fridge-modal-actions">
        <button type="button" class="secondary" data-action="close-modal">
          ${escapeHtml(t(lang, 'fridge.btn.cancel'))}</button>
      </div>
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
        <label for="assign-slot">${escapeHtml(t(lang, 'assignMealSlotLabel')).trim()}</label>
        <select id="assign-slot">${slotOptions}</select>
        <button type="button" data-action="confirm-assign">${escapeHtml(t(lang, 'fridge.assignInMenu'))} →</button>
        <button type="button" class="secondary" data-action="close-modal">${escapeHtml(t(lang, 'fridge.btn.cancel'))}</button>
      </div>
    </div>
  </div>`;
}

// ---- Sections ----

function renderLeftoverCard(lo, lang, state) {
  const recipe = getRecipeById(state, lo.recipeId);
  const title = recipe ? `${recipe.emoji} ${getText(recipe.name, lang)}` : String(lo.recipeId);
  const kcal = recipeKcalPerPax(recipe, state);
  const portions = Math.max(0, Number(lo.portions) || 0);
  return `<article class="leftover-card" data-lo-uid="${escapeHtml(lo.uid)}">
    <div class="leftover-top-row">
      <span class="eat-first-pill">${escapeHtml(t(lang, 'fridge.eatMeFirstBadge'))}</span>
      <button type="button" class="leftover-delete" data-action="delete-leftover" data-lo-uid="${escapeHtml(lo.uid)}"
        aria-label="${escapeHtml(t(lang, 'fridge.btn.delete'))} — ${escapeHtml(title)}">✕</button>
    </div>
    <div class="leftover-info">
      <strong>${escapeHtml(title)}</strong>
      <p class="muted small">${portions} ${escapeHtml(t(lang, 'fridge.portionsRemaining'))} · ${kcal} ${escapeHtml(t(lang, 'fridge.kcalPerPax'))}</p>
    </div>
    <button type="button" class="btn-assign-menu" data-action="open-assign" data-lo-uid="${escapeHtml(lo.uid)}">
      ${escapeHtml(t(lang, 'fridge.assignInMenu'))} →</button>
  </article>`;
}

function renderLeftoversSection(lang, state) {
  const leftovers = state.leftovers || [];
  const cards = leftovers.length === 0
    ? `<p class="muted">${escapeHtml(t(lang, 'fridge.emptyState'))}</p>`
    : `<div class="leftovers-list">${leftovers.map((lo) => renderLeftoverCard(lo, lang, state)).join('')}</div>`;
  // (leftovers-list renders the .leftover-card grid: 1 column mobile, 2 columns >= 768px.)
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
  return `<article class="fridge-item-card" data-uid="${escapeHtml(entry.uid)}">
    <div class="fridge-item-info">
      <span class="fridge-item-name"><strong>${escapeHtml(name)}</strong></span>
      <p class="muted small fridge-stock-hint">Stock: ${entry.qty} ${escapeHtml(unit)} (${escapeHtml(t(lang, 'fridge.autoDeductedHint'))})</p>
    </div>
    <div class="fridge-item-controls">
      <input type="number" min="0.1" step="any" inputmode="decimal" value="${entry.qty}" data-qty
        aria-label="${escapeHtml(qtyLabel)}">
      <select data-status aria-label="${escapeHtml(t(lang, 'fridge.statusLabel'))}">
        ${statusOptionHtml(entry.status, lang)}
      </select>
      <button type="button" class="fridge-item-delete" data-action="delete-fridge"
        aria-label="${escapeHtml(t(lang, 'fridge.btn.delete'))} — ${escapeHtml(name)}">✕</button>
    </div>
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

// Stepper (+/-) for the Add-modal quantity: computes from the input's current value
// (falling back to the unit default when empty) and writes the result back in place —
// no re-render, so focus and any typed value outside the step grid are respected.
function stepModalQty(form, direction) {
  const input = form.querySelector('#fridge-qty');
  if (!input) return;
  const unit = input.dataset.unit;
  const { min, step } = qtyInputAttrs(unit);
  const current = Number(input.value);
  const base = Number.isFinite(current) && current > 0 ? current : defaultQtyForUnit(unit);
  const next = Math.max(min, Math.round((base + direction * step) / step) * step);
  input.value = String(isGramUnit(unit) ? Math.round(next) : next);
}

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
  // Every view renders into this same shared container, and its listeners are never
  // removed — so each view guards itself: inactive here (activeTab moved on) every
  // event is inert, and no fridge handler can act on another view's DOM.
  const isActive = () => state.activeTab === 'fridge';

  container.addEventListener('submit', (e) => {
    if (!isActive()) return;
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
      const portions = Math.min(leftoverPortionsMax(state),
        Math.max(1, Math.floor(Number(loForm.querySelector('#fridge-leftover-portions').value) || 0)));
      if (!getRecipeById(state, recipeId) || !(portions > 0)) {
        showToast(t(state.lang, 'fridge.error.invalidQty'));
        return;
      }
      modalState.addOpen = false;
      handlers.onAddLeftover?.(recipeId, portions);
    }
  });

  // Focus rule: qty edits persist directly — the focused input is never re-rendered.
  // Anything typed inside a modal form is deliberately ignored: no handler here (or
  // anywhere) may call rerender() on a modal input event, or the modal DOM resets.
  container.addEventListener('input', (e) => {
    if (!isActive()) return;
    if (e.target.closest('.modal-backdrop')) return;
    if (!e.target.matches('[data-qty]')) return;
    const row = e.target.closest('[data-uid]');
    if (!row) return;
    const qty = Number(e.target.value);
    if (!(qty > 0)) return;
    handlers.onFridgeQtyChange(row.dataset.uid, qty);
    // Keep the "Stock: X unit" hint in sync without touching the focused input.
    const hint = row.querySelector('.fridge-stock-hint');
    if (hint) hint.textContent = `Stock: ${qty} ${INGREDIENTS[state.fridge.find((f) => f.uid === row.dataset.uid)?.id]?.unit || ''} (${t(state.lang, 'fridge.autoDeductedHint')})`;
  });

  // Status change moves the card between columns in place so the focused select survives.
  container.addEventListener('change', (e) => {
    if (!isActive()) return;
    if (e.target.closest('.modal-backdrop')) {
      // Only the Add-modal ingredient select itself adapts the qty control (this is
      // the one place, besides the modal's initial render, that a default quantity
      // may be written); every other modal change is inert here — never a re-render,
      // and never a write to #fridge-qty from clicking or focusing it.
      const form = e.target.closest('#fridge-add-form');
      const ingredientSelect = form?.querySelector('#fridge-ingredient');
      if (form && e.target === ingredientSelect) {
        applyQtyUnit(
          form.querySelector('#fridge-qty'),
          form.querySelector('label[for="fridge-qty"]'),
          INGREDIENTS[e.target.value],
        );
      }
      return;
    }
    if (!e.target.matches('[data-status]')) return;
    const row = e.target.closest('[data-uid]');
    if (!row) return;
    const status = e.target.value;
    if (!STATUS_OPTIONS.some((s) => s.value === status)) return;
    handlers.onFridgeStatusChange(row.dataset.uid, status);
    moveCardBetweenColumns(row, status, state.lang);
  });

  container.addEventListener('click', (e) => {
    if (!isActive()) return;
    const stepper = e.target.closest('[data-fridge-qty-step]');
    if (stepper) {
      e.preventDefault();
      stepModalQty(stepper.closest('#fridge-add-form'), Number(stepper.dataset.fridgeQtyStep));
      return;
    }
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
    const tab = e.target.closest('[data-fridge-modal-tab]');
    if (tab) {
      e.preventDefault();
      e.stopPropagation();
      modalState.addTab = tab.dataset.fridgeModalTab;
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
    // Close dismissal: only when one of THIS view's modals is actually open — other
    // views render .modal-backdrop/[data-action="close-modal"] too, and their
    // dismissal must stay theirs (the fridge listener would otherwise hijack the
    // click and re-render this view over the active one).
    const closeHit = e.target.closest('[data-action="close-modal"]') || e.target.classList.contains('modal-backdrop');
    if (closeHit && (modalState.addOpen || modalState.assignUid)) {
      modalState.addOpen = false;
      modalState.assignUid = null;
      rerender();
    }
  });

  // Escape closes the open modal. Other views bind Escape on this same shared container
  // and remove any .modal-backdrop child, so this handler always resets modalState to
  // match the DOM — otherwise addOpen stays true and the next render resurrects the
  // modal with its fields (and typed quantity) wiped.
  container.addEventListener('keydown', (e) => {
    if (!isActive()) return;
    if (e.key !== 'Escape') return;
    if (!modalState.addOpen && !modalState.assignUid) return;
    modalState.addOpen = false;
    modalState.assignUid = null;
    rerender();
  });
}

export function renderFridgeView(container, state, handlers) {
  const lang = state.lang;
  const modals = `${modalState.addOpen ? renderAddModal(lang, state) : ''}
    ${modalState.assignUid ? renderAssignModal(lang, state) : ''}`;

  container.innerHTML = `${renderHeader(lang)}
    ${renderLeftoversSection(lang, state)}
    ${renderFridgeSplit(lang, state)}
    ${modals}`;

  bindFridgeEvents(container, state, handlers);
}
