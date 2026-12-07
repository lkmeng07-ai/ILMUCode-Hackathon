// js/ui-plan.js — Plan view (SPEC_v2.md §4.1). Focus rule: input events update state + readouts
// in place; the form is never re-rendered while typing or dragging a slider.
import { t } from './i18n.js';
import { escapeHtml, showToast } from './ui.js';
import { getCompliantRecipes, generateMenuWithStatus, ensureMenuWithinBudget, calculateGroceryList, getMinimumBudgetRM, getAllRecipes } from './logic.js';

// Debounced refreshBudgetMin: slider release and dislike toggles can fire repeatedly,
// so collapse bursts into one solver probe after 300ms of quiet.
let budgetMinTimer = null;
function scheduleBudgetMinRefresh(container, state, options) {
  clearTimeout(budgetMinTimer);
  budgetMinTimer = setTimeout(() => refreshBudgetMin(container, state, options), 300);
}

// Fields whose changes move the checkout or the compliant pool: re-validate the existing menu
// (days growth is filled by the same generation logic inside ensureMenuWithinBudget).
const REVALIDATE_SLIDERS = new Set(['days', 'family', 'budget', 'proteinMult']);

const ALLERGENS = ['seafood', 'dairy', 'eggs', 'soy', 'sesame', 'gluten', 'beef', 'spicy'];
const CUISINES = ['C', 'W', 'K', 'J', 'H'];
const GOALS = ['P', 'G', 'S', 'W', 'T'];
const DISLIKES = ['no_spicy', 'no_mushroom', 'no_beef', 'no_fish', 'no_tofu'];

const SLIDERS = [
  { key: 'days', min: 1, max: 7, step: 1, i18n: 'plan.days' },
  { key: 'family', min: 1, max: 8, step: 1, i18n: 'plan.family' },
  { key: 'budget', min: 50, max: 1500, step: 10, i18n: 'plan.budget' },
  { key: 'weight', min: 20, max: 150, step: 1, i18n: 'plan.weight' },
  { key: 'proteinMult', min: 1.2, max: 2.2, step: 0.1, i18n: 'plan.proteinTarget' },
];

const checkRow = (type, id, checked, label) =>
  `<label class="checkbox"><input type="checkbox" data-${type}="${id}" ${checked ? 'checked' : ''}>
    <span>${escapeHtml(label)}</span></label>`;

const DEFAULT_NAMES = ['Dad', 'Mum', 'Child', 'Kakak'];
const DEFAULT_NOTES = ['Cooks 3 meals'];

// Quick-tap presets appended to a member's note (comma-separated, deduped).
const NOTE_CHIPS = ['chipLessOilSalt', 'chipLowSugar', 'chipSoftFood', 'chipKidsFriendly'];
export const displayMemberName = (name, lang) =>
  DEFAULT_NAMES.includes(name) ? t(lang, `member.${name}`) : name;
export const displayMemberNote = (note, lang) =>
  DEFAULT_NOTES.includes(note) ? t(lang, `note.${note}`) : note;

// Keep the member list in lockstep with the family slider: one source of truth is
// state.family (a Number). Existing members keep their typed data; added ones start
// with defaults; removed ones are dropped from the end.
function syncMembersWithFamilySize(state) {
  const familySize = Number(state.family);
  while (state.members.length < familySize) {
    const n = state.members.length;
    state.members.push({
      id: `m${Date.now()}_${n}`,
      name: DEFAULT_NAMES[n] || '',
      dislikes: [],
      note: '',
    });
  }
  if (state.members.length > familySize) state.members.length = familySize;
}

function renderMemberCards(container, state) {
  const list = container.querySelector('.member-list');
  if (!list) return;
  list.innerHTML = state.members.map((m) => memberRow(m, state.lang)).join('');
}

const memberRow = (m, lang) => `
  <li class="card member" data-member="${escapeHtml(m.id)}">
    <label class="field"><span>${t(lang, 'plan.memberNameLabel')}</span>
      <input type="text" data-member-name value="${escapeHtml(displayMemberName(m.name, lang))}"
        placeholder="${t(lang, 'plan.memberNamePlaceholder')}"></label>
    <div class="chip-row" role="group">
      ${DISLIKES.map((d) =>
        `<button type="button" class="chip" data-member-dislike="${d}"
          aria-pressed="${m.dislikes.includes(d)}">${t(lang, `preference.${d}`)}</button>`).join('')}
    </div>
    <label class="field"><span>${t(lang, 'plan.memberNoteLabel')}</span>
      <input type="text" data-member-note value="${escapeHtml(displayMemberNote(m.note, lang))}"
        placeholder="${escapeHtml(t(lang, 'notePlaceholder'))}"></label>
    <div class="note-chips-row" role="group">
      ${NOTE_CHIPS.map((key) =>
        `<button type="button" class="note-chip" data-note-chip="${key}">${escapeHtml(t(lang, key))}</button>`).join('')}
    </div>
    <p class="muted small note-helper-hint">${escapeHtml(t(lang, 'noteHelperHint'))}</p>
    <button type="button" class="secondary" data-action="removeMember">${t(lang, 'plan.btn.removeMember')}</button>
  </li>`;

