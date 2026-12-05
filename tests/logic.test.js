// Acceptance tests for the pure logic engine (SPEC_v2.md §8, tests 1-6)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RECIPES, INGREDIENTS } from '../js/data.js';
import {
  DISLIKE_MAP, PROTEIN_SCALE_IDS, isRecipeCompliant, getCompliantRecipes,
  generateMenu, swapMeal, getScaledIngredients, calculateGroceryList, calculateMenuSummary,
  scaleStepQuantities,
} from '../js/logic.js';

const SLOTS = ['B', 'L', 'D'];

const BASE = {
  days: 3, family: 4, budget: 300, weight: 60, proteinMult: 1.8, highProtein: false,
  allergens: [], cuisines: ['C', 'W', 'K', 'J', 'H'], goals: [],
  members: [], fridge: [], inCart: {}, menu: null,
};

const clone = (over) => JSON.parse(JSON.stringify({ ...BASE, ...over }));
const findItem = (list, id) => list.find((i) => i.id === id);
const findItemOrThrow = (list, id) => {
  const item = findItem(list, id);
  assert.ok(item, `expected item ${id} in grocery list`);
  return item;
};
const recipeById = (id) => RECIPES.find((r) => r.id === id);
const carriesAllergen = (recipeId, allergen) =>
  recipeById(recipeId).ingredients.some((item) => INGREDIENTS[item.id].allergens.includes(allergen));
const mealIds = (state) => state.menu.flatMap((day) => SLOTS.map((s) => day[s])).filter((id) => id !== null);
// Deterministic rng: tiny jitter so scoring order is stable and recipe order decides ties.
const rngHi = () => 0.01;

test('selecting any allergen yields 0 compliant recipes and 0 meals containing it', () => {
  for (const allergen of ['seafood', 'soy', 'gluten']) {
    const state = clone({ allergens: [allergen] });
    const compliant = getCompliantRecipes(state);
    for (const r of RECIPES) {
      assert.equal(isRecipeCompliant(r, state), !carriesAllergen(r.id, allergen), `${allergen}: ${r.id} compliance mismatch`);
    }
    for (const r of compliant) {
      assert.ok(!carriesAllergen(r.id, allergen), `${allergen}: compliant recipe ${r.id} carries it`);
    }
    // meals whose recipes carry the allergen must be blocked out of the grocery list
    const withMenu = clone({ allergens: [allergen], menu: [
      { B: 'r13', L: 'r3', D: 'r6' },
      { B: 'r11', L: 'r15', D: 'r16' },
    ] });
    const expectedBlocked = new Set(mealIds(withMenu).filter((id) => carriesAllergen(id, allergen)));
    assert.ok(expectedBlocked.size > 0, `${allergen}: test menu has no carriers`);
    const grocery = calculateGroceryList(withMenu);
    for (const ingId of grocery.items.map((i) => i.id)) {
      assert.ok(!INGREDIENTS[ingId].allergens.includes(allergen), `${allergen}: grocery contains ${ingId}`);
    }
    // r13 (chicken/quinoa/veggies only) survives all three allergen blocks
    assert.ok(grocery.items.some((i) => i.id === 'chicken'), `${allergen}: non-blocked meal r13 was dropped`);
    const allIngredients = new Set(mealIds(withMenu).filter((id) => !expectedBlocked.has(id))
      .flatMap((id) => recipeById(id).ingredients.map((item) => item.id)));
    assert.ok(grocery.items.every((i) => allIngredients.has(i.id)), `${allergen}: grocery has stray ingredients`);
  }
});

test('no_mushroom excludes r5, r9, r15, r21; no_fish excludes r3, r6, r11', () => {
  const noMushroom = clone({ members: [{ name: 'Child', dislikes: ['no_mushroom'], note: '' }] });
  const allowedMushroom = getCompliantRecipes(noMushroom).map((r) => r.id);
  for (const id of ['r5', 'r9', 'r15', 'r21']) assert.ok(!allowedMushroom.includes(id), `${id} must be excluded by no_mushroom`);
  assert.ok(allowedMushroom.includes('r1'), 'r1 should stay allowed');
  assert.equal(allowedMushroom.length, 20);

  const noFish = clone({ members: [{ name: 'Mum', dislikes: ['no_fish'], note: '' }] });
  const allowedFish = getCompliantRecipes(noFish).map((r) => r.id);
  for (const id of ['r3', 'r6', 'r11']) assert.ok(!allowedFish.includes(id), `${id} must be excluded by no_fish`);
  assert.ok(allowedFish.includes('r1'), 'r1 should stay allowed');

  // union across two members blocks both sets at once
  const union = clone({ members: [
    { name: 'Child', dislikes: ['no_mushroom'], note: '' },
    { name: 'Mum', dislikes: ['no_fish'], note: '' },
  ] });
  const allowedUnion = getCompliantRecipes(union).map((r) => r.id);
  for (const id of ['r5', 'r9', 'r15', 'r3', 'r6', 'r11']) {
    assert.ok(!allowedUnion.includes(id), `${id} should be excluded by the union`);
  }
  assert.equal(allowedUnion.length, 17);
});

