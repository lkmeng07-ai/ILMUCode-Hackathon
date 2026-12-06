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

// Custom recipes may carry an explicit isCustom flag or an id prefixed 'custom_'
// (older saved entries), so both markers count (state.customRecipes entries only).
const isCustomRecipe = (recipe) =>
  Boolean(recipe.isCustom || String(recipe.id || '').startsWith('custom_'));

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
      ${isCustomRecipe(recipe) ? `<span class="pill custom-badge">${escapeHtml(t(lang, 'customBadge'))}</span>` : ''}
    </div>
    <h4>${escapeHtml(getText(recipe.name, lang))}</h4>
    <p class="muted small">${fmt(nutrition.kcal)} kcal · ${fmt(nutrition.protein)}g ${escapeHtml(t(lang, 'proteinPerPerson'))}</p>
    <div class="recipe-card-actions-3">
      <button type="button" class="secondary" data-action="details" data-recipe="${escapeHtml(recipe.id)}">${escapeHtml(t(lang, 'menu.detailsNutrition'))}</button>
      <button type="button" class="btn-coral" data-action="cook" data-recipe="${escapeHtml(recipe.id)}">${escapeHtml(t(lang, 'menu.cookMode'))}</button>
      <button type="button" class="secondary" data-action="addToMenu" data-recipe="${escapeHtml(recipe.id)}">${escapeHtml(t(lang, 'addToMenuBtn'))}</button>
    </div>
    ${isCustomRecipe(recipe) ? renderCustomManageRow(recipe, lang) : ''}
  </article>`;
}

// Edit/Delete row for user-created recipes only (44px tap targets, SPEC §2).
function renderCustomManageRow(recipe, lang) {
  return `<div class="custom-recipe-manage-row">
    <button type="button" class="secondary" data-action="editCustom" data-recipe="${escapeHtml(recipe.id)}">${escapeHtml(t(lang, 'editRecipeBtn'))}</button>
    <button type="button" class="secondary custom-recipe-delete" data-action="deleteCustom" data-recipe="${escapeHtml(recipe.id)}">${escapeHtml(t(lang, 'deleteRecipeBtn'))}</button>
  </div>`;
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
  return `<div class="modal-header">
      <h3>${escapeHtml(t(lang, 'assignSlotTitle'))}</h3>
      <button type="button" class="secondary" data-modal-close>✕</button>
    </div>
    <p class="assign-dish-subtitle">${escapeHtml(getText(recipe.name, lang))}</p>
    <div class="assign-form">
      <div class="assign-field">
        <label for="assign-day">${escapeHtml(t(lang, 'assignDayLabel'))}</label>
        <select id="assign-day" data-assign="day">${dayOptions}</select>
      </div>
      <div class="assign-field">
        <label for="assign-slot">${escapeHtml(t(lang, 'assignMealSlotLabel'))}</label>
        <select id="assign-slot" data-assign="slot">${slotOptions}</select>
      </div>
      <button type="button" class="btn-coral" data-action="confirmAssign" data-recipe="${escapeHtml(recipe.id)}">${escapeHtml(t(lang, 'addToMenuBtn'))}</button>
    </div>`;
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
    if (button.dataset.action === 'openCreate') {
      openCreateModal(container, state, handlers);
      return;
    }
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
    } else if (button.dataset.action === 'editCustom' && recipe) {
      openCreateModal(container, state, handlers, recipe);
    } else if (button.dataset.action === 'deleteCustom' && recipe) {
      if (window.confirm(t(state.lang, 'deleteRecipeConfirm'))) {
        handlers.onDeleteCustomRecipe?.(recipe.id);
      }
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
      <button type="button" class="btn-coral" data-action="openCreate">${escapeHtml(t(lang, 'create.btn'))}</button>
    </div>
    ${renderFilters(state, lang)}
    <div class="recipes-grid" data-role="recipes-grid">${renderGridInner(state, lang)}</div>
  </section>`;
  bindRecipesEvents(container, state, handlers);
}

// ---- Create Recipe modal (custom recipes: SPEC_v2.md §4.4 recipe pool) ----
// Amounts entered here are per person (same convention as RECIPES entries), so the
// saved recipe plugs directly into getScaledIngredients, grocery math and Cook Mode.

