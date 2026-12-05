// js/ui-menu.js — Menu view: summary metrics, rich 3-column day/slot cards, quick swap,
// choose-dish & nutrition modals, leftovers and cooked flags (SPEC_v2.md §4.2)
import { t, getText } from './i18n.js';
import { INGREDIENTS, RECIPES } from './data.js';
import { escapeHtml } from './ui.js';
import {
  calculateMenuSummary,
  isRecipeCompliant,
  getScaledIngredients,
  getCompliantRecipes,
} from './logic.js';

const SLOTS = ['B', 'L', 'D'];
const RECIPE_BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
const rm = (n) => `RM ${Math.round(n)}`;

// Loading copy lives here (i18n-strings.js is out of scope for this change) but stays
// localized to every supported language per the en|zh|bm rule.
const LOADING = {
  full: { en: 'Building your menu…', zh: '正在生成菜单…', bm: 'Menyediakan menu anda…' },
};

// Copy for solver-flagged empty slots (logic.js returns { reason: 'no-fit' } for these).
// Lives here (i18n-strings.js is out of scope for this change) but stays localized
// to every supported language per the en|zh|bm rule.
const NO_FIT = {
  en: 'No meal fits this budget',
  zh: '没有符合预算的餐食',
  bm: 'Tiada juadah yang muat dengan bajet ini',
};

const isSwapLoadingAt = (state, dayIdx, slot) =>
  state.menuLoading?.type === 'swap' && Number(state.menuLoading.dayIdx) === dayIdx && state.menuLoading.slot === slot;

const slotEntryId = (entry) =>
  entry && typeof entry === 'object' ? entry.recipeId : (entry || null);

// ---- Per-recipe nutrition helpers (mirrors logic.js math, presentation only) ----

function recipeNutrition(recipe, state) {
  const servings = Math.max(1, state.family);
  let kcal = 0;
  let protein = 0;
  let baseProtein = 0;
  let carbs = 0;
  let fat = 0;
  for (const { id, scaledQty, baseQty } of getScaledIngredients(recipe, state)) {
    const ing = INGREDIENTS[id];
    if (!ing) continue;
    kcal += (scaledQty / ing.packQty) * ing.perPack.kcal;
    protein += (scaledQty / ing.packQty) * ing.perPack.protein;
    baseProtein += (baseQty / ing.packQty) * ing.perPack.protein;
    carbs += (scaledQty / ing.packQty) * ing.perPack.carbs;
    fat += (scaledQty / ing.packQty) * ing.perPack.fat;
  }
  return {
    kcal: kcal / servings,
    protein: protein / servings,
    baseProtein: baseProtein / servings,
    addedProtein: (protein - baseProtein) / servings,
    carbs: carbs / servings,
    fat: fat / servings,
  };
}

function recipeCostPerServing(recipe, state) {
  let valueRM = 0;
  for (const { id, scaledQty } of getScaledIngredients(recipe, state)) {
    const ing = INGREDIENTS[id];
    if (!ing) continue;
    valueRM += (scaledQty / ing.packQty) * ing.priceRM;
  }
  return valueRM / Math.max(1, state.family);
}

// Names of this recipe's ingredients currently stocked in the fridge (qty > 0).
function fridgeUsedNames(recipe, state, lang) {
  const stocked = new Map();
  for (const entry of state.fridge || []) {
    stocked.set(entry.id, (stocked.get(entry.id) || 0) + entry.qty);
  }
  return recipe.ingredients
    .filter((item) => (stocked.get(item.id) || 0) > 0)
    .map((item) => getText(INGREDIENTS[item.id]?.name, lang));
}

function proteinLine(nutrition, state, lang) {
  const fmt = (n) => Math.round(n);
  const base = `${escapeHtml(t(lang, 'menu.baseProtein'))} ${fmt(nutrition.baseProtein)}g`;
  if (state.highProtein && nutrition.addedProtein > 0.5) {
    return `${base} + ${escapeHtml(t(lang, 'menu.addedProtein'))} +${fmt(nutrition.addedProtein)}g = ${fmt(nutrition.protein)}g ${escapeHtml(t(lang, 'menu.totalProtein'))}`;
  }
  return `${base} ${escapeHtml(t(lang, 'menu.totalProtein'))}`;
}

