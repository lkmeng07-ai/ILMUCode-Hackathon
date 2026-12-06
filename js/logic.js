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

// Full plannable pool: built-in recipes plus the user's custom recipes (state.customRecipes).
export const getAllRecipes = (state) => [...RECIPES, ...(state.customRecipes || [])];

// State-aware lookup: custom recipes resolve exactly like built-ins.
export function getRecipeById(state, id) {
  const custom = state.customRecipes || [];
  for (let i = custom.length - 1; i >= 0; i -= 1) {
    if (custom[i] && custom[i].id === id) return custom[i];
  }
  return RECIPES.find((r) => r.id === id) || null;
}

// ---- Family member note modifiers ----

// Note text patterns (EN/ZH/BM) that activate a household-wide dietary modifier.
export const DIET_NOTE_PATTERNS = {
  lessOilSalt: /less oil|less salt|少油|少盐|kurang minyak|kurang garam/i,
  lowSugar: /low sugar|diabetic|低糖|控糖|无糖|kurang gula/i,
  softTexture: /soft texture|软烂|elderly|lembut/i,
};

// Oil / high-sodium sauce ids whose quantities are halved by lessOilSalt. Covers both the
// spec spellings and the actual data.js ids (oliveoil, soysauce, oyster_sauce).
export const OIL_SAUCE_IDS = new Set([
  'olive_oil', 'oliveoil', 'soy_sauce', 'soysauce', 'low_sodium_soy_sauce', 'oyster_sauce', 'sesame_oil',
]);

// Sugar-heavy built-in ingredient ids blocked by lowSugar.
const SUGARY_IDS = new Set(['honey', 'banana']);

export function getActiveDietModifiers(state) {
  const mods = { lessOilSalt: false, lowSugar: false, softTexture: false };
  for (const member of state.members || []) {
    const note = typeof member?.note === 'string' ? member.note : '';
    if (!note) continue;
    for (const key of Object.keys(DIET_NOTE_PATTERNS)) {
      if (DIET_NOTE_PATTERNS[key].test(note)) mods[key] = true;
    }
  }
  return mods;
}

// Oil/sauce quantity after the lessOilSalt note modifier: halved (1 decimal) for oils and
// high-sodium sauces, unchanged for everything else.
export function getEffectiveIngredientQty(ingredientId, baseQty, state) {
  if (!OIL_SAUCE_IDS.has(ingredientId) || !getActiveDietModifiers(state).lessOilSalt) return baseQty;
  return Math.round(baseQty * 0.5 * 10) / 10;
}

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
// lowSugar (member note modifier) also blocks built-in recipes with honey or sugar-heavy
// ingredients — custom recipes are exempt so users' own creations are never hidden.
const isBuiltInRecipe = (recipe) => RECIPES.some((r) => r.id === recipe?.id);

export function isRecipeCompliant(recipe, state) {
  const disliked = dislikedIngredientIds(state);
  const { lowSugar } = getActiveDietModifiers(state);
  for (const item of recipe.ingredients) {
    const ing = INGREDIENTS[item.id];
    if (!ing) return false;
    if (ing.allergens.some((a) => state.allergens.includes(a))) return false;
    if (disliked.has(item.id)) return false;
    if (lowSugar && isBuiltInRecipe(recipe) && SUGARY_IDS.has(item.id)) return false;
  }
  return state.cuisines.length === 0 || state.cuisines.includes(recipe.cuisine);
}

export function getCompliantRecipes(state) {
  return getAllRecipes(state).filter((r) => isRecipeCompliant(r, state));
}

const fridgeIdSets = (state) => {
  const entries = state.fridge || [];
  return {
    fridgeIds: new Set(entries.map((f) => f.id)),
    eatFirstIds: new Set(entries.filter((f) => f.status === 'eat_first').map((f) => f.id)),
  };
};

