// js/main.js — app controller: boot, tab switch, language switch, reset (SPEC_v2.md §1–§4)
import { loadState, saveState, resetState } from './store.js';
import { t } from './i18n.js';
import { renderChrome, renderActiveView, renderCookMode, bindCookEvents, showToast } from './ui.js';
import { generateMenu, swapMeal, calculateGroceryList } from './logic.js';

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
  onTabChange(tab) {
    state.activeTab = tab;
    renderAll();
  },
  onLangChange(lang) {
    state.lang = lang;
    document.documentElement.lang = lang;
    persist();
    renderAll();
    if (cookState.recipeId) renderCook();
  },
  onReset() {
    if (!window.confirm(t(state.lang, 'confirm.reset'))) return;
    const fresh = resetState();
    Object.assign(state, fresh);
    persist();
    renderAll();
    showToast(t(state.lang, 'alert.resetDone'));
  },
  onSaveError() {
    showToast(t(state.lang, 'alert.storageError'));
  },
  // Swap/regenerate update the menu, prune stale inCart keys, persist, and re-render Menu (SPEC §5).
  onSwap(dayIdx, slot) {
    const before = state.menu[dayIdx]?.[slot] ?? null;
    const next = swapMeal(state, dayIdx, slot);
    if ((next[dayIdx]?.[slot] ?? null) === before) {
      showToast(t(state.lang, 'alert.noSwapAlternative'));
      return;
    }
    state.menu = next;
    pruneStaleInCart();
    persist();
    renderAll();
  },
  onRegenerate() {
    state.menu = generateMenu(state);
    pruneStaleInCart();
    persist();
    renderAll();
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
  onFridgeAdd({ id, qty, status }) {
    const uid = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    state.fridge.push({ uid, id, qty, status });
    persist();
    renderAll();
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
    persist();
    renderAll();
  },
  // Cart ticks: update inCart, persist, refresh totals (checkbox state is native, no focus loss).
  onToggleCart(id, checked) {
    if (checked) state.inCart[id] = true;
    else delete state.inCart[id];
    persist();
    renderAll();
  },
};

function persist() {
  if (saveState(state) === false) showToast(t(state.lang, 'alert.storageError'));
}

function renderAll() {
  renderChrome(state, handlers);
  renderActiveView(state, handlers);
}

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
renderAll();
