// js/ui-menu.js — Menu view: summary metrics, rich 3-column day/slot cards, quick swap,
// choose-dish & nutrition modals, leftovers and cooked flags (SPEC_v2.md §4.2)
import { t, getText } from './i18n.js';
import { INGREDIENTS } from './data.js';
import { escapeHtml } from './ui.js';
import { openRecipeDetailModal } from './ui-recipe-modal.js';
import {
  calculateMenuSummary,
  isRecipeCompliant,
  getScaledIngredients,
  getCompliantRecipes,
  getRecipeById,
} from './logic.js';

const SLOTS = ['B', 'L', 'D'];

// Localized copy for the leftover-portion chooser (kept here so i18n-strings.js is
// untouched), per the en|zh|bm rule.
const LEFTOVER_STRINGS = {
  title: { en: 'Save leftover', zh: '存入剩菜', bm: 'Simpan lebihan' },
  label: { en: 'Portions to save', zh: '保存份数', bm: 'Bilangan hidangan' },
  helper: {
    en: 'Max {n}, same as people cooked for',
    zh: '最多 {n} 份，与烹饪人数相同',
    bm: 'Maks {n}, sama dengan bilangan orang dimasak',
  },
  save: { en: 'Save', zh: '保存', bm: 'Simpan' },
};

// Maximum portions storable as leftovers: the household size (floored), min 1.
function leftoverMaxPortions(state) {
  const family = Number(state.family);
  if (!Number.isFinite(family) || family < 1) return 1;
  return Math.floor(family);
}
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
  const label = escapeHtml(t(lang, 'menu.proteinLabel'));
  const base = `${escapeHtml(t(lang, 'menu.baseProtein'))} ${fmt(nutrition.baseProtein)}g`;
  if (state.highProtein && fmt(nutrition.addedProtein) > 0) {
    return `${label} ${base} + ${escapeHtml(t(lang, 'menu.proteinBoost'))} ${fmt(nutrition.addedProtein)}g = ${fmt(nutrition.protein)}g`;
  }
  return `${label} ${escapeHtml(t(lang, 'menu.proteinPerPerson', { n: fmt(nutrition.protein) }))}`;
}