// Per-serving protein and menu value (RM) of one recipe under the current scaling.
const recipeMetrics = (recipe, state) => {
  let protein = 0;
  let valueRM = 0;
  for (const { id, scaledQty } of getScaledIngredients(recipe, state)) {
    const ing = INGREDIENTS[id];
    protein += (scaledQty / ing.packQty) * ing.perPack.protein;
    valueRM += (scaledQty / ing.packQty) * ing.priceRM;
  }
  const servings = Math.max(1, state.family);
  return { proteinPerServing: protein / servings, costPerServing: valueRM / servings };
};

// score = 2*fridgeHits + 1*eatFirstHits + 1.5*goalHits + 1.2*overlapHits
//       + protein efficiency + protein per serving - cost per serving + rng()*1.8
// overlapHits reuses ingredients already chosen for other slots so fewer retail packs are needed.
const scoreCandidate = (recipe, state, fridgeIds, eatFirstIds, overlapIds, rng) => {
  let fridgeHits = 0;
  let eatFirstHits = 0;
  let overlapHits = 0;
  for (const item of recipe.ingredients) {
    if (fridgeIds.has(item.id)) {
      fridgeHits += 1;
      if (eatFirstIds.has(item.id)) eatFirstHits += 1;
    }
    if (overlapIds.has(item.id)) overlapHits += 1;
  }
  const goalHits = recipe.goals.filter((g) => state.goals.includes(g)).length;
  const { proteinPerServing, costPerServing } = recipeMetrics(recipe, state);
  const proteinEfficiency = proteinPerServing / Math.max(costPerServing, 0.5); // g per RM
  return 2 * fridgeHits + eatFirstHits + 1.5 * goalHits + 1.2 * overlapHits
    + 0.5 * proteinEfficiency + 0.06 * proteinPerServing - 0.3 * costPerServing + rng() * 1.8;
};

const bestCandidate = (candidates, state, fridgeIds, eatFirstIds, overlapIds, rng) => {
  let best = null;
  let bestScore = -Infinity;
  for (const recipe of candidates) {
    const score = scoreCandidate(recipe, state, fridgeIds, eatFirstIds, overlapIds, rng);
    if (score > bestScore) {
      bestScore = score;
      best = recipe;
    }
  }
  return best;
};

const pickForSlot = (candidates, used, state, fridgeIds, eatFirstIds, overlapIds, rng) => {
  const unused = candidates.filter((r) => !used.has(r.id));
  const pool = unused.length > 0 ? unused : candidates; // repeats only when all candidates are used
  return bestCandidate(pool, state, fridgeIds, eatFirstIds, overlapIds, rng);
};

// Hard constraint: a recipe never appears twice on the same day. No fallback — an empty
// result means the slot stays empty (flagged "no-fit" by menuStatus).
const sameDayDistinct = (candidates, dayIds) =>
  candidates.filter((r) => !dayIds.has(r.id));

// Menu meals that still count: non-null and compliant under the current state (blocked meals
// cost 0). Passing a precomputed compliantIds set lets solver loops skip compliance filtering.
const menuMealIds = (menu, compliantIds) => {
  const meals = [];
  for (const day of menu || []) {
    for (const slot of SLOTS) {
      const entry = day ? day[slot] : null;
      if (entry && typeof entry === 'object' && entry.isLeftover === true) continue;
      const id = typeof entry === 'object' && entry !== null ? entry.recipeId : entry;
      if (id && compliantIds.has(id)) meals.push(id);
    }
  }
  return meals;
};

// Cost measure: identical to calculateGroceryList({ ...state, menu }).estCheckoutRM.
const menuCheckoutRM = (menu, state, compliantIds) => {
  const ids = compliantIds || new Set(getCompliantRecipes(state).map((r) => r.id));
  return computeGroceryList(state, menuMealIds(menu, ids)).estCheckoutRM;
};

// Budget check with the shared 1e-9 tolerance. A missing/NaN budget can never be met.
const overBudget = (cost, budget) =>
  typeof budget !== 'number' || !Number.isFinite(budget) || cost > budget + 1e-9;

// Compliant alternatives for one slot. Same-day distinctness is hard: candidates already
// used in another slot of that day are excluded outright.
const slotCandidates = (compliant, menu, dayIdx, slot, excludeId) => {
  const otherDayIds = new Set(SLOTS.filter((s) => s !== slot).map((s) => menu[dayIdx][s]).filter(Boolean));
  return compliant.filter((r) => r.slots.includes(slot) && r.id !== excludeId && !otherDayIds.has(r.id));
};

