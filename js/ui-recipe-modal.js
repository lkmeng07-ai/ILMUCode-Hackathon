// js/ui-recipe-modal.js — shared interactive recipe detail modal (SPEC_v2.md §4)
// Bespoke SVG banner, servings-scaled ingredients, per-person nutrition, localized steps.
import { t } from './i18n.js';
import { INGREDIENTS } from './data.js';
import { escapeHtml } from './ui.js';
import { formatQty } from './ui-cook.js';
import { scaleStepQuantities, getActiveDietModifiers, getEffectiveIngredientQty, OIL_SAUCE_IDS } from './logic.js';

const MIN_SERVINGS = 1;
const MAX_SERVINGS = 20;

// Modal-only labels (en|zh|bm); everything reusable lives in i18n-strings.js.
const STRINGS = {
  prep: { en: 'Prep', zh: '备料', bm: 'Sedia' },
  cook: { en: 'Cook', zh: '烹饪', bm: 'Masak' },
  steps: { en: 'Steps', zh: '步骤', bm: 'Langkah' },
  minutes: { en: 'min', zh: '分钟', bm: 'minit' },
  servings: { en: 'Servings', zh: '份量', bm: 'Hidangan' },
  servingsDec: { en: 'Decrease servings', zh: '减少份量', bm: 'Kurangkan hidangan' },
  servingsInc: { en: 'Increase servings', zh: '增加份量', bm: 'Tambah hidangan' },
  ingredientsNeeded: { en: 'Ingredients needed', zh: '所需食材', bm: 'Bahan Diperlukan' },
  nutritionFacts: { en: 'Nutrition Facts (per person)', zh: '营养信息（每人）', bm: 'Maklumat Pemakanan (seorang)' },
  tools: { en: 'Tools & Equipment', zh: '厨具与设备', bm: 'Alatan & Peralatan' },
  directions: { en: 'Directions', zh: '做法', bm: 'Cara Memasak' },
  directionsFor: { en: '{n} servings', zh: '{n} 人份', bm: '{n} hidangan' },
  lowGi: { en: 'Low-GI / Diabetic-Friendly', zh: '低GI · 控糖友好', bm: 'GI Rendah / Mesra Diabetik' },
  kcal: { en: 'Kcal', zh: '千卡', bm: 'Kcal' },
};

const L = (obj, lang) => obj?.[lang] ?? obj?.en ?? '';

// Total people the modal should default to; falls back to 4 for a bare/invalid state.
export function getTotalPax(state) {
  const family = state?.family;
  return Number.isFinite(family) && family >= 1 ? Math.floor(family) : 4;
}

// One bowl illustration per cuisine family, tinted by cuisine palette (no external images).
function dishBannerSvg(cuisine) {
  const palettes = {
    C: ['#F08A7E', '#F6E7C8'],
    W: ['#CFE2F3', '#F6E7C8'],
    K: ['#3D4152', '#F1E8D8'],
    J: ['#2F3440', '#F5F1E6'],
    H: ['#8FBC6F', '#EAF2E2'],
  };
  const [bowl, inner] = palettes[cuisine] || palettes.C;
  return `<svg viewBox="0 0 160 90" role="img" aria-hidden="true" focusable="false">
    <path d="M30 45 q50 -8 100 0 q-6 28 -50 28 q-44 0 -50 -28z" fill="${bowl}"/>
    <ellipse cx="80" cy="45" rx="46" ry="10" fill="${inner}"/>
    <circle cx="66" cy="42" r="8" fill="#E8896A"/>
    <circle cx="86" cy="40" r="7" fill="#E8B96A"/>
    <circle cx="76" cy="46" r="6" fill="#8FBC6F"/>
    <path d="M58 30 q4 -8 0 -14 M72 28 q4 -8 0 -14 M90 30 q4 -8 0 -14"
      stroke="${bowl}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.55"/>
    <path d="M22 74 h116" stroke="${bowl}" stroke-width="4" stroke-linecap="round" opacity="0.4"/>
  </svg>`;
}

// Per-person nutrition from base per-person ingredient amounts (recipe amounts are per person).
function nutritionPerPerson(recipe) {
  const totals = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const { id, amount } of recipe.ingredients) {
    const ing = INGREDIENTS[id];
    if (!ing) continue;
    const ratio = amount / ing.packQty;
    totals.kcal += ratio * ing.perPack.kcal;
    totals.protein += ratio * ing.perPack.protein;
    totals.carbs += ratio * ing.perPack.carbs;
    totals.fat += ratio * ing.perPack.fat;
  }
  return totals;
}

