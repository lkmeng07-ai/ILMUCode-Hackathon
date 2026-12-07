// js/main.js — app controller: boot, tab switch, language switch, reset (SPEC_v2.md §1–§4)
import { loadState, saveState, saveStateDebounced, resetState } from './store.js';
import { t } from './i18n.js';
import { renderChrome, renderActiveView, renderCookMode, bindCookEvents, showToast } from './ui.js';
import {
  generateMenuWithStatus,
  swapMealWithStatus,
  ensureMenuWithinBudget,
  calculateGroceryList,
  saveLeftover,
  assignLeftoverToSlot,
  toggleMealCooked,
} from './logic.js';

const state = loadState();

// Cook Mode UI state (not persisted): current recipe, step, and ingredients drawer open state.
const cookState = { recipeId: null, stepIdx: 0, ingredientsOpen: false };

function renderCook() {
  if (cookState.recipeId) renderCookMode(state, cookState, handlers);
  else document.getElementById('cook-overlay').hidden = true;
}

function closeCook() {
  cookState.recipeId = null;
  cookState.stepIdx = 0;
  cookState.ingredientsOpen = false;
  const overlay = document.getElementById('cook-overlay');
  overlay.hidden = true;
  overlay.innerHTML = '';
  delete overlay.dataset.recipeId;
}

const handlers = {
  // Tab change re-renders chrome (aria-current/tab highlight) + the active view.
  onTabChange(tab) {
    state.activeTab = tab;
    renderChrome(state, handlers);
    renderActiveView(state, handlers);
  },
  onLangChange(lang) {
    state.lang = lang;
    document.documentElement.lang = lang;
    persist();
    renderChrome(state, handlers);
    renderActiveView(state, handlers);
    if (cookState.recipeId) renderCook();
  },
  onReset() {
    if (!window.confirm(t(state.lang, 'confirm.reset'))) return;
    const fresh = resetState();
    Object.assign(state, fresh);
    persist();
    renderChrome(state, handlers);
    renderActiveView(state, handlers);
    showToast(t(state.lang, 'alert.resetDone'));
  },
  onSaveError() {
    showToast(t(state.lang, 'alert.storageError'));
  },
  // Swap/regenerate update the menu, prune stale inCart keys, persist, and re-render
  // the active view only — chrome (nav highlight) is unaffected by menu changes (SPEC §5).
  // Both set state.menuLoading (a transient UI flag; store.js never persists it), render the
  // loading state, and yield a frame (rAF + setTimeout) so the browser paints before the
  // synchronous solver runs.
  // The flag also acts as a spam-click guard: a second click while a solve is pending is ignored.
  onSwap(dayIdx, slot) {
    const day = Number(dayIdx);
    if (state.menuLoading) return;
    state.menuLoading = { type: 'swap', dayIdx: day, slot };
    renderActiveView(state, handlers);
    // rAF + setTimeout(…,0) yields a full frame so the loading card and its CSS
    // animation paint before the synchronous swap solver runs.
    requestAnimationFrame(() => {
      setTimeout(() => {
        const before = state.menu[day]?.[slot] ?? null;
        let result;
        try {
          result = swapMealWithStatus(state, day, slot);
        } finally {
          state.menuLoading = null;
        }
        const unchanged = (result.menu[day]?.[slot] ?? null) === before;
        if (result.blocked || unchanged) {
          showToast(t(state.lang, result.blocked ? 'alert.swapBlockedBudget' : 'alert.noSwapAlternative'));
          renderActiveView(state, handlers);
          return;
        }
        state.menu = result.menu;
        pruneStaleInCart();
        persist();
        renderActiveView(state, handlers);
      }, 0);
    });
  },
  onRegenerate() {
    if (state.menuLoading) return;
    state.menuLoading = { type: 'regenerate' };
    renderActiveView(state, handlers);
    setTimeout(() => {
      try {
        applyMenuStatus(generateMenuWithStatus(state));
      } finally {
        state.menuLoading = null;
      }
      pruneStaleInCart();
      persist();
      renderActiveView(state, handlers);
      showToast(t(state.lang, 'alert.menuGenerated'));
    }, 0);
  },
  onOpenCook(recipeId) {
    cookState.recipeId = recipeId;
    cookState.stepIdx = 0;
    cookState.ingredientsOpen = false;
    renderCook();
  },
  onCloseCook() {
    closeCook();
  },
  onCookStepChange() {
    renderCook();
  },
  // Fridge CRUD: entries keep { uid, id, qty, status } so logic.js and Menu pills read `id` (SPEC §4.3, §5).
  // Stock changes move the checkout, so the menu is re-validated against the budget after every
  // add/delete (qty/status edits re-validate on the next view render to keep the focused input).
  onFridgeAdd({ id, qty, status }) {
    const uid = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    state.fridge.push({ uid, id, qty, status });
    if (state.menu.length > 0) applyMenuStatus(ensureMenuWithinBudget(state));
    persist();
    renderActiveView(state, handlers);
  },
  // Focus rule: qty edits mutate state + save without re-rendering the focused input.
  onFridgeQtyChange(uid, qty) {
    const entry = state.fridge.find((f) => f.uid === uid);
    if (!entry) return;
    entry.qty = qty;
    persist();
  },
  onFridgeStatusChange(uid, status) {
    const entry = state.fridge.find((f) => f.uid === uid);
    if (!entry) return;
    entry.status = status;
    persist();
  },
  onFridgeDelete(uid) {
    state.fridge = state.fridge.filter((f) => f.uid !== uid);
    if (state.menu.length > 0) applyMenuStatus(ensureMenuWithinBudget(state));
    persist();
    renderActiveView(state, handlers);
  },
  // Cart ticks: update inCart, persist, refresh the view totals (checkbox state is
  // native, no focus loss). Debounced save is not used here — this is a click action.
  onToggleCart(id, checked) {
    if (checked) state.inCart[id] = true;
    else delete state.inCart[id];
    persist();
    renderActiveView(state, handlers);
  },
  // Rich menu actions: choose-dish, leftovers and cooked flags (SPEC_v2.md §4.2, §4.3).
  onChooseDish(dayIdx, slot, recipeId) {
    // Recipes view can assign before any menu exists: grow the menu to fit the chosen day.
    if (!Array.isArray(state.menu)) state.menu = [];
    while (state.menu.length <= dayIdx) {
      state.menu.push({ B: null, L: null, D: null });
    }
    state.menu[dayIdx][slot] = { recipeId, isLeftover: false, cooked: false };
    persist();
    renderActiveView(state, handlers);
  },
  onSaveLeftover(_dayIdx, _slot, recipeId, portions) {
    const saved = portions === undefined ? 2 : portions;
    Object.assign(state, saveLeftover(state, recipeId, saved));
    persist();
    showToast(t(state.lang, 'menu.leftoverSavedToast', { n: state.leftovers[state.leftovers.length - 1].portions }));
    renderActiveView(state, handlers);
  },
  onToggleCooked(dayIdx, slot) {
    const wasCooked = state.menu[dayIdx]?.[slot]?.cooked === true;
    Object.assign(state, toggleMealCooked(state, dayIdx, slot));
    persist();
    if (!wasCooked) showToast(t(state.lang, 'menu.markedCookedToast'));
    renderActiveView(state, handlers);
  },
  onAddLeftover(recipeId, portions) {
    Object.assign(state, saveLeftover(state, recipeId, portions));
    persist();
    renderActiveView(state, handlers);
  },
  onDeleteLeftover(uid) {
    state.leftovers = (state.leftovers || []).filter((lo) => lo.uid !== uid);
    persist();
    renderActiveView(state, handlers);
  },
  onAssignLeftover(uid, dayIdx, slot) {
    Object.assign(state, assignLeftoverToSlot(state, uid, dayIdx, slot));
    persist();
    showToast(t(state.lang, 'fridge.leftoverAssignedToast'));
    renderActiveView(state, handlers);
  },
  // Custom recipe creator (Recipes view): the ui-recipes modal builds a normalized
  // RECIPES-shaped entry; here it only needs to be appended, saved and re-rendered.
  onCreateRecipe(recipe) {
    if (!Array.isArray(state.customRecipes)) state.customRecipes = [];
    state.customRecipes.push(recipe);
    persist();
    showToast(t(state.lang, 'create.toast.saved'));
    renderActiveView(state, handlers);
  },
  // Edit keeps the recipe's identity (same id, isCustom: true) so menu slots and
  // leftovers referencing it stay attached after the update.
  onUpdateCustomRecipe(recipeId, updatedData) {
    const idx = state.customRecipes.findIndex((r) => r.id === recipeId);
    if (idx === -1) return;
    state.customRecipes[idx] = { ...updatedData, id: recipeId, isCustom: true };
    persist();
    showToast(t(state.lang, 'recipeUpdatedToast'));
    renderActiveView(state, handlers);
  },
  // Deleting a custom recipe also clears any menu slot or leftover that still points
  // at it, so the plan never renders a dangling recipeId.
  onDeleteCustomRecipe(recipeId) {
    state.customRecipes = state.customRecipes.filter((r) => r.id !== recipeId);
    for (const day of state.menu || []) {
      if (!day) continue;
      for (const slot of ['B', 'L', 'D']) {
        if (day[slot]?.recipeId === recipeId || day[slot] === recipeId) day[slot] = null;
      }
    }
    state.leftovers = (state.leftovers || []).filter((lo) => lo.recipeId !== recipeId);
    persist();
    showToast(t(state.lang, 'recipeDeletedToast'));
    renderActiveView(state, handlers);
  },
};