test('fridge 300g chicken, menu need 600g -> fridgeUsed 300, shortfall 300, packs 1', () => {
  // r7 (140) + r13 (140) + r1 (150) + r17 (130) = 560/person... exact 600: r1 + r7 = 290, r13 + r17 = 270 -> use family 2 with 150+150 (r1 twice = 300*2 = 600)
  const state = clone({ days: 1, family: 2, menu: [{ B: 'r1', L: null, D: 'r1' }], fridge: [{ id: 'chicken', qty: 300, status: 'fresh' }] });
  const chicken = findItemOrThrow(calculateGroceryList(state).items, 'chicken');
  assert.ok(Math.abs(chicken.totalNeeded - 600) < 1e-9, `chicken need should be 600, got ${chicken.totalNeeded}`);
  assert.equal(chicken.fridgeUsed, 300);
  assert.ok(Math.abs(chicken.shortfall - 300) < 1e-9, `shortfall should be 300, got ${chicken.shortfall}`);
  assert.equal(chicken.packs, 1); // 300g -> one 500g pack
  assert.ok(Math.abs(chicken.costRM - 18) < 1e-9, `one pack should cost RM18, got ${chicken.costRM}`);
});

test('two meals sharing chicken deduct 300g fridge stock once globally', () => {
  // family 2, r7 (140) + r1 (150) -> 580g need; fridge 300 -> used ONCE, never 600
  const state = clone({ days: 1, family: 2, menu: [{ B: 'r7', L: 'r1', D: null }], fridge: [{ id: 'chicken', qty: 300, status: 'fresh' }] });
  const chicken = findItemOrThrow(calculateGroceryList(state).items, 'chicken');
  assert.ok(Math.abs(chicken.totalNeeded - 580) < 1e-9, `need should be 580, got ${chicken.totalNeeded}`);
  assert.equal(chicken.fridgeUsed, 300); // 300 once, never 300 per meal (which would leave 0 shortfall)
  assert.ok(Math.abs(chicken.shortfall - 280) < 1e-9, `shortfall should be 280, got ${chicken.shortfall}`);
  assert.equal(chicken.packs, 1);
  // no double deduction: with an empty fridge the shortfall is the full 580g need
  const noFridge = clone({ days: 1, family: 2, menu: [{ B: 'r7', L: 'r1', D: null }], fridge: [] });
  const chickenNoFridge = findItemOrThrow(calculateGroceryList(noFridge).items, 'chicken');
  assert.ok(Math.abs(chickenNoFridge.shortfall - 580) < 1e-9, 'no-fridge shortfall should be the full need');
  assert.ok(Math.abs(chicken.shortfall - (chickenNoFridge.shortfall - 300)) < 1e-9, 'fridge stock credited exactly once');
});