const CUSTOM_CUISINES = ['C', 'W', 'J', 'K', 'H'];

// Blender / Steamer / Oven / Mixing bowl have no i18n-strings keys, so their en|zh|bm
// labels live here; the six original tools keep their i18n.js entries.
const TOOL_LABELS = {
  blender: { en: 'Blender', zh: '搅拌机', bm: 'Pengisar' },
  steamer: { en: 'Steamer', zh: '蒸锅', bm: 'Pengukus' },
  oven: { en: 'Oven', zh: '烤箱', bm: 'Ketuhar' },
  mixingBowl: { en: 'Mixing bowl', zh: '搅拌碗', bm: 'Mangkuk adun' },
};

// Section header that spells out the per-1-person convention up front, so the qty
// input can carry a short placeholder instead of a truncated "per person" hint.
const INGREDIENTS_HEADER = {
  en: 'Ingredients (per 1 person)',
  zh: '食材（每人份用量）',
  bm: 'Bahan-bahan (untuk 1 orang)',
};

// Labels for the optional localized dish-name inputs (keys live here, not i18n.js,
// so only this file changes). The lang key matches the recipe name sub-field.
const LOCALIZED_NAME_LABELS = {
  zh: { en: 'Chinese Name (optional)', zh: '中文名（可选）', bm: 'Nama Cina (pilihan)' },
  bm: { en: 'BM Name (optional)', zh: '马来名（可选）', bm: 'Nama BM (pilihan)' },
};

const CREATE_TOOLS = [
  { id: 'pan', key: 'create.tool.pan' },
  { id: 'pot', key: 'create.tool.pot' },
  { id: 'wok', key: 'create.tool.wok' },
  { id: 'blender' },
  { id: 'riceCooker', key: 'create.tool.riceCooker' },
  { id: 'steamer' },
  { id: 'oven' },
  { id: 'mixingBowl' },
  { id: 'knife', key: 'create.tool.knife' },
  { id: 'board', key: 'create.tool.board' },
];

const toolLabel = (id, lang) => {
  const local = TOOL_LABELS[id];
  if (local) return local[lang] || local.en;
  const entry = CREATE_TOOLS.find((tool) => tool.id === id && tool.key);
  return entry ? t(lang, entry.key) : t(lang, 'create.toolFallback');
};

// Live per-person nutrition preview from the current modal inputs (mirrors
// computeRecipeNutritionAndAllergens math; presentation only, stays in the UI layer).
function createModalNutrition(backdrop) {
  const totals = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  backdrop.querySelectorAll('[data-create="row"]').forEach((row) => {
    const id = row.querySelector('[data-create="ingredient"]').value;
    const ing = INGREDIENTS[id];
    if (!ing) return;
    const qty = Number(row.querySelector('[data-create="qty"]').value) || 0;
    const ratio = qty / ing.packQty;
    totals.kcal += ratio * ing.perPack.kcal;
    totals.protein += ratio * ing.perPack.protein;
    totals.carbs += ratio * ing.perPack.carbs;
    totals.fat += ratio * ing.perPack.fat;
  });
  return totals;
}

function updateNutritionPreview(backdrop) {
  const n = createModalNutrition(backdrop);
  const el = backdrop.querySelector('[data-create="nutrition"]');
  if (!el) return;
  const fmt = (v) => Math.round(v);
  el.innerHTML = `
    <div class="nutri nutri-kcal"><strong>${fmt(n.kcal)}</strong><div class="muted small">${escapeHtml(t(el.dataset.lang, 'create.kcal'))}</div></div>
    <div class="nutri nutri-protein"><strong>${fmt(n.protein)}g</strong><div class="muted small">${escapeHtml(t(el.dataset.lang, 'create.protein'))}</div></div>
    <div class="nutri nutri-carbs"><strong>${fmt(n.carbs)}g</strong><div class="muted small">${escapeHtml(t(el.dataset.lang, 'create.carbs'))}</div></div>
    <div class="nutri nutri-fat"><strong>${fmt(n.fat)}g</strong><div class="muted small">${escapeHtml(t(el.dataset.lang, 'create.fat'))}</div></div>`;
}

