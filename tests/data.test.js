// Completeness tests for data & i18n layers (SPEC_v2.md §8 test 7)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INGREDIENTS, RECIPES, ALLERGENS, DISLIKES, CUISINES, GOALS, AISLES } from '../js/data.js';
import { I18N } from '../js/i18n-strings.js';
import { t, getText } from '../js/i18n.js';

const LANGS = ['en', 'zh', 'bm'];

test('exactly 33 ingredients and 18 recipes exist', () => {
  assert.equal(Object.keys(INGREDIENTS).length, 33);
  assert.equal(RECIPES.length, 18);
  for (const r of RECIPES) {
    for (const item of r.ingredients) {
      assert.ok(INGREDIENTS[item.id], `recipe ${r.id} references unknown ingredient ${item.id}`);
    }
  }
});

test('constants are non-empty arrays', () => {
  for (const list of [ALLERGENS, DISLIKES, CUISINES, GOALS, AISLES]) {
    assert.ok(Array.isArray(list) && list.length > 0);
  }
});

test('every i18n key has non-empty en, zh, bm', () => {
  for (const [key, val] of Object.entries(I18N)) {
    for (const lang of LANGS) {
      assert.equal(typeof val?.[lang], 'string', `i18n ${key}.${lang} missing`);
      assert.ok(val[lang].trim().length > 0, `i18n ${key}.${lang} empty`);
    }
  }
});

test('every ingredient name has non-empty en, zh, bm', () => {
  for (const ing of Object.values(INGREDIENTS)) {
    for (const lang of LANGS) {
      assert.equal(typeof ing.name?.[lang], 'string', `ingredient ${ing.id} name.${lang} missing`);
      assert.ok(ing.name[lang].trim().length > 0, `ingredient ${ing.id} name.${lang} empty`);
    }
  }
});

test('every recipe name, tools, and 4 steps have non-empty en, zh, bm', () => {
  for (const r of RECIPES) {
    for (const lang of LANGS) {
      assert.ok(String(r.name?.[lang] ?? '').trim().length > 0, `recipe ${r.id} name.${lang} empty`);
      for (const tool of r.tools[lang]) {
        assert.ok(String(tool).trim().length > 0, `recipe ${r.id} tools.${lang} empty item`);
      }
      assert.equal(r.steps[lang].length, 4, `recipe ${r.id} steps.${lang} must have 4 steps`);
      for (const step of r.steps[lang]) {
        assert.ok(String(step).trim().length > 0, `recipe ${r.id} steps.${lang} empty step`);
      }
    }
  }
});

test('all 3 required disclaimers exist in I18N', () => {
  for (const key of ['disclaimer.allergen', 'disclaimer.protein', 'disclaimer.prices']) {
    assert.ok(I18N[key], `missing ${key}`);
  }
});

test('t() and getText() resolve with fallbacks and vars', () => {
  const someKey = Object.keys(I18N)[0];
  assert.equal(t('zh', someKey), I18N[someKey].zh);
  assert.equal(t('en', someKey), I18N[someKey].en);
  assert.equal(t('bm', 'no.such.key'), 'no.such.key');
  assert.equal(getText({ en: 'A', zh: 'B', bm: 'C' }, 'zh'), 'B');
  assert.equal(getText({ en: 'A' }, 'bm'), 'A');
  assert.equal(getText(undefined, 'en'), '');
  assert.ok(t('en', someKey, {}).length > 0);
});
