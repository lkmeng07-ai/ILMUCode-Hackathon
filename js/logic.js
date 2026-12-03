// Serene Pantry — pure calculation engine (SPEC_v2.md §5)
// 100% pure: no DOM, no localStorage; randomness only via injectable rng.
import { INGREDIENTS, RECIPES } from './data.js';

export const DISLIKE_MAP = {
  no_spicy: ['chili'],
  no_mushroom: ['mushroom'],
  no_beef: ['leanbeef'],
  no_fish: ['salmon', 'whitefish'],
  no_tofu: ['tofu'],
};

export const PROTEIN_SCALE_IDS = ['chicken', 'salmon', 'whitefish', 'leanbeef', 'prawns', 'eggs', 'tofu'];

const SLOTS = ['B', 'L', 'D'];
const RECIPE_BY_ID = new Map(RECIPES.map((r) => [r.id, r]));

const proteinFactor = (state) =>
  state.highProtein ? Math.min(1.95, Math.max(1.35, (state.proteinMult / 1.8) * 1.35)) : 1;

const dislikedIngredientIds = (state) => {
  const ids = new Set();
  for (const member of state.members || []) {
    for (const dislike of member.dislikes || []) {
      for (const id of DISLIKE_MAP[dislike] || []) ids.add(id);
    }
  }
  return ids;
};

// Zero fallbacks: an unknown ingredient or any filter hit makes the recipe non-compliant.
export function isRecipeCompliant(recipe, state) {
  const disliked = dislikedIngredientIds(state);
  for (const item of recipe.ingredients) {
    const ing = INGREDIENTS[item.id];
    if (!ing) return false;
    if (ing.allergens.some((a) => state.allergens.includes(a))) return false;
    if (disliked.has(item.id)) return false;
  }
  return state.cuisines.length === 0 || state.cuisines.includes(recipe.cuisine);
}

export function getCompliantRecipes(state) {
  return RECIPES.filter((r) => isRecipeCompliant(r, state));
}

const fridgeIdSets = (state) => {
  const entries = state.fridge || [];
  return {
    fridgeIds: new Set(entries.map((f) => f.id)),
    eatFirstIds: new Set(entries.filter((f) => f.status === 'eat_first').map((f) => f.id)),
  };
};

// score = 2*fridgeHits + 1*eatFirstHits + 1.5*goalHits + rng()*1.8
const scoreCandidate = (recipe, state, fridgeIds, eatFirstIds, rng) => {
  let fridgeHits = 0;
  let eatFirstHits = 0;
  for (const item of recipe.ingredients) {
    if (fridgeIds.has(item.id)) {
      fridgeHits += 1;
      if (eatFirstIds.has(item.id)) eatFirstHits += 1;
    }
  }
  const goalHits = recipe.goals.filter((g) => state.goals.includes(g)).length;
  return 2 * fridgeHits + eatFirstHits + 1.5 * goalHits + rng() * 1.8;
};

const bestCandidate = (candidates, state, fridgeIds, eatFirstIds, rng) => {
  let best = null;
  let bestScore = -Infinity;
  for (const recipe of candidates) {
    const score = scoreCandidate(recipe, state, fridgeIds, eatFirstIds, rng);
    if (score > bestScore) {
      bestScore = score;
      best = recipe;
    }
  }
  return best;
};

const pickForSlot = (candidates, used, state, fridgeIds, eatFirstIds, rng) => {
  const unused = candidates.filter((r) => !used.has(r.id));
  const pool = unused.length > 0 ? unused : candidates; // repeats only when all candidates are used
  return bestCandidate(pool, state, fridgeIds, eatFirstIds, rng);
};

export function generateMenu(state, rng = Math.random) {
  const compliant = getCompliantRecipes(state);
  const { fridgeIds, eatFirstIds } = fridgeIdSets(state);
  const used = new Set();
  const menu = [];
  for (let day = 0; day < state.days; day += 1) {
    const meals = {};
    for (const slot of SLOTS) {
      const candidates = compliant.filter((r) => r.slots.includes(slot));
      const best = candidates.length > 0
        ? pickForSlot(candidates, used, state, fridgeIds, eatFirstIds, rng)
        : null;
      meals[slot] = best ? best.id : null;
      if (best) used.add(best.id);
    }
    menu.push(meals);
  }
  return menu;
}

