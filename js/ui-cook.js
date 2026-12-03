// js/ui-cook.js — full-screen Cook Mode overlay: steps, jump buttons, language switch, scaled ingredients drawer (SPEC_v2.md §4.5)
import { t } from './i18n.js';
import { INGREDIENTS, RECIPES } from './data.js';
import { escapeHtml } from './ui.js';
import { getScaledIngredients } from './logic.js';

const LANGS = ['en', 'zh', 'bm'];
const RECIPE_BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
const STEP_COUNT = 4;

// Max 1 decimal place, trailing ".0" stripped (e.g. 562.5 -> "562.5", 600.0001 -> "600").
export function formatQty(n) {
  return String(Math.round(n * 10) / 10).replace(/\.0$/, '');
}

// Replaces per-person quantities ("90g", "8ml") in step text with family-scaled amounts
// so instructions match the ingredients drawer. A token is rescaled when its number
// equals a recipe ingredient's per-person amount, or when the recipe has exactly one
// ingredient in that unit (e.g. "4ml olive oil"); otherwise it is left untouched.
export function scaleStepText(text, recipe, state) {
  const scaled = getScaledIngredients(recipe, state);
  const byId = new Map(scaled.map((s) => [s.id, s]));
  const entries = recipe.ingredients.flatMap((item) => {
    const unit = INGREDIENTS[item.id]?.unit?.toLowerCase();
    if (unit !== 'g' && unit !== 'ml') return [];
    const s = byId.get(item.id);
    return [{ amount: item.amount, ratio: s.scaledQty / item.amount, unit }];
  });
  return text.replace(/(\d+(?:\.\d+)?)\s?(g|ml)\b/gi, (match, num, unit) => {
    const unitLc = unit.toLowerCase();
    const candidates = entries.filter((e) => e.unit === unitLc);
    const exact = candidates.find((e) => e.amount === Number(num));
    const pick = exact ?? (candidates.length === 1 ? candidates[0] : null);
    return pick ? `${formatQty(Number(num) * pick.ratio)}${unit}` : match;
  });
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

function renderDrawer(recipe, state, open) {
  const lang = state.lang;
  const scaled = getScaledIngredients(recipe, state);
  const items = scaled.map(({ id, scaledQty }) => {
    const ing = INGREDIENTS[id];
    if (!ing) return '';
    return `<li>${escapeHtml(ing.name[lang])} — ${escapeHtml(formatQty(scaledQty))}${escapeHtml(ing.unit)}</li>`;
  }).join('');
  const tools = (recipe.tools?.[lang] || []).map((tool) => `<li>${escapeHtml(tool)}</li>`).join('');
  const hpBadge = state.highProtein
    ? `<span class="badge">${escapeHtml(t(lang, 'cook.highProteinBadge'))}</span>` : '';
  return `<details class="cook-drawer" ${open ? 'open' : ''}>
    <summary>${escapeHtml(t(lang, 'cook.ingredientsDrawer'))}</summary>
    <p class="cook-scaled-for">${escapeHtml(t(lang, 'cook.scaledFor', { family: state.family }))} ${hpBadge}</p>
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
  const recipe = RECIPE_BY_ID.get(cookState.recipeId);
  if (!recipe) {
    overlay.hidden = true;
    overlay.innerHTML = '';
    return;
  }
  const stepIdx = Math.min(Math.max(cookState.stepIdx, 0), STEP_COUNT - 1);
  const stepText = recipe.steps?.[state.lang]?.[stepIdx] ?? recipe.steps.en[stepIdx];
  overlay.innerHTML = `${renderHeader(recipe, state)}
    ${renderStepNav(state, stepIdx)}
    <p class="cook-step">${escapeHtml(scaleStepText(stepText, recipe, state))}</p>
    ${renderDrawer(recipe, state, cookState.ingredientsOpen)}
    ${renderFooter(state, stepIdx)}`;
  overlay.hidden = false;
  overlay.dataset.recipeId = cookState.recipeId;
}

export function bindCookEvents(overlay, getHandlers, getUi) {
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