export function renderPlanView(container, state, handlers) {
  const lang = state.lang;
  syncMembersWithFamilySize(state);
  container.innerHTML = `
  <section id="plan-view" class="view">
    <header><h2>${t(lang, 'plan.title')}</h2><p class="muted">${t(lang, 'plan.subtitle')}</p></header>

    <div class="card">
      ${SLIDERS.map((s) => `
        <label class="field"><span>${t(lang, s.i18n)}</span>
          <span class="readout" data-readout="${s.key}">${state[s.key]}</span>
          <input type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${state[s.key]}" data-slider="${s.key}"></label>${
            s.key === 'budget' ? `
        <p class="muted small" data-readout="budgetPerPersonDay"></p>
        <p class="muted small" data-readout="budgetMinHint"></p>` : ''}`).join('')}
      <label class="checkbox"><input type="checkbox" data-toggle="highProtein" ${state.highProtein ? 'checked' : ''}>
        <span>${t(lang, 'plan.highProtein')}</span></label>
      <p class="muted small">${t(lang, 'plan.highProteinHint')}</p>
      <p class="muted small">${t(lang, 'disclaimer.protein')}</p>
    </div>

    <div class="card">
      <h3>${t(lang, 'plan.allergensTitle')}</h3>
      <div class="chip-row">${ALLERGENS.map((a) => checkRow('allergen', a, state.allergens.includes(a), t(lang, `allergen.${a}`))).join('')}</div>
      <p class="muted small">${t(lang, 'disclaimer.allergen')}</p>
    </div>

    <div class="card">
      <h3>${t(lang, 'plan.cuisinesTitle')}</h3>
      <div class="chip-row" role="group">
        ${CUISINES.map((c) =>
          `<button type="button" class="chip" data-cuisine="${c}"
            aria-pressed="${state.cuisines.includes(c)}">${t(lang, `cuisine.${c}`)}</button>`).join('')}
      </div>
      <p class="muted small">${t(lang, 'plan.cuisinesHint')}</p>
    </div>

    <div class="card">
      <h3>${t(lang, 'plan.goalsTitle')}</h3>
      <div class="chip-row">${GOALS.map((g) => checkRow('goal', g, state.goals.includes(g), t(lang, `goal.${g}`))).join('')}</div>
    </div>

    <div class="card">
      <h3>${t(lang, 'plan.membersTitle')}</h3>
      <ul class="member-list">${state.members.map((m) => memberRow(m, lang)).join('')}</ul>
      <button type="button" class="secondary" data-action="addMember">${t(lang, 'plan.btn.addMember')}</button>
    </div>

    <div class="card plan-footer">
      <p id="plan-recipe-count" class="badge" aria-live="polite">${t(lang, 'plan.recipesAllowed', { n: getCompliantRecipes(state).length, total: getAllRecipes(state).length })}</p>
      <button type="button" class="primary" data-action="generate">${t(lang, 'plan.btn.generate')}</button>
    </div>
  </section>`;

  updatePerPersonDayReadout(container, state);
  bindPlanEvents(container, state, handlers);
  // Runs on every render (also after addMember/removeMember) so the slider min tracks
  // the current preferences. getMinimumBudgetRM probes a full generation (~600ms at the
  // extremes), so defer to keep rendering and slider release responsive.
  scheduleBudgetMinRefresh(container, state, { announce: false });
}

function updatePerPersonDayReadout(container, state) {
  const el = container.querySelector('[data-readout="budgetPerPersonDay"]');
  if (!el) return;
  const n = Math.round(state.budget / (state.days * state.family));
  el.textContent = t(state.lang, 'plan.budgetPerPersonDay', { n });
}

function updateBudgetReadouts(container, state) {
  updatePerPersonDayReadout(container, state);
  const readout = container.querySelector('[data-readout="budget"]');
  if (readout) readout.textContent = state.budget;
}

// Keep the budget slider's minimum at the cheapest feasible plan for the current
// settings. Announce (toast) only for user-triggered raises, not initial renders.
function refreshBudgetMin(container, state, { announce }) {
  const slider = container.querySelector('[data-slider="budget"]');
  if (!slider) return;
  const { minRM } = getMinimumBudgetRM(state);
  const hint = container.querySelector('[data-readout="budgetMinHint"]');
  if (typeof minRM === 'number') {
    const max = Number(slider.max);
    const newMin = Math.min(max, Math.max(50, Math.ceil(minRM / 10) * 10));
    slider.min = newMin;
    if (hint) hint.textContent = t(state.lang, 'plan.minBudgetHint', { n: minRM });
    if (state.budget < newMin) {
      state.budget = newMin;
      slider.value = newMin;
      updateBudgetReadouts(container, state);
      if (announce) showToast(t(state.lang, 'plan.budgetRaisedToMin', { n: newMin }));
    }
  } else {
    slider.min = 50;
    if (hint) hint.textContent = '';
  }
}

