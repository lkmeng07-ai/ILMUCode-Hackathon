# SPEC_v2: Serene Pantry · 拾味集

Mobile-first Malaysian household meal planner, fridge-aware grocery list, and trilingual cooking assistant.
Core loop: set household -> generate menu -> deduct fridge stock into buy-only grocery list -> cook step by step.

## 1. Architecture & Constraints
- Static web app: HTML, CSS, vanilla JS (ES modules). No frameworks, bundlers, backend, API keys, CDN scripts, or `npm install`. Deploys directly to GitHub Pages using relative paths.
- File layout:
  `index.html`, `css/styles.css`, `js/data.js`, `js/i18n.js`, `js/logic.js`, `js/store.js`, `js/ui.js`, `js/main.js`, `tests/logic.test.js`, `package.json` (`{"type":"module"}`), `README.md`, `NOTES.md`.
- `js/logic.js` must be 100% pure (zero DOM, zero `localStorage`, injectable `rng = Math.random`).
- Persistence: `js/store.js` reads/writes `localStorage` key `serenePantry_v1` inside `try/catch`, deep-merging saved state with `DEFAULT_STATE` on load.
- Security & UX: escape all user-entered text via `escapeHtml()` before injecting into HTML. Typing in text/number inputs or dragging sliders must NEVER re-render the focused control (bind value updates directly without rebuilding the form).
- Mobile-first at `360px`. All buttons, inputs, selects, checkboxes, and pills must have `min-height: 44px` and visible `:focus-visible` outlines.

## 2. Design & Navigation
- Palette: ink `#252932`, muted `#5B6270`, canvas `#FAF8F5`, cards `#FFFFFF` (`border-radius: 20px`, soft shadow), cream `#F6E7C8`, rose `#F2C6C2`, coral `#F08A7E` (hover `#E2796D`), light blue `#CFE2F3`. System font stack with Chinese fallback.
- Recipe visuals: emoji on a soft CSS gradient (no external images).
- Desktop (`>=768px`): fixed left sidebar (`240px`) containing app title, 4 nav tabs (`Plan`, `Menu`, `Fridge`, `Groceries`), language switcher (`EN | 中文 | BM`), and Reset button.
- Mobile (`<768px`): sticky top bar (title, language switcher, Reset) + fixed bottom nav bar (4 tabs).

## 3. Languages (`en` default, `zh`, `bm`)
- Default language is `en`. Switcher is always reachable, including inside Cook Mode.
- Every visible string—UI labels, cuisines, goals, allergens, dislikes, aisles, alerts, ingredient names, recipe names, tools, and steps—must resolve from `js/i18n.js` or `js/data.js` using `{ en, zh, bm }`.

## 4. Core Views
1. **Plan:**
   - Inputs (defaults in parentheses): Days `1–7` (`3`), Family `1–8` (`4`), Budget `RM 50–1500` (`300`), Avg Weight `20–150 kg` (`60`), Protein Target `1.2–2.2 g/kg` step `0.1` (`1.8`) with disclaimer ("General fitness estimate; needs differ for children, elderly, and medical conditions"), High Protein toggle (`false`).
   - Allergens (checkboxes, all off): `seafood, dairy, eggs, soy, sesame, gluten, beef, spicy`. Show disclaimer: "Check product labels; this app cannot detect cross-contamination."
   - Cuisines (toggle chips, all 5 on): `C` Chinese, `W` Western, `K` Korean, `J` Japanese, `H` Healthy Bowls.
   - Goals (checkboxes, all off): `P` High Protein, `G` Low-GI, `S` Low Salt & Fat, `W` Weight Loss, `T` Gentle on Stomach.
   - Members (add/delete/edit): name, 5 dislike chips (`no_spicy`, `no_mushroom`, `no_beef`, `no_fish`, `no_tofu`), optional free-text note (display only). Defaults: Dad (`no_spicy`), Mum, Child (`no_mushroom`), Kakak (note: "Cooks 3 meals").
   - Live counter: `"N of 18 recipes allowed"`. Primary CTA: **Generate Menu** (switches to Menu view).