// Normalized ingredient list for saving: { id, amount } with finite per-person qty > 0.
function createModalIngredients(backdrop) {
  const list = [];
  for (const row of backdrop.querySelectorAll('[data-create="row"]')) {
    const id = row.querySelector('[data-create="ingredient"]').value;
    const qty = Number(row.querySelector('[data-create="qty"]').value);
    if (!INGREDIENTS[id] || !Number.isFinite(qty) || qty <= 0) continue;
    if (list.some((item) => item.id === id)) continue; // same ingredient twice: keep first qty
    list.push({ id, amount: qty });
  }
  return list;
}

// ---- Auto-generated steps: classify ingredients, then pick a matching template ----
// Cook Mode's step count is fixed at 4, so every template emits exactly 4 steps.

const PROTEIN_IDS = new Set(['chicken', 'salmon', 'whitefish', 'fish', 'leanbeef', 'beef',
  'eggs', 'tofu', 'tempeh', 'prawns', 'edamame']);
const GRAIN_IDS = new Set(['rice', 'oats', 'noodles', 'quinoa', 'wrap', 'sweetpotato']);
const LIQUID_UNITS = new Set(['ml', 'l']);
const DAIRY_SAUCE_OIL_IDS = new Set(['milk', 'yogurt', 'soysauce', 'oliveoil', 'chili']);

// <qty><unit> <name>, e.g. "250ml Low-fat milk" / "100g Carrot" / "1pcs Omega eggs".
const formatItem = (item, lang) => {
  const ing = INGREDIENTS[item.id];
  return `${item.amount}${ing.unit} ${getText(ing.name, lang)}`;
};

// Split the selected ingredients into liquids / proteins / grains / produce using
// INGREDIENTS metadata (unit, known id sets); anything unclassified counts as produce.
function classifyIngredients(ingredients) {
  const groups = { liquids: [], proteins: [], grains: [], produce: [] };
  for (const item of ingredients) {
    const ing = INGREDIENTS[item.id];
    if (!ing) continue;
    if (LIQUID_UNITS.has(ing.unit) || DAIRY_SAUCE_OIL_IDS.has(ing.id)) groups.liquids.push(item);
    else if (PROTEIN_IDS.has(ing.id)) groups.proteins.push(item);
    else if (GRAIN_IDS.has(ing.id)) groups.grains.push(item);
    else groups.produce.push(item);
  }
  return groups;
}

const listItems = (items, lang) => items.map((item) => formatItem(item, lang)).join(', ');