function updateCounter(state) {
  const el = document.getElementById('plan-recipe-count');
  if (!el) return;
  el.textContent = t(state.lang, 'plan.recipesAllowed', { n: getCompliantRecipes(state).length, total: getAllRecipes(state).length });
}

// Single source of truth for the dependent cards: state.days/state.family (already
// Numbers, set by the input handler). Light debounce keeps dragging smooth while
// still feeling live (~1 frame behind).
let cardRefreshTimer = null;
function scheduleCardRefresh(container, state) {
  if (cardRefreshTimer) clearTimeout(cardRefreshTimer);
  cardRefreshTimer = setTimeout(() => {
    cardRefreshTimer = null;
    // Slider readout and the state value cannot disagree: both derive from state here.
    for (const { key } of SLIDERS) {
      const readout = container.querySelector(`[data-readout="${key}"]`);
      if (readout) readout.textContent = String(state[key]);
    }
    updatePerPersonDayReadout(container, state);
    updateCounter(state);
    if (state.menu.length > 0) applyMenuStatus(state, ensureMenuWithinBudget(state));
    saveStateDebounced(state);
  }, 80);
}

function bindPlanEvents(container, state, handlers) {
  // Guard: innerHTML re-renders don't remove container-level listeners; bind only once.
  if (container.dataset.planBound === '1') return;
  container.dataset.planBound = '1';
  // Every view renders into this same shared container and its listeners are never
  // removed, so this view guards itself: once activeTab moves on, all plan events
  // are inert.
  const isActive = () => state.activeTab === 'plan';

  const save = () => { saveStateDebounced(state); };

  // Household size at the last budget-setting; the budget is re-scaled against this
  // when days/family change so the per-person-per-day amount stays constant.
  let lastSize = { days: state.days, family: state.family };

  container.addEventListener('input', (e) => {
    if (!isActive()) return;
    const input = e.target;
    const sliderKey = input.dataset.slider;
    const memberId = input.closest('[data-member]')?.dataset.member;
    if (sliderKey) {
      state[sliderKey] = Number(input.value);
      const readout = container.querySelector(`[data-readout="${sliderKey}"]`);
      if (readout) readout.textContent = input.value;
      if (sliderKey === 'days' || sliderKey === 'family' || sliderKey === 'budget') {
        updatePerPersonDayReadout(container, state);
      }
      if (sliderKey === 'family') {
        syncMembersWithFamilySize(state);
        renderMemberCards(container, state);
      }
      save();
      if (sliderKey === 'family' || sliderKey === 'days') {
        // Cards below the slider (recipe-count badge, menu/grocery totals) recompute
        // live from the single state value; debounced so dragging stays smooth.
        scheduleCardRefresh(container, state);
      }
      return;
    }
    if (memberId && input.dataset.memberName !== undefined) {
      const member = state.members.find((m) => m.id === memberId);
      if (member) { member.name = input.value; save(); }
      return;
    }
    if (memberId && input.dataset.memberNote !== undefined) {
      const member = state.members.find((m) => m.id === memberId);
      if (member) { member.note = input.value; save(); }
    }
  });

  // Slider drags update the readout live (input, above) but the menu is re-validated once,
  // on release (change) — days/family/budget/proteinMult all move the checkout.
  container.addEventListener('change', (e) => {
    if (!isActive()) return;
    const input = e.target;
    const sliderKey = input.dataset.slider;
    if (sliderKey && (sliderKey === 'days' || sliderKey === 'family')) {
      // Re-scale the budget so the per-person-per-day amount stays constant across
      // household-size changes, before the existing menu revalidation below.
      const perPersonDay = state.budget / (lastSize.days * lastSize.family);
      const slider = container.querySelector('[data-slider="budget"]');
      const min = Number(slider?.min ?? 50);
      const max = Number(slider?.max ?? 1500);
      let newBudget = Math.round(perPersonDay * state.days * state.family / 10) * 10;
      newBudget = Math.min(max, Math.max(min, newBudget));
      if (newBudget !== state.budget) {
        state.budget = newBudget;
        if (slider) slider.value = newBudget;
        updateBudgetReadouts(container, state);
        showToast(t(state.lang, 'plan.budgetAdjusted', { n: Math.round(perPersonDay) }));
      }
      lastSize = { days: state.days, family: state.family };
      scheduleBudgetMinRefresh(container, state, { announce: true });
    }
    if (sliderKey === 'proteinMult') {
      scheduleBudgetMinRefresh(container, state, { announce: true });
    }
    if (sliderKey && REVALIDATE_SLIDERS.has(sliderKey) && state.menu.length > 0) {
      applyMenuStatus(state, ensureMenuWithinBudget(state));
      save();
    }
    const update = (arr, id, present) => {
      const i = arr.indexOf(id);
      if (present && i === -1) arr.push(id);
      if (!present && i !== -1) arr.splice(i, 1);
    };
    let touched = false;
    if (input.dataset.allergen) { update(state.allergens, input.dataset.allergen, input.checked); touched = true; }
    if (input.dataset.goal) { update(state.goals, input.dataset.goal, input.checked); touched = true; }
    if (input.dataset.toggle === 'highProtein') { state.highProtein = input.checked; touched = true; }
    if (touched) {
      const affectsBudgetMin = input.dataset.allergen !== undefined
        || input.dataset.toggle === 'highProtein';
      if (affectsBudgetMin) {
        scheduleBudgetMinRefresh(container, state, { announce: true });
      }
      if (state.menu.length > 0) applyMenuStatus(state, ensureMenuWithinBudget(state));
      save(); updateCounter(state);
    }
  });

  container.addEventListener('click', (e) => {
    if (!isActive()) return;
    const button = e.target.closest('button');
    if (!button) return;
    const memberId = button.closest('[data-member]')?.dataset.member;

    if (button.dataset.cuisine) {
      const id = button.dataset.cuisine;
      const i = state.cuisines.indexOf(id);
      if (i === -1) state.cuisines.push(id); else state.cuisines.splice(i, 1);
      button.setAttribute('aria-pressed', String(i === -1));
      if (state.menu.length > 0) applyMenuStatus(state, ensureMenuWithinBudget(state));
      scheduleBudgetMinRefresh(container, state, { announce: true });
      save(); updateCounter(state);
      return;
    }
    if (button.dataset.memberDislike && memberId) {
      const member = state.members.find((m) => m.id === memberId);
      if (!member) return;
      const id = button.dataset.memberDislike;
      const i = member.dislikes.indexOf(id);
      if (i === -1) member.dislikes.push(id); else member.dislikes.splice(i, 1);
      button.setAttribute('aria-pressed', String(i === -1));
      if (state.menu.length > 0) applyMenuStatus(state, ensureMenuWithinBudget(state));
      scheduleBudgetMinRefresh(container, state, { announce: true });
      save(); updateCounter(state);
      return;
    }
    if (button.dataset.noteChip && memberId) {
      const member = state.members.find((m) => m.id === memberId);
      if (!member) return;
      const phrase = t(state.lang, button.dataset.noteChip);
      const parts = (member.note || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!parts.includes(phrase)) {
        parts.push(phrase);
        member.note = parts.join(', ');
        // Update the input in place so a focused field keeps focus (no re-render).
        const input = button.closest('[data-member]')?.querySelector('[data-member-note]');
        if (input) input.value = member.note;
        save();
      }
      return;
    }
    if (button.dataset.action === 'addMember') {
      state.members.push({ id: `m${Date.now()}`, name: '', dislikes: [], note: '' });
      save(); renderPlanView(container, state, handlers);
      const last = container.querySelector('.member-list li:last-child [data-member-name]');
      last?.focus();
      return;
    }
    if (button.dataset.action === 'removeMember' && memberId) {
      state.members = state.members.filter((m) => m.id !== memberId);
      save(); renderPlanView(container, state, handlers);
      return;
    }
    if (button.dataset.action === 'generate') {
      applyMenuStatus(state, generateMenuWithStatus(state));
      pruneStaleInCart(state);
      state.activeTab = 'menu';
      save();
      showToast(t(state.lang, 'alert.menuGenerated'));
      handlers.onTabChange('menu');
    }
  });
}

// Copy a solver result onto state: menu plus the budget-infeasible and slot-completion
// status the Menu view reads.
function applyMenuStatus(state, { menu, budgetInfeasible, minBudgetRM, missingSlots = [], incompleteMenu = false }) {
  state.menu = menu;
  state.budgetInfeasible = budgetInfeasible;
  state.minBudgetRM = minBudgetRM;
  state.missingSlots = missingSlots;
  state.incompleteMenu = incompleteMenu;
}

// Regeneration removes inCart keys no longer present in the grocery list (SPEC §5 State Cleanup).
function pruneStaleInCart(state) {
  const { items } = calculateGroceryList(state);
  const valid = new Set(items.map((i) => i.id));
  for (const key of Object.keys(state.inCart)) {
    if (!valid.has(key)) delete state.inCart[key];
  }
}

// Debounced saves for plan form events; pagehide in main.js flushes the final state.
import { saveStateDebounced } from './store.js';
