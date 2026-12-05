// js/ui.js — app chrome (sidebar / topbar / bottom nav) and view routing (SPEC_v2.md §2, §4)
import { t } from './i18n.js';
import { renderPlanView } from './ui-plan.js';
import { renderMenuView } from './ui-menu.js';
import { renderFridgeView } from './ui-fridge.js';
import { renderGroceriesView } from './ui-groceries.js';
import { renderRecipesView } from './ui-recipes.js';

const TABS = ['plan', 'menu', 'fridge', 'recipes', 'groceries'];
const LANGS = ['en', 'zh', 'bm'];

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

let toastTimer = null;
export function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
}

const langButtons = (state, handlers) => LANGS.map((l) =>
  `<button type="button" class="chip" data-lang="${l}" aria-pressed="${state.lang === l}"
    aria-label="${t(l, `lang.${l}`)}">${t(l, `lang.${l}`)}</button>`).join('');

const renderChrome = (state, handlers) => {
  const nav = (cls) => TABS.map((tab) =>
    `<button type="button" class="tab ${cls}" data-tab="${tab}"
      aria-current="${state.activeTab === tab ? 'page' : 'false'}">${t(state.lang, `nav.${tab}`)}</button>`).join('');

  const brand = `<div><h1 class="app-title">${t(state.lang, 'app.title')}</h1>
    <p class="app-subtitle">${t(state.lang, 'app.subtitle')}</p></div>`;

  const controls = `<div class="lang-row" role="group" aria-label="${t(state.lang, 'lang.label')}">
      ${langButtons(state, handlers)}</div>
    <button type="button" class="secondary" data-action="reset">${t(state.lang, 'btn.reset')}</button>`;

  document.getElementById('sidebar').innerHTML = `${brand}<nav class="side-nav">${nav('side-tab')}</nav>${controls}`;
  document.getElementById('topbar').innerHTML = `${brand}<div class="topbar-controls">${controls}</div>`;
  document.getElementById('bottom-nav').innerHTML = nav('bottom');
};

function renderStub(container, state, key) {
  container.innerHTML = `<section class="card"><h2>${t(state.lang, `${key}.title`)}</h2>
    <p class="muted">${t(state.lang, `${key}.emptyState`)}</p></section>`;
}

export function renderActiveView(state, handlers) {
  const container = document.getElementById('app-main');
  if (state.activeTab === 'plan') {
    renderPlanView(container, state, handlers);
    return;
  }
  if (state.activeTab === 'menu') {
    renderMenuView(container, state, handlers);
    return;
  }
  if (state.activeTab === 'fridge') {
    renderFridgeView(container, state, handlers);
    return;
  }
  if (state.activeTab === 'recipes') {
    renderRecipesView(container, state, handlers);
    return;
  }
  renderGroceriesView(container, state, handlers);
}

export { renderChrome };
export { renderCookMode, bindCookEvents } from './ui-cook.js';