// Template sentences per language. {items}/{grains}/{produce}/{proteins}/{liquids}
// are ingredient lists; {min} is the cook time; the label string is chosen by mode.
const STEP_TEMPLATES = {
  blender: {
    en: [
      'Wash, peel, and cut {solids} into small chunks (no need to wash the liquids).',
      'Add {solids} to the blender and pour in {liquids}.',
      'Blend on high for 1–2 minutes until smooth and creamy.',
      'Pour into glasses and serve chilled.',
    ],
    zh: [
      '将{solids}洗净、去皮并切成小块（液体无需清洗）。',
      '把{solids}放入搅拌机，倒入{liquids}。',
      '高速搅打 1–2 分钟，直至顺滑细腻。',
      '倒入杯中，冰凉享用。',
    ],
    bm: [
      'Basuh, kupas dan potong {solids} kepada ketulan kecil (cecair tidak perlu dibasuh).',
      'Masukkan {solids} ke dalam pengisar dan tuangkan {liquids}.',
      'Kisar pada kelajuan tinggi selama 1–2 minit hingga licin dan gebu.',
      'Tuang ke dalam gelas dan hidangkan sejuk.',
    ],
  },
  nocook: {
    en: [
      'Wash and slice {produce} into bite-sized pieces.',
      'Combine {solids} in a mixing bowl (or lay out the wraps).',
      'Drizzle with {liquids} and toss gently to coat.',
      'Plate neatly and serve fresh.',
    ],
    zh: [
      '将{produce}洗净并切成适口小块。',
      '把{solids}放入搅拌碗中拌匀（或摊开卷饼）。',
      '淋上{liquids}，轻轻拌匀入味。',
      '整齐装盘，新鲜享用。',
    ],
    bm: [
      'Basuh dan hiris {produce} kepada saiz suapan.',
      'Gabungkan {solids} dalam mangkuk adun (atau bentangkan kulit wrap).',
      'Titik {liquids} di atasnya dan kacau perlahan hingga rata.',
      'Susun dengan kemas dan hidangkan segar.',
    ],
  },
  soup: {
    en: [
      'Wash and prep {produce} and {proteins} into bite-sized pieces.',
      'Bring water or broth to a boil in a pot over medium-high heat.',
      'Add {grains} and {proteins}, then add {produce} and simmer for {min} minutes until tender.',
      'Season lightly with {liquids}, ladle into bowls, and serve hot.',
    ],
    zh: [
      '将{produce}和{proteins}洗净并切成适口小块。',
      '汤锅中火加热，将水或高汤煮沸。',
      '先下{grains}和{proteins}，再加入{produce}，小火煮 {min} 分钟至软熟。',
      '用{liquids}轻调味，盛入碗中，趁热享用。',
    ],
    bm: [
      'Basuh dan sediakan {produce} dan {proteins} kepada saiz suapan.',
      'Didihkan air atau stok dalam periuk atas api sederhana tinggi.',
      'Masukkan {grains} dan {proteins}, kemudian tambah {produce} dan reneh selama {min} minit hingga lembut.',
      'Perasakan sedikit dengan {liquids}, ciduk ke dalam mangkuk dan hidangkan panas.',
    ],
  },
  steam: {
    en: [
      'Rinse {grains} (if any) and prep {proteins} and {produce}.',
      'Place the ingredients into the steamer / rice cooker with appropriate water.',
      'Cook for {min} minutes until fully cooked through.',
      'Fluff or drizzle with {liquids} and serve warm.',
    ],
    zh: [
      '淘洗{grains}（如有），并将{proteins}和{produce}处理好。',
      '将食材连同适量的水放入蒸锅 / 电饭煲。',
      '蒸煮 {min} 分钟，直至完全熟透。',
      '拌匀松散或淋上{liquids}，温热享用。',
    ],
    bm: [
      'Basuh {grains} (jika ada) dan sediakan {proteins} serta {produce}.',
      'Letakkan bahan ke dalam pengukus / periuk nasi dengan air yang secukupnya.',
      'Masak selama {min} minit hingga benar-benar masak.',
      'Ketuk-ketuk agar longgar atau titik {liquids} dan hidangkan hangat.',
    ],
  },
  fry: {
    en: [
      'Wash and cut {proteins} and {produce} into even, bite-sized pieces.',
      'Heat a lightly oiled pan/wok over medium heat{ovenNote}.',
      'Cook {proteins} until browned and cooked through, then add {produce} and {grains} and cook for {min} minutes.',
      'Stir in {liquids}, plate up, and serve hot.',
    ],
    zh: [
      '将{proteins}和{produce}洗净并切成均匀的适口小块。',
      '平底锅/炒锅加少量油，中火预热{ovenNote}。',
      '先将{proteins}煎炒至金黄熟透，再加入{produce}和{grains}，继续烹煮 {min} 分钟。',
      '调入{liquids}，装盘后趁热享用。',
    ],
    bm: [
      'Basuh dan potong {proteins} serta {produce} kepada ketulan sama saiz.',
      'Panaskan kuali/kuali wok dengan sedikit minyak atas api sederhana{ovenNote}.',
      'Masak {proteins} hingga keperangan dan masak, kemudian tambah {produce} dan {grains} dan masak selama {min} minit.',
      'Kacau masuk {liquids}, susun ke pinggan dan hidangkan panas.',
    ],
  },
};

const OVEN_NOTES = {
  en: ' (or preheat the oven to 190°C if using an Oven)',
  zh: '（若使用烤箱，预热至 190°C）',
  bm: ' (atau panaskan ketuhar kepada 190°C jika menggunakan Ketuhar)',
};

// Used when every selected ingredient is a liquid, so there are no solids to chop;
// likewise "seasonings" when nothing liquid/dressing was selected.
const INGREDIENTS_FALLBACK = {
  en: 'the ingredients', zh: '食材', bm: 'bahan-bahan',
};
const SEASONINGS_FALLBACK = {
  en: 'seasonings', zh: '调味料', bm: 'perasa',
};

