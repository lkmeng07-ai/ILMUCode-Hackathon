// One-off benchmark: how far generateMenuWithStatus is from the brute-force cheapest menu.
import { RECIPES } from '../js/data.js';
import { generateMenuWithStatus, getCompliantRecipes, calculateGroceryList } from '../js/logic.js';

const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const baseState = (days, family, allergens) => ({
  days,
  family,
  budget: 50,
  weight: 60,
  proteinMult: 1.8,
  highProtein: false,
  allergens,
  cuisines: [],
  goals: [],
  members: [{ id: 'm1', name: '', dislikes: [], note: '' }],
  fridge: [],
  inCart: {},
  menu: [],
});

const costOf = (state, menu) => calculateGroceryList({ ...state, menu }).estCheckoutRM;

const SLOTS = ['B', 'L', 'D'];

// Enumerate all recipe subsets of size 1..maxSize that cover every coverable slot.
function* subsetsCovering(compliant, coverableSlots, maxSize) {
  const n = compliant.length;
  const pick = function* (start, size, acc) {
    if (size === 0) {
      const covered = new Set();
      for (const r of acc) for (const s of r.slots) covered.add(s);
      if (coverableSlots.every((s) => covered.has(s))) yield acc.slice();
      return;
    }
    for (let i = start; i <= n - size; i += 1) {
      acc.push(compliant[i]);
      yield* pick(i + 1, size - 1, acc);
      acc.pop();
    }
  };
  for (let size = 1; size <= maxSize; size += 1) yield* pick(0, size, []);
}

// Build a `days`-day menu from a recipe subset. spread=true rotates among the subset's
// recipes supporting each slot; spread=false always takes the first eligible one.
const buildMenu = (subset, days, spread) => {
  const menu = [];
  let counter = 0;
  for (let d = 0; d < days; d += 1) {
    const meals = {};
    for (const slot of SLOTS) {
      const eligible = subset.filter((r) => r.slots.includes(slot));
      if (eligible.length === 0) { meals[slot] = null; continue; }
      const recipe = spread
        ? eligible[counter++ % eligible.length]
        : eligible[0];
      meals[slot] = recipe.id;
    }
    menu.push(meals);
  }
  return menu;
};

const dayHasDuplicate = (menu) =>
  menu.some((day) => {
    const ids = SLOTS.map((s) => day[s]).filter(Boolean);
    return new Set(ids).size !== ids.length;
  });

const scenarios = [];
for (const days of [1, 3, 7]) {
  for (const family of [1, 4]) {
    for (const filters of [[], ['soy'], ['eggs', 'gluten']]) {
      scenarios.push({ days, family, allergens: filters });
    }
  }
}

const results = [];
const uncovered = [];

for (const sc of scenarios) {
  const label = `days=${sc.days} fam=${sc.family} filters=${sc.allergens.join('+') || 'none'}`;
  const state = baseState(sc.days, sc.family, sc.allergens);

  // 1. Solver: budget=1 forces infeasible, so it returns its cheapest attempt.
  let solverMin = Infinity;
  let solverMax = -Infinity;
  for (let seed = 1; seed <= 5; seed += 1) {
    const { menu } = generateMenuWithStatus({ ...state, budget: 1 }, mulberry32(seed));
    const cost = costOf({ ...state, budget: 1 }, menu);
    solverMin = Math.min(solverMin, cost);
    solverMax = Math.max(solverMax, cost);
  }

  // 2. Brute force over recipe subsets.
  const compliant = getCompliantRecipes(state);
  const coverableSlots = SLOTS.filter((s) => compliant.some((r) => r.slots.includes(s)));
  for (const slot of SLOTS) {
    if (!coverableSlots.includes(slot)) uncovered.push(`${label}: slot ${slot} not coverable`);
  }
  if (coverableSlots.length === 0) {
    results.push({ scenario: label, solverMin, solverMax, bruteStrict: 'n/a', bruteRelaxed: 'n/a', gap: 'n/a' });
    continue;
  }

  let bruteStrict = Infinity;
  let bruteRelaxed = Infinity;
  let capped = false;
  const started = Date.now();
  for (let maxSize = 5; maxSize >= 1; maxSize -= 1) {
    if (Date.now() - started > 60000 && maxSize > 4) { capped = true; break; } // time-box
    for (const subset of subsetsCovering(compliant, coverableSlots, maxSize)) {
      for (const spread of [true, false]) {
        const menu = buildMenu(subset, sc.days, spread);
        const cost = costOf(state, menu);
        bruteRelaxed = Math.min(bruteRelaxed, cost);
        if (!dayHasDuplicate(menu)) bruteStrict = Math.min(bruteStrict, cost);
      }
      if (Date.now() - started > 60000) { capped = true; break; } // time-box mid-iteration
    }
    if (capped) break;
  }

  const bruteRelaxedFinal = Number.isFinite(bruteRelaxed) ? bruteRelaxed : 'n/a';
  results.push({
    scenario: label + (capped ? ' (capped@4)' : ''),
    solverMin: solverMin.toFixed(2),
    solverMax: solverMax.toFixed(2),
    bruteStrict: Number.isFinite(bruteStrict) ? bruteStrict.toFixed(2) : 'n/a',
    bruteRelaxed: typeof bruteRelaxedFinal === 'number' ? bruteRelaxedFinal.toFixed(2) : bruteRelaxedFinal,
    gap: typeof bruteRelaxedFinal === 'number'
      ? (solverMin - bruteRelaxedFinal).toFixed(2)
      : 'n/a',
  });
}

console.table(results);

const gaps = results
  .map((r) => Number(r.gap))
  .filter((g) => Number.isFinite(g));
const bigGaps = gaps.filter((g) => g > 5);
console.log(`Scenarios with gap > 5: ${bigGaps.length}`);
console.log(`Largest gap: ${gaps.length ? Math.max(...gaps).toFixed(2) : 'n/a'} RM`);
const d1f1 = results.find((r) => r.scenario.startsWith('days=1 fam=1 filters=none'));
console.log(`bruteRelaxed for days=1, family=1, no filters: ${d1f1 ? d1f1.bruteRelaxed : 'n/a'}`);
if (uncovered.length) console.log('Non-coverable slots:', uncovered);
else console.log('All slots coverable in every scenario.');
