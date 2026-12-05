// js/ui-recipes.js — Healthy Recipes view: search, scope/meal filters, nutrition details
// and menu assignment modals (SPEC_v2.md §4; styling mirrors ui-menu.js dish cards)
import { t, getText } from './i18n.js';
import { INGREDIENTS, RECIPES } from './data.js';
import { escapeHtml, showToast } from './ui.js';
import { getScaledIngredients } from './logic.js';

const MEAL_FILTERS = ['all', 'breakfast', 'lunch', 'dinner'];
const SLOTS = ['B', 'L', 'D'];
const SLOT_BY_FILTER = { breakfast: 'B', lunch: 'L', dinner: 'D' };

// Local view state (module-scoped, not persisted): keeping the search query here lets the
// input re-render without losing focus or cursor position while the card list updates.
const filters = { searchQuery: '', scope: 'all', mealFilter: 'all' };

const GRADIENTS = {
  'cream-rose': 'linear-gradient(135deg, #F6E7C8 0%, #F2C6C2 100%)',
  'rose-coral': 'linear-gradient(135deg, #F2C6C2 0%, #F08A7E 100%)',
  'lightblue-canvas': 'linear-gradient(135deg, #CFE2F3 0%, #F4F1EA 100%)',
  'cream-coral': 'linear-gradient(135deg, #F6E7C8 0%, #F08A7E 100%)',
  'cream-lightblue': 'linear-gradient(135deg, #F6E7C8 0%, #CFE2F3 100%)',
  'lightblue-cream': 'linear-gradient(135deg, #CFE2F3 0%, #F6E7C8 100%)',
  'lightblue-coral': 'linear-gradient(135deg, #CFE2F3 0%, #F08A7E 100%)',
};

// Per-serving nutrition of one recipe (mirrors logic.js menu math; presentation only).
function recipeNutrition(recipe, state) {
  const servings = Math.max(1, state.family);
  let kcal = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  for (const { id, scaledQty } of getScaledIngredients(recipe, state)) {
    const ing = INGREDIENTS[id];
    if (!ing) continue;
    kcal += (scaledQty / ing.packQty) * ing.perPack.kcal;
    protein += (scaledQty / ing.packQty) * ing.perPack.protein;
    carbs += (scaledQty / ing.packQty) * ing.perPack.carbs;
    fat += (scaledQty / ing.packQty) * ing.perPack.fat;
  }
  return {
    kcal: kcal / servings,
    protein: protein / servings,
    carbs: carbs / servings,
    fat: fat / servings,
  };
}

const recipeMatchesSearch = (recipe, query, lang) => {
  if (!query) return true;
  const q = query.toLowerCase();
  const titles = [recipe.name.en, recipe.name[lang]].filter(Boolean);
  if (titles.some((name) => name.toLowerCase().includes(q))) return true;
  return recipe.ingredients.some((item) => {
    const ing = INGREDIENTS[item.id];
    if (!ing) return false;
    return [ing.name.en, ing.name[lang]].some((name) => name && name.toLowerCase().includes(q));
  });
};

const plannedIds = (state) => {
  const ids = new Set();
  for (const day of state.menu || []) {
    for (const slot of SLOTS) {
      const entry = day ? day[slot] : null;
      const id = entry && typeof entry === 'object' ? entry.recipeId : entry;
      if (id) ids.add(id);
    }
  }
  return ids;
};

function filteredRecipes(state, lang) {
  const planned = filters.scope === 'planned' ? plannedIds(state) : null;
  return RECIPES.filter((recipe) => {
    if (planned && !planned.has(recipe.id)) return false;
    if (filters.mealFilter !== 'all' && !recipe.slots.includes(SLOT_BY_FILTER[filters.mealFilter])) return false;
    return recipeMatchesSearch(recipe, filters.searchQuery.trim(), lang);
  });
}

// ---- Bespoke inline SVG dish art (zero external image URLs) ----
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

// ---- Recipe card ----

function renderRecipeCard(recipe, state, lang) {
  const nutrition = recipeNutrition(recipe, state);
  const fmt = (n) => Math.round(n);
  const bannerStyle = GRADIENTS[recipe.gradient] || GRADIENTS['cream-rose'];
  return `<article class="card meal-card dish-card">
    <div class="dish-banner" style="background:${bannerStyle}">
      ${dishSvg(recipe.cuisine, recipe.id.charCodeAt(1) || 0)}
    </div>
    <div class="pill-row">
      <span class="pill">[${escapeHtml(recipe.cuisine)} · ${recipe.prepMin + recipe.cookMin}m]</span>
    </div>
    <h4>${escapeHtml(getText(recipe.name, lang))}</h4>
    <p class="muted small">${fmt(nutrition.kcal)} kcal · ${fmt(nutrition.protein)}g ${escapeHtml(t(lang, 'proteinPerPerson'))}</p>
    <div class="recipe-card-actions-3">
      <button type="button" class="secondary" data-action="details" data-recipe="${escapeHtml(recipe.id)}">${escapeHtml(t(lang, 'menu.detailsNutrition'))}</button>
      <button type="button" class="btn-coral" data-action="cook" data-recipe="${escapeHtml(recipe.id)}">${escapeHtml(t(lang, 'menu.cookMode'))}</button>
      <button type="button" class="secondary" data-action="addToMenu" data-recipe="${escapeHtml(recipe.id)}">${escapeHtml(t(lang, 'addToMenuBtn'))}</button>
    </div>
  </article>`;
}

// ---- Modals (closed on backdrop click, × or Escape) ----