// ---- Bespoke inline SVG food illustrations (zero external image URLs) ----
// One hand-drawn plate per cuisine family; recipe.gradient tints the banner background.
function dishSvg(cuisine, seed) {
  const tilt = (seed % 3) - 1; // -1..1 for slight per-recipe variation
  const paths = {
    C: `<ellipse cx="60" cy="66" rx="34" ry="14" fill="#e8d9c3"/><path d="M30 62 q30 -26 60 0 q-8 16 -30 16 q-22 0 -30 -16z" fill="#f2e3cf"/><circle cx="50" cy="52" r="9" fill="#e8896a"/><circle cx="66" cy="55" r="7" fill="#e8b96a"/><circle cx="58" cy="44" r="6" fill="#8fbc6f"/><path d="M42 60 q18 -10 34 0" stroke="#c9a87c" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    W: `<ellipse cx="60" cy="64" rx="36" ry="16" fill="#e6e9ef"/><path d="M28 60 q32 -20 64 0 q-10 14 -32 14 q-22 0 -32 -14z" fill="#f4f0e6"/><circle cx="48" cy="50" r="10" fill="#d97b5f"/><rect x="62" y="42" width="18" height="12" rx="4" fill="#e8896a"/><circle cx="56" cy="60" r="5" fill="#8fbc6f"/><path d="M40 56 h36" stroke="#d9c9a8" stroke-width="3" stroke-linecap="round"/>`,
    K: `<ellipse cx="60" cy="66" rx="34" ry="15" fill="#3d4152" opacity="0.9"/><ellipse cx="60" cy="62" rx="30" ry="12" fill="#f1e8d8"/><circle cx="48" cy="52" r="9" fill="#f5f0e4"/><circle cx="70" cy="54" r="8" fill="#e0a24f"/><circle cx="59" cy="46" r="6" fill="#8fbc6f"/><circle cx="52" cy="58" r="2.5" fill="#d97b5f"/><circle cx="66" cy="58" r="2.5" fill="#5e8b52"/>`,
    J: `<rect x="24" y="56" width="72" height="20" rx="10" fill="#2f3440"/><rect x="28" y="52" width="64" height="12" rx="6" fill="#f5f1e6"/><circle cx="44" cy="52" r="8" fill="#e8896a"/><rect x="58" y="46" width="16" height="10" rx="5" fill="#f0a45c"/><circle cx="70" cy="56" r="5" fill="#8fbc6f"/><path d="M36 58 q22 -8 44 0" stroke="#3d4152" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
    H: `<path d="M32 58 q28 -30 56 0 q-4 20 -28 20 q-24 0 -28 -20z" fill="#eaf2e2"/><ellipse cx="60" cy="60" rx="24" ry="11" fill="#f7f4ea"/><circle cx="50" cy="54" r="8" fill="#8fbc6f"/><circle cx="66" cy="52" r="7" fill="#e8b96a"/><circle cx="58" cy="62" r="6" fill="#e8896a"/><path d="M44 64 h30" stroke="#c9d8b8" stroke-width="3" stroke-linecap="round"/>`,
  };
  return `<svg viewBox="0 0 120 84" role="img" aria-hidden="true" focusable="false" style="transform:rotate(${tilt}deg)">${paths[cuisine] || paths.C}</svg>`;
}