// lessOilSalt member note: oils/high-sodium sauces show the halved amount with a -50% tag.
const REDUCED_TAG = { en: '-50%', zh: '-50%', bm: '-50%' };

function ingredientsListHtml(recipe, servings, lang, state) {
  const lessOilSalt = state ? getActiveDietModifiers(state).lessOilSalt : false;
  return recipe.ingredients.map((item) => {
    const ing = INGREDIENTS[item.id];
    if (!ing) return '';
    const baseQty = item.amount * servings;
    const qty = formatQty(getEffectiveIngredientQty(item.id, baseQty, state));
    const reduced = lessOilSalt && OIL_SAUCE_IDS.has(item.id) && qty !== formatQty(baseQty);
    return `<li><span>${escapeHtml(L(ing.name, lang))}${reduced ? ` <span class="qty-reduced-tag">${escapeHtml(L(REDUCED_TAG, lang))}</span>` : ''}</span>
      <span class="qty">${escapeHtml(qty)} ${escapeHtml(ing.unit)}</span></li>`;
  }).join('');
}

function nutritionGridHtml(recipe, lang) {
  const n = nutritionPerPerson(recipe);
  return `<div class="nutrition-quad-grid">
    <div class="nutri nutri-kcal"><strong>${Math.round(n.kcal)}</strong><div class="muted">${escapeHtml(L(STRINGS.kcal, lang))}</div></div>
    <div class="nutri nutri-protein"><strong>${escapeHtml(formatQty(n.protein))}g</strong><div class="muted">${escapeHtml(t(lang, 'menu.summary.protein'))}</div></div>
    <div class="nutri nutri-carbs"><strong>${escapeHtml(formatQty(n.carbs))}g</strong><div class="muted">${escapeHtml(t(lang, 'menu.summary.carbs'))}</div></div>
    <div class="nutri nutri-fat"><strong>${escapeHtml(formatQty(n.fat))}g</strong><div class="muted">${escapeHtml(t(lang, 'menu.summary.fat'))}</div></div>
  </div>`;
}

function modalHtml(recipe, state, servings) {
  const lang = state?.lang || 'en';
  const steps = recipe.steps?.[lang] || recipe.steps?.en || [];
  const tools = recipe.tools?.[lang] || recipe.tools?.en || [];
  const badges = [`<span class="pill">${escapeHtml(t(lang, `cuisine.${recipe.cuisine}`))}</span>`];
  if (recipe.goals?.includes('P')) {
    badges.push(`<span class="badge">${escapeHtml(t(lang, 'goal.P'))}</span>`);
  }
  if (recipe.goals?.includes('G')) {
    badges.push(`<span class="badge">${escapeHtml(L(STRINGS.lowGi, lang))}</span>`);
  }
  const toolPills = tools.map((tool) => `<span class="pill fridge">${escapeHtml(tool)}</span>`).join('');
  const stepItems = steps.map((step) => `<li>${escapeHtml(scaleStepQuantities(step, servings, state))}</li>`).join('');
  const titleId = `recipe-modal-title-${recipe.id}`;

  return `<div class="recipe-modal-card" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
    <div style="position:relative">
      <div class="pill-row">${badges.join('')}</div>
      <button type="button" data-modal-close="1" aria-label="${escapeHtml(t(lang, 'cook.btn.close'))}"
        style="position:absolute;top:-4px;right:-4px;width:44px;height:44px;min-width:44px;min-height:44px;
        border-radius:12px;border:1px solid var(--muted);background:var(--cards);font-size:18px;line-height:1;cursor:pointer"
      >✕</button>
      <h3 id="${titleId}" style="margin:8px 56px 12px 0">${escapeHtml(L(recipe.name, lang))}</h3>
    </div>

    <div class="recipe-modal-grid">
      <div>
        <div class="dish-banner">${dishBannerSvg(recipe.cuisine)}</div>
        <div class="recipe-meta-trio">
          <div class="card"><strong>${escapeHtml(L(STRINGS.prep, lang))}</strong>
            <div class="muted">${recipe.prepMin} ${escapeHtml(L(STRINGS.minutes, lang))}</div></div>
          <div class="card"><strong>${escapeHtml(L(STRINGS.cook, lang))}</strong>
            <div class="muted">${recipe.cookMin} ${escapeHtml(L(STRINGS.minutes, lang))}</div></div>
          <div class="card"><strong>${escapeHtml(L(STRINGS.steps, lang))}</strong>
            <div class="muted">${steps.length}</div></div>
        </div>
        <section class="card" style="margin-top:10px">
          <h4>${escapeHtml(L(STRINGS.tools, lang))}</h4>
          <div class="pill-row">${toolPills}</div>
        </section>
      </div>

      <section class="recipe-ingredients-panel">
        <h4>${escapeHtml(L(STRINGS.servings, lang))}</h4>
        <div class="servings-stepper">
          <button type="button" data-serv="dec" aria-label="${escapeHtml(L(STRINGS.servingsDec, lang))}">−</button>
          <span class="servings-count">${servings}</span>
          <button type="button" data-serv="inc" aria-label="${escapeHtml(L(STRINGS.servingsInc, lang))}">+</button>
        </div>
        <h4>${escapeHtml(L(STRINGS.ingredientsNeeded, lang))}</h4>
        <ul class="recipe-ingredients-list">${ingredientsListHtml(recipe, servings, lang, state)}</ul>
        <h4>${escapeHtml(L(STRINGS.nutritionFacts, lang))}</h4>
        ${nutritionGridHtml(recipe, lang)}
      </section>
    </div>

    <section class="directions-box" style="margin-top:20px">
      <h4>${escapeHtml(L(STRINGS.directions, lang))} <span class="directions-servings muted" style="font-weight:400">${escapeHtml(L(STRINGS.directionsFor, lang).replace('{n}', servings))}</span></h4>
      <ol class="directions-list">${stepItems}</ol>
    </section>
  </div>`;
}