test('highProtein scales only the 7 PROTEIN_SCALE_IDS by clamp(mult/1.8*1.35, 1.35, 1.95)', () => {
  assert.equal(PROTEIN_SCALE_IDS.length, 7);
  for (const mult of [1.2, 1.8, 2.0, 2.2]) {
    const factor = Math.min(1.95, Math.max(1.35, (mult / 1.8) * 1.35));
    const state = clone({ family: 3, proteinMult: mult, highProtein: true });
    const byId = Object.fromEntries(getScaledIngredients(recipeById('r1'), state).map((s) => [s.id, s]));
    assert.ok(Math.abs(byId.chicken.scaledQty - 150 * 3 * factor) < 1e-9, `mult ${mult} chicken scale mismatch`);
    assert.ok(byId.chicken.isScaled);
    for (const other of ['rice', 'spinach', 'carrot', 'ginger', 'soysauce']) {
      assert.ok(Math.abs(byId[other].scaledQty - byId[other].baseQty) < 1e-9, `${other} must stay 1.0x at mult ${mult}`);
      assert.ok(!byId[other].isScaled);
    }
    const off = getScaledIngredients(recipeById('r1'), clone({ family: 3, proteinMult: mult, highProtein: false }));
    for (const s of off) {
      assert.ok(Math.abs(s.scaledQty - s.baseQty) < 1e-9);
      assert.ok(!s.isScaled);
    }
  }
  // clamps: mult 1.2 -> 0.9 clamps up to 1.35; mult 2.2 -> 1.65 stays below 1.95
  assert.ok(Math.abs(Math.min(1.95, Math.max(1.35, (1.2 / 1.8) * 1.35)) - 1.35) < 1e-12);
  assert.ok(Math.abs(Math.min(1.95, Math.max(1.35, (2.2 / 1.8) * 1.35)) - 1.65) < 1e-12);
  // base + added protein: only protein ids contribute the added amount
  const state = clone({ days: 1, family: 2, menu: [{ B: 'r12', L: 'r12', D: 'r12' }] });
  const on = calculateMenuSummary(clone({ ...state, highProtein: true }));
  const off = calculateMenuSummary(state);
  assert.ok(on.perPersonDaily.protein > off.perPersonDaily.protein, 'highProtein must add protein');
  assert.ok(Math.abs(on.perPersonDaily.baseProtein - off.perPersonDaily.protein) < 1e-9, 'baseProtein must ignore the factor');
  assert.ok(Math.abs(on.perPersonDaily.addedProtein - (on.perPersonDaily.protein - on.perPersonDaily.baseProtein)) < 1e-9);
});

test('float-noise guard: exact pack multiples do not round up to an extra pack', () => {
  // tofu: 2 x r2 (150 each), family 2, mult 2.0 -> 900.00000000000011g vs 300g packs -> 3, not 4
  const tofuState = clone({ days: 1, family: 2, proteinMult: 2.0, highProtein: true, menu: [{ B: null, L: 'r2', D: 'r2' }] });
  const tofu = findItemOrThrow(calculateGroceryList(tofuState).items, 'tofu');
  assert.ok(tofu.totalNeeded > 900 && tofu.totalNeeded - 900 < 1e-9, `expected noisy 900+eps, got ${tofu.totalNeeded}`);
  assert.equal(tofu.packs, 3);
  // chicken: 15 x r17 (130 each), family 2, mult 2.0 -> 5850.0000000000009g vs 500g packs -> 12, not 13
  const chickenState = clone({
    days: 5, family: 2, proteinMult: 2.0, highProtein: true,
    menu: Array.from({ length: 5 }, () => ({ B: 'r17', L: 'r17', D: 'r17' })),
  });
  const chicken = findItemOrThrow(calculateGroceryList(chickenState).items, 'chicken');
  assert.ok(chicken.totalNeeded > 5850 && chicken.totalNeeded - 5850 < 1e-9, `expected noisy 5850+eps, got ${chicken.totalNeeded}`);
  assert.equal(chicken.packs, 12);
  // plain 0.3+0.3+0.4 style: 3 x r3 lemon (0.3) family 3 -> 2.7 vs 3-pack -> 1 pack
  const lemonState = clone({ days: 3, family: 3, menu: [{ B: null, L: null, D: 'r3' }, { B: null, L: null, D: 'r3' }, { B: null, L: null, D: 'r3' }] });
  const lemon = findItemOrThrow(calculateGroceryList(lemonState).items, 'lemon');
  assert.ok(Math.abs(lemon.shortfall - 2.7) < 1e-9);
  assert.equal(lemon.packs, 1);
  // exact boundary without noise: eggs r2+r9+r12, family 2 -> 10 eggs = one 10-pack
  const eggsState = clone({ days: 1, family: 2, menu: [{ B: 'r9', L: 'r2', D: 'r12' }] });
  const eggs = findItemOrThrow(calculateGroceryList(eggsState).items, 'eggs');
  assert.equal(eggs.totalNeeded, 10);
  assert.equal(eggs.packs, 1);
  // fridge float dust: need 600, fridge 599.999999999 -> shortfall < 1e-6 means fully covered, no item
  const dustState = clone({ days: 1, family: 2, menu: [{ B: 'r1', L: null, D: 'r1' }], fridge: [{ id: 'chicken', qty: 599.999999999, status: 'fresh' }] });
  assert.ok(!findItem(calculateGroceryList(dustState).items, 'chicken'), 'float dust must not create a phantom pack');
});