// Pair-swap candidate cap per slot: the cheapest singles are the most likely half of an
// improving pair, so a small top slice by single-swap cost keeps the search affordable.
const PAIR_CANDIDATES = 6;

// Top pair candidates for a placement, cheapest single-swap cost first.
const pairOptions = (p) =>
  (p.singleCosts || []).slice().sort((x, y) => x[1] - y[1]).slice(0, PAIR_CANDIDATES).map(([id]) => id);

const findPairSwap = (menu, state, compliantIds, placements, checkout) => {
  for (let i = 0; i < placements.length; i += 1) {
    const a = placements[i];
    const aOptions = pairOptions(a);
    for (let j = i + 1; j < placements.length; j += 1) {
      const b = placements[j];
      const sameDay = a.dayIdx === b.dayIdx;
      for (const idA of aOptions) {
        for (const idB of pairOptions(b)) {
          if (sameDay && idA === idB) continue;
          menu[a.dayIdx][a.slot] = idA;
          menu[b.dayIdx][b.slot] = idB;
          const cost = menuCheckoutRM(menu, state, compliantIds);
          menu[a.dayIdx][a.slot] = a.currentId;
          menu[b.dayIdx][b.slot] = b.currentId;
          if (cost < checkout - 1e-9) {
            return { changes: [[a.dayIdx, a.slot, idA], [b.dayIdx, b.slot, idB]], cost };
          }
        }
      }
    }
  }
  return null;
};

// improving move exists, with a safety cap of days * 3 slots * 3. If that still exceeds the
// budget, the menu stays over budget (flagged by menuStatus) — same-day repeats are never
// allowed to buy the cost down.
const repairMenuBudgetOnce = (menu, state, compliant) => {
  const compliantIds = new Set(compliant.map((r) => r.id));
  let checkout = menuCheckoutRM(menu, state, compliantIds);
  const cap = Math.max(1, menu.length * SLOTS.length) * 3;
  for (let iteration = 0; iteration < cap && overBudget(checkout, state.budget); iteration += 1) {
    const placements = [];
    for (let dayIdx = 0; dayIdx < menu.length; dayIdx += 1) {
      for (const slot of SLOTS) {
        const currentId = menu[dayIdx][slot];
        if (!currentId) continue;
        menu[dayIdx][slot] = null;
        const without = menuCheckoutRM(menu, state, compliantIds);
        menu[dayIdx][slot] = currentId;
        placements.push({ dayIdx, slot, currentId, marginalRM: checkout - without });
      }
    }
    placements.sort((a, b) => b.marginalRM - a.marginalRM);

    // Phase 1: best single-slot replacement for the highest-marginal slot that improves.
    let move = null;
    for (const p of placements) {
      const candidates = slotCandidates(compliant, menu, p.dayIdx, p.slot, p.currentId);
      let best = null;
      let bestCost = Infinity;
      let bestProtein = -Infinity;
      const singleCosts = [];
      for (const cand of candidates) {
        menu[p.dayIdx][p.slot] = cand.id;
        const cost = menuCheckoutRM(menu, state, compliantIds);
        singleCosts.push([cand.id, cost]);
        const protein = recipeMetrics(cand, state).proteinPerServing;
        if (cost < checkout - 1e-9
          && (best === null || cost < bestCost - 1e-9
            || (Math.abs(cost - bestCost) <= 1e-9 && protein > bestProtein))) {
          best = cand;
          bestCost = cost;
          bestProtein = protein;
        }
      }
      menu[p.dayIdx][p.slot] = p.currentId;
      if (best) {
        move = { changes: [[p.dayIdx, p.slot, best.id]], cost: bestCost };
        break;
      }
      p.singleCosts = singleCosts; // reused to prune the pair-swap search
    }

    // Phase 2: only reached when every placement failed alone, so all have singleCosts.
    if (!move) move = findPairSwap(menu, state, compliantIds, placements, checkout);
    if (!move) break;
    for (const [dayIdx, slot, id] of move.changes) menu[dayIdx][slot] = id;
    checkout = move.cost;
  }
  return menu;
};