function renderSummaryCard(state, lang) {
  const s = calculateMenuSummary(state);
  const d = s.perPersonDaily;
  const fmt = (n) => Math.round(n);
  const proteinValue = state.highProtein
    ? t(lang, 'menu.summary.proteinBreakdown', { base: fmt(d.baseProtein), added: fmt(d.addedProtein) })
    : `${fmt(d.protein)}g`;
  // The badge only marks a menu the solver could not fit in budget (see main.js re-validation).
  // Budget success badge is suppressed while the menu is incomplete (spec: no "within
  // budget" success on a partially-filled menu).
  const budgetBadge = state.incompleteMenu
    ? ''
    : state.budgetInfeasible
      ? `<span class="badge warning">${escapeHtml(t(lang, 'menu.summary.overBudget', { amount: fmt(Math.abs(s.budgetRemainingRM)) }))}</span>`
      : '';
  const infeasibleMsg = state.budgetInfeasible
    ? `<p class="muted small">${escapeHtml(t(lang, 'menu.summary.budgetInfeasible',
      { n: state.minBudgetRM ?? fmt(s.estCheckoutRM) }))}</p>`
    : '';
  return `<section class="card" aria-label="${escapeHtml(t(lang, 'menu.title'))}">
    <div class="menu-summary-row">
      <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'menu.summary.menuValue'))}</span>
        <strong>${rm(s.menuValueRM)}</strong></div>
      <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'menu.summary.estCheckout'))}</span>
        <strong>${rm(s.estCheckoutRM)}</strong></div>
      <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'menu.summary.budgetRemaining'))}</span>
        <strong>${rm(s.budgetRemainingRM)}</strong> ${budgetBadge}</div>
    </div>
    ${infeasibleMsg}
    <h3 class="muted">${escapeHtml(t(lang, 'menu.summary.dailyAvg'))}</h3>
    <div class="menu-summary-row">
      <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'menu.summary.kcal'))}</span>
        <strong>${fmt(d.kcal)} kcal</strong></div>
      <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'menu.summary.protein'))}</span>
        <strong>${escapeHtml(proteinValue)}</strong>
        <span class="muted">${escapeHtml(t(lang, 'menu.summary.proteinTarget', { target: fmt(s.proteinTarget) }))}</span></div>
      <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'menu.summary.carbs'))}</span>
        <strong>${fmt(d.carbs)}g</strong></div>
      <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'menu.summary.fat'))}</span>
        <strong>${fmt(d.fat)}g</strong></div>
    </div>
    <button type="button" class="secondary" data-action="regenerate"${state.menuLoading ? ' disabled' : ''}>${escapeHtml(t(lang, 'menu.btn.regenerate'))}</button>
  </section>`;
}

// ---- Rich dish card ----

