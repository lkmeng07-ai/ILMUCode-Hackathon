// js/store.js — persistence layer. All localStorage access lives here, never in logic.js.
import { RECIPES } from './data.js';

const STORAGE_KEY = 'serenePantry_v1';
const MAX_MEMBERS = 8;
const BUILTIN_RECIPE_IDS = new Set(RECIPES.map((r) => r.id));

function getDefaultState() {
  return {
    lang: 'en',
    activeTab: 'plan',
    days: 3,
    family: 4,
    budget: 300,
    weight: 60,
    proteinMult: 1.8,
    highProtein: false,
    allergens: [],
    cuisines: ['C', 'W', 'K', 'J', 'H'],
    goals: [],
    members: [
      { id: 'm1', name: 'Dad', dislikes: ['no_spicy'], note: '' },
      { id: 'm2', name: 'Mum', dislikes: [], note: '' },
      { id: 'm3', name: 'Child', dislikes: ['no_mushroom'], note: '' },
      { id: 'm4', name: 'Kakak', dislikes: [], note: 'Cooks 3 meals' },
    ],
    menu: [],
    leftovers: [],
    fridge: [],
    inCart: {},
    // User-created recipes (same shape as RECIPES entries), rendered and planned like built-ins.
    customRecipes: [],
    // Derived by the budget solver (generateMenuWithStatus/ensureMenuWithinBudget); persisted
    // alongside the menu so a reload keeps the infeasible notice until the menu is regenerated.
    budgetInfeasible: false,
    minBudgetRM: null,
    // Derived by menu generation; persisted so a reload keeps slot-completion warnings.
    missingSlots: [],
    incompleteMenu: false,
  };
}

const ARRAY_KEYS = ['allergens', 'cuisines', 'goals', 'members', 'menu', 'leftovers', 'fridge', 'missingSlots'];
const NUMBER_KEYS = ['days', 'family', 'budget', 'weight', 'proteinMult'];

function coerceState(saved) {
  const base = getDefaultState();
  if (!saved || typeof saved !== 'object') return base;
  for (const key of NUMBER_KEYS) {
    if (typeof saved[key] === 'number' && Number.isFinite(saved[key])) base[key] = saved[key];
  }
  if (saved.lang === 'en' || saved.lang === 'zh' || saved.lang === 'bm') base.lang = saved.lang;
  if (typeof saved.activeTab === 'string') base.activeTab = saved.activeTab;
  if (typeof saved.highProtein === 'boolean') base.highProtein = saved.highProtein;
  for (const key of ARRAY_KEYS) {
    if (Array.isArray(saved[key])) base[key] = saved[key];
  }
  if (saved.inCart && typeof saved.inCart === 'object' && !Array.isArray(saved.inCart)) {
    base.inCart = saved.inCart;
  }
  if (typeof saved.budgetInfeasible === 'boolean') base.budgetInfeasible = saved.budgetInfeasible;
  if (typeof saved.minBudgetRM === 'number' && Number.isFinite(saved.minBudgetRM)) {
    base.minBudgetRM = saved.minBudgetRM;
  }
  if (typeof saved.incompleteMenu === 'boolean') base.incompleteMenu = saved.incompleteMenu;
  base.customRecipes = sanitizeCustomRecipes(saved.customRecipes, BUILTIN_RECIPE_IDS);
  return base;
}

// Keeps only recipe-shaped custom entries with unique ids: a saved state from a tampered
// or older payload must never break the menu solver or the built-in pool. Ids colliding
// with built-in recipes are dropped here too (the built-in always wins).
function sanitizeCustomRecipes(savedRecipes, builtinIds) {
  if (!Array.isArray(savedRecipes)) return [];
  const seen = new Set(builtinIds || []);
  const cleaned = [];
  for (const entry of savedRecipes) {
    if (!entry || typeof entry !== 'object') continue;
    if (typeof entry.id !== 'string' || entry.id === '') continue;
    if (seen.has(entry.id)) continue;
    if (!entry.name || typeof entry.name !== 'object') continue;
    if (!Array.isArray(entry.ingredients) || entry.ingredients.length === 0) continue;
    seen.add(entry.id);
    cleaned.push(entry);
  }
  return cleaned;
}

function sanitizeMembers(savedMembers, defaultMembers) {
  if (!Array.isArray(savedMembers)) return defaultMembers;
  const cleaned = [];
  for (const entry of savedMembers) {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string') continue;
    if (cleaned.some((m) => m.id === entry.id)) continue;
    cleaned.push(entry);
  }
  if (cleaned.length > MAX_MEMBERS || cleaned.length === 0) return defaultMembers;
  return cleaned;
}

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const state = coerceState(JSON.parse(raw));
    state.members = sanitizeMembers(state.members, getDefaultState().members.map((m) => ({ ...m })));
    return state;
  } catch {
    return getDefaultState();
  }
}

function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

// Debounced save for high-frequency input/change events (slider drags, typing, chip ticks).
// Click-type actions (Generate, Swap, Reset, tab change) use the immediate saveState.
let saveTimer = null;
function saveStateDebounced(state) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveState(state); }, 300);
}

function resetState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage unavailable; fresh state returned regardless
  }
  return getDefaultState();
}

export { STORAGE_KEY, getDefaultState, loadState, saveState, saveStateDebounced, resetState };