export const repairMenuBudget = (menu, state, compliant) =>
  repairMenuBudgetOnce(menu, state, compliant);

// Last-resort budget menu: enumerate compliant subsets (size 1..5, or 4 when the pool is
// large) that cover every coverable slot, build both a spread and a concentrated menu from
// each, and keep the cheapest full-menu checkout. Ties prefer higher protein per serving.
const subsetBuildMenu = (subset, days, spread) => {
  const menu = [];
  let counter = 0;
  for (let d = 0; d < days; d += 1) {
    const dayIds = new Set();
    const meals = {};
    for (const slot of SLOTS) {
      const eligible = subset.filter((r) => r.slots.includes(slot));
      // same-day repeats are never allowed: no distinct candidate leaves the slot empty
      const distinct = eligible.filter((r) => !dayIds.has(r.id));
      const pool = distinct;
      const recipe = spread ? pool[counter++ % pool.length] : pool[0];
      meals[slot] = recipe ? recipe.id : null;
      if (recipe) dayIds.add(recipe.id);
    }
    menu.push(meals);
  }
  return menu;
};

export const cheapestSubsetMenu = (state, compliant) => {
  const coverable = SLOTS.filter((s) => compliant.some((r) => r.slots.includes(s)));
  if (coverable.length === 0) return null;
  // Cap 4 after measurement: size-5 subsets cost ~3x more time than they save in RM.
  const maxSize = 4;
  return cheapestSubsetMenuSized(state, compliant, coverable, maxSize);
};

const cheapestSubsetMenuSized = (state, compliant, coverable, maxSize) => {
  const compliantIds = new Set(compliant.map((r) => r.id));
  let best = null;
  let bestCost = Infinity;
  let bestProtein = -Infinity;
  const acc = [];
  const evaluate = () => {
    const covered = new Set();
    for (const r of acc) for (const s of r.slots) covered.add(s);
    if (!coverable.every((s) => covered.has(s))) return;
    for (const spread of [true, false]) {
      const menu = subsetBuildMenu(acc, state.days, spread);
      const cost = menuCheckoutRM(menu, state, compliantIds);
      const protein = acc.reduce((sum, r) => sum + recipeMetrics(r, state).proteinPerServing, 0);
      if (cost < bestCost - 1e-9
        || (Math.abs(cost - bestCost) <= 1e-9 && protein > bestProtein)) {
        best = menu;
        bestCost = cost;
        bestProtein = protein;
      }
    }
  };
  const pick = (start, size) => {
    if (size === 0) { evaluate(); return; }
    for (let i = start; i <= compliant.length - size; i += 1) {
      acc.push(compliant[i]);
      pick(i + 1, size - 1);
      acc.pop();
    }
  };
  for (let size = 1; size <= maxSize; size += 1) pick(0, size);
  return best;
};

export function generateMenu(state, rng = Math.random) {
  return generateMenuWithStatus(state, rng).menu;
}

// { budgetInfeasible, minBudgetRM } for the best menu found. minBudgetRM is a heuristic
// upper bound on the true cheapest compliant menu, not a proof of optimality.
const menuStatus = (menu, state, compliantIds) => {
  const checkout = menuCheckoutRM(menu, state, compliantIds);
  const infeasible = overBudget(checkout, state.budget);
  const missingSlots = [];
  for (let dayIdx = 0; dayIdx < state.days; dayIdx += 1) {
    for (const slot of SLOTS) {
      const id = menu[dayIdx] ? menu[dayIdx][slot] : null;
      // no compliant recipe fits the slot under budget + same-day distinctness
      if (!id) missingSlots.push({ dayIdx, slot, reason: 'no-fit' });
    }
  }
  return {
    menu,
    budgetInfeasible: infeasible,
    minBudgetRM: Math.ceil(checkout),
    missingSlots,
    incompleteMenu: missingSlots.length > 0,
  };
};