export function swapMeal(state, dayIdx, slot, rng = Math.random) {
  const nextMenu = (state.menu || []).map((day) => ({ ...day }));
  if (!nextMenu[dayIdx]) nextMenu[dayIdx] = {};
  const currentId = nextMenu[dayIdx][slot] || null;
  let candidates = getCompliantRecipes(state).filter((r) => r.slots.includes(slot));
  if (candidates.length >= 2) candidates = candidates.filter((r) => r.id !== currentId);
  if (candidates.length === 0) return nextMenu;
  const { fridgeIds, eatFirstIds } = fridgeIdSets(state);
  const used = new Set();
  for (const day of nextMenu) {
    for (const slotKey of SLOTS) {
      if (day[slotKey]) used.add(day[slotKey]);
    }
  }
  const best = pickForSlot(candidates, used, state, fridgeIds, eatFirstIds, rng);
  if (best) nextMenu[dayIdx][slot] = best.id;
  return nextMenu;
}

export function getScaledIngredients(recipe, state) {
  const factor = proteinFactor(state);
  return recipe.ingredients.map((item) => {
    const baseQty = item.amount * state.family;
    const isScaled = state.highProtein && PROTEIN_SCALE_IDS.includes(item.id);
    return { id: item.id, baseQty, scaledQty: baseQty * (isScaled ? factor : 1), isScaled };
  });
}

// Non-null menu meals that are still compliant under the current state (blocked meals excluded).
const activeMealIds = (state) => {
  const compliantIds = new Set(getCompliantRecipes(state).map((r) => r.id));
  const meals = [];
  for (const day of state.menu || []) {
    for (const slot of SLOTS) {
      const id = day ? day[slot] : null;
      if (id && compliantIds.has(id)) meals.push(id);
    }
  }
  return meals;
};

export function calculateGroceryList(state) {
  const totalNeeded = new Map();
  for (const id of activeMealIds(state)) {
    const recipe = RECIPE_BY_ID.get(id);
    if (!recipe) continue;
    for (const { id: ingId, scaledQty } of getScaledIngredients(recipe, state)) {
      totalNeeded.set(ingId, (totalNeeded.get(ingId) || 0) + scaledQty);
    }
  }
  const fridgeTotal = new Map();
  for (const entry of state.fridge || []) {
    fridgeTotal.set(entry.id, (fridgeTotal.get(entry.id) || 0) + entry.qty);
  }

  const items = [];
  const byAisle = {};
  let estCheckoutRM = 0;
  let inCartRM = 0;
  let menuValueRM = 0;
  for (const [ingId, need] of totalNeeded) {
    const ing = INGREDIENTS[ingId];
    menuValueRM += (need / ing.packQty) * ing.priceRM;
    const fridgeUsed = Math.min(need, fridgeTotal.get(ingId) || 0);
    let shortfall = need - fridgeUsed;
    if (shortfall < 1e-6) shortfall = 0; // float-noise guard
    if (shortfall <= 0) continue;
    const packs = Math.ceil((shortfall - 1e-9) / ing.packQty);
    const costRM = packs * ing.priceRM;
    const item = { id: ingId, aisle: ing.aisle, packs, packQty: ing.packQty, unit: ing.unit, costRM, totalNeeded: need, fridgeUsed, shortfall };
    items.push(item);
    if (!byAisle[ing.aisle]) byAisle[ing.aisle] = [];
    byAisle[ing.aisle].push(item);
    estCheckoutRM += costRM;
    if (state.inCart && state.inCart[ingId]) inCartRM += costRM;
  }
  return { items, byAisle, estCheckoutRM, inCartRM, remainingRM: estCheckoutRM - inCartRM, menuValueRM };
}

export function calculateMenuSummary(state) {
  const meals = activeMealIds(state);
  const divisor = Math.max(1, state.family * state.days);
  let kcal = 0;
  let protein = 0;
  let baseProtein = 0;
  let carbs = 0;
  let fat = 0;
  for (const id of meals) {
    const recipe = RECIPE_BY_ID.get(id);
    if (!recipe) continue;
    for (const { id: ingId, scaledQty, baseQty } of getScaledIngredients(recipe, state)) {
      const ing = INGREDIENTS[ingId];
      kcal += (scaledQty / ing.packQty) * ing.perPack.kcal;
      protein += (scaledQty / ing.packQty) * ing.perPack.protein;
      baseProtein += (baseQty / ing.packQty) * ing.perPack.protein;
      carbs += (scaledQty / ing.packQty) * ing.perPack.carbs;
      fat += (scaledQty / ing.packQty) * ing.perPack.fat;
    }
  }
  const { menuValueRM, estCheckoutRM } = calculateGroceryList(state);
  return {
    menuValueRM,
    estCheckoutRM,
    budgetRemainingRM: state.budget - estCheckoutRM,
    perPersonDaily: {
      kcal: kcal / divisor,
      protein: protein / divisor,
      baseProtein: baseProtein / divisor,
      addedProtein: (protein - baseProtein) / divisor,
      carbs: carbs / divisor,
      fat: fat / divisor,
    },
    proteinTarget: state.weight * state.proteinMult,
  };
}