test('adding an allergen after menu generation excludes the now-blocked meal from calculateGroceryList', () => {
  // r12 (tofu+eggs) is blocked by soy; r13 (chicken bowl) and r16 (yogurt oats) are not.
  const before = clone({ days: 1, family: 2, menu: [{ B: 'r12', L: 'r13', D: 'r16' }] });
  const beforeIds = calculateGroceryList(before).items.map((i) => i.id);
  assert.ok(beforeIds.includes('tofu'), 'tofu should be listed before the allergen is added');
  assert.ok(beforeIds.includes('yogurt'), 'yogurt should be listed before the allergen is added');

  const after = clone({ days: 1, family: 2, allergens: ['soy'], menu: [{ B: 'r12', L: 'r13', D: 'r16' }] });
  const afterIds = calculateGroceryList(after).items.map((i) => i.id);
  assert.ok(!afterIds.includes('tofu'), 'blocked meal r12 leaked tofu into groceries');
  assert.ok(!afterIds.includes('eggs'), 'blocked meal r12 leaked eggs into groceries');
  assert.ok(!afterIds.includes('spinach'), 'blocked meal r12 leaked spinach into groceries');
  assert.ok(afterIds.includes('yogurt'), 'r16 is not blocked by soy and must stay listed');
  assert.ok(afterIds.includes('chicken'), 'r13 chicken should still be listed');
  const allowedIngredients = new Set([...recipeById('r13').ingredients, ...recipeById('r16').ingredients]
    .map((item) => item.id));
  assert.ok(afterIds.every((id) => allowedIngredients.has(id)), 'only r13/r16 ingredients may remain');
  const summary = calculateMenuSummary(after);
  assert.ok(summary.perPersonDaily.protein > 0, 'summary should still count the non-blocked meals');
  // menuValue drops when a meal is blocked
  const summaryBefore = calculateMenuSummary(before);
  assert.ok(summary.menuValueRM < summaryBefore.menuValueRM, 'blocked meal must reduce menu value');
});

test('generateMenu fills state.days days with B/L/D and swaps change one slot without mutation', () => {
  const state = clone({ days: 3, family: 4, fridge: [{ id: 'chicken', qty: 500, status: 'eat_first' }] });
  const menu = generateMenu(state, rngHi);
  assert.equal(menu.length, 3);
  for (const day of menu) {
    assert.deepEqual(Object.keys(day).sort(), ['B', 'D', 'L']);
    for (const slot of SLOTS) {
      assert.ok(day[slot] === null || recipeById(day[slot]), `invalid recipe id ${day[slot]}`);
      if (day[slot] !== null) assert.ok(isRecipeCompliant(recipeById(day[slot]), state), `${day[slot]} must be compliant`);
    }
  }
  // tightly filtered day: only r22/r24 survive as breakfast-capable, menu still fills
  const tightBreakfast = clone({
    days: 1, family: 1, allergens: ['dairy', 'soy', 'gluten'],
    members: [{ name: 'Mum', dislikes: ['no_fish', 'no_mushroom', 'no_tofu'], note: '' }],
  });
  const tightIds = getCompliantRecipes(tightBreakfast).map((r) => r.id);
  const tightB = RECIPES.filter((r) => tightIds.includes(r.id) && r.slots.includes('B')).map((r) => r.id);
  assert.deepEqual(tightB, ['r22', 'r24'], 'exactly two breakfast recipes survive these filters');
  const bfMenu = generateMenu(tightBreakfast, rngHi);
  assert.equal(bfMenu.length, 1);
  assert.ok(tightB.includes(bfMenu[0].B), 'breakfast slot should be filled from the surviving candidates');

  // swap changes only the target slot and never mutates the input state
  const withMenu = clone({ ...state, menu });
  const before0 = { ...menu[0] };
  const swapped = swapMeal(withMenu, 0, 'L', rngHi);
  assert.notEqual(swapped[0].L, before0.L, 'swap must pick a different recipe');
  assert.ok(isRecipeCompliant(recipeById(swapped[0].L), state), 'swapped-in recipe must be compliant');
  assert.equal(swapped[0].B, before0.B);
  assert.equal(swapped[0].D, before0.D);
  assert.deepEqual(withMenu.menu, menu, 'swapMeal must not mutate input state');
  assert.equal(swapped.length, menu.length);
  assert.ok(swapped[0].L === null || swapped[0].L !== withMenu.menu[0].L);
  // swapping an empty slot fills it (>= 2 lunch candidates exist)
  const filled = swapMeal(clone({ ...state, menu: [{ B: null, L: null, D: null }] }), 0, 'L', rngHi);
  assert.ok(filled[0].L, 'swapping an empty slot should fill it');
});