// Fixed-seed rng for deterministic minimum-budget probing (stable across calls).
const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Cheapest feasible total: probe generation with budget 0 (forces the fallback chain),
// then ceil the exact checkout. Slots no compliant recipe supports can never be filled.
export function getMinimumBudgetRM(state) {
  const compliant = getCompliantRecipes(state);
  const unfillableSlots = SLOTS.filter((s) => !compliant.some((r) => r.slots.includes(s)));
  if (compliant.length === 0) return { minRM: null, unfillableSlots };
  const probed = generateMenuWithStatus({ ...state, budget: 0, menu: [] }, mulberry32(1));
  return { minRM: Math.ceil(menuCheckoutRM(probed.menu, state, new Set(compliant.map((r) => r.id)))), unfillableSlots };
}

export function generateMenuWithStatus(state, rng = Math.random) {
  const compliant = getCompliantRecipes(state);
  const compliantIds = new Set(compliant.map((r) => r.id));
  const { fridgeIds, eatFirstIds } = fridgeIdSets(state);
  const used = new Set();
  const overlapIds = new Set();
  const menu = [];
  for (let day = 0; day < state.days; day += 1) {
    const meals = {};
    const dayIds = new Set();
    for (const slot of SLOTS) {
      let candidates = compliant.filter((r) => r.slots.includes(slot));
      if (candidates.length > 0) candidates = sameDayDistinct(candidates, dayIds);
      const best = candidates.length > 0
        ? pickForSlot(candidates, used, state, fridgeIds, eatFirstIds, overlapIds, rng)
        : null;
      meals[slot] = best ? best.id : null;
      if (best) {
        used.add(best.id);
        dayIds.add(best.id);
        for (const item of best.ingredients) overlapIds.add(item.id);
      }
    }
    menu.push(meals);
  }
  const scored = repairMenuBudget(menu, state, compliant);
  let bestMenu = scored;
  let bestCheckout = menuCheckoutRM(scored, state, compliantIds);

  // Fallback (only when the scored menu is over budget): cheapest-first menu — for each slot
  // keep the compliant recipe with the lowest full-menu checkout so far, repeating the pass
  // so later slots can reuse earlier packs. Then repair it; return the cheaper result.
  if (overBudget(bestCheckout, state.budget)) {
    let cheapest = Array.from({ length: state.days }, () => ({ B: null, L: null, D: null }));
    for (let pass = 0; pass < 3; pass += 1) {
      for (let dayIdx = 0; dayIdx < cheapest.length; dayIdx += 1) {
        for (const slot of SLOTS) {
          const candidates = slotCandidates(compliant, cheapest, dayIdx, slot, cheapest[dayIdx][slot]);
          let pick = null;
          let pickCost = Infinity;
          let pickProtein = -Infinity;
          for (const cand of candidates) {
            cheapest[dayIdx][slot] = cand.id;
            const cost = menuCheckoutRM(cheapest, state, compliantIds);
            const protein = recipeMetrics(cand, state).proteinPerServing;
            if (cost < pickCost - 1e-9
              || (Math.abs(cost - pickCost) <= 1e-9 && protein > pickProtein)) {
              pick = cand;
              pickCost = cost;
              pickProtein = protein;
            }
          }
          cheapest[dayIdx][slot] = pick ? pick.id : null; // no candidate: slot stays null (costs 0)
        }
      }
      if (!overBudget(menuCheckoutRM(cheapest, state, compliantIds), state.budget)) break;
    }
    cheapest = repairMenuBudget(cheapest, state, compliant);
    const cheapCheckout = menuCheckoutRM(cheapest, state, compliantIds);
    if (cheapCheckout < bestCheckout - 1e-9) {
      bestMenu = cheapest;
      bestCheckout = cheapCheckout;
    }
    // Last resort: seeded subset menu — exhaustive coverage of the compliant pool; keep it
    // only when it beats everything found so far.
    if (overBudget(bestCheckout, state.budget)) {
      const seeded = repairMenuBudget(cheapestSubsetMenu(state, compliant) || [], state, compliant);
      if (seeded.length === state.days) {
        const seededCheckout = menuCheckoutRM(seeded, state, compliantIds);
        if (seededCheckout < bestCheckout - 1e-9) {
          bestMenu = seeded;
          bestCheckout = seededCheckout;
        }
      }
    }
  }
  return menuStatus(bestMenu, state, compliantIds);
}