function openModal(container, innerHtml) {
  closeModal(container);
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true">${innerHtml}</div>`;
  container.appendChild(backdrop);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-modal-close]')) closeModal(container);
  });
}

function closeModal(container) {
  container.querySelector(':scope > .modal-backdrop')?.remove();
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

function renderAssignModal(recipe, state, lang) {
  const dayOptions = Array.from({ length: Math.max(1, state.days) }, (_, i) =>
    `<option value="${i}">${escapeHtml(t(lang, 'menu.dayLabel', { n: i + 1 }))}</option>`).join('');
  const slotOptions = SLOTS.map((slot) =>
    `<option value="${slot}">${escapeHtml(t(lang, `menu.slot.${slot}`))}</option>`).join('');
  return `<h3>${escapeHtml(t(lang, 'assignSlotTitle'))}</h3>
    <p class="muted">${escapeHtml(getText(recipe.name, lang))}</p>
    <label>${escapeHtml(t(lang, 'menu.dayLabel', { n: '' }))}
      <select data-assign="day">${dayOptions}</select></label>
    <label>${escapeHtml(t(lang, 'menu.chooseDish'))}
      <select data-assign="slot">${slotOptions}</select></label>
    <button type="button" class="primary" data-action="confirmAssign" data-recipe="${escapeHtml(recipe.id)}">${escapeHtml(t(lang, 'addToMenuBtn'))}</button>
    <button type="button" class="secondary" data-modal-close>✕</button>`;
}

function renderFilters(state, lang) {
  const scopeChip = (value, key, cls) =>
    `<button type="button" class="filter-chip ${cls}" data-filter="scope" data-value="${value}"
      aria-pressed="${filters.scope === value}">${escapeHtml(t(lang, key))}</button>`;
  const mealChip = (value, key) =>
    `<button type="button" class="filter-chip meal" data-filter="mealFilter" data-value="${value}"
      aria-pressed="${filters.mealFilter === value}">${escapeHtml(t(lang, key))}</button>`;
  return `<div class="recipes-filters-bar">
    ${scopeChip('all', 'filterAllRecipes', 'scope')}
    ${scopeChip('planned', 'filterPlannedDishes', 'scope')}
    ${mealChip('all', 'filterAllMeals')}
    ${MEAL_FILTERS.slice(1).map((m) => mealChip(m, `menu.slot.${SLOT_BY_FILTER[m]}`)).join('')}
  </div>`;
}

function bindRecipesEvents(container, state, handlers) {
  // Guard: innerHTML re-renders don't remove container-level listeners; bind only once.
  if (container.dataset.recipesBound === '1') return;
  container.dataset.recipesBound = '1';
  container.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-filter]');
    if (chip) {
      filters[chip.dataset.filter] = chip.dataset.value;
      renderRecipesView(container, state, handlers);
      return;
    }
    const button = e.target.closest('[data-action]');
    if (!button) return;
    const recipe = RECIPES.find((r) => r.id === button.dataset.recipe);
    if (button.dataset.action === 'details' && recipe) {
      openModal(container, renderDetailsModal(recipe, state, state.lang));
    } else if (button.dataset.action === 'cook' && recipe) {
      handlers.onOpenCook?.(recipe.id);
    } else if (button.dataset.action === 'addToMenu' && recipe) {
      openModal(container, renderAssignModal(recipe, state, state.lang));
    } else if (button.dataset.action === 'confirmAssign' && recipe) {
      const dayIdx = Number(container.querySelector('[data-assign="day"]')?.value || 0);
      const slot = container.querySelector('[data-assign="slot"]')?.value || 'D';
      closeModal(container);
      handlers.onChooseDish?.(dayIdx, slot, recipe.id);
      showToast(t(state.lang, 'assignedToMenuToast'));
    }
  });
  container.addEventListener('input', (e) => {
    const input = e.target.closest('[data-role="recipes-search"]');
    if (!input) return;
    filters.searchQuery = input.value;
    // Re-render only the card grid so the focused search input keeps its cursor position.
    const grid = container.querySelector('[data-role="recipes-grid"]');
    if (grid) grid.innerHTML = renderGridInner(state, state.lang);
  });
  container.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal(container);
  });
}

// Grid content alone (used by both the full render and search-as-you-type updates).
function renderGridInner(state, lang) {
  const recipes = filteredRecipes(state, lang);
  return recipes.map((r) => renderRecipeCard(r, state, lang)).join('');
}

export function renderRecipesView(container, state, handlers) {
  const lang = state.lang;
  const subtitle = `${filteredRecipes(state, lang).length} ${escapeHtml(t(lang, 'recipesSubtitle'))}`;
  container.innerHTML = `<section class="view recipes-view">
    <div class="recipes-header-row">
      <div>
        <p class="muted small" style="letter-spacing:2px;font-weight:600;margin:0;">${escapeHtml(t(lang, 'recipesKicker'))}</p>
        <h2>${escapeHtml(t(lang, 'recipesTitle'))}</h2>
        <p class="muted small">${subtitle}</p>
      </div>
      <input class="recipes-search-input" type="search" data-role="recipes-search"
        value="${escapeHtml(filters.searchQuery)}"
        placeholder="${escapeHtml(t(lang, 'searchRecipesPlaceholder'))}"
        aria-label="${escapeHtml(t(lang, 'searchRecipesPlaceholder'))}">
    </div>
    ${renderFilters(state, lang)}
    <div class="recipes-grid" data-role="recipes-grid">${renderGridInner(state, lang)}</div>
  </section>`;
  bindRecipesEvents(container, state, handlers);
}