// ---- Bespoke inline SVG food illustrations (zero external image URLs) ----
// One detailed bowl/plate composition per cuisine family: layered rice/noodles,
// protein slices, greens and garnish over a soft stacked-ellipse drop shadow
// (no <filter> ids, so repeated cards never collide). recipe.gradient tints the banner.
function dishSvg(cuisine, seed) {
  const tilt = (seed % 3) - 1; // -1..1 for slight per-recipe variation
  const paths = {
    C: `<ellipse cx="60" cy="76" rx="40" ry="6" fill="#252932" opacity="0.05"/><ellipse cx="60" cy="76" rx="30" ry="4.5" fill="#252932" opacity="0.06"/><path d="M22 42 h76 q-3 28 -38 28 q-35 0 -38 -28z" fill="#f7f3e8"/><path d="M27 55 q33 11 66 0" stroke="#4a6fa5" stroke-width="2.5" fill="none" opacity="0.65"/><rect x="49" y="68" width="22" height="5" rx="2.5" fill="#e8e0cc"/><ellipse cx="60" cy="42" rx="38" ry="11" fill="#ffffff" stroke="#4a6fa5" stroke-width="2"/><ellipse cx="60" cy="42" rx="32" ry="8.5" fill="#f6efdb"/><ellipse cx="60" cy="40" rx="27" ry="6.5" fill="#f8f2df"/><path d="M38 39 q11 -7 22 0 q11 7 22 0" stroke="#e9c46a" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="46" cy="35" r="5.5" fill="#e8896a"/><circle cx="47.5" cy="33" r="2" fill="#f5b09a"/><circle cx="58" cy="33.5" r="4.5" fill="#e07a5f"/><circle cx="69" cy="37" r="5" fill="#e8896a"/><rect x="53" y="41" width="12" height="3" rx="1.5" fill="#ef8354" transform="rotate(-8 59 42.5)"/><circle cx="40" cy="41" r="3.5" fill="#7ab55c"/><circle cx="80" cy="39" r="3.5" fill="#7ab55c"/><path d="M60 27 q5 -5 10 0 q-5 4 -10 0z" fill="#6fae5c"/><circle cx="54" cy="30" r="1.8" fill="#a8cf8e"/><circle cx="66" cy="42" r="1.8" fill="#a8cf8e"/>`,
    W: `<ellipse cx="60" cy="70" rx="48" ry="5.5" fill="#252932" opacity="0.05"/><ellipse cx="60" cy="60" rx="48" ry="17" fill="#ffffff" stroke="#dfe3ea" stroke-width="1.5"/><ellipse cx="60" cy="59" rx="36" ry="12" fill="#eef1f6"/><path d="M31 44 q16 -11 30 -1 q3 11 -11 15 q-17 2 -19 -14z" fill="#f0995f"/><path d="M36 42 q5 -4 10 -3 M43 46 q5 -4 10 -3" stroke="#f7c59f" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M30 55 q9 -7 16 -1 q-5 9 -14 6 q-4 -2 -2 -5z" fill="#e8a05c"/><path d="M38 58 q8 -6 14 -1 q-5 8 -13 5 q-3 -2 -1 -4z" fill="#d98d4a"/><circle cx="66" cy="37" r="6.5" fill="#5f9e54"/><circle cx="73" cy="41" r="5.5" fill="#6fae5c"/><circle cx="64" cy="44" r="4.5" fill="#5f9e54"/><circle cx="67" cy="36" r="1.4" fill="#8fc26d"/><circle cx="71" cy="39" r="1.2" fill="#8fc26d"/><circle cx="83" cy="52" r="6.5" fill="#f5d46a" stroke="#e9b94f" stroke-width="1.5"/><path d="M83 46.5 v11 M77.5 52 h11" stroke="#e9b94f" stroke-width="1.2"/><circle cx="56" cy="50" r="2" fill="#7ab55c"/><circle cx="60" cy="53" r="2" fill="#7ab55c"/>`,
    K: `<ellipse cx="60" cy="76" rx="38" ry="5.5" fill="#252932" opacity="0.05"/><ellipse cx="60" cy="76" rx="28" ry="4" fill="#252932" opacity="0.06"/><path d="M24 42 h72 q-3 26 -36 26 q-33 0 -36 -26z" fill="#3d4152"/><rect x="48" y="67" width="24" height="5" rx="2.5" fill="#2f333f"/><ellipse cx="60" cy="42" rx="36" ry="10" fill="#4a4f5e"/><ellipse cx="60" cy="41.5" rx="30" ry="7.5" fill="#f8f2df"/><path d="M46 39 q14 -9 28 0 q-7 6 -14 4 q-7 -2 -14 -4z" fill="#d94f45"/><circle cx="50" cy="37" r="5" fill="#f5c445"/><circle cx="50" cy="37" r="2.2" fill="#eda93c"/><circle cx="42" cy="42" r="4" fill="#4f7a3f"/><circle cx="40" cy="41" r="1.3" fill="#6fae5c"/><rect x="69" y="34" width="10" height="3.5" rx="1.75" fill="#ef8354" transform="rotate(12 74 36)"/><ellipse cx="76" cy="43" rx="4" ry="2.5" fill="#a98467"/><circle cx="64" cy="46" r="1.5" fill="#fff"/><circle cx="57" cy="47" r="1.2" fill="#3d4152"/><circle cx="70" cy="47" r="1.2" fill="#3d4152"/>`,
    J: `<ellipse cx="60" cy="76" rx="38" ry="5.5" fill="#252932" opacity="0.05"/><ellipse cx="60" cy="76" rx="28" ry="4" fill="#252932" opacity="0.06"/><path d="M22 42 h76 q-4 27 -38 27 q-34 0 -38 -27z" fill="#ffffff"/><path d="M27 57 q33 10 66 0" stroke="#3f6ea8" stroke-width="3" fill="none"/><rect x="49" y="67" width="22" height="4.5" rx="2.25" fill="#e8e0cc"/><ellipse cx="60" cy="42" rx="38" ry="10.5" fill="#fff" stroke="#3f6ea8" stroke-width="1.8"/><ellipse cx="60" cy="42" rx="32" ry="8" fill="#f8f2df"/><ellipse cx="60" cy="40" rx="27" ry="6.5" fill="#fbf6e7"/><rect x="37" y="34" width="17" height="7.5" rx="3.75" fill="#f79d65" transform="rotate(-7 45 38)"/><rect x="51" y="32" width="17" height="7.5" rx="3.75" fill="#f28c4f" transform="rotate(-3 59 36)"/><rect x="65" y="34" width="17" height="7.5" rx="3.75" fill="#f79d65" transform="rotate(4 73 38)"/><path d="M41 36 q6 -2 11 0 M55 34 q6 -2 11 0 M69 36 q6 -2 11 0" stroke="#fbd9c4" stroke-width="1.8" fill="none" stroke-linecap="round"/><rect x="64" y="45" width="13" height="5" rx="1.5" fill="#33383f"/><circle cx="44" cy="47" r="3.2" fill="#9ccf7a"/><circle cx="44" cy="47" r="1.5" fill="#e9f5dc"/><ellipse cx="55" cy="48" rx="3" ry="2" fill="#8fbf6a"/><circle cx="38" cy="43" r="1.3" fill="#fff"/><circle cx="60" cy="50" r="1.3" fill="#fff"/>`,
    H: `<ellipse cx="60" cy="76" rx="44" ry="5.5" fill="#252932" opacity="0.05"/><ellipse cx="60" cy="76" rx="33" ry="4" fill="#252932" opacity="0.06"/><path d="M17 46 h86 q-4 22 -43 22 q-39 0 -43 -22z" fill="#f3f7f0"/><rect x="47" y="66" width="26" height="4.5" rx="2.25" fill="#dfe8dc"/><ellipse cx="60" cy="46" rx="43" ry="10.5" fill="#ffffff" stroke="#bcd4c4" stroke-width="1.8"/><ellipse cx="60" cy="45.5" rx="36" ry="8" fill="#eef5ea"/><ellipse cx="60" cy="44" rx="30" ry="6.5" fill="#f0e6c8"/><circle cx="37" cy="38.5" r="4.5" fill="#7ab55c"/><circle cx="44" cy="36.5" r="5" fill="#8fc26d"/><circle cx="51" cy="39" r="4" fill="#7ab55c"/><circle cx="76" cy="36.5" r="4.5" fill="#e05a4e"/><circle cx="76" cy="36.5" r="2" fill="#f2867c"/><ellipse cx="52" cy="44" rx="5" ry="3.2" fill="#8fbf6a"/><ellipse cx="52" cy="44" rx="2" ry="1.3" fill="#c8e3a8"/><path d="M62 41 q7 -7 12 -1 q-3 7 -12 1z" fill="#f08a7e"/><circle cx="40" cy="34" r="1.3" fill="#2f333f"/><circle cx="58" cy="47" r="1.3" fill="#2f333f"/><circle cx="66" cy="34" r="1.3" fill="#2f333f"/><circle cx="33" cy="43" r="1" fill="#d9c79a"/><circle cx="48" cy="47" r="1" fill="#d9c79a"/><circle cx="70" cy="44" r="1" fill="#d9c79a"/>`,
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
  const slotLabel = `${t(lang, `menu.slot.${slot}`)} · ${t(lang, `cuisine.${recipe.cuisine}`)}`;
  const badge = isLeftover
    ? `<span class="pill">${escapeHtml(t(lang, 'fridge.addLeftoverTab'))} · RM 0</span>`
    : `<span class="pill">${escapeHtml(slotLabel)}</span>
       <span class="badge" style="background:#e2f2e4;color:#2e6b3a;">✓ ${escapeHtml(t(lang, 'menu.fitsFamilyPrefs'))}</span>`;
  const actedClass = (action) => `data-action="${action}" data-day="${dayIdx}" data-slot="${slot}"`;
  const cookedBadge = cooked
    ? `<span class="badge" style="background:#e2f2e4;color:#2e6b3a;">${escapeHtml(t(lang, 'cookedBadge'))}</span>`
    : '';
  const cookedButton = cooked
    ? `<button type="button" class="secondary" disabled aria-disabled="true">${escapeHtml(t(lang, 'cookedBadge'))}</button>`
    : `<button type="button" class="secondary" ${actedClass('toggleCooked')}>${escapeHtml(t(lang, 'menu.markCooked'))}</button>`;
  const fridgeLine = usedNames.length > 0
    ? `<p class="fridge-used" style="color:#2e6b3a;">✓ ${escapeHtml(t(lang, 'menu.fridgeUsedLabel'))}: ${escapeHtml(usedNames.join(', '))}</p>`
    : '';
  return `<article class="card meal-card dish-card${isLoading ? ' is-loading' : ''}"${isLoading ? ' aria-busy="true"' : ''}>
    <div class="dish-banner ${recipe.gradient}">
      ${dishSvg(recipe.cuisine, recipe.id.charCodeAt(1) || 0)}
    </div>
    <div class="pill-row">${badge}${cookedBadge}</div>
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
      ${cookedButton}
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

function renderBlockedCard(state, lang, dayIdx, slot) {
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
    const recipe = getRecipeById(state, slotEntryId(entry));
    if (!recipe) return renderEmptySlotCard(lang, dayIdx, slot);
    if (!isRecipeCompliant(recipe, state)) return renderBlockedCard(state, lang, dayIdx, slot);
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

// Chooser for how many portions of a dish to store as leftovers, capped at the
// household size so saved leftovers never exceed what was cooked.
function renderLeftoverModal(state, lang, dayIdx, slot, recipeId) {
  const max = leftoverMaxPortions(state);
  return `<div class="modal-header">
      <h3>${escapeHtml(getText(LEFTOVER_STRINGS.title, lang))}</h3>
      <button type="button" class="secondary modal-close" data-modal-close>✕</button>
    </div>
    <label for="leftover-portions">${escapeHtml(getText(LEFTOVER_STRINGS.label, lang))}</label>
    <input type="number" id="leftover-portions" data-leftover-portions min="1" max="${max}" step="1" value="${Math.min(2, max)}">
    <p class="muted small">${escapeHtml(getText(LEFTOVER_STRINGS.helper, lang)).replace('{n}', max)}</p>
    <button type="button" data-action="confirmSaveLeftover" data-day="${dayIdx}" data-slot="${slot}" data-recipe="${escapeHtml(recipeId)}">${escapeHtml(getText(LEFTOVER_STRINGS.save, lang))}</button>`;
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
  return `<div class="modal-header">
      <h3>${escapeHtml(t(lang, 'menu.chooseDish'))}</h3>
      <button type="button" class="secondary modal-close" data-modal-close>✕</button>
    </div>
    <ul class="choose-dish-list">${list}</ul>`;
}

function bindMenuEvents(container, state, handlers) {
  // Guard: innerHTML re-renders don't remove container-level listeners; bind only once.
  if (container.dataset.menuBound === '1') return;
  container.dataset.menuBound = '1';
  // Every view renders into this same shared container and its listeners are never
  // removed, so this view guards itself: once activeTab moves on, all menu events are
  // inert (menu's data-action="cook"/"details" names are also used by other views).
  const isActive = () => state.activeTab === 'menu';
  container.addEventListener('click', (e) => {
    if (!isActive()) return;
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
      // A null/unknown id (stale card, dangling slot) must never open an empty Cook
      // Mode session — main.js would otherwise render a blank overlay.
      const recipeId = slotEntryId(state.menu[dayIdx]?.[slot]);
      if (recipeId && getRecipeById(state, recipeId)) handlers.onOpenCook(recipeId, dayIdx, slot);
    } else if (action === 'choose') {
      openModal(container, renderChooseDishModal(state, state.lang, dayIdx, slot));
    } else if (action === 'details') {
      const recipe = getRecipeById(state, slotEntryId(state.menu[dayIdx]?.[slot]));
      if (recipe) openRecipeDetailModal(recipe, state);
    } else if (action === 'chooseRecipe') {
      closeModal(container);
      handlers.onChooseDish?.(dayIdx, slot, button.dataset.recipe);
    } else if (action === 'saveLeftover') {
      const recipeId = slotEntryId(state.menu[dayIdx]?.[slot]);
      openModal(container, renderLeftoverModal(state, state.lang, dayIdx, slot, recipeId));
    } else if (action === 'confirmSaveLeftover') {
      const max = leftoverMaxPortions(state);
      const portions = Math.max(1, Math.min(max, Math.floor(Number(button.closest('.modal')?.querySelector('[data-leftover-portions]')?.value))));
      closeModal(container);
      handlers.onSaveLeftover?.(dayIdx, slot, button.dataset.recipe, Number.isFinite(portions) ? portions : 1);
    } else if (action === 'toggleCooked') {
      handlers.onToggleCooked?.(dayIdx, slot);
    } else if (action === 'goToPlan') {
      handlers.onTabChange('plan');
    }
  });
  container.addEventListener('keydown', (e) => {
    if (!isActive()) return;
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