2. **Menu:**
   - Top summary card: Menu Ingredient Value (RM), Est. Checkout (RM), Budget Remaining (RM; show coral warning badge if `< 0`), Per-Person Daily Avg (`kcal`, `protein` with base + added when High Protein is on vs `weight * mult` target, `carbs`, `fat`).
   - Day 1..N sections, each with Breakfast (`B`), Lunch (`L`), Dinner (`D`) cards showing: emoji + localized name, prep+cook mins, "Uses fridge" ingredient pills (if any), **Swap** button, and **Cook** button.
   - If no compliant recipe fits a slot, render an empty warning card explaining why + a "Go to Plan" button. If a user later adds an allergen/dislike that blocks an existing meal, mark that card as blocked with a warning and exclude its ingredients from groceries.
3. **Fridge:**
   - Add form: ingredient `<select>` (from the 33 IDs, showing base unit), numeric `qty > 0`, status (`eat_first` = 1–2d, `fresh` = 3–7d).
   - List of saved items with inline edit (`qty`, status) and Delete button.
4. **Groceries:**
   - Shows ONLY items where `shortfall > 0`, grouped by aisle (`P` Produce, `M` Meat & Seafood, `C` Chilled/Eggs/Tofu, `D` Dry Goods & Pantry, `S` Sauces & Spices).
   - Each row: "In cart" checkbox, localized name, packs to buy (`e.g. 2 × 500g`), Est. cost (RM), and `"Fridge -Xg"` badge when fridge stock reduced the need.
   - Header totals: Est. Checkout (RM), In Cart (RM), Remaining (RM).
   - **Copy List** button (copies grouped plain text via `navigator.clipboard.writeText` with toast confirmation).
   - Disclaimer: `"Estimated prices, not affiliated with any supermarkets."`
5. **Cook Mode (Full-Screen Overlay):**
   - Opened via **Cook** on any Menu card. Large typography (`>=20px`), recipe name, language switcher (`EN | 中文 | BM`), Close button, progress bar (`Step X of 4`), Prev/Next buttons, and numbered step jump buttons (`1–4`).
   - Collapsible "Ingredients" drawer listing quantities scaled to current `family` and `highProtein` settings, plus required tools.

## 5. Exact State & Pure Logic (`js/logic.js`)
Exported functions: `getCompliantRecipes(state)`, `generateMenu(state, rng)`, `swapMeal(state, dayIdx, slot, rng)`, `getScaledIngredients(recipe, state)`, `calculateMenuSummary(state)`, `calculateGroceryList(state)`.

- **Dislike-to-Ingredient Map (Hard Filters):**
  `no_spicy -> ['chili']`, `no_mushroom -> ['mushroom']`, `no_beef -> ['leanbeef']`, `no_fish -> ['salmon', 'whitefish']`, `no_tofu -> ['tofu']`.
- **Compliance (Zero Fallbacks):**
  A recipe is compliant iff: (a) none of its ingredients carry any allergen in `state.allergens`, AND (b) none of its ingredients appear in the union of all members' dislike-mapped IDs, AND (c) `state.cuisines.length === 0` OR `state.cuisines.includes(recipe.cuisine)`. Never relax filters.
- **Menu Picking & Swap:**
  Filter compliant recipes whose `slots` include the target slot (`B`, `L`, `D`). Prefer recipes not yet used in the current menu; if all are used, allow repeats.
  Score each candidate: `2 * fridgeHits + 1 * eatFirstHits + 1.5 * goalHits + rng() * 1.8`. Pick highest score.
  `swapMeal` excludes the slot's current `recipeId` when `>= 2` compliant candidates exist.
- **Quantity & High-Protein Scaling:**
  `PROTEIN_SCALE_IDS = ['chicken', 'salmon', 'whitefish', 'leanbeef', 'prawns', 'eggs', 'tofu']`.
  For each recipe item: `baseQty = amountPerPerson * state.family`.
  If `state.highProtein && PROTEIN_SCALE_IDS.includes(item.id)`:
  `factor = Math.min(1.95, Math.max(1.35, (state.proteinMult / 1.8) * 1.35))`; `scaledQty = baseQty * factor`. Else `scaledQty = baseQty`.
