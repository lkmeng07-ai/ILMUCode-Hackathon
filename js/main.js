// js/main.js — app controller: boot, tab switch, language switch, reset (SPEC_v2.md §1–§4)
import { loadState, saveState, resetState } from './store.js';
import { t } from './i18n.js';
import { renderChrome, renderActiveView, showToast } from './ui.js';
import { generateMenu, swapMeal, calculateGroceryList } from './logic.js';

const state = loadState();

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
    // Cook Mode overlay arrives in Phase 4A.
    showToast(t(state.lang, 'menu.btn.cook'));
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
renderAll();
