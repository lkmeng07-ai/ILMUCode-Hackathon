// js/ui-cook.js — full-screen Cook Mode overlay: steps, jump buttons, language switch, scaled ingredients drawer (SPEC_v2.md §4.5)
import { t } from './i18n.js';
import { INGREDIENTS } from './data.js';
import { escapeHtml } from './ui.js';
import { getScaledIngredients, scaleStepQuantities, getRecipeById, getActiveDietModifiers, getEffectiveIngredientQty, OIL_SAUCE_IDS } from './logic.js';
import { getTotalPax } from './ui-recipe-modal.js';
import { displayMemberName, displayMemberNote } from './ui-plan.js';

const LANGS = ['en', 'zh', 'bm'];
const STEP_COUNT = 4;
const MIN_SERVINGS = 1;
const MAX_SERVINGS = 20;

// Live servings ("pax") for the open Cook Mode session: reset to the family headcount each
// time Cook Mode opens for a (different) recipe; adjusted on the fly by the drawer stepper.
let cookServings = MIN_SERVINGS;
let lastCookRecipeId = null;
// Snapshot of the last render, so servings changes can patch the DOM without a full re-render
// (the stepper buttons keep their focus).
let cookCtx = null; // { recipe, state, rawStep, softHint }

// Active member notes as one "Family Kitchen Notes" banner; empty when no notes exist.
function renderKitchenNotes(state) {
  const members = (state.members || []).filter((m) => m.note && m.note.trim());
  if (members.length === 0) return '';
  const pills = members.map((m) =>
    `<span class="pill">${escapeHtml(displayMemberName(m.name, state.lang))}: ${escapeHtml(displayMemberNote(m.note.trim(), state.lang))}</span>`).join('');
  return `<div class="kitchen-notes-banner">
    <h3>${escapeHtml(t(state.lang, 'familyKitchenNotes'))}</h3>
    <div class="pill-row">${pills}</div>
  </div>`;
}

// Max 1 decimal place, trailing ".0" stripped (e.g. 562.5 -> "562.5", 600.0001 -> "600").
export function formatQty(n) {
  return String(Math.round(n * 10) / 10).replace(/\.0$/, '');
}

function renderHeader(recipe, state) {
  const lang = state.lang;
  const langRow = LANGS.map((l) =>
    `<button type="button" class="chip" data-lang="${l}" aria-pressed="${lang === l}"
      aria-label="${escapeHtml(t(l, `lang.${l}`))}">${escapeHtml(t(l, `lang.${l}`))}</button>`).join('');
  return `<header class="cook-header">
    <h2 class="cook-title">${escapeHtml(recipe.name[lang])}</h2>
    <div class="lang-row" role="group" aria-label="${escapeHtml(t(lang, 'lang.label'))}">${langRow}</div>
    <button type="button" class="secondary" data-cook="close">${escapeHtml(t(lang, 'cook.btn.close'))}</button>
  </header>`;
}

function renderStepNav(state, stepIdx) {
  const lang = state.lang;
  const label = t(lang, 'cook.stepProgress', { current: stepIdx + 1, total: STEP_COUNT });
  const jumps = Array.from({ length: STEP_COUNT }, (_, i) =>
    `<button type="button" class="chip" data-cook="jump" data-step="${i}"
      aria-pressed="${i === stepIdx}" aria-label="${escapeHtml(t(lang, 'cook.jumpToStep', { n: i + 1 }))}">${i + 1}</button>`).join('');
  return `<div class="cook-progress" role="progressbar" aria-valuemin="1" aria-valuemax="${STEP_COUNT}"
      aria-valuenow="${stepIdx + 1}" aria-label="${escapeHtml(label)}">
      <div class="fill" style="width: ${((stepIdx + 1) / STEP_COUNT) * 100}%"></div>
    </div>
    <p class="cook-progress-label">${escapeHtml(label)}</p>
    <div class="cook-jumps">${jumps}</div>`;
}

// Main cooking step (of the fixed 4-step flow): the only step the soft-texture hint applies to.
const MAIN_STEP_IDX = 2;