- **Nutrition:**
  Using `scaledQty`, sum `(scaledQty / ing.packQty) * ing.macros` across all non-blocked meals; divide by `(state.family * state.days)` for per-person daily averages. Compute `baseProtein` using `baseQty` so UI can show `base + added` when High Protein is on. Daily target = `state.weight * state.proteinMult`.
- **Global Fridge Deduction & Checkout Math:**
  1. Sum `scaledQty` per ingredient ID across all non-blocked meals -> `totalNeeded`.
  2. Sum `qty` per ingredient ID across all fridge entries (`eat_first` and `fresh`) -> `fridgeTotal`.
  3. Deduct once globally per ingredient: `fridgeUsed = Math.min(totalNeeded, fridgeTotal)`; `shortfall = totalNeeded - fridgeUsed`.
  4. Float-noise guard: if `shortfall < 1e-6`, set `shortfall = 0`.
  5. `packs = shortfall > 0 ? Math.ceil((shortfall - 1e-9) / ing.packQty) : 0`; `checkoutCost = packs * ing.priceRM`.
  6. `menuValueRM` = sum of `(totalNeeded / ing.packQty) * ing.priceRM` across all non-blocked meals.
- **State Cleanup:**
  Regenerating or swapping removes keys from `state.inCart` that are no longer in the grocery list. Reset asks `window.confirm()` before restoring `DEFAULT_STATE`.

## 6. Ingredients (`js/data.js`, `INGREDIENTS`)
`id|en/zh/bm|aisle|packQty+unit|RM|allergens|kcal,P,C,F per pack`
- `chicken|Chicken breast/鸡胸肉/Dada ayam|M|500g|18|-|825,155,0,18`
- `salmon|Salmon fillet/三文鱼柳/Filet salmon|M|250g|22|seafood|520,50,0,33`
- `whitefish|White fish fillet/白鱼片/Filet ikan putih|M|400g|16|seafood|360,80,0,8`
- `leanbeef|Lean beef slices/瘦牛肉片/Daging lembu tanpa lemak|M|400g|24|beef|680,88,0,32`
- `prawns|Peeled prawns/虾仁/Udang kupas|M|250g|18|seafood|250,55,0,2`
- `eggs|Omega eggs/鸡蛋/Telur omega|C|10pcs|12|eggs|700,60,5,48`
- `tofu|Firm tofu/豆腐/Tauhu keras|C|300g|3.5|soy|240,26,8,14`
- `tempeh|Tempeh/天贝/Tempe|C|200g|6|soy|390,40,20,22`
- `edamame|Edamame/毛豆/Edamame|C|300g|8|soy|360,36,30,15`
- `yogurt|Greek yogurt/希腊酸奶/Yogurt Greek|C|500g|12|dairy|500,50,25,15`
- `milk|Low-fat milk/低脂鲜奶/Susu rendah lemak|C|1000ml|8|dairy|450,32,48,15`
- `spinach|Baby spinach/菠菜/Bayam muda|P|250g|3.5|-|70,8,10,1`
- `carrot|Carrot/胡萝卜/Lobak merah|P|500g|3.5|-|205,5,48,1`
- `broccoli|Broccoli/西兰花/Brokoli|P|300g|5|-|102,8,20,1`
- `mushroom|Mushrooms/蘑菇/Cendawan|P|200g|5|-|44,6,6,1`
- `tomato|Tomatoes/番茄/Tomato|P|500g|4|-|90,4,20,1`
- `cucumber|Japanese cucumber/黄瓜/Timun Jepun|P|300g|3|-|45,2,10,0`
- `bellpepper|Bell pepper/彩椒/Lada benggala|P|300g|4.5|-|90,3,20,1`
- `onion|Yellow onion/洋葱/Bawang kuning|P|500g|3|-|200,6,46,1`
- `garlic|Garlic/蒜头/Bawang putih|P|100g|2.5|-|150,6,33,1`
- `ginger|Ginger/姜/Halia|P|100g|2.5|-|80,2,18,1`
- `lemon|Lemon/柠檬/Lemon|P|3pcs|4|-|60,2,18,0`
- `sweetpotato|Sweet potato/番薯/Ubi keledek|P|500g|4|-|430,8,100,1`
- `lettuce|Romaine lettuce/生菜/Salad romaine|P|250g|4|-|42,3,8,0`
- `rice|Brown rice (raw)/糙米/Beras perang|D|1000g|8.5|-|3600,75,760,27`
- `oats|Rolled oats/燕麦/Oat gulung|D|500g|7|gluten|1900,65,330,35`
- `quinoa|Quinoa/藜麦/Kuinoa|D|300g|12|-|1100,42,195,18`
- `noodles|Wholewheat noodles/全麦面/Mi gandum penuh|D|400g|6|gluten|1400,48,280,8`
- `wrap|Wholemeal wraps/全麦卷饼/Kulit wrap gandum penuh|D|6pcs|8|gluten|1050,30,180,24`
- `oliveoil|Olive oil/橄榄油/Minyak zaitun|S|250ml|18|-|2000,0,0,225`
- `soysauce|Low-sodium soy sauce/低钠酱油/Kicap rendah garam|S|300ml|7|soy,gluten|80,8,8,0`
- `sesame|Sesame seeds/芝麻/Biji bijan|S|100g|4|sesame|570,18,23,50`
- `chili|Gochujang chili paste/辣酱/Pes cili gochujang|S|100g|3.5|spicy,soy,gluten|200,5,40,2`