// Re-validation: repair the existing menu in place (untouched slots stay where possible,
// highest-marginal-cost meals replaced first via repairMenuBudget). Days added get new slots
// filled by the same score-based generation logic; days removed are dropped.
export function ensureMenuWithinBudget(state, rng = Math.random) {
  const compliant = getCompliantRecipes(state);
  const compliantIds = new Set(compliant.map((r) => r.id));
  const menu = (state.menu || []).slice(0, state.days).map((day) => ({ ...day }));
  const { fridgeIds, eatFirstIds } = fridgeIdSets(state);
  const used = new Set();
  const overlapIds = new Set();
  for (const day of menu) {
    for (const slot of SLOTS) {
      if (day[slot] && compliantIds.has(day[slot])) {
        used.add(day[slot]);
        const r = getRecipeById(state, day[slot]);
        if (r) for (const item of r.ingredients) overlapIds.add(item.id);
      }
    }
  }
  while (menu.length < state.days) {
    const meals = {};
    const dayIds = new Set();
    for (const slot of SLOTS) {
      let candidates = compliant.filter((r) => r.slots.includes(slot));
      if (candidates.length > 0) candidates = sameDayDistinct(candidates, dayIds);
      const best = candidates.length > 0
        ? pickForSlot(candidates, used, state, fridgeIds, eatFirstIds, overlapIds, rng)
        : null;
      meals[slot] = best ? best.id : null;
      if (best) {
        used.add(best.id);
        dayIds.add(best.id);
        for (const item of best.ingredients) overlapIds.add(item.id);
      }
    }
    menu.push(meals);
  }
  const repaired = repairMenuBudget(menu, state, compliant);
  if (overBudget(menuCheckoutRM(repaired, state, compliantIds), state.budget)) {
    // Same last resort as generation: a seeded subset menu may undercut the repaired one.
    const seeded = repairMenuBudget(cheapestSubsetMenu(state, compliant) || [], state, compliant);
    if (seeded.length === state.days) {
      const seededCheckout = menuCheckoutRM(seeded, state, compliantIds);
      if (seededCheckout < menuCheckoutRM(repaired, state, compliantIds) - 1e-9) {
        return menuStatus(seeded, state, compliantIds);
      }
    }
  }
  return menuStatus(repaired, state, compliantIds);
}

export function swapMeal(state, dayIdx, slot, rng = Math.random) {
  return swapMealWithStatus(state, dayIdx, slot, rng).menu;
}

// Swap-specific candidate list: the current recipe is dropped (unless it is the only one)
// and same-day duplicates are hard-excluded — the swap must never create a duplicate.
const swapCandidates = (compliant, day, slot, currentId) => {
  const sameDayIds = new Set(SLOTS.filter((s) => s !== slot).map((s) => day[s]).filter(Boolean));
  let candidates = compliant.filter((r) => r.slots.includes(slot));
  if (candidates.length >= 2) candidates = candidates.filter((r) => r.id !== currentId);
  return candidates.filter((r) => !sameDayIds.has(r.id));
};

