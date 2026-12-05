// js/ui-menu.js — Menu view: summary metrics, day/slot cards, swap, blocked & empty states (SPEC_v2.md §4.2)
import { t, getText } from './i18n.js';
import { INGREDIENTS, RECIPES } from './data.js';
import { escapeHtml } from './ui.js';
import { calculateMenuSummary, isRecipeCompliant } from './logic.js';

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

// Fridge ingredient pills for any recipe ingredient currently stocked (qty > 0).
function fridgePills(recipe, state, lang) {
  const stocked = new Map();
  for (const entry of state.fridge || []) {
    stocked.set(entry.id, (stocked.get(entry.id) || 0) + entry.qty);
  }
  const pills = recipe.ingredients
    .filter((item) => (stocked.get(item.id) || 0) > 0)
    .map((item) => `<span class="pill fridge">${escapeHtml(getText(INGREDIENTS[item.id]?.name, lang))}</span>`)
    .join('');
  return pills ? `<div class="pill-row">${pills}</div>` : '';
}

function renderRecipeCard(recipe, state, lang, dayIdx, slot) {
  const time = t(lang, 'menu.prepCookTime', { prep: recipe.prepMin, cook: recipe.cookMin });
  const swapDisabled = state.menuLoading ? ' disabled' : '';
  // When this slot is swapping, keep the card's exact content so its height never
  // changes (no layout shift in neighbouring cards); CSS dims and overlays the spinner.
  const isLoading = isSwapLoadingAt(state, dayIdx, slot);
  return `<article class="card meal-card${isLoading ? ' is-loading' : ''}"${isLoading ? ' aria-busy="true"' : ''}>
    <div class="recipe-banner">
      <span class="emoji" aria-hidden="true">${escapeHtml(recipe.emoji)}</span>
      <h4>${escapeHtml(getText(recipe.name, lang))}</h4>
    </div>
    <p class="muted">${escapeHtml(time)}</p>
    ${fridgePills(recipe, state, lang)}
    <div class="meal-actions">
      <button type="button" class="secondary" data-action="swap" data-day="${dayIdx}" data-slot="${slot}"${swapDisabled}>${escapeHtml(t(lang, 'menu.btn.swap'))}</button>
      <button type="button" data-action="cook" data-day="${dayIdx}" data-slot="${slot}">${escapeHtml(t(lang, 'menu.btn.cook'))}</button>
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
    const id = day[slot] || null;
    if (id === null) return renderNullSlotCard(lang, dayIdx, slot);
    const recipe = RECIPE_BY_ID.get(id);
    if (!recipe) return renderEmptySlotCard(lang, dayIdx, slot);
    if (!isRecipeCompliant(recipe, state)) return renderBlockedCard(lang, dayIdx, slot);
    return renderRecipeCard(recipe, state, lang, dayIdx, slot);
  }).join('');
  return `<section class="day-section">
    <h3>${escapeHtml(t(lang, 'menu.dayLabel', { n: dayIdx + 1 }))}</h3>
    ${cards}
  </section>`;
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
      handlers.onOpenCook(state.menu[dayIdx]?.[slot], dayIdx, slot);
    } else if (action === 'goToPlan') {
      handlers.onTabChange('plan');
    }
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