test('generateMenu stays within budget with reasonable daily protein (4 people, 3 days, RM 300)', () => {
  // default settings, no fridge items; deterministic rng keeps the scenario reproducible
  const state = clone({});
  const menu = generateMenu({ ...state, menu: [] }, rngHi);
  const grocery = calculateGroceryList({ ...state, menu });
  assert.ok(grocery.estCheckoutRM <= 300, `estCheckout ${grocery.estCheckoutRM} exceeds the RM 300 budget`);
  assert.ok(grocery.estCheckoutRM > 0, 'checkout should still buy real groceries');
  const summary = calculateMenuSummary({ ...state, menu });
  // ~95-120g observed across seeds; a floor of 60g keeps the menu protein-meaningful
  assert.ok(summary.perPersonDaily.protein >= 60,
    `per-person daily protein ${summary.perPersonDaily.protein} is unreasonably low`);
  // every meal is still filled and compliant under the default profile
  for (const day of menu) {
    for (const slot of SLOTS) {
      assert.ok(day[slot], `slot ${slot} should be filled when affordable recipes exist`);
      assert.ok(isRecipeCompliant(recipeById(day[slot]), state), `${day[slot]} must be compliant`);
    }
  }
});

test('swapMeal never assigns a recipe already used in another slot of the same day', () => {
  // repeated swaps across all slots of one day: the day must stay duplicate-free
  let state = clone({ days: 1, family: 2, menu: [{ B: 'r11', L: 'r7', D: 'r13' }] });
  for (let i = 0; i < 30; i += 1) {
    const slot = SLOTS[i % SLOTS.length];
    const rng = () => ((i * 37) % 100) / 100;
    state = { ...state, menu: swapMeal(state, 0, slot, rng) };
    const ids = SLOTS.map((s) => state.menu[0][s]).filter((id) => id !== null);
    assert.equal(new Set(ids).size, ids.length, `duplicate recipe on day after swap ${i} (${slot}): ${ids.join(',')}`);
  }

  // exhausted day: only r22 and r24 fit breakfast (dairy+soy+gluten + fish/mushroom/tofu dislikes);
  // with r22 already on lunch, swapping the r24 breakfast has no distinct alternative
  // and must leave the slot as-is
  const exhausted = clone({
    days: 1, family: 2, allergens: ['dairy', 'soy', 'gluten'],
    members: [{ name: 'Mum', dislikes: ['no_fish', 'no_mushroom', 'no_tofu'], note: '' }],
    menu: [{ B: 'r24', L: 'r22', D: null }],
  });
  const unchanged = swapMeal(exhausted, 0, 'B', rngHi);
  assert.equal(unchanged[0].B, 'r24', 'swap must keep the current recipe when every alternative duplicates a same-day meal');
  assert.deepEqual(unchanged, exhausted.menu, 'no-alternative swap must return the menu unchanged');
});