export function swapMealWithStatus(state, dayIdx, slot, rng = Math.random) {
  const nextMenu = (state.menu || []).map((day) => ({ ...day }));
  if (!nextMenu[dayIdx]) nextMenu[dayIdx] = {};
  const currentId = nextMenu[dayIdx][slot] || null;
  const candidates = swapCandidates(getCompliantRecipes(state), nextMenu[dayIdx], slot, currentId);
  if (candidates.length === 0) {
    // no distinct same-day alternative: leave the slot as-is (not a budget block)
    return { menu: nextMenu, blocked: false };
  }
  const compliantIds = new Set(getCompliantRecipes(state).map((r) => r.id));
  const currentCheckout = menuCheckoutRM(nextMenu, state, compliantIds);
  const alreadyOver = overBudget(currentCheckout, state.budget);
  const { fridgeIds, eatFirstIds } = fridgeIdSets(state);
  const used = new Set();
  const overlapIds = new Set();
  for (const day of nextMenu) {
    for (const slotKey of SLOTS) {
      if (day[slotKey]) {
        used.add(day[slotKey]);
        const r = getRecipeById(state, day[slotKey]);
        if (r) for (const item of r.ingredients) overlapIds.add(item.id);
      }
    }
  }
  // Prefer high-scoring candidates, but a candidate is only *allowed* if the full-menu
  // checkout stays within budget (or, when already over, strictly lowers it).
  const scored = candidates.map((cand) => {
    nextMenu[dayIdx][slot] = cand.id;
    return { cand, checkout: menuCheckoutRM(nextMenu, state, compliantIds) };
  });
  nextMenu[dayIdx][slot] = currentId;
  const allowed = scored.filter(({ checkout }) =>
    alreadyOver ? checkout < currentCheckout - 1e-9 : !overBudget(checkout, state.budget));
  if (allowed.length === 0) {
    return { menu: nextMenu, blocked: true };
  }
  const best = pickForSlot(allowed.map((s) => s.cand), used, state, fridgeIds, eatFirstIds, overlapIds, rng);
  nextMenu[dayIdx][slot] = best.id;
  return { menu: nextMenu, blocked: false };
}

// Measurement units that appear inside recipe step text across EN/ZH/BM. Longest-first
// alternatives and a trailing "no letter follows" guard keep "min"/"minutes"/"minit"
// and "°C" untouched while still allowing CJK text right after the unit (e.g. "90g糙").
const STEP_UNIT_PATTERN = '(kg|g|ml|l|pcs|pc|tbsp|tsp|cups?|cloves?|slices?|克|毫升|个|颗|片|汤匙|茶匙|碗|块|biji|sudu besar|sudu kecil|keping|ulas|cawan)';

// Oil / high-sodium sauce keywords (EN/ZH/BM) that mark a step quantity for lessOilSalt halving.
const STEP_OIL_KEYWORD = /olive oil|sesame oil|soy sauce|oyster sauce|\boil\b|橄榄油|麻油|酱油|蚝油|食用油|油|minyak|kicap|sos tiram/i;

// Standalone egg counts written like "2 eggs" or "2 omega eggs" (no measurement unit) scale
// by servings just like unit-suffixed amounts.
const STEP_EGG_PATTERN = /\b(\d+(?:\.\d+)?)\s+(?:[a-zA-Z]+\s+)?(eggs?|鸡蛋|telur)\b/gi;

// Multiply numeric amounts in a step by `servings` when they are immediately followed
// (optional space) by a measurement unit; everything else passes through unchanged.
// With `state`, lessOilSalt halves unit amounts followed within 25 chars by an oil/sauce
// keyword (e.g. "3ml olive oil" at 4 servings -> "6ml olive oil"), matching the ingredient
// list's getEffectiveIngredientQty reduction.
export function scaleStepQuantities(stepText, servings = 1, state = null) {
  if (!stepText || servings === 1) return stepText;
  const { lessOilSalt } = state ? getActiveDietModifiers(state) : { lessOilSalt: false };
  const re = new RegExp(`(\\d+(?:\\.\\d+)?)(\\s?)${STEP_UNIT_PATTERN}(?![a-zA-Z])`, 'gi');
  const scaledUnits = stepText.replace(re, (match, num, gap, unit, offset) => {
    const after = stepText.slice(offset + match.length, offset + match.length + 25);
    const factor = lessOilSalt && STEP_OIL_KEYWORD.test(after) ? 0.5 : 1;
    const scaled = Number((Number(num) * servings * factor).toFixed(1));
    return `${scaled}${gap}${unit}`;
  });
  return scaledUnits.replace(STEP_EGG_PATTERN, (match, num) => {
    const scaled = Number((Number(num) * servings).toFixed(1));
    return `${scaled}${match.slice(num.length)}`;
  });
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
      const entry = day ? day[slot] : null;
      // Reheated leftovers are already cooked: they cost RM 0 in groceries.
      if (entry && typeof entry === 'object' && entry.isLeftover === true) continue;
      const id = typeof entry === 'object' && entry !== null ? entry.recipeId : entry;
      if (id && compliantIds.has(id)) meals.push(id);
    }
  }
  return meals;
};