// Appends the modal to document.body and returns { close } for programmatic dismissal.
export function openRecipeDetailModal(recipe, state) {
  const lang = state?.lang || 'en';
  const steps = recipe.steps?.[lang] || recipe.steps?.en || [];
  let servings = Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, getTotalPax(state)));

  const backdrop = document.createElement('div');
  backdrop.className = 'recipe-modal-backdrop';
  backdrop.setAttribute('role', 'presentation');
  backdrop.setAttribute('style',
    'position:fixed;inset:0;z-index:70;background:rgba(37,41,50,0.5);overflow-y:auto;padding:24px 12px');
  backdrop.innerHTML = modalHtml(recipe, state, servings);
  document.body.appendChild(backdrop);

  const countEl = backdrop.querySelector('.servings-count');
  const listEl = backdrop.querySelector('.recipe-ingredients-list');
  const dirCountEl = backdrop.querySelector('.directions-servings');
  const dirListEl = backdrop.querySelector('.directions-list');
  const decBtn = backdrop.querySelector('[data-serv="dec"]');
  const incBtn = backdrop.querySelector('[data-serv="inc"]');

  // Only the count, ingredient rows, and directions re-render; the stepper buttons keep their focus.
  const updateServings = () => {
    countEl.textContent = String(servings);
    decBtn.disabled = servings <= MIN_SERVINGS;
    incBtn.disabled = servings >= MAX_SERVINGS;
    listEl.innerHTML = ingredientsListHtml(recipe, servings, lang, state);
    dirCountEl.textContent = L(STRINGS.directionsFor, lang).replace('{n}', servings);
    dirListEl.innerHTML = steps.map((step) => `<li>${escapeHtml(scaleStepQuantities(step, servings, state))}</li>`).join('');
  };

  const close = () => {
    document.removeEventListener('keydown', onKeydown);
    backdrop.remove();
  };
  const onKeydown = (e) => {
    if (e.key === 'Escape') close();
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  backdrop.querySelector('[data-modal-close]').addEventListener('click', close);
  decBtn.addEventListener('click', () => {
    servings = Math.max(MIN_SERVINGS, servings - 1);
    updateServings();
  });
  incBtn.addEventListener('click', () => {
    servings = Math.min(MAX_SERVINGS, servings + 1);
    updateServings();
  });
  document.addEventListener('keydown', onKeydown);
  updateServings();

  return { close };
}