test('DISLIKE_MAP constants and grocery-list fields follow SPEC', () => {
  assert.deepEqual(DISLIKE_MAP.no_beef, ['leanbeef']);
  assert.equal(DISLIKE_MAP.no_mushroom.length, 1);

  // a fully covered ingredient disappears from the list; menuValue still counts the whole menu's need
  const covered = clone({ days: 1, family: 1, menu: [{ B: 'r7', L: null, D: null }], fridge: [{ id: 'chicken', qty: 140, status: 'fresh' }] });
  const coveredList = calculateGroceryList(covered);
  assert.ok(!findItem(coveredList.items, 'chicken'), 'covered item must not appear');
  assert.ok(Math.abs(coveredList.menuValueRM - 8.11) < 1e-9, `menuValue should be 8.11, got ${coveredList.menuValueRM}`);
  assert.ok(coveredList.estCheckoutRM > 0, 'r7 still needs its other ingredients');
  assert.equal(coveredList.inCartRM, 0);
  assert.ok(Math.abs(coveredList.remainingRM - coveredList.estCheckoutRM) < 1e-9);

  // fridge covering every ingredient of the menu empties the list completely
  const r7 = recipeById('r7');
  const fullFridge = clone({
    days: 1, family: 1, menu: [{ B: 'r7', L: null, D: null }],
    fridge: r7.ingredients.map((item) => ({ id: item.id, qty: item.amount, status: 'fresh' })),
  });
  const fullList = calculateGroceryList(fullFridge);
  assert.equal(fullList.items.length, 0);
  assert.equal(fullList.estCheckoutRM, 0);
  assert.equal(fullList.remainingRM, 0);

  // inCart tally, remaining, aisle grouping, item fields
  const state = clone({ days: 1, family: 2, menu: [{ B: 'r7', L: null, D: null }], inCart: { chicken: true } });
  const list = calculateGroceryList(state);
  const chicken = findItemOrThrow(list.items, 'chicken');
  assert.equal(chicken.aisle, 'M');
  assert.ok(list.byAisle.M && list.byAisle.M.some((i) => i.id === 'chicken'), 'chicken should group under aisle M');
  assert.ok(Math.abs(list.inCartRM - 18) < 1e-9);
  assert.ok(Math.abs(list.remainingRM - (list.estCheckoutRM - list.inCartRM)) < 1e-9);
  assert.ok(Math.abs(list.menuValueRM - 16.22) < 1e-9, `menuValue should be 16.22, got ${list.menuValueRM}`);
  for (const field of ['id', 'aisle', 'packs', 'packQty', 'unit', 'costRM', 'totalNeeded', 'fridgeUsed', 'shortfall']) {
    assert.ok(chicken[field] !== undefined, `item field ${field} missing`);
  }
  // summary budget math
  const summary = calculateMenuSummary(state);
  assert.ok(Math.abs(summary.budgetRemainingRM - (300 - summary.estCheckoutRM)) < 1e-9);
  assert.ok(Math.abs(summary.proteinTarget - 60 * 1.8) < 1e-12);
  assert.ok(summary.perPersonDaily.kcal > 0 && summary.perPersonDaily.carbs > 0 && summary.perPersonDaily.fat > 0);
  assert.ok(Math.abs(summary.perPersonDaily.addedProtein) < 1e-12, 'addedProtein is 0 when highProtein is off');
});

test('scaleStepQuantities scales unit-suffixed amounts and leaves everything else alone', () => {
  assert.equal(scaleStepQuantities('', 4), '');
  assert.equal(scaleStepQuantities(null, 4), null);
  assert.equal(scaleStepQuantities('Heat 200°C for 10 min', 4), 'Heat 200°C for 10 min');
  assert.equal(scaleStepQuantities('Simmer 8 minutes, then rest 5 minit', 3),
    'Simmer 8 minutes, then rest 5 minit');

  assert.equal(scaleStepQuantities('Add 350g flour', 2), 'Add 700g flour');
  assert.equal(scaleStepQuantities('Add 350 g flour', 2), 'Add 700 g flour');
  assert.equal(scaleStepQuantities('Drizzle 4ml oil and 1.5 tbsp sesame', 2), 'Drizzle 8ml oil and 3 tbsp sesame');
  assert.equal(scaleStepQuantities('2 cups rice, 3 cloves garlic', 3), '6 cups rice, 9 cloves garlic');
  assert.equal(scaleStepQuantities('Add 90g糙米 and 8ml低钠酱油', 2), 'Add 180g糙米 and 16ml低钠酱油');
  assert.equal(scaleStepQuantities('加入100克鸡肉，2汤匙酱油', 3), '加入300克鸡肉，6汤匙酱油');
  assert.equal(scaleStepQuantities('Tambah 2 ulas bawang putih', 4), 'Tambah 8 ulas bawang putih');
  assert.equal(scaleStepQuantities('1.5 cups oats', 3), '4.5 cups oats');
  assert.equal(scaleStepQuantities('Use 2l stock', 2), 'Use 4l stock');
  assert.equal(scaleStepQuantities('5kg potatoes', 2), '10kg potatoes');
});