// Copy a solver result onto state: menu plus the budget-infeasible status the Menu view reads.
function applyMenuStatus({ menu, budgetInfeasible, minBudgetRM }) {
  state.menu = menu;
  state.budgetInfeasible = budgetInfeasible;
  state.minBudgetRM = minBudgetRM;
}

function persist() {
  if (saveState(state) === false) showToast(t(state.lang, 'alert.storageError'));
}

// Flush any pending debounced save (plan sliders/chips) before the page unloads.
window.addEventListener('pagehide', () => { saveState(state); });

// Regeneration/swap removes inCart keys no longer in the grocery list (SPEC §5 State Cleanup).
function pruneStaleInCart() {
  const valid = new Set(calculateGroceryList(state).items.map((i) => i.id));
  for (const key of Object.keys(state.inCart)) {
    if (!valid.has(key)) delete state.inCart[key];
  }
}

function bindChromeEvents() {
  const root = document.getElementById('app');

  root.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) { handlers.onTabChange(tab.dataset.tab); return; }

    const lang = e.target.closest('[data-lang]');
    if (lang) { handlers.onLangChange(lang.dataset.lang); return; }

    const action = e.target.closest('[data-action="reset"]');
    if (action) handlers.onReset();
  });
}

document.documentElement.lang = state.lang;
bindChromeEvents();
bindCookEvents(
  document.getElementById('cook-overlay'),
  () => handlers,
  () => ({ cookState })
);
// Escape closes Cook Mode (SPEC §4.5); overlay is aria-modal so this is the keyboard exit path.
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && cookState.recipeId) closeCook();
});
// Boot: chrome renders once here; afterwards only tab/lang/reset re-render it.
renderChrome(state, handlers);
renderActiveView(state, handlers);