// Pick the template that best matches the tools, cook time, liquids and dish name.
function stepModeFor({ tools, cookMin, liquids, proteins, dishName }) {
  const has = (id) => tools.includes(id);
  const name = (dishName || '').toLowerCase();
  if (has('blender') || (cookMin === 0 && liquids.length > 0 && proteins.length === 0)) return 'blender';
  if (cookMin === 0) return 'nocook';
  if (has('pot') || /soup|porridge|stew|noodle|汤|粥|面/.test(name)) return 'soup';
  if (has('steamer') || has('riceCooker')) return 'steam';
  return 'fry';
}

function autoGenerateStepsFor(ingredients, toolObjs, cookMin, lang, dishName = '') {
  const { liquids, proteins, grains, produce } = classifyIngredients(ingredients);
  const tools = toolObjs.map(({ id }) => id);
  const mode = stepModeFor({ tools, cookMin, liquids, proteins, dishName });
  // Blender and no-cook steps treat whatever solids exist as "the chunks / the mix";
  // with all-liquid selections fall back to a generic label.
  const solidItems = [...produce, ...grains, ...proteins];
  const fallbackList = (items) => items.length > 0
    ? listItems(items, lang)
    : INGREDIENTS_FALLBACK[lang] || INGREDIENTS_FALLBACK.en;
  const vars = {
    produce: fallbackList(produce),
    proteins: fallbackList(proteins),
    grains: fallbackList(grains),
    liquids: liquids.length > 0
      ? listItems(liquids, lang)
      : SEASONINGS_FALLBACK[lang] || SEASONINGS_FALLBACK.en,
    solids: fallbackList(solidItems),
    min: mode === 'soup' ? (cookMin || 12) : mode === 'steam' ? (cookMin || 15) : (cookMin || 10),
    ovenNote: tools.includes('oven') && mode === 'fry' ? OVEN_NOTES[lang] || OVEN_NOTES.en : '',
  };
  return STEP_TEMPLATES[mode][lang].map((template) =>
    template.replace(/\{(\w+)\}/g, (m, key) => vars[key] ?? m));
}

const createToolsFrom = (backdrop) => Array.from(backdrop.querySelectorAll('[data-create="tool"][aria-pressed="true"]'))
  .map((chip) => CREATE_TOOLS.find(({ id }) => id === chip.dataset.value))
  .filter(Boolean);

// Edit flow: custom recipes store tool labels per language (matching RECIPES shape),
// so recover the chip ids by matching labels back against CREATE_TOOLS translations.
function recipeToolIds(recipe) {
  const used = new Set();
  for (const l of ['en', 'zh', 'bm']) {
    for (const label of recipe?.tools?.[l] || []) used.add(String(label).toLowerCase());
  }
  return new Set(CREATE_TOOLS
    .filter(({ id }) => ['en', 'zh', 'bm'].some((l) => used.has(toolLabel(id, l).toLowerCase())))
    .map(({ id }) => id));
}

// Steps of a saved custom recipe back into a per-language map (placeholder '—' rows
// dropped; a language with no saved steps borrows the English ones so all 3 stay valid).
function recipeStepsByLang(recipe) {
  const byLang = {};
  for (const l of ['en', 'zh', 'bm']) {
    byLang[l] = (recipe?.steps?.[l] || recipe?.steps?.en || [])
      .filter((s) => s && s !== '—');
  }
  return byLang;
}