## 7. Recipes (`js/data.js`, `RECIPES`)
`id|cuisine|slots|prep+cook|goals|en/zh/bm|per-person amounts`
- `r1|C|LD|15+15|PT|Ginger Chicken Rice Bowl/姜香嫩鸡糙米饭/Mangkuk Nasi Ayam Halia|chicken150 rice90 spinach80 carrot50 ginger8 soysauce8`
- `r2|C|LD|10+12|ST|Tomato Egg Tofu Rice/番茄滑蛋豆腐饭/Nasi Tauhu Telur Tomato|tofu150 tomato120 eggs1.5 rice90 onion30 oliveoil4`
- `r3|W|LD|10+20|PG|Lemon Salmon Broccoli Tray/柠檬烤三文鱼西兰花/Salmon Panggang Lemon & Brokoli|salmon140 broccoli110 sweetpotato110 oliveoil5 lemon0.3`
- `r4|C|LD|15+12|P|Beef Pepper Stir-fry/彩椒炒牛肉饭/Nasi Daging Goreng Lada Benggala|leanbeef130 bellpepper90 broccoli80 rice90 garlic5 soysauce8`
- `r5|K|LD|15+15|PW|Tofu Veggie Bibimbap/韩式豆腐拌饭/Bibimbap Tauhu Sayur|tofu160 rice85 spinach80 carrot50 mushroom60 sesame5`
- `r6|J|LD|12+15|PG|Salmon Edamame Don/三文鱼毛豆盖饭/Don Salmon Edamame|salmon130 rice90 edamame60 cucumber60 soysauce6 sesame3`
- `r7|W|BL|10+10|GW|Chicken Lettuce Wraps/鸡肉生菜卷/Balutan Salad Ayam|chicken140 lettuce100 carrot40 bellpepper60 onion25 soysauce6`
- `r8|H|LD|12+15|PW|Prawn Quinoa Bowl/鲜虾藜麦碗/Mangkuk Kuinoa Udang|prawns130 quinoa70 cucumber60 tomato70 lettuce60 lemon0.3 oliveoil4`
- `r9|W|B|8+10|PT|Mushroom Egg Savory Oats/蘑菇鸡蛋咸燕麦/Oat Telur Cendawan Berperisa|oats55 eggs1.5 mushroom70 spinach50 milk100`
- `r10|H|LD|12+18|GS|Sweet Potato Tempeh Bowl/番薯天贝碗/Mangkuk Tempe Ubi Keledek|tempeh110 sweetpotato140 broccoli90 lettuce60 oliveoil5`
- `r11|C|BLD|10+12|ST|Ginger Fish Noodle Soup/姜丝鱼片汤面/Mi Sup Ikan Halia|whitefish140 noodles75 spinach70 carrot40 ginger10`
- `r12|C|BL|8+8|PT|Spinach Tofu Egg Scramble/菠菜豆腐炒蛋/Telur Hancur Bayam Tauhu|eggs2 tofu110 tomato80 spinach60 oliveoil3`
- `r13|H|LD|12+15|PG|Chicken Quinoa Salad/鸡胸藜麦沙拉/Salad Kuinoa Ayam|chicken140 quinoa65 lettuce80 cucumber60 tomato60 lemon0.3 oliveoil4`
- `r14|K|LD|12+12|P|Sesame Beef Rice Bowl/芝麻牛肉饭/Mangkuk Nasi Daging Bijan|leanbeef125 rice90 carrot50 spinach70 soysauce6 sesame4`
- `r15|J|LD|10+12|SW|Mushroom Tofu Don/香菇豆腐盖饭/Don Tauhu Cendawan|tofu160 rice90 mushroom80 spinach70 carrot40 soysauce6`
- `r16|W|B|5+0|PW|Yogurt Oat Bowl/酸奶燕麦碗/Mangkuk Oat Yogurt|yogurt160 oats45 milk60 sesame4`
- `r17|W|BL|10+10|P|Lemon Chicken Wrap/柠檬鸡肉卷饼/Wrap Ayam Lemon|chicken130 wrap1 lettuce60 cucumber50 tomato50 lemon0.2`
- `r18|K|LD|12+12|P|Spicy Chicken Veggie Bowl/韩式辣鸡拌饭/Mangkuk Ayam Pedas Sayur|chicken145 rice90 spinach70 carrot50 chili10 sesame4`

