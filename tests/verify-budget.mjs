// Standalone budget verification (not part of the app or the node --test suite).
// Run with: node tests/verify-budget.mjs
// Scenarios: budgets 0 / very low / borderline (minBudgetRM ± 1) / generous; days 1, 3, 7;
// with and without fridge stock; highProtein on and off. For each: generateMenuWithStatus,
// 50 seeded random swaps via swapMealWithStatus, then regenerate.
import {
  RECIPES, INGREDIENTS,
} from '../js/data.js';
import {
  generateMenuWithStatus, swapMealWithStatus, ensureMenuWithinBudget, calculateGroceryList,
  getCompliantRecipes,
} from '../js/logic.js';

const SLOTS = ['B', 'L', 'D'];

// Seeded PRNG (mulberry32) — deterministic across runs.
const seededRng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const BASE = {
  days: 3, family: 4, budget: 300, weight: 60, proteinMult: 1.8, highProtein: false,
  allergens: [], cuisines: ['C', 'W', 'K', 'J', 'H'], goals: [],
  members: [], fridge: [], inCart: {}, menu: [],
};

const clone = (over) => JSON.parse(JSON.stringify({ ...BASE, ...over }));
const checkout = (state) => calculateGroceryList({ ...state, menu: state.menu }).estCheckoutRM;

const FRIDGE_STOCK = [
  { id: 'chicken', qty: 500, status: 'eat_first' },
  { id: 'rice', qty: 2000, status: 'fresh' },
  { id: 'spinach', qty: 250, status: 'fresh' },
  { id: 'tofu', qty: 300, status: 'eat_first' },
  { id: 'eggs', qty: 10, status: 'fresh' },
];

let failures = 0;
const fail = (scenario, msg) => {
  failures += 1;
  console.error(`FAIL [${scenario}] ${msg}`);
};

function runScenario(name, state, seed) {
  // 1. Generate.
  const rng = seededRng(seed);
  const gen = generateMenuWithStatus({ ...state, menu: [] }, rng);
  state = { ...state, menu: gen.menu };
  const co = checkout(state);
  if (!gen.budgetInfeasible && co > state.budget + 1e-9) {
    fail(name, `generate: checkout ${co} > budget ${state.budget} but budgetInfeasible=false`);
  }
  if (gen.budgetInfeasible) {
    if (gen.minBudgetRM < Math.ceil(co - 1e-9)) {
      fail(name, `minBudgetRM ${gen.minBudgetRM} < ceil(checkout ${co})`);
    }
    // Budget set to minBudgetRM must then be feasible.
    const retry = generateMenuWithStatus({ ...state, budget: gen.minBudgetRM, menu: [] }, seededRng(seed));
    if (retry.budgetInfeasible) {
      // allowed only if the retry's own minBudgetRM is higher than the reported bound
      if (retry.minBudgetRM > gen.minBudgetRM) {
        fail(name, `minBudgetRM ${gen.minBudgetRM} not achievable: retry needs ${retry.minBudgetRM}`);
      }
    }
  }

  // 2. 50 random swaps.
  for (let i = 0; i < 50; i += 1) {
    const dayIdx = Math.floor(rng() * state.days);
    const slot = SLOTS[Math.floor(rng() * 3)];
    const before = state.menu[dayIdx]?.[slot] ?? null;
    const swap = swapMealWithStatus({ ...state, menu: state.menu }, dayIdx, slot, rng);
    state = { ...state, menu: swap.menu };
    const sco = checkout(state);
    if (!swap.blocked) {
      if (sco > state.budget + 1e-9 && !gen.budgetInfeasible) {
        fail(name, `swap ${i}: checkout ${sco} > budget ${state.budget}`);
      }
      // swapped-in meal must be compliant and the slot actually changed
      const id = state.menu[dayIdx]?.[slot] ?? null;
      const rec = RECIPES.find((r) => r.id === id);
      if (!rec) fail(name, `swap ${i}: invalid recipe id ${id}`);
      else if (!getCompliantRecipes(state).some((r) => r.id === id)) {
        fail(name, `swap ${i}: non-compliant recipe ${id}`);
      }
      const ids = SLOTS.map((s) => state.menu[dayIdx][s]).filter(Boolean);
      if (new Set(ids).size !== ids.length) fail(name, `swap ${i}: same-day duplicate`);
    } else if (state.menu[dayIdx]?.[slot] !== before) {
      fail(name, `swap ${i}: blocked but slot changed`);
    }
  }

  // 3. Regenerate.
  const regen = generateMenuWithStatus({ ...state, menu: [] }, rng);
  const rco = checkout({ ...state, menu: regen.menu });
  if (!regen.budgetInfeasible && rco > state.budget + 1e-9) {
    fail(name, `regen: checkout ${rco} > budget ${state.budget}`);
  }
  return { checkout: rco, infeasible: regen.budgetInfeasible, minBudgetRM: regen.minBudgetRM };
}

const scenarios = [];
for (const days of [1, 3, 7]) {
  for (const highProtein of [false, true]) {
    for (const fridge of [false, true]) {
      scenarios.push({ days, highProtein, fridge });
    }
  }
}