function renderCreateModal(state, editing = null) {
  const lang = state.lang;
  const stepsByLang = recipeStepsByLang(editing);
  const toolIds = recipeToolIds(editing);
  const cuisineOptions = CUSTOM_CUISINES.map((c) =>
    `<option value="${c}" ${c === (editing?.cuisine || 'C') ? 'selected' : ''}>${escapeHtml(t(lang, `cuisine.${c}`))}</option>`).join('');
  const slotChecks = SLOTS.map((slot) =>
    `<label class="checkbox slot-pill"><input type="checkbox" data-create="slot" value="${slot}" ${editing ? editing.slots.includes(slot) : slot === 'D' ? 'checked' : ''}>
      <span>${escapeHtml(t(lang, `menu.slot.${slot}`))}</span></label>`).join('');
  const toolChips = CREATE_TOOLS.map(({ id }) =>
    `<button type="button" class="filter-chip" data-create="tool" data-value="${id}"
      aria-pressed="${editing ? toolIds.has(id) : id === 'pan' || id === 'knife' || id === 'board'}">${escapeHtml(toolLabel(id, lang))}</button>`).join('');
  // Main name shows the current language's text; the optional fields show the other
  // two languages, pre-filled only when they differ from the English name.
  const nameValue = editing ? escapeHtml(getText(editing.name, lang) || '') : '';
  const localNameValue = (l) => {
    if (!editing) return '';
    const local = editing.name?.[l] || '';
    return local && local !== editing.name?.en ? escapeHtml(local) : '';
  };
  const stepsValue = escapeHtml((stepsByLang[lang] || []).join('\n'));
  const localNameField = (l) => `<label class="field" style="display: block !important; margin: 16px 0 6px 0 !important; position: static !important;">
        <span>${escapeHtml(getText(LOCALIZED_NAME_LABELS[l], lang))}</span>
        <input type="text" data-create="nameLocal" data-lang="${l}" maxlength="60" value="${localNameValue(l)}" style="display: block !important; width: 100% !important; margin: 0 0 4px 0 !important;">
      </label>`;
  return `<div class="modal-header">
      <h3>${escapeHtml(t(lang, editing ? 'editRecipeTitle' : 'create.title'))}</h3>
      <button type="button" class="secondary" data-modal-close>✕</button>
    </div>
    <div class="create-form" data-create="form">
      <label class="field" style="display: block !important; margin: 4px 0 6px 0 !important; position: static !important;">
        <span>${escapeHtml(t(lang, 'create.dishName'))}</span>
        <input type="text" data-create="name" maxlength="60" value="${nameValue}" style="display: block !important; width: 100% !important; margin: 0 0 4px 0 !important;">
      </label>
      ${localNameField('zh')}
      ${localNameField('bm')}
      <label class="field" style="display: block !important; margin: 16px 0 6px 0 !important; position: static !important;">
        <span>${escapeHtml(t(lang, 'create.cuisine'))}</span>
        <select data-create="cuisine" style="display: block !important; width: 100% !important; margin: 0 0 4px 0 !important;">${cuisineOptions}</select>
      </label>
      <div class="field" style="display: block !important; margin: 16px 0 6px 0 !important; position: static !important;">
        <span>${escapeHtml(t(lang, 'create.mealSlots'))}</span>
        <div class="chip-row">${slotChecks}</div>
      </div>
      <div class="create-mins-row">
        <label class="field">
          <span>${escapeHtml(t(lang, 'create.prepMin'))}</span>
          <input type="number" data-create="prepMin" min="0" max="240" value="${editing?.prepMin ?? 10}">
        </label>
        <label class="field">
          <span>${escapeHtml(t(lang, 'create.cookMin'))}</span>
          <input type="number" data-create="cookMin" min="0" max="240" value="${editing?.cookMin ?? 10}">
        </label>
      </div>
      <div class="field">
        <span>${escapeHtml(INGREDIENTS_HEADER[lang] || INGREDIENTS_HEADER.en)}</span>
        <div data-create="rows"></div>
        <button type="button" class="secondary" data-create="addRow">${escapeHtml(t(lang, 'create.addIngredient'))}</button>
      </div>
      <p class="muted small" style="margin:2px 0 0">${escapeHtml(t(lang, 'create.nutritionPreview'))}</p>
      <div class="nutrition-quad-grid" data-create="nutrition" data-lang="${lang}"></div>
      <div class="field">
        <span>${escapeHtml(t(lang, 'create.tools'))}</span>
        <div class="recipes-filters-bar">${toolChips}</div>
      </div>
      <div class="field">
        <span>${escapeHtml(t(lang, 'create.steps'))}</span>
        <textarea data-create="steps" rows="5"
          placeholder="${escapeHtml(t(lang, 'create.stepsHint'))}">${stepsValue}</textarea>
        <button type="button" class="secondary" data-create="autoSteps">${escapeHtml(t(lang, 'create.autoSteps'))}</button>
      </div>
      <button type="button" class="primary" data-create="save">${escapeHtml(t(lang, editing ? 'saveChangesBtn' : 'create.save'))}</button>
    </div>`;
}

