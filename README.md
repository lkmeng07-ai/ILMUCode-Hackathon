# Serene Pantry · 拺味集

A mobile-first meal planner for Malaysian households: generate a compliant weekly
menu, let your fridge stock reduce the grocery list, and cook step by step in
English, Chinese, or Bahasa Malaysia.

**Live app:** https://lkmeng07-ai.github.io/ILMUCode-Hackathon/

## The problem

Planning family meals in Malaysia means juggling everyone's allergies and
dislikes, guessing how much to buy, and losing track of what is already in the
fridge. Generic recipe apps ignore household sizes, budgets, and local
ingredient packs and prices.

## Target users

- Busy home cooks planning 1–7 days of meals for 1–8 people
- Families with mixed dietary restrictions (allergies, no-spicy, no-beef, etc.)
- Anyone who shops by pack sizes and wants a buy-only list with cost estimates

## Core features

- **Plan** — days, family size, budget, weight/protein targets, allergens,
  cuisines, goals, and per-member dislikes; live "N of 18 recipes allowed" counter
- **Menu** — auto-generated B/L/D menu with fridge-aware picks, swap, and a
  nutrition + budget summary card
- **Fridge** — track 33 common ingredients with eat-first/fresh status; stock is
  deducted globally from the grocery list
- **Groceries** — buy-only list grouped by aisle with pack counts, costs, cart
  ticks, and one-tap plain-text copy
- **Cook Mode** — full-screen trilingual step-by-step cooking with a scaled
  ingredients drawer

Zero allergen or dislike filters are ever relaxed. All prices are estimates and
are not affiliated with Jaya Grocer.

## Run locally

No build step, no dependencies. Serve the folder over HTTP (ES modules need it):

```sh
npx serve .          # or: python -m http.server 8000
```

Then open `http://localhost:8000` (or 3000 for `npx serve`).

## Run tests

```sh
node --test
```

16 tests cover pure logic (filters, fridge deduction, high-protein scaling,
float-noise guard) and trilingual completeness of all 143 i18n keys, 33
ingredients, and 18 recipes.

## Tech stack

Static HTML, CSS, and vanilla JavaScript (ES modules). No frameworks, no CDN
scripts, no API keys. State persists in `localStorage` under `serenePantry_v1`.

Built with ILMUcode.