Each recipe in `js/data.js` must include `emoji`, localized `tools` (`{ en, zh, bm }`), and exactly 4 short, food-safe steps (`{ en, zh, bm }`). All meat, fish, prawns, and eggs must state to cook through completely.

## 8. Acceptance Tests (`tests/logic.test.js`, run with `node --test`)
1. Any selected allergen yields zero compliant recipes and zero generated meals containing it.
2. `no_mushroom` excludes `r5, r9, r15`; `no_fish` excludes `r3, r6, r11`.
3. Fridge 300g `chicken`, total need 600g -> `fridgeUsed = 300`, `shortfall = 300`, `packs = 1` (500g pack).
4. Two meals sharing one fridge ingredient deduct fridge stock once globally (never double-counted).
5. `highProtein = true` scales ONLY the 7 `PROTEIN_SCALE_IDS` by `clamp(mult / 1.8 * 1.35, 1.35, 1.95)`; veggies/grains/oils stay `1.0x`.
6. Float-noise guard: exact pack multiples (e.g., `0.3 + 0.3 + 0.4` or `1.0` pack) never round up to an extra pack.
7. Every i18n key, all 33 ingredients, and all 18 recipes (name, tools, 4 steps) have non-empty `en`, `zh`, and `bm` strings.

## 9. Later (Out of Scope for 5-Day Build)
Do NOT build: mark cooked / undo, leftovers tracking, manual "Choose dish" modal, Recipes browse/search view, Recipe detail modal with 1–12 servings stepper, over-budget greedy solver, editable pack prices, extra manual grocery items, WhatsApp share, Jaya Grocer outbound search links, URL-hash menu sharing, separate landing page.

## 10. 5-Day Build Schedule
- **Day 1:** Repo setup, `package.json`, `js/data.js`, `js/logic.js`, logic tests green.
- **Day 2:** `js/i18n.js`, `js/store.js`, i18n test green, responsive shell (`index.html`, `css/styles.css`), Plan view.
- **Day 3:** Menu view (summary, cards, swap, blocked/empty states) + Fridge view.
- **Day 4:** Groceries view (aisle grouping, cart ticks, Copy List) + Cook Mode overlay.
- **Day 5:** Manual QA at `360px` & desktop, bug fixes, `README.md`, GitHub Pages deploy.