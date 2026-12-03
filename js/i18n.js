// Serene Pantry — i18n helpers (SPEC_v2.md §3)
import { I18N } from './i18n-strings.js';

export const LANGS = ['en', 'zh', 'bm'];

// t(lang, key, vars) — translate a key with {varName} token substitution.
export function t(lang, key, vars = {}) {
  const entry = I18N[key];
  let s = entry?.[lang] ?? entry?.en ?? key;
  for (const [k, v] of Object.entries(vars)) {
    s = s.replaceAll(`{${k}}`, String(v));
  }
  return s;
}

// getText(obj, lang) — pick a localized string from an {en, zh, bm} object.
export function getText(obj, lang) {
  return obj?.[lang] ?? obj?.en ?? '';
}