function renderDishCard(recipe, state, lang, dayIdx, slot, entry) {
  const nutrition = recipeNutrition(recipe, state);
  const cost = recipeCostPerServing(recipe, state);
  const usedNames = fridgeUsedNames(recipe, state, lang);
  const time = t(lang, 'menu.prepCookTime', { prep: recipe.prepMin, cook: recipe.cookMin });
  const swapDisabled = state.menuLoading ? ' disabled' : '';
  const isLoading = isSwapLoadingAt(state, dayIdx, slot);
  const isLeftover = entry && typeof entry === 'object' && entry.isLeftover === true;
  const cooked = entry && typeof entry === 'object' && entry.cooked === true;
  const slotLabel = `${t(lang, `menu.slot.${slot}`)} · ${recipe.cuisine}`;
  const badge = isLeftover
    ? `<span class="pill">${escapeHtml(t(lang, 'fridge.addLeftoverTab'))} · RM 0</span>`
    : `<span class="pill">${escapeHtml(slotLabel)}</span>
       <span class="badge" style="background:#e2f2e4;color:#2e6b3a;">✓ ${escapeHtml(t(lang, 'menu.fitsFamilyPrefs'))}</span>`;
  const fridgeLine = usedNames.length > 0
    ? `<p class="fridge-used" style="color:#2e6b3a;">✓ ${escapeHtml(t(lang, 'menu.fridgeUsedLabel'))}: ${escapeHtml(usedNames.join(', '))}</p>`
    : '';
  const actedClass = (action) => `data-action="${action}" data-day="${dayIdx}" data-slot="${slot}"`;
  return `<article class="card meal-card dish-card${isLoading ? ' is-loading' : ''}"${isLoading ? ' aria-busy="true"' : ''}>
    <div class="dish-banner ${recipe.gradient}">
      ${dishSvg(recipe.cuisine, recipe.id.charCodeAt(1) || 0)}
    </div>
    <div class="pill-row">${badge}</div>
    <h4>${escapeHtml(getText(recipe.name, lang))}</h4>
    <p class="muted small">${escapeHtml(time)}</p>
    <p class="protein-line"><strong>${proteinLine(nutrition, state, lang)}</strong></p>
    ${fridgeLine}
    <div class="dish-actions-grid">
      <button type="button" class="secondary" ${actedClass('swap')}${swapDisabled}>${escapeHtml(t(lang, 'menu.quickSwap'))}</button>
      <button type="button" class="secondary" ${actedClass('choose')}>${escapeHtml(t(lang, 'menu.chooseDish'))}</button>
      <button type="button" class="secondary" ${actedClass('details')}>${escapeHtml(t(lang, 'menu.detailsNutrition'))}</button>
      <button type="button" class="btn-coral" ${actedClass('cook')}>${escapeHtml(t(lang, 'menu.cookMode'))}</button>
      <button type="button" class="secondary" ${actedClass('saveLeftover')}>${escapeHtml(t(lang, 'menu.saveLeftover'))}</button>
      <button type="button" class="secondary" ${actedClass('toggleCooked')}>${escapeHtml(cooked ? t(lang, 'menu.cookedDone') : t(lang, 'menu.markCooked'))}</button>
    </div>
    ${isLoading ? `<div class="meal-card-loading" role="status" aria-live="polite">
      <span class="loading-spinner" aria-hidden="true"></span>
      <p class="muted">${escapeHtml(t(lang, 'menu.swapping'))}</p>
    </div>` : ''}
  </article>`;
}

function renderEmptySlotCard(lang, dayIdx, slot) {
  return `<article class="card meal-card slot-empty">
    <p class="muted">${escapeHtml(t(lang, 'menu.slotEmpty'))}</p>
    <div class="meal-actions">
      <button type="button" class="secondary" data-action="goToPlan" data-day="${dayIdx}" data-slot="${slot}">${escapeHtml(t(lang, 'menu.btn.goToPlan'))}</button>
    </div>
  </article>`;
}

// Empty placeholder for slots the solver left unfilled: the menu grid stores them as
// null, so they render as a dashed card with the budget-specific message. No swap or
// refill here — re-filling an empty slot on render would reintroduce duplicates.
function renderNullSlotCard(lang, dayIdx, slot) {
  return `<article class="card meal-card slot-null" style="border: 2px dashed var(--muted, #999);">
    <p class="muted">${escapeHtml(getText(NO_FIT, lang))}</p>
  </article>`;
}

// Missing-slot names like "Day 1 Breakfast" for the incomplete-menu warning banner.
function missingSlotLabels(state, lang) {
  return (state.missingSlots || [])
    .map(({ dayIdx, slot }) => `${t(lang, 'menu.dayLabel', { n: dayIdx + 1 })} ${t(lang, `menu.slot.${slot}`)}`)
    .join(', ');
}

function renderBlockedCard(lang, dayIdx, slot) {
  return `<article class="card meal-card blocked">
    <h4>${escapeHtml(t(lang, 'menu.blockedTitle'))}</h4>
    <p class="muted">${escapeHtml(t(lang, 'menu.blockedReason'))}</p>
    <div class="meal-actions">
      <button type="button" class="secondary" data-action="swap" data-day="${dayIdx}" data-slot="${slot}"${state.menuLoading ? ' disabled' : ''}>${escapeHtml(t(lang, 'menu.btn.swap'))}</button>
      <button type="button" class="secondary" data-action="goToPlan" data-day="${dayIdx}" data-slot="${slot}">${escapeHtml(t(lang, 'menu.btn.goToPlan'))}</button>
    </div>
  </article>`;
}