// softTexture member note: extra simmer time appended to the main cooking step.
const SOFT_TEXTURE_HINT = {
  en: ' (Simmer 5 extra mins for soft texture)',
  zh: '（多焖煮 5 分钟至软烂）',
  bm: ' (Reneh 5 minit lagi untuk tekstur lembut)',
};

// Ingredient rows at the current live servings; reduced-tag logic mirrors the drawer render.
function cookIngredientItemsHtml(recipe, state, servings) {
  const lang = state.lang;
  const lessOilSalt = getActiveDietModifiers(state).lessOilSalt;
  const scaled = getScaledIngredients(recipe, state);
  return scaled.map(({ id, scaledQty }) => {
    const ing = INGREDIENTS[id];
    if (!ing) return '';
    // lessOilSalt member note: halve oils/high-sodium sauces and tag them.
    // scaledQty is per state.family people, so rescale to the live pax count.
    const baseQty = (scaledQty / Math.max(1, state.family)) * servings;
    const qty = getEffectiveIngredientQty(id, baseQty, state);
    const reduced = lessOilSalt && OIL_SAUCE_IDS.has(id) && formatQty(qty) !== formatQty(baseQty);
    const tag = reduced ? ` <span class="qty-reduced-tag">-50%</span>` : '';
    return `<li>${escapeHtml(ing.name[lang])} — ${escapeHtml(formatQty(qty))}${escapeHtml(ing.unit)}${tag}</li>`;
  }).join('');
}

function renderDrawer(recipe, state, open) {
  const lang = state.lang;
  const items = cookIngredientItemsHtml(recipe, state, cookServings);
  const tools = (recipe.tools?.[lang] || recipe.tools?.en || []).map((tool) => `<li>${escapeHtml(tool)}</li>`).join('');
  const hpBadge = state.highProtein
    ? `<span class="badge">${escapeHtml(t(lang, 'cook.highProteinBadge'))}</span>` : '';
  return `<details class="cook-drawer" ${open ? 'open' : ''}>
    <summary>${escapeHtml(t(lang, 'cook.ingredientsDrawer'))}</summary>
    <div class="cook-servings-bar">
      <p class="cook-scaled-for"><span class="cook-scaled-for-text">${escapeHtml(t(lang, 'cook.scaledFor', { family: cookServings }))}</span> ${hpBadge}</p>
      <span class="cook-pax-stepper">
        <button type="button" class="cook-pax-btn" data-cook="pax-dec" data-step="-1" ${cookServings <= MIN_SERVINGS ? 'disabled' : ''}
          aria-label="${escapeHtml(t(lang, 'cook.pax.dec'))}">−</button>
        <span class="cook-pax-count">${cookServings}</span>
        <button type="button" class="cook-pax-btn" data-cook="pax-inc" data-step="1" ${cookServings >= MAX_SERVINGS ? 'disabled' : ''}
          aria-label="${escapeHtml(t(lang, 'cook.pax.inc'))}">+</button>
      </span>
    </div>
    <ul class="cook-ingredient-list">${items}</ul>
    <h4>${escapeHtml(t(lang, 'cook.toolsTitle'))}</h4>
    <ul class="cook-tool-list">${tools}</ul>
  </details>`;
}

function renderFooter(state, stepIdx) {
  const lang = state.lang;
  const last = stepIdx === STEP_COUNT - 1;
  return `<footer class="cook-footer">
    <button type="button" class="secondary" data-cook="prev" ${stepIdx === 0 ? 'disabled' : ''}>
      ${escapeHtml(t(lang, 'cook.btn.prev'))}</button>
    <button type="button" data-cook="${last ? 'finish' : 'next'}">
      ${escapeHtml(t(lang, last ? 'cook.btn.done' : 'cook.btn.next'))}</button>
  </footer>`;
}