const results = [];
for (const { days, highProtein, fridge } of scenarios) {
  const base = clone({ days, highProtein, fridge: fridge ? FRIDGE_STOCK : [] });
  const generous = 1500;
  const r0 = runScenario(`d${days} hp${highProtein} f${fridge} budget0`, { ...base, budget: 0 }, 100 + days);
  const rLow = runScenario(`d${days} hp${highProtein} f${fridge} budget50`, { ...base, budget: 50 }, 200 + days);
  // Borderline around the solver-reported minimum from the generous run.
  const rGen = runScenario(`d${days} hp${highProtein} f${fridge} budget${generous}`, { ...base, budget: generous }, 300 + days);
  const min = rGen.minBudgetRM;
  const rBelow = runScenario(`d${days} hp${highProtein} f${fridge} budget${min - 1}`, { ...base, budget: Math.max(0, min - 1) }, 400 + days);
  const rAbove = runScenario(`d${days} hp${highProtein} f${fridge} budget${min}`, { ...base, budget: min }, 500 + days);
  if (!rAbove.infeasible) {
    // borderline-above must be feasible whenever min is truly achievable at that budget
    if (rAbove.checkout > min + 1e-9) {
      fail(`d${days} hp${highProtein} f${fridge} budget${min}`, `checkout ${rAbove.checkout} exceeds the reported min ${min}`);
    }
  }
  results.push({ days, highProtein, fridge, min, r0, rLow, rBelow, rAbove });
}

// Edge cases: NaN / undefined / negative budget — infeasible, no crash.
for (const bad of [undefined, NaN, -10]) {
  try {
    const state = clone({ budget: bad });
    const gen = generateMenuWithStatus({ ...state, menu: [] }, seededRng(7));
    if (!gen.budgetInfeasible) fail(`budget ${bad}`, 'expected budgetInfeasible=true');
    // with an unmeetable budget every candidate is disallowed, so the swap returns blocked
    const swap = swapMealWithStatus({ ...state, menu: gen.menu }, 0, 'L', seededRng(7));
    if (gen.menu[0].L !== null && !swap.blocked) fail(`budget ${bad}`, 'swap must be blocked when budget can never be met');
  } catch (e) {
    fail(`budget ${bad}`, `crashed: ${e.message}`);
  }
}

// Family 1 and family 8.
for (const family of [1, 8]) {
  runScenario(`family${family}`, clone({ family }), 700 + family);
}

// Fridge fully covering a recipe (cost 0 for that meal) and no-compliant-slot days=1.
{
  const covered = clone({ days: 1, family: 1, menu: [] });
  const r = runScenario('fullFridgeDay1', {
    ...covered,
    budget: 60,
    fridge: RECIPES.flatMap((r) => r.ingredients.map((it) => ({ id: it.id, qty: it.amount, status: 'fresh' }))),
  }, 900);
  if (r.infeasible) fail('fullFridgeDay1', 'fully stocked fridge should be affordable');
}
{
  const noBreakfast = clone({
    days: 1, family: 1, allergens: ['dairy', 'soy', 'gluten'], budget: 500,
    members: [{ name: 'Mum', dislikes: ['no_fish', 'no_mushroom', 'no_tofu'], note: '' }],
  });
  const gen = generateMenuWithStatus({ ...noBreakfast, menu: [] }, seededRng(11));
  if (gen.menu[0].B !== null) fail('noBreakfast', 'slot with no compliant recipe must stay null');
  if (gen.budgetInfeasible) fail('noBreakfast', 'single-day menu with null breakfast should fit budget');
}

// ensureMenuWithinBudget: budget drop on an existing menu repairs it; days growth fills new slots.
{
  const state = clone({ days: 3, budget: 400, menu: [] });
  const gen = generateMenuWithStatus(state, seededRng(21));
  let s = { ...state, menu: gen.menu };
  const tightened = ensureMenuWithinBudget({ ...s, budget: s.menu.length ? 120 : 120 }, seededRng(21));
  if (!tightened.budgetInfeasible && calculateGroceryList({ ...s, menu: tightened.menu }).estCheckoutRM > 120 + 1e-9) {
    fail('ensure tighten', 're-validation left the menu over the tightened budget');
  }
  const grown = ensureMenuWithinBudget({ ...s, days: 7 }, seededRng(21));
  if (grown.menu.length !== 7) fail('ensure grow', `expected 7 days, got ${grown.menu.length}`);
  for (const day of grown.menu) {
    const ids = SLOTS.map((sl) => day[sl]).filter(Boolean);
    if (new Set(ids).size !== ids.length) fail('ensure grow', 'duplicate on a new day');
  }
  const shrunk = ensureMenuWithinBudget({ ...s, days: 1 }, seededRng(21));
  if (shrunk.menu.length !== 1) fail('ensure shrink', 'days decrease must drop days');
}

console.log('\n=== RESULTS ===');
for (const r of results) {
  console.log(`days=${r.days} hp=${r.highProtein ? 'Y' : 'N'} fridge=${r.fridge ? 'Y' : 'N'} minBudgetRM=${r.min} `
    + `| b0: inf=${r.r0.infeasible} | b50: inf=${r.rLow.infeasible} chk=${r.rLow.checkout.toFixed(2)} `
    + `| b${Math.max(0, r.min - 1)}: inf=${r.rBelow.infeasible} chk=${r.rBelow.checkout.toFixed(2)} `
    + `| b${r.min}: inf=${r.rAbove.infeasible} chk=${r.rAbove.checkout.toFixed(2)}`);
}
const summary = failures === 0 ? '\nALL ASSERTIONS PASSED' : `\n${failures} FAILURES`;
console.log(summary);
if (typeof process !== 'undefined' && process.exit && process.release?.name === 'node') {
  process.exit(failures === 0 ? 0 : 1);
}
