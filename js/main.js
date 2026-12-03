// js/main.js — app controller: boot, tab switch, language switch, reset (SPEC_v2.md §1–§4)
import { loadState, saveState, resetState } from './store.js';
import { t } from './i18n.js';
import { renderChrome, renderActiveView, showToast } from './ui.js';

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
};

function persist() {
  if (saveState(state) === false) showToast(t(state.lang, 'alert.storageError'));
}

function renderAll() {
  renderChrome(state, handlers);
  renderActiveView(state, handlers);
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