function renderDaySection(state, lang, dayIdx) {
  const day = state.menu[dayIdx] || {};
  const cards = SLOTS.map((slot) => {
    const entry = day[slot] || null;
    if (entry === null) return renderNullSlotCard(lang, dayIdx, slot);
    const recipe = RECIPE_BY_ID.get(slotEntryId(entry));
    if (!recipe) return renderEmptySlotCard(lang, dayIdx, slot);
    if (!isRecipeCompliant(recipe, state)) return renderBlockedCard(lang, dayIdx, slot);
    return renderDishCard(recipe, state, lang, dayIdx, slot, entry);
  }).join('');
  const paxPill = `<span class="pill">${state.family} ${escapeHtml(t(lang, 'menu.pax'))}</span>`;
  return `<section class="day-section">
    <div class="menu-day-header">
      <h3>${escapeHtml(t(lang, 'menu.dayLabel', { n: dayIdx + 1 }))}</h3>
      ${paxPill}
    </div>
    <div class="menu-cards-grid">${cards}</div>
  </section>`;
}

// ---- Modals (local to this view; closed on backdrop click, × or Escape) ----

function openModal(container, innerHtml) {
  closeModal(container);
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `<div class="modal card" role="dialog" aria-modal="true">${innerHtml}</div>`;
  container.appendChild(backdrop);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-modal-close]')) closeModal(container);
  });
}

function closeModal(container) {
  container.querySelector(':scope > .modal-backdrop')?.remove();
}

function renderChooseDishModal(state, lang, dayIdx, slot) {
  const candidates = getCompliantRecipes(state)
    .filter((r) => r.slots.includes(slot))
    .map((r) => {
      const nutrition = recipeNutrition(r, state);
      return `<li><button type="button" class="secondary choose-option"
        data-action="chooseRecipe" data-day="${dayIdx}" data-slot="${slot}" data-recipe="${escapeHtml(r.id)}">
        <span>${escapeHtml(getText(r.name, lang))}</span>
        <span class="muted small">${rm(recipeCostPerServing(r, state))} · ${Math.round(nutrition.protein)}g ${escapeHtml(t(lang, 'menu.totalProtein'))}</span>
      </button></li>`;
    })
    .join('');
  const list = candidates || `<li class="muted">${escapeHtml(t(lang, 'menu.slotEmpty'))}</li>`;
  return `<h3>${escapeHtml(t(lang, 'menu.chooseDish'))}</h3>
    <ul class="modal-list">${list}</ul>
    <button type="button" class="secondary" data-modal-close>✕</button>`;
}

function renderDetailsModal(recipe, state, lang) {
  const nutrition = recipeNutrition(recipe, state);
  const rows = getScaledIngredients(recipe, state)
    .map(({ id, scaledQty }) => {
      const ing = INGREDIENTS[id];
      if (!ing) return '';
      return `<li><span>${escapeHtml(getText(ing.name, lang))}</span>
        <span class="muted">${Math.round(scaledQty)}${escapeHtml(ing.unit)}</span></li>`;
    })
    .join('');
  const fmt = (n) => Math.round(n);
  return `<h3>${escapeHtml(getText(recipe.name, lang))}</h3>
    <p class="muted">${escapeHtml(t(lang, 'menu.prepCookTime', { prep: recipe.prepMin, cook: recipe.cookMin }))}</p>
    <div class="menu-summary-row">
      <div class="menu-summary-cell"><span class="muted">kcal</span><strong>${fmt(nutrition.kcal)}</strong></div>
      <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'menu.summary.protein'))}</span><strong>${fmt(nutrition.protein)}g</strong></div>
      <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'menu.summary.carbs'))}</span><strong>${fmt(nutrition.carbs)}g</strong></div>
      <div class="menu-summary-cell"><span class="muted">${escapeHtml(t(lang, 'menu.summary.fat'))}</span><strong>${fmt(nutrition.fat)}g</strong></div>
    </div>
    <ul class="modal-list ingredient-list">${rows}</ul>
    <button type="button" class="secondary" data-modal-close>✕</button>`;
}

