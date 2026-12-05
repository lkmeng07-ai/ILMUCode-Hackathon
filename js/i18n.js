// Serene Pantry — i18n helpers (SPEC_v2.md §3)
import { I18N } from './i18n-strings.js';

export const LANGS = ['en', 'zh', 'bm'];

// Extra keys kept here so i18n-strings.js (auto-generated) stays untouched.
Object.assign(I18N, {
  // Menu cards
  "menu.pax": { en: "Pax", zh: "人数", bm: "Pax" },
  "menu.fitsFamilyPrefs": { en: "Fits family prefs", zh: "符合家庭忌口", bm: "Sesuai pantang keluarga" },
  "menu.baseProtein": { en: "Base", zh: "基础", bm: "Asas" },
  "menu.addedProtein": { en: "Added", zh: "增量", bm: "Tambahan" },
  "menu.totalProtein": { en: "total", zh: "总计", bm: "jumlah" },
  "menu.fridgeUsedLabel": { en: "Fridge used", zh: "已用冰箱库存", bm: "Stok peti sejuk digunakan" },
  "menu.quickSwap": { en: "Quick swap", zh: "快速换菜", bm: "Tukar pantas" },
  "menu.chooseDish": { en: "Choose dish", zh: "选择菜品", bm: "Pilih hidangan" },
  "menu.detailsNutrition": { en: "Details & Nutrition", zh: "详情与营养", bm: "Butiran & Pemakanan" },
  "menu.cookMode": { en: "Cook mode", zh: "烹饪模式", bm: "Mod Memasak" },
  "menu.saveLeftover": { en: "Save leftover", zh: "存入剩菜", bm: "Simpan lebihan" },
  "menu.markCooked": { en: "Mark cooked", zh: "标记已烹饪", bm: "Tanda dimasak" },
  "menu.cookedDone": { en: "Cooked", zh: "已烹饪", bm: "Dimasak" },
  "menu.leftoverSavedToast": { en: "Saved 2 portions to Fridge Leftovers.", zh: "已将 2 份剩菜存入冰箱剩菜区。", bm: "2 hidangan lebihan disimpan ke Peti Sejuk." },
  "menu.markedCookedToast": { en: "Marked cooked & deducted fridge stock.", zh: "已标记烹饪并扣减冰箱库存。", bm: "Ditanda dimasak & stok peti sejuk ditolak." },
  // Healthy Recipes
  "nav.recipes": { en: "Healthy Recipes", zh: "健康食谱", bm: "Resipi Sihat" },
  "assignDayLabel": { en: "Day", zh: "第几天", bm: "Hari" },
  "assignMealSlotLabel": { en: "Meal Slot", zh: "餐段", bm: "Slot Makan" },
  "recipesKicker": { en: "YOUR HOME KITCHEN", zh: "家庭厨房食谱库", bm: "DAPUR RUMAH ANDA" },
  "recipesTitle": { en: "Healthy Recipes", zh: "健康食谱", bm: "Resipi Sihat" },
  "recipesSubtitle": { en: "healthy recipes available to explore & assign.", zh: "道健康食谱可供浏览与排餐。", bm: "resipi sihat tersedia untuk diteroka & dipilih." },
  "searchRecipesPlaceholder": { en: "Search recipes or ingredients...", zh: "搜索食谱或食材...", bm: "Cari resipi atau bahan..." },
  "filterAllRecipes": { en: "All recipes", zh: "全部食谱", bm: "Semua resipi" },
  "filterPlannedDishes": { en: "Planned dishes", zh: "已排入菜单", bm: "Hidangan dirancang" },
  "filterAllMeals": { en: "All Meals", zh: "全部餐段", bm: "Semua Waktu" },
  "proteinPerPerson": { en: "protein / person", zh: "蛋白质 / 人", bm: "protein / orang" },
  "addToMenuBtn": { en: "+ Menu", zh: "+ 排入菜单", bm: "+ Menu" },
  "assignSlotTitle": { en: "Assign to Daily Menu", zh: "排入每日菜单", bm: "Masukkan ke Menu Harian" },
  "assignedToMenuToast": { en: "Added dish to your daily menu.", zh: "已将该菜品排入每日菜单。", bm: "Hidangan ditambah ke menu harian." },
  // Fridge & Leftovers
  "fridge.fullTitle": { en: "Fridge & Leftovers", zh: "冰箱与剩菜", bm: "Peti Sejuk & Lebihan" },
  "fridge.fullSubtitle": { en: "Track raw ingredients & cooked leftovers so Kakak cooks expiring items first and avoids duplicate buying.", zh: "记录食材与熟食剩菜，让帮佣姐姐优先消耗临期食材并避免重复购买。", bm: "Jejak bahan mentah & lebihan masakan supaya Kakak memasak bahan hampir luput dahulu dan mengelak pembelian berulang." },
  "fridge.addBtn": { en: "+ Add", zh: "+ 添加", bm: "+ Tambah" },
  "fridge.cookedLeftoversTitle": { en: "Cooked Leftover Meals (Ready to Reheat · RM 0)", zh: "熟食剩菜（可再加热 · RM 0）", bm: "Lebihan Masakan (Sedia Dipanaskan Semula · RM 0)" },
  "fridge.eatMeFirstBadge": { en: "Eat Me First", zh: "优先消耗", bm: "Makan Saya Dahulu" },
  "fridge.portionsRemaining": { en: "portions remaining", zh: "份剩余", bm: "hidangan baki" },
  "fridge.kcalPerPax": { en: "kcal/pax", zh: "千卡/人", bm: "kcal/pax" },
  "fridge.assignInMenu": { en: "Assign in Daily Menu", zh: "分配到每日菜单", bm: "Tetapkan dalam Menu Harian" },
  "fridge.eatMeFirstGroup": { en: "Eat Me First (1–2d)", zh: "优先消耗 (1–2天)", bm: "Makan Dahulu (1–2 hari)" },
  "fridge.stillFreshGroup": { en: "Still Fresh (3–7d)", zh: "仍然新鲜 (3–7天)", bm: "Masih Segar (3–7 hari)" },
  "fridge.itemsCount": { en: "items", zh: "项", bm: "item" },
  "fridge.autoDeductedHint": { en: "auto-deducted from shopping list", zh: "已自动从采购单扣减", bm: "ditolak secara automatik daripada senarai barang dapur" },
  "fridge.addRawTab": { en: "Raw Ingredient", zh: "生鲜食材", bm: "Bahan Mentah" },
  "fridge.addLeftoverTab": { en: "Cooked Leftover", zh: "熟食剩菜", bm: "Lebihan Masakan" },
  "fridge.leftoverAssignedToast": { en: "Assigned leftover meal to menu (RM 0 grocery cost).", zh: "已将剩菜分配到菜单（采购成本 RM 0）。", bm: "Lebihan ditetapkan ke menu (kos barang dapur RM 0)." }
});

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
