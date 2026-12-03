# Serene Pantry — Build Checklist

Phases follow SPEC_v2.md (source of truth). Do not build items marked "Later".

## Phase 0 — Repo Setup
- [x] `git init`, `.gitignore`, `package.json` (`{"type":"module"}`)
- [x] Validate `recipes.json` (18 recipes, ids r1..r18) and `i18n.json` (JSON object)
- [x] Initial commit

## Phase 1A — Data Layer
- [x] `js/data.js`: export `INGREDIENTS` (33 items) and `RECIPES` (18 items, r1..r18) with `{en,zh,bm}` names
- [x] Verify ingredient ids, aisles (P/M/C/D/S), packQty, priceRM, allergens, macros match SPEC §6
- [x] Verify recipe ids, cuisines, slots, prep+cook, goals, per-person amounts match SPEC §7
- 2026-12-03: Phase 1A done — data/i18n layers built, `node --test tests/data.test.js` green (7/7).

## Phase 1B — i18n & State
- [x] `js/i18n.js`: all strings with `{en,zh,bm}`, default `en`, switcher helper
- [x] `js/store.js`: `localStorage` key `serenePantry_v1` in try/catch, deep-merge with `DEFAULT_STATE`
- [x] Every visible string resolves from `js/i18n.js` or `js/data.js` — no hardcoded text
- 2026-12-03: Phase 1B (minus store.js) done — i18n layers in, `node --test` green.
- 2026-12-03: store.js + index.html + css/styles.css (shell) done — `node --test` green.

## Phase 2A — Pure Logic
- [x] `js/logic.js`: zero DOM / `localStorage`; injectable `rng`
- [x] `getCompliantRecipes(state)` — allergens + dislike-map + cuisine filters, zero fallbacks
- [x] `generateMenu(state, rng)` — score `2*fridgeHits + 1*eatFirstHits + 1.5*goalHits + rng()*1.8`
- [x] `swapMeal(state, dayIdx, slot, rng)` — excludes current recipeId when >= 2 candidates
- [x] `getScaledIngredients(recipe, state)` — high-protein factor 1.35–1.95 on `PROTEIN_SCALE_IDS`
- [x] `calculateMenuSummary(state)` — nutrition per person/day, base + added protein
- [x] `calculateGroceryList(state)` — global fridge deduction, float guard, packs & cost
- [x] `tests/logic.test.js`; run `node --test` — all green
- 2026-12-03: Phase 2A done — `node --test` green (16/16, incl. data tests).

## Phase 2B — UI Shell
- [x] `index.html` + `css/styles.css` + `js/ui.js` + `js/main.js` skeletons
- [ ] Sidebar (desktop >=768px) / top bar + bottom nav (mobile <768px), 4 tabs
- [ ] Mobile-first at 360px; tap targets >= 44px; visible `:focus-visible` outlines
- [ ] `escapeHtml()` on all user-entered text; never re-render focused inputs
- [ ] Language switcher (EN | 中文 | BM) always reachable

## Phase 3A — Plan & Menu Views
- [ ] Plan: all inputs with SPEC defaults + disclaimers (protein, allergens)
- [ ] Allergen checkboxes, cuisine chips (5 on), goal checkboxes, member CRUD with dislike chips
- [ ] Live counter "N of 18 recipes allowed"; Generate Menu CTA
- [ ] Menu: summary card (value, checkout, budget remaining w/ warning, per-person averages)
- [ ] Day/slot cards with emoji, time, fridge pills, Swap and Cook buttons
- [ ] Empty-slot warning card + blocked-meal handling
- 2026-12-03: Phase 3A Menu view done (`ui-menu.js`, swap/blocked/empty states) — `node --test` green (16/16).

## Phase 3B — Fridge & Groceries Views
- [x] Fridge: add form (33-ingredient select, qty > 0, status), list with inline edit + delete
- 2026-12-03: Phase 3B Fridge done (`ui-fridge.js`) — add/inline-edit/delete + persistence, `node --test` green.
- [x] Groceries: only `shortfall > 0`, grouped by aisle, "Fridge -Xg" badges, header totals
- [x] Copy List button via `navigator.clipboard.writeText` with toast
- [x] Jaya Grocer disclaimer
- [x] In-cart checkboxes; stale `inCart` keys cleaned on regenerate/swap
- 2026-12-03: Phase 3B Groceries done (`ui-groceries.js`) — aisle groups, cart totals, Copy List — `node --test` green (16/16).

## Phase 4A — Cook Mode
- [x] Full-screen overlay: name, language switcher, close, progress bar, prev/next, step jump 1–4
- [x] Typography >= 20px; collapsible Ingredients drawer (scaled to family + highProtein) + tools
- 2026-12-03: Phase 4A done (`ui-cook.js`) — full-screen trilingual Cook Mode, `node --test` green (16/16).

## Phase 4B — Polish & Hardening
- [ ] Reset flow with `window.confirm()` → `DEFAULT_STATE`
- [ ] Blocked meals excluded from groceries and nutrition
- [ ] Edge cases: 1 day/1 person, max ranges, no compliant recipes
- [ ] Full pass: no hardcoded strings, no relaxed filters, no re-rendered focused inputs

## Phase 5 — Release
- [x] `node --test` green; manual pass on 360px viewport
- [x] `README.md` (deploy to GitHub Pages, relative paths)
- [x] Final commit; deploy
- 2026-12-03: Phase 5 done — QA audit vs SPEC §1–5/§9 clean (16/16 tests, 143 i18n keys ×3 langs, 3 disclaimers, no CDN/fetch/secrets, 44px taps, no "Later" features); README + docs/proof added.

## Phase 7A — Input-lag fixes
- 2026-12-03: Chrome renders only on boot/tab/lang/reset; view re-renders scoped to tab/lang/Generate/Swap/Regenerate/Reset; events delegated once per container.
- 2026-12-03: `saveStateDebounced` (300 ms) for input/change events + `pagehide` flush; plan chips/checkboxes update in place (no innerHTML); `node --test` green (18/18).