// One dynamic ingredient row: ingredient dropdown (unit shown in each option) +
// per-person qty input with a live unit suffix badge + remove button.
function ingredientRowHtml(lang, selectedId = '', qty = '') {
  const options = Object.values(INGREDIENTS).map((ing) =>
    `<option value="${escapeHtml(ing.id)}" ${ing.id === selectedId ? 'selected' : ''}>${escapeHtml(getText(ing.name, lang))} (${escapeHtml(ing.unit)})</option>`).join('');
  const unit = (INGREDIENTS[selectedId] || Object.values(INGREDIENTS)[0]).unit;
  return `<div class="create-ingredient-row" data-create="row">
    <select data-create="ingredient">${options}</select>
    <div class="qty-unit-group">
      <input type="number" data-create="qty" min="0" step="any" value="${qty}"
        placeholder="0" aria-label="${escapeHtml(t(lang, 'create.qtyPerPerson'))}">
      <span class="ing-unit-suffix">${escapeHtml(unit)}</span>
    </div>
    <button type="button" class="secondary create-row-remove" data-create="removeRow"
      aria-label="${escapeHtml(t(lang, 'create.removeIngredient'))}">✕</button>
  </div>`;
}

function addIngredientRow(backdrop, state, selectedId = '', qty = '') {
  const rowsEl = backdrop.querySelector('[data-create="rows"]');
  if (rowsEl.querySelectorAll('[data-create="row"]').length >= 12) return; // one dish rarely needs more
  rowsEl.insertAdjacentHTML('beforeend', ingredientRowHtml(state.lang, selectedId, qty));
  updateNutritionPreview(backdrop);
}

