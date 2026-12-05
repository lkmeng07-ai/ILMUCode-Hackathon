// js/ui-recipes.js — Healthy Recipes view: search, scope/meal filters, nutrition details
// and menu assignment modals (SPEC_v2.md §4; styling mirrors ui-menu.js dish cards)
import { t, getText } from './i18n.js';
import { INGREDIENTS } from './data.js';
import { escapeHtml, showToast } from './ui.js';
import { getScaledIngredients, getAllRecipes, getRecipeById } from './logic.js';
import { openRecipeDetailModal } from './ui-recipe-modal.js';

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
  return getAllRecipes(state).filter((recipe) => {
    if (planned && !planned.has(recipe.id)) return false;
    if (filters.mealFilter !== 'all' && !recipe.slots.includes(SLOT_BY_FILTER[filters.mealFilter])) return false;
    return recipeMatchesSearch(recipe, filters.searchQuery.trim(), lang);
  });
}

// ---- Bespoke inline SVG dish art (zero external image URLs) ----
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
      <span class="pill">[${escapeHtml(t(lang, `cuisine.${recipe.cuisine}`))} · ${recipe.prepMin + recipe.cookMin}m]</span>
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

function renderAssignModal(recipe, state, lang) {
  const dayOptions = Array.from({ length: Math.max(1, state.days) }, (_, i) =>
    `<option value="${i}">${escapeHtml(t(lang, 'menu.dayLabel', { n: i + 1 }))}</option>`).join('');
  const slotOptions = SLOTS.map((slot) =>
    `<option value="${slot}">${escapeHtml(t(lang, `menu.slot.${slot}`))}</option>`).join('');
  return `<h3>${escapeHtml(t(lang, 'assignSlotTitle'))}</h3>
    <p class="muted">${escapeHtml(getText(recipe.name, lang))}</p>
    <label>${escapeHtml(t(lang, 'assignDayLabel'))}
      <select data-assign="day">${dayOptions}</select></label>
    <label>${escapeHtml(t(lang, 'assignMealSlotLabel'))}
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
  // Two rows: scope (All/Planned) then meal slot (All/Breakfast/Lunch/Dinner).
  return `<div class="recipes-filters-bar">
      ${scopeChip('all', 'filterAllRecipes', 'scope')}
      ${scopeChip('planned', 'filterPlannedDishes', 'scope')}
    </div>
    <div class="recipes-filters-bar">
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
    const recipe = getRecipeById(state, button.dataset.recipe);
    if (button.dataset.action === 'details' && recipe) {
      openRecipeDetailModal(recipe, state);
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