// Grocery math for an explicit list of meal ids (already filtered for compliance by callers).
const computeGroceryList = (state, mealIds) => {
  const totalNeeded = new Map();
  for (const id of mealIds) {
    const recipe = getRecipeById(state, id);
    if (!recipe) continue;
    for (const { id: ingId, scaledQty } of getScaledIngredients(recipe, state)) {
      // lessOilSalt member note: halved oil/sauce needs can lower the grocery pack count.
      const effectiveQty = getEffectiveIngredientQty(ingId, scaledQty, state);
      totalNeeded.set(ingId, (totalNeeded.get(ingId) || 0) + effectiveQty);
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
};

export function calculateGroceryList(state) {
  return computeGroceryList(state, activeMealIds(state));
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
    const recipe = getRecipeById(state, id);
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

// ---- Cooked leftovers (reheat costs RM 0) ----

const slotEntryId = (entry) => {
  if (entry && typeof entry === 'object') return entry.recipeId;
  return entry || null;
};

// Save `portions` of a cooked recipe as leftovers; never mutates the input state.
export function saveLeftover(state, recipeId, portions = 2) {
  const maxPortions = typeof state.family === 'number' ? state.family : 1;
  let saved = Math.floor(Number(portions));
  if (!Number.isFinite(saved)) saved = 1;
  saved = Math.min(Math.max(saved, 1), Math.max(maxPortions, 1));
  const leftovers = [
    ...(state.leftovers || []),
    { uid: 'lo_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), recipeId, portions: saved },
  ];
  return { ...state, leftovers };
}

// Place a saved leftover into a menu slot; decrements its portions (removed at 0).
export function assignLeftoverToSlot(state, leftoverUid, dayIdx, slot) {
  const menu = (state.menu || []).map((day) => ({ ...day }));
  if (!menu[dayIdx]) menu[dayIdx] = {};
  const leftovers = (state.leftovers || []).map((lo) => ({ ...lo }));
  const item = leftovers.find((lo) => lo.uid === leftoverUid);
  if (!item) return { ...state, menu, leftovers };
  menu[dayIdx][slot] = { recipeId: item.recipeId, isLeftover: true, cooked: false };
  item.portions -= 1;
  return { ...state, menu, leftovers: leftovers.filter((lo) => lo.portions > 0) };
}

// Toggle a slot's cooked flag; cooking a meal deducts its ingredients from the fridge.
// Solver-generated slots hold plain recipe-id strings: normalizing them to
// { recipeId, cooked } entries keeps the dish rendered after marking it cooked.
export function toggleMealCooked(state, dayIdx, slot) {
  const menu = (state.menu || []).map((day) => ({ ...day }));
  if (!menu[dayIdx] || !menu[dayIdx][slot]) return { ...state, menu };
  const entry = menu[dayIdx][slot];
  const id = slotEntryId(entry);
  const recipe = getRecipeById(state, id);
  const cooked = !(entry && typeof entry === 'object' && entry.cooked === true);
  const base = entry && typeof entry === 'object' ? { ...entry } : { recipeId: id };
  menu[dayIdx][slot] = { ...base, recipeId: id, cooked };
  let fridge = state.fridge;
  if (cooked && recipe) {
    const deduction = new Map();
    for (const { id: ingId, scaledQty } of getScaledIngredients(recipe, state)) {
      deduction.set(ingId, (deduction.get(ingId) || 0) + scaledQty);
    }
    fridge = (state.fridge || []).map((f) => {
      const used = deduction.get(f.id) || 0;
      return { ...f, qty: Math.max(0, f.qty - used) };
    }).filter((f) => f.qty > 0);
  }
  return { ...state, menu, fridge };
}