function openCreateModal(container, state, handlers, editing = null) {
  openModal(container, renderCreateModal(state, editing));
  const backdrop = container.querySelector(':scope > .modal-backdrop');
  if (!backdrop) return;
  if (editing) {
    for (const { id, amount } of editing.ingredients) {
      addIngredientRow(backdrop, state, id, amount);
    }
  } else {
    addIngredientRow(backdrop, state);
    addIngredientRow(backdrop, state);
  }
  updateNutritionPreview(backdrop);

  // Per-language steps state for this modal: the textarea always shows
  // stepsByLang[currentLang]; manual edits write back into that language (empty
  // languages borrow the edited lines so all three stay saveable).
  const currentLang = state.lang || 'en';
  const stepsByLang = { en: [], zh: [], bm: [] };
  for (const l of ['en', 'zh', 'bm']) {
    stepsByLang[l] = recipeStepsByLang(editing)[l] || [];
  }

  // Read live modal values into a normalized custom recipe (the existing id when
  // editing, else 'custom_' + Date.now()) whose shape matches RECIPES exactly;
  // store.js sanitizes it again on next load.
  const buildCustomRecipe = () => {
    const name = (backdrop.querySelector('[data-create="name"]').value || '').trim();
    const localName = (l) =>
      (backdrop.querySelector(`[data-create="nameLocal"][data-lang="${l}"]`)?.value || '').trim();
    const cuisine = backdrop.querySelector('[data-create="cuisine"]').value || 'C';
    const slots = Array.from(backdrop.querySelectorAll('[data-create="slot"]:checked'))
      .map((cb) => cb.value).filter((s) => SLOTS.includes(s));
    const clampMin = (v) => Math.min(240, Math.max(0, Number(v) || 0));
    const prepMin = clampMin(backdrop.querySelector('[data-create="prepMin"]').value);
    const cookMin = clampMin(backdrop.querySelector('[data-create="cookMin"]').value);
    const ingredients = createModalIngredients(backdrop);
    const toolObjs = createToolsFrom(backdrop);
    // Every language keeps exactly 4 steps (Cook Mode's step count is fixed);
    // languages with nothing entered fall back to whatever the user typed so the
    // recipe is always renderable in all three.
    const norm4 = (list) => {
      const out = list.slice(0, 4);
      while (out.length < 4) out.push('—');
      return out;
    };
    const steps = {};
    const tools = {};
    for (const l of ['en', 'zh', 'bm']) {
      steps[l] = norm4(stepsByLang[l].length > 0 ? stepsByLang[l] : stepsByLang[currentLang]);
      tools[l] = toolObjs.length > 0
        ? toolObjs.map(({ id }) => toolLabel(id, l))
        : [t(l, 'create.toolFallback')];
    }
    return {
      id: editing ? editing.id : `custom_${Date.now()}`,
      isCustom: true,
      cuisine, slots, prepMin, cookMin,
      goals: [],
      emoji: '🍳',
      gradient: 'cream-coral',
      name: { en: name, zh: localName('zh') || name, bm: localName('bm') || name },
      ingredients,
      steps,
      tools,
    };
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target.closest('[data-create="addRow"]')) {
      addIngredientRow(backdrop, state);
      return;
    }
    const remove = e.target.closest('[data-create="removeRow"]');
    if (remove) {
      remove.closest('[data-create="row"]').remove();
      updateNutritionPreview(backdrop);
      return;
    }
    const toolChip = e.target.closest('[data-create="tool"]');
    if (toolChip) {
      toolChip.setAttribute('aria-pressed', toolChip.getAttribute('aria-pressed') !== 'true');
      return;
    }
    if (e.target.closest('[data-create="autoSteps"]')) {
      const ingredients = createModalIngredients(backdrop);
      if (ingredients.length === 0) {
        showToast(t(state.lang, 'create.toast.ingredientsMissing'));
        return;
      }
      const cookMin = Math.min(240, Math.max(0, Number(backdrop.querySelector('[data-create="cookMin"]').value) || 0));
      const dishName = (backdrop.querySelector('[data-create="name"]').value || '').trim();
      // Generate all three languages at once (each with its own ingredient names),
      // keep them in stepsByLang, and show the current language's copy in the textarea.
      for (const l of ['en', 'zh', 'bm']) {
        stepsByLang[l] = autoGenerateStepsFor(ingredients, createToolsFrom(backdrop), cookMin, l, dishName);
      }
      backdrop.querySelector('[data-create="steps"]').value = stepsByLang[currentLang].join('\n');
      return;
    }
    if (e.target.closest('[data-create="save"]')) {
      const recipe = buildCustomRecipe();
      if (!recipe.name.en) {
        showToast(t(state.lang, 'create.toast.nameMissing'));
        return;
      }
      if (recipe.ingredients.length === 0) {
        showToast(t(state.lang, 'create.toast.ingredientsMissing'));
        return;
      }
      if (recipe.slots.length === 0) {
        showToast(t(state.lang, 'create.toast.slotsMissing'));
        return;
      }
      if (editing) handlers.onUpdateCustomRecipe?.(editing.id, recipe);
      else handlers.onCreateRecipe?.(recipe);
      closeModal(container); // removing the backdrop discards these listeners with it
    }
  });
  // Live nutrition preview: qty keystrokes and ingredient swaps recompute without
  // re-rendering the modal, so the focused input never loses its cursor.
  backdrop.addEventListener('input', (e) => {
    if (e.target.matches('[data-create="qty"]')) updateNutritionPreview(backdrop);
    if (e.target.matches('[data-create="steps"]')) {
      // Manual edits update the current language; languages still empty fall back
      // to these lines on save so all three remain valid.
      const lines = e.target.value.split('\n').map((s) => s.trim()).filter(Boolean);
      stepsByLang[currentLang] = lines;
      for (const l of ['en', 'zh', 'bm']) {
        if (l !== currentLang && stepsByLang[l].length === 0) stepsByLang[l] = lines;
      }
    }
  });
  backdrop.addEventListener('change', (e) => {
    if (e.target.matches('[data-create="ingredient"]')) {
      const row = e.target.closest('[data-create="row"]');
      const suffix = row?.querySelector('.ing-unit-suffix');
      if (suffix) suffix.textContent = INGREDIENTS[e.target.value]?.unit || '';
      updateNutritionPreview(backdrop);
    }
  });
}