export function renderCookMode(state, cookState, handlers) {
  const overlay = document.getElementById('cook-overlay');
  const recipe = getRecipeById(state, cookState.recipeId);
  if (!recipe) {
    overlay.hidden = true;
    overlay.innerHTML = '';
    delete overlay.dataset.recipeId;
    return;
  }
  const stepIdx = Math.min(Math.max(cookState.stepIdx, 0), STEP_COUNT - 1);
  // Fresh session whenever Cook Mode opens for a (different) recipe: pax restarts at the
  // family headcount, steps too.
  if (cookState.recipeId !== lastCookRecipeId) {
    lastCookRecipeId = cookState.recipeId;
    cookServings = Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, getTotalPax(state)));
  }
  const stepText = recipe.steps?.[state.lang]?.[stepIdx] ?? recipe.steps?.en?.[stepIdx] ?? '';
  const softHint = (stepIdx === MAIN_STEP_IDX && getActiveDietModifiers(state).softTexture)
    ? SOFT_TEXTURE_HINT[state.lang] || SOFT_TEXTURE_HINT.en
    : '';
  cookCtx = { recipe, state, rawStep: stepText, softHint };
  overlay.innerHTML = `${renderHeader(recipe, state)}
    ${renderStepNav(state, stepIdx)}
    ${renderKitchenNotes(state)}
    <p class="cook-step">${escapeHtml(scaleStepQuantities(stepText, cookServings, state) + softHint)}</p>
    ${renderDrawer(recipe, state, cookState.ingredientsOpen)}
    ${renderFooter(state, stepIdx)}`;
  overlay.hidden = false;
  overlay.dataset.recipeId = cookState.recipeId;
}

export function bindCookEvents(overlay, getHandlers, getUi) {
  // Live servings rescale: patch only the subtitle, ingredient quantities and step text so
  // the stepper buttons keep their focus and the drawer stays open (SPEC §4.5).
  const updateCookServings = () => {
    if (!cookCtx) return;
    const { recipe, state, rawStep, softHint } = cookCtx;
    const lang = state.lang;
    const countEl = overlay.querySelector('.cook-pax-count');
    if (countEl) countEl.textContent = String(cookServings);
    const decBtn = overlay.querySelector('[data-cook="pax-dec"]');
    const incBtn = overlay.querySelector('[data-cook="pax-inc"]');
    if (decBtn) decBtn.disabled = cookServings <= MIN_SERVINGS;
    if (incBtn) incBtn.disabled = cookServings >= MAX_SERVINGS;
    const subtitleEl = overlay.querySelector('.cook-scaled-for-text');
    if (subtitleEl) subtitleEl.textContent = t(lang, 'cook.scaledFor', { family: cookServings });
    const listEl = overlay.querySelector('.cook-ingredient-list');
    if (listEl) listEl.innerHTML = cookIngredientItemsHtml(recipe, state, cookServings);
    const stepEl = overlay.querySelector('.cook-step');
    if (stepEl) stepEl.textContent = scaleStepQuantities(rawStep, cookServings, state) + softHint;
  };

  overlay.addEventListener('click', (e) => {
    const langBtn = e.target.closest('[data-lang]');
    if (langBtn) {
      e.stopPropagation(); // #app's chrome handler also listens for [data-lang]; avoid double dispatch.
      getHandlers().onLangChange(langBtn.dataset.lang);
      return;
    }

    const button = e.target.closest('[data-cook]');
    if (!button) return;
    const action = button.dataset.cook;
    if (action === 'close' || action === 'finish') {
      getHandlers().onCloseCook();
    } else if (action === 'pax-dec' || action === 'pax-inc') {
      // stopPropagation: taps on the stepper must not toggle the drawer's <summary>/<details>.
      e.stopPropagation();
      const step = Number(button.dataset.step) || 0;
      cookServings = Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, cookServings + step));
      updateCookServings();
    } else if (action === 'jump') {
      getUi().cookState.stepIdx = Number(button.dataset.step);
      getHandlers().onCookStepChange();
    } else if (action === 'prev') {
      getUi().cookState.stepIdx = Math.max(0, getUi().cookState.stepIdx - 1);
      getHandlers().onCookStepChange();
    } else if (action === 'next') {
      getUi().cookState.stepIdx = Math.min(STEP_COUNT - 1, getUi().cookState.stepIdx + 1);
      getHandlers().onCookStepChange();
    }
  });
  // Drawer toggle persists its open state across step/lang re-renders without closing the overlay.
  overlay.addEventListener('toggle', (e) => {
    if (e.target.matches('.cook-drawer')) {
      getUi().cookState.ingredientsOpen = e.target.open;
    }
  }, true);
}