function bindMenuEvents(container, state, handlers) {
  // Guard: innerHTML re-renders don't remove container-level listeners; bind only once.
  if (container.dataset.menuBound === '1') return;
  container.dataset.menuBound = '1';
  container.addEventListener('click', (e) => {
    const button = e.target.closest('[data-action]');
    if (!button) return;
    const dayIdx = Number(button.dataset.day);
    const slot = button.dataset.slot;
    const action = button.dataset.action;

    // state is mutated in place by main.js, so this reads live values: while a
    // regenerate/swap is in flight, stale rendered buttons are no-ops even before
    // the re-render disables them.
    if (state.menuLoading && (action === 'swap' || action === 'regenerate')) return;

    if (action === 'swap' && handlers.onSwap) {
      handlers.onSwap(dayIdx, slot);
    } else if (action === 'regenerate' && handlers.onRegenerate) {
      handlers.onRegenerate();
    } else if (action === 'cook' && handlers.onOpenCook) {
      handlers.onOpenCook(slotEntryId(state.menu[dayIdx]?.[slot]), dayIdx, slot);
    } else if (action === 'choose') {
      openModal(container, renderChooseDishModal(state, state.lang, dayIdx, slot));
    } else if (action === 'details') {
      const recipe = RECIPE_BY_ID.get(slotEntryId(state.menu[dayIdx]?.[slot]));
      if (recipe) openModal(container, renderDetailsModal(recipe, state, state.lang));
    } else if (action === 'chooseRecipe') {
      closeModal(container);
      handlers.onChooseDish?.(dayIdx, slot, button.dataset.recipe);
    } else if (action === 'saveLeftover') {
      handlers.onSaveLeftover?.(dayIdx, slot, slotEntryId(state.menu[dayIdx]?.[slot]));
    } else if (action === 'toggleCooked') {
      handlers.onToggleCooked?.(dayIdx, slot);
    } else if (action === 'goToPlan') {
      handlers.onTabChange('plan');
    }
  });
  container.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal(container);
  });
}

export function renderMenuView(container, state, handlers) {
  const lang = state.lang;

  if (!state.menu || state.menu.length === 0) {
    container.innerHTML = `<section class="card">
      <h2>${escapeHtml(t(lang, 'menu.title'))}</h2>
      <p class="muted">${escapeHtml(t(lang, 'menu.emptyState'))}</p>
      <div class="meal-actions">
        <button type="button" data-action="goToPlan">${escapeHtml(t(lang, 'menu.btn.goToPlan'))}</button>
      </div>
    </section>`;
    bindMenuEvents(container, state, handlers);
    return;
  }

  const incompleteBanner = state.incompleteMenu && (state.missingSlots || []).length > 0
    ? `<div class="banner warning" role="alert" style="background: var(--rose, #fdd); padding: 10px 12px; border-radius: 10px; margin-bottom: 12px;">${escapeHtml(t(lang, 'menu.incompleteWarning',
      { slots: missingSlotLabels(state, lang) }))}</div>`
    : '';
  const days = state.menuLoading?.type === 'regenerate'
    ? `<div class="menu-loading menu-loading-full" role="status" aria-live="polite">
        <span class="spinner" aria-hidden="true"></span>
        <p class="muted">${escapeHtml(getText(LOADING.full, lang))}</p>
      </div>`
    : Array.from({ length: state.days }, (_, i) => renderDaySection(state, lang, i)).join('');
  container.innerHTML = `<h2>${escapeHtml(t(lang, 'menu.title'))}</h2>
    ${incompleteBanner}
    ${renderSummaryCard(state, lang)}
    ${days}`;

  bindMenuEvents(container, state, handlers);
}
