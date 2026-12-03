// js/main.js — app controller: boot, tab switch, language switch, reset (SPEC_v2.md §1–§4)
import { loadState, saveState, saveStateDebounced, resetState } from './store.js';
import { t } from './i18n.js';
import { renderChrome, renderActiveView, renderCookMode, bindCookEvents, showToast } from './ui.js';
import { generateMenuWithStatus, swapMealWithStatus, ensureMenuWithinBudget, calculateGroceryList } from './logic.js';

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
  document.getElementById('cook-overlay').hidden = true;
  document.getElementById('cook-overlay').innerHTML = '';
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
  onSwap(dayIdx, slot) {
    const before = state.menu[dayIdx]?.[slot] ?? null;
    const { menu: next, blocked } = swapMealWithStatus(state, dayIdx, slot);
    if (blocked || (next[dayIdx]?.[slot] ?? null) === before) {
      showToast(t(state.lang, blocked ? 'alert.swapBlockedBudget' : 'alert.noSwapAlternative'));
      return;
    }
    state.menu = next;
    pruneStaleInCart();
    persist();
    renderActiveView(state, handlers);
  },
  onRegenerate() {
    applyMenuStatus(generateMenuWithStatus(state));
    pruneStaleInCart();
    persist();
    renderActiveView(state, handlers);
    showToast(t(state.lang, 'alert.menuGenerated'));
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
