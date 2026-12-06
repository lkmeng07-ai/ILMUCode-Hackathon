// Serene Pantry — i18n helpers (SPEC_v2.md §3)
import { I18N } from './i18n-strings.js';

export const LANGS = ['en', 'zh', 'bm'];

// Extra keys kept here so i18n-strings.js (auto-generated) stays untouched.
Object.assign(I18N, {
  // Menu cards
  "menu.pax": { en: "Pax", zh: "人数", bm: "Pax" },
  "menu.fitsFamilyPrefs": { en: "Fits family prefs", zh: "符合家庭忌口", bm: "Sesuai pantang keluarga" },
  "menu.proteinLabel": { en: "Protein:", zh: "蛋白质：", bm: "Protein:" },
  "menu.proteinBoost": { en: "Boost", zh: "强化", bm: "Tambahan" },
  "menu.proteinPerPerson": { en: "{n}g / person", zh: "{n}g / 人", bm: "{n}g / orang" },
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
  "cookedBadge": { en: "✓ Cooked", zh: "✓ 已烹饪", bm: "✓ Sudah dimasak" },
  "menu.leftoverSavedToast": { en: "Saved {n} portions to Fridge Leftovers.", zh: "已将 {n} 份剩菜存入冰箱剩菜区。", bm: "{n} hidangan lebihan disimpan ke Peti Sejuk." },
  "menu.markedCookedToast": { en: "Marked cooked & deducted fridge stock.", zh: "已标记烹饪并扣减冰箱库存。", bm: "Ditanda dimasak & stok peti sejuk ditolak." },
  // Healthy Recipes
  "nav.recipes": { en: "Healthy Recipes", zh: "健康食谱", bm: "Resipi Sihat" },
  "assignDayLabel": { en: "Day", zh: "第几天", bm: "Hari" },
  "assignMealSlotLabel": { en: "Meal Slot", zh: "餐段", bm: "Waktu Makan" },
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
  "fridge.leftoverAssignedToast": { en: "Assigned leftover meal to menu (RM 0 grocery cost).", zh: "已将剩菜分配到菜单（采购成本 RM 0）。", bm: "Lebihan ditetapkan ke menu (kos barang dapur RM 0)." },
  // Create Recipe modal
  "create.btn": { en: "+ Create Recipe", zh: "+ 新建食谱", bm: "+ Cipta Resipi" },
  "create.title": { en: "Create Recipe", zh: "新建食谱", bm: "Cipta Resipi" },
  "create.dishName": { en: "Dish name", zh: "菜名", bm: "Nama hidangan" },
  "create.cuisine": { en: "Cuisine", zh: "菜系", bm: "Jenis masakan" },
  "create.mealSlots": { en: "Meal slots", zh: "适餐时段", bm: "Waktu makan" },
  "create.prepMin": { en: "Prep (min)", zh: "备料（分钟）", bm: "Sedia (minit)" },
  "create.cookMin": { en: "Cook (min)", zh: "烹饪（分钟）", bm: "Masak (minit)" },
  "create.ingredients": { en: "Ingredients", zh: "食材", bm: "Bahan-bahan" },
  "create.ingredient": { en: "Ingredient", zh: "食材", bm: "Bahan" },
  "create.qtyPerPerson": { en: "Qty / person", zh: "每人用量", bm: "Kuantiti / orang" },
  "create.ingredientPlaceholder": { en: "Select…", zh: "请选择…", bm: "Pilih…" },
  "create.addIngredient": { en: "+ Add Ingredient", zh: "+ 添加食材", bm: "+ Tambah Bahan" },
  "create.removeIngredient": { en: "Remove ingredient", zh: "移除食材", bm: "Buang bahan" },
  "create.nutritionPreview": { en: "Nutrition per person", zh: "每人营养", bm: "Pemakanan seorang" },
  "create.kcal": { en: "Kcal", zh: "千卡", bm: "Kcal" },
  "create.protein": { en: "Protein", zh: "蛋白质", bm: "Protein" },
  "create.carbs": { en: "Carbs", zh: "碳水", bm: "Karbo" },
  "create.fat": { en: "Fat", zh: "脂肪", bm: "Lemak" },
  "create.tools": { en: "Tools", zh: "厨具", bm: "Alatan" },
  "create.tool.pan": { en: "Pan", zh: "平底锅", bm: "Kuali" },
  "create.tool.pot": { en: "Pot", zh: "汤锅", bm: "Periuk" },
  "create.tool.wok": { en: "Wok", zh: "炒锅", bm: "Kuali wok" },
  "create.tool.riceCooker": { en: "Rice cooker", zh: "电饭煲", bm: "Periuk nasi" },
  "create.tool.knife": { en: "Knife", zh: "菜刀", bm: "Pisau" },
  "create.tool.board": { en: "Chopping board", zh: "砧板", bm: "Papan pemotong" },
  "create.steps": { en: "Steps", zh: "步骤", bm: "Langkah" },
  "create.stepsHint": { en: "One step per line (up to 4).", zh: "每行一步（最多 4 步）。", bm: "Satu langkah setiap baris (maksimum 4)." },
  "create.autoSteps": { en: "Auto-generate steps", zh: "自动生成步骤", bm: "Jana langkah automatik" },
  "create.save": { en: "Save Recipe", zh: "保存食谱", bm: "Simpan Resipi" },
  "create.toast.nameMissing": { en: "Please give your dish a name.", zh: "请填写菜名。", bm: "Sila beri nama hidangan anda." },
  "create.toast.ingredientsMissing": { en: "Add at least one ingredient with a quantity.", zh: "请至少添加一种带用量的食材。", bm: "Tambah sekurang-kurangnya satu bahan dengan kuantiti." },
  "create.toast.slotsMissing": { en: "Pick at least one meal slot.", zh: "请至少选择一个餐段。", bm: "Pilih sekurang-kurangnya satu waktu makan." },
  "create.toast.saved": { en: "Custom recipe saved.", zh: "自定义食谱已保存。", bm: "Resipi tersuai disimpan." },
  // Custom recipe management (edit / delete)
  "customBadge": { en: "Custom", zh: "自定义", bm: "Tersuai" },
  "editRecipeBtn": { en: "Edit", zh: "编辑", bm: "Sunting" },
  "deleteRecipeBtn": { en: "Delete", zh: "删除", bm: "Padam" },
  "editRecipeTitle": { en: "Edit Recipe", zh: "编辑食谱", bm: "Sunting Resipi" },
  "saveChangesBtn": { en: "Save Changes", zh: "保存更改", bm: "Simpan Perubahan" },
  "recipeUpdatedToast": { en: "Custom recipe updated.", zh: "自定义食谱已更新。", bm: "Resipi tersuai dikemas kini." },
  "recipeDeletedToast": { en: "Custom recipe deleted.", zh: "自定义食谱已删除。", bm: "Resipi tersuai dipadam." },
  "deleteRecipeConfirm": { en: "Delete this custom recipe? It will also be removed from your menu and leftovers.", zh: "确定删除该自定义食谱？它也会从菜单和剩菜中移除。", bm: "Padam resipi tersuai ini? Ia juga akan dibuang daripada menu dan lebihan anda." },
  "create.step.prep": { en: "Wash and prep: {items}.", zh: "清洗并处理：{items}。", bm: "Basuh dan sediakan: {items}." },
  "create.step.heat": { en: "Heat the {tool} over medium heat.", zh: "中火预热{tool}。", bm: "Panaskan {tool} atas api sederhana." },
  "create.step.cook": { en: "Cook and stir {items} for about {min} minutes until evenly cooked.", zh: "放入{items}，翻炒约 {min} 分钟至均匀熟透。", bm: "Masak dan kacau {items} selama kira-kira {min} minit hingga masak rata." },
  "create.step.serve": { en: "Season to taste, plate, and serve hot.", zh: "按口味调味，装盘后趁热享用。", bm: "Perasakan, susun dan hidangkan panas." },
  "create.toolFallback": { en: "pan", zh: "平底锅", bm: "kuali" },
  // Family member notes: quick presets + surfaced banners
  "notePlaceholder": { en: "e.g. Less oil & salt, diabetic-friendly, or kitchen role...", zh: "例如：少油少盐、控糖、或负责煮饭...", bm: "cth. Kurang minyak & garam, mesra diabetes..." },
  "noteHelperHint": { en: "Shown in Cook Mode & Grocery List", zh: "将同步显示在煮饭模式与采购清单顶部", bm: "Dipaparkan dalam Mod Masak & Senarai Belian" },
  "familyKitchenNotes": { en: "Family Kitchen Notes", zh: "家庭饮食备忘", bm: "Nota Dapur Keluarga" },
  // Chip labels double as the note phrase appended on tap, so each wording must keep the
  // keywords logic.js matches on (less oil/少油/少盐, low sugar/低糖/控糖, 软烂, lembut...).
  "chipLessOilSalt": { en: "Less oil & salt (-50%)", zh: "少油少盐（油盐减半）", bm: "Kurang minyak & garam (-50%)" },
  "chipLowSugar": { en: "Low sugar (filter)", zh: "低糖控糖（过滤含糖食谱）", bm: "Kurang gula (tapis resipi manis)" },
  "chipSoftFood": { en: "Soft texture (+5m cook)", zh: "软烂易嚼（多焖煮 5 分钟）", bm: "Tekstur lembut (+5 minit masak)" },
  "chipKidsFriendly": { en: "Kids-friendly", zh: "儿童口味", bm: "Mesra kanak-kanak" },
  // Cook Mode live servings stepper
  "cook.pax.dec": { en: "Decrease servings", zh: "减少人数", bm: "Kurangkan hidangan" },
  "cook.pax.inc": { en: "Increase servings", zh: "增加人数", bm: "Tambah hidangan" },
  // Recipe Detail modal
  "servingsLabel": { en: "Servings", zh: "份数", bm: "Hidangan" },
  "ingredientsNeeded": { en: "Ingredients needed", zh: "所需食材", bm: "Bahan diperlukan" },
  "prepLabel": { en: "Prep", zh: "备料", bm: "Sedia" },
  "cookLabel": { en: "Cook", zh: "烹饪", bm: "Masak" },
  "stepsLabel": { en: "Steps", zh: "步骤", bm: "Langkah" },
  "toolsEquipment": { en: "Tools & Equipment", zh: "所需厨具", bm: "Alatan & Perkakas" },
  "nutritionPerPerson": { en: "Nutrition Facts (per person)", zh: "营养成分（每人份）", bm: "Fakta Nutrisi (seorang)" },
  "directionsLabel": { en: "Directions", zh: "烹饪步骤", bm: "Cara Memasak" },
  "tagHighProtein": { en: "High Protein", zh: "高蛋白", bm: "Tinggi Protein" },
  "tagLowGi": { en: "Low-GI / Diabetic-Friendly", zh: "低升糖 / 控糖友好", bm: "Rendah GI / Mesra Diabetes" }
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
