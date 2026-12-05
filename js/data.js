// Serene Pantry — static data layer (SPEC_v2.md §6, §7)
import { RECIPE_STEPS } from './recipes-steps.js';

export const ALLERGENS = ['seafood', 'dairy', 'eggs', 'soy', 'sesame', 'gluten', 'beef', 'spicy'];
export const DISLIKES = ['no_spicy', 'no_mushroom', 'no_beef', 'no_fish', 'no_tofu'];
export const CUISINES = ['C', 'W', 'K', 'J', 'H'];
export const GOALS = ['P', 'G', 'S', 'W', 'T'];
export const AISLES = ['P', 'M', 'C', 'D', 'S'];

const ing = (id, en, zh, bm, aisle, packQty, unit, priceRM, allergens, kcal, protein, carbs, fat) => ({
  id, name: { en, zh, bm }, aisle, packQty, unit, priceRM,
  allergens, perPack: { kcal, protein, carbs, fat },
});

export const INGREDIENTS = {
  chicken: ing('chicken', 'Chicken breast', '鸡胸肉', 'Dada ayam', 'M', 500, 'g', 18, [], 825, 155, 0, 18),
  salmon: ing('salmon', 'Salmon fillet', '三文鱼柳', 'Filet salmon', 'M', 250, 'g', 22, ['seafood'], 520, 50, 0, 33),
  whitefish: ing('whitefish', 'White fish fillet', '白鱼片', 'Filet ikan putih', 'M', 400, 'g', 16, ['seafood'], 360, 80, 0, 8),
  leanbeef: ing('leanbeef', 'Lean beef slices', '瘦牛肉片', 'Daging lembu tanpa lemak', 'M', 400, 'g', 24, ['beef'], 680, 88, 0, 32),
  prawns: ing('prawns', 'Peeled prawns', '虾仁', 'Udang kupas', 'M', 250, 'g', 18, ['seafood'], 250, 55, 0, 2),
  minced_chicken: ing('minced_chicken', 'Minced chicken', '鸡肉碎', 'Ayam cincang', 'M', 500, 'g', 11, [], 650, 105, 0, 30),
  chicken_thigh: ing('chicken_thigh', 'Boneless chicken thigh', '去骨鸡腿肉', 'Paha ayam tanpa tulang', 'M', 500, 'g', 12, [], 950, 130, 0, 55),
  eggs: ing('eggs', 'Omega eggs', '鸡蛋', 'Telur omega', 'C', 10, 'pcs', 12, ['eggs'], 700, 60, 5, 48),
  tofu: ing('tofu', 'Firm tofu', '豆腐', 'Tauhu keras', 'C', 300, 'g', 3.5, ['soy'], 240, 26, 8, 14),
  tempeh: ing('tempeh', 'Tempeh', '天贝', 'Tempe', 'C', 200, 'g', 6, ['soy'], 390, 40, 20, 22),
  edamame: ing('edamame', 'Edamame', '毛豆', 'Edamame', 'C', 300, 'g', 8, ['soy'], 360, 36, 30, 15),
  yogurt: ing('yogurt', 'Greek yogurt', '希腊酸奶', 'Yogurt Greek', 'C', 500, 'g', 12, ['dairy'], 500, 50, 25, 15),
  milk: ing('milk', 'Low-fat milk', '低脂鲜奶', 'Susu rendah lemak', 'C', 1000, 'ml', 8, ['dairy'], 450, 32, 48, 15),
  wholemeal_bread: ing('wholemeal_bread', 'Wholemeal bread', '全麦面包', 'Roti gandum penuh', 'D', 12, 'slices', 4.5, ['gluten'], 888, 48, 144, 12),
  soba_noodles: ing('soba_noodles', 'Soba noodles', '荞麦面', 'Mi soba', 'D', 200, 'g', 5, ['gluten'], 680, 24, 140, 3),
  spinach: ing('spinach', 'Baby spinach', '菠菜', 'Bayam muda', 'P', 250, 'g', 3.5, [], 70, 8, 10, 1),
  carrot: ing('carrot', 'Carrot', '胡萝卜', 'Lobak merah', 'P', 500, 'g', 3.5, [], 205, 5, 48, 1),
  broccoli: ing('broccoli', 'Broccoli', '西兰花', 'Brokoli', 'P', 300, 'g', 5, [], 102, 8, 20, 1),
  mushroom: ing('mushroom', 'Mushrooms', '蘑菇', 'Cendawan', 'P', 200, 'g', 5, [], 44, 6, 6, 1),
  tomato: ing('tomato', 'Tomatoes', '番茄', 'Tomato', 'P', 500, 'g', 4, [], 90, 4, 20, 1),
  cucumber: ing('cucumber', 'Japanese cucumber', '黄瓜', 'Timun Jepun', 'P', 300, 'g', 3, [], 45, 2, 10, 0),
  bellpepper: ing('bellpepper', 'Bell pepper', '彩椒', 'Lada benggala', 'P', 300, 'g', 4.5, [], 90, 3, 20, 1),
  onion: ing('onion', 'Yellow onion', '洋葱', 'Bawang kuning', 'P', 500, 'g', 3, [], 200, 6, 46, 1),
  garlic: ing('garlic', 'Garlic', '蒜头', 'Bawang putih', 'P', 100, 'g', 2.5, [], 150, 6, 33, 1),
  ginger: ing('ginger', 'Ginger', '姜', 'Halia', 'P', 100, 'g', 2.5, [], 80, 2, 18, 1),
  lemon: ing('lemon', 'Lemon', '柠檬', 'Lemon', 'P', 3, 'pcs', 4, [], 60, 2, 18, 0),
  sweetpotato: ing('sweetpotato', 'Sweet potato', '番薯', 'Ubi keledek', 'P', 500, 'g', 4, [], 430, 8, 100, 1),
  lettuce: ing('lettuce', 'Romaine lettuce', '生菜', 'Salad romaine', 'P', 250, 'g', 4, [], 42, 3, 8, 0),
  cabbage: ing('cabbage', 'Cabbage', '包菜', 'Kubis', 'P', 500, 'g', 4, [], 125, 6.5, 29, 1),
  potato: ing('potato', 'Potato', '土豆', 'Kentang', 'P', 1000, 'g', 4.5, [], 770, 20, 170, 1),
  banana: ing('banana', 'Banana', '香蕉', 'Pisang', 'P', 5, 'pcs', 3.5, [], 445, 5, 114, 1.5),
  rice: ing('rice', 'Brown rice (raw)', '糙米', 'Beras perang', 'D', 1000, 'g', 8.5, [], 3600, 75, 760, 27),
  oats: ing('oats', 'Rolled oats', '燕麦', 'Oat gulung', 'D', 500, 'g', 7, ['gluten'], 1900, 65, 330, 35),
  quinoa: ing('quinoa', 'Quinoa', '藜麦', 'Kuinoa', 'D', 300, 'g', 12, [], 1100, 42, 195, 18),
  noodles: ing('noodles', 'Wholewheat noodles', '全麦面', 'Mi gandum penuh', 'D', 400, 'g', 6, ['gluten'], 1400, 48, 280, 8),
  wrap: ing('wrap', 'Wholemeal wraps', '全麦卷饼', 'Kulit wrap gandum penuh', 'D', 6, 'pcs', 8, ['gluten'], 1050, 30, 180, 24),
  oliveoil: ing('oliveoil', 'Olive oil', '橄榄油', 'Minyak zaitun', 'S', 250, 'ml', 18, [], 2000, 0, 0, 225),
  soysauce: ing('soysauce', 'Low-sodium soy sauce', '低钠酱油', 'Kicap rendah garam', 'S', 300, 'ml', 7, ['soy', 'gluten'], 80, 8, 8, 0),
  sesame: ing('sesame', 'Sesame seeds', '芝麻', 'Biji bijan', 'S', 100, 'g', 4, ['sesame'], 570, 18, 23, 50),
  chili: ing('chili', 'Gochujang chili paste', '辣酱', 'Pes cili gochujang', 'S', 100, 'g', 3.5, ['spicy', 'soy', 'gluten'], 200, 5, 40, 2),
  oyster_sauce: ing('oyster_sauce', 'Oyster sauce', '蚝油', 'Sos tiram', 'S', 255, 'ml', 5.5, ['seafood', 'soy', 'gluten'], 232, 5, 45, 2),
  honey: ing('honey', 'Honey', '蜂蜜', 'Madu', 'S', 500, 'ml', 12, [], 1500, 1.5, 407, 0),
};

// Per-unit nutrition for every ingredient, keyed by ingredient id (SPEC_v2.md §6):
// g/ml items carry per-100-unit macros, pcs items carry per-piece macros. Derived from
// the per-pack values above so the two representations can never drift apart.
export const INGREDIENT_NUTRITION = Object.fromEntries(Object.values(INGREDIENTS).map((ing) => {
  const divisor = ing.unit === 'pcs' ? ing.packQty : ing.packQty / 100;
  return [ing.id, {
    id: ing.id,
    unit: ing.unit,
    ...ing.unit === 'pcs'
      ? { perPiece: { kcal: ing.perPack.kcal / divisor, protein: ing.perPack.protein / divisor, carbs: ing.perPack.carbs / divisor, fat: ing.perPack.fat / divisor } }
      : { per100: { kcal: ing.perPack.kcal / divisor, protein: ing.perPack.protein / divisor, carbs: ing.perPack.carbs / divisor, fat: ing.perPack.fat / divisor } },
    allergens: [...ing.allergens],
  }];
}));

// Per-person nutrition and allergen union of a recipe's ingredients list
// ([{ id, amount }, ...]; amounts are per person, pcs amounts are piece counts).
export function computeRecipeNutritionAndAllergens(ingredientsList) {
  const totals = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const allergens = new Set();
  for (const item of ingredientsList || []) {
    const nutrition = INGREDIENT_NUTRITION[item.id];
    if (!nutrition) continue;
    const amount = Number(item.amount) || 0;
    const base = nutrition.unit === 'pcs' ? nutrition.perPiece : nutrition.per100;
    const factor = nutrition.unit === 'pcs' ? amount : amount / 100;
    totals.kcal += factor * base.kcal;
    totals.protein += factor * base.protein;
    totals.carbs += factor * base.carbs;
    totals.fat += factor * base.fat;
    for (const a of nutrition.allergens) allergens.add(a);
  }
  return { ...totals, allergens: [...allergens] };
}

const rec = (id, cuisine, slots, prepMin, cookMin, goals, emoji, gradient, en, zh, bm, ingredients) => ({
  id, cuisine, slots: slots.split(''), prepMin, cookMin, goals, emoji, gradient,
  name: { en, zh, bm },
  ingredients: ingredients.map(([iid, amount]) => ({ id: iid, amount })),
  ...RECIPE_STEPS[id],
});

export const RECIPES = [
  rec('r1', 'C', 'LD', 15, 15, ['P', 'T'], '🍛', 'cream-rose', 'Ginger Chicken Rice Bowl', '姜香嫩鸡糙米饭', 'Mangkuk Nasi Ayam Halia', [['chicken', 150], ['rice', 90], ['spinach', 80], ['carrot', 50], ['ginger', 8], ['soysauce', 8]]),
  rec('r2', 'C', 'LD', 10, 12, ['S', 'T'], '🍅', 'rose-coral', 'Tomato Egg Tofu Rice', '番茄滑蛋豆腐饭', 'Nasi Tauhu Telur Tomato', [['tofu', 150], ['tomato', 120], ['eggs', 1.5], ['rice', 90], ['onion', 30], ['oliveoil', 4]]),
  rec('r3', 'W', 'LD', 10, 20, ['P', 'G'], '🐟', 'lightblue-canvas', 'Lemon Salmon Broccoli Tray', '柠檬烤三文鱼西兰花', 'Salmon Panggang Lemon & Brokoli', [['salmon', 140], ['broccoli', 110], ['sweetpotato', 110], ['oliveoil', 5], ['lemon', 0.3]]),
  rec('r4', 'C', 'LD', 15, 12, ['P'], '🥩', 'cream-coral', 'Beef Pepper Stir-fry', '彩椒炒牛肉饭', 'Nasi Daging Goreng Lada Benggala', [['leanbeef', 130], ['bellpepper', 90], ['broccoli', 80], ['rice', 90], ['garlic', 5], ['soysauce', 8]]),
  rec('r5', 'K', 'LD', 15, 15, ['P', 'W'], '🍲', 'cream-lightblue', 'Tofu Veggie Bibimbap', '韩式豆腐拌饭', 'Bibimbap Tauhu Sayur', [['tofu', 160], ['rice', 85], ['spinach', 80], ['carrot', 50], ['mushroom', 60], ['sesame', 5]]),
  rec('r6', 'J', 'LD', 12, 15, ['P', 'G'], '🍣', 'lightblue-cream', 'Salmon Edamame Don', '三文鱼毛豆盖饭', 'Don Salmon Edamame', [['salmon', 130], ['rice', 90], ['edamame', 60], ['cucumber', 60], ['soysauce', 6], ['sesame', 3]]),
  rec('r7', 'W', 'BL', 10, 10, ['G', 'W'], '🥬', 'cream-rose', 'Chicken Lettuce Wraps', '鸡肉生菜卷', 'Balutan Salad Ayam', [['chicken', 140], ['lettuce', 100], ['carrot', 40], ['bellpepper', 60], ['onion', 25], ['soysauce', 6]]),
  rec('r8', 'H', 'LD', 12, 15, ['P', 'W'], '🦐', 'lightblue-coral', 'Prawn Quinoa Bowl', '鲜虾藜麦碗', 'Mangkuk Kuinoa Udang', [['prawns', 130], ['quinoa', 70], ['cucumber', 60], ['tomato', 70], ['lettuce', 60], ['lemon', 0.3], ['oliveoil', 4]]),
  rec('r9', 'W', 'B', 8, 10, ['P', 'T'], '🥣', 'cream-lightblue', 'Mushroom Egg Savory Oats', '蘑菇鸡蛋咸燕麦', 'Oat Telur Cendawan Berperisa', [['oats', 55], ['eggs', 1.5], ['mushroom', 70], ['spinach', 50], ['milk', 100]]),
  rec('r10', 'H', 'LD', 12, 18, ['G', 'S'], '🍠', 'cream-coral', 'Sweet Potato Tempeh Bowl', '番薯天贝碗', 'Mangkuk Tempe Ubi Keledek', [['tempeh', 110], ['sweetpotato', 140], ['broccoli', 90], ['lettuce', 60], ['oliveoil', 5]]),
  rec('r11', 'C', 'BLD', 10, 12, ['S', 'T'], '🍜', 'lightblue-cream', 'Ginger Fish Noodle Soup', '姜丝鱼片汤面', 'Mi Sup Ikan Halia', [['whitefish', 140], ['noodles', 75], ['spinach', 70], ['carrot', 40], ['ginger', 10]]),
  rec('r12', 'C', 'BL', 8, 8, ['P', 'T'], '🍳', 'rose-coral', 'Spinach Tofu Egg Scramble', '菠菜豆腐炒蛋', 'Telur Hancur Bayam Tauhu', [['eggs', 2], ['tofu', 110], ['tomato', 80], ['spinach', 60], ['oliveoil', 3]]),
  rec('r13', 'H', 'LD', 12, 15, ['P', 'G'], '🥗', 'cream-lightblue', 'Chicken Quinoa Salad', '鸡胸藜麦沙拉', 'Salad Kuinoa Ayam', [['chicken', 140], ['quinoa', 65], ['lettuce', 80], ['cucumber', 60], ['tomato', 60], ['lemon', 0.3], ['oliveoil', 4]]),
  rec('r14', 'K', 'LD', 12, 12, ['P'], '🍚', 'cream-rose', 'Sesame Beef Rice Bowl', '芝麻牛肉饭', 'Mangkuk Nasi Daging Bijan', [['leanbeef', 125], ['rice', 90], ['carrot', 50], ['spinach', 70], ['soysauce', 6], ['sesame', 4]]),
  rec('r15', 'J', 'LD', 12, 12, ['S', 'W'], '🍄', 'lightblue-cream', 'Mushroom Tofu Don', '香菇豆腐盖饭', 'Don Tauhu Cendawan', [['tofu', 160], ['rice', 90], ['mushroom', 80], ['spinach', 70], ['carrot', 40], ['soysauce', 6]]),
  rec('r16', 'W', 'B', 5, 0, ['P', 'W'], '🥛', 'cream-lightblue', 'Yogurt Oat Bowl', '酸奶燕麦碗', 'Mangkuk Oat Yogurt', [['yogurt', 160], ['oats', 45], ['milk', 60], ['sesame', 4]]),
  rec('r17', 'W', 'BL', 10, 10, ['P'], '🌯', 'cream-coral', 'Lemon Chicken Wrap', '柠檬鸡肉卷饼', 'Wrap Ayam Lemon', [['chicken', 130], ['wrap', 1], ['lettuce', 60], ['cucumber', 50], ['tomato', 50], ['lemon', 0.2]]),
  rec('r18', 'K', 'LD', 12, 12, ['P'], '🌶️', 'rose-coral', 'Spicy Chicken Veggie Bowl', '韩式辣鸡拌饭', 'Mangkuk Ayam Pedas Sayur', [['chicken', 145], ['rice', 90], ['spinach', 70], ['carrot', 50], ['chili', 10], ['sesame', 4]]),
  rec('r19', 'C', 'LD', 10, 12, ['S', 'T'], '🍳', 'rose-coral', 'Egg Fried Rice with Spinach', '菠菜蛋炒饭', 'Nasi Goreng Telur Bayam', [['rice', 90], ['eggs', 1.5], ['spinach', 70], ['carrot', 40], ['garlic', 5], ['oliveoil', 4], ['soysauce', 6]]),
  rec('r20', 'H', 'LD', 12, 18, ['G', 'S'], '🍠', 'cream-coral', 'Tempeh Tomato Rice', '天贝番茄饭', 'Nasi Tempe Tomato', [['tempeh', 110], ['tomato', 120], ['onion', 30], ['garlic', 5], ['rice', 90], ['soysauce', 6], ['oliveoil', 4]]),
  rec('r21', 'C', 'LD', 10, 12, ['S', 'T'], '🍜', 'lightblue-cream', 'Tofu Mushroom Noodle Soup', '豆腐蘑菇汤面', 'Mi Sup Tauhu Cendawan', [['tofu', 150], ['mushroom', 60], ['noodles', 75], ['spinach', 50], ['ginger', 8], ['soysauce', 6]]),
  rec('r22', 'C', 'BL', 8, 8, ['P', 'T'], '🍳', 'rose-coral', 'Sweet Potato Spinach Egg Scramble', '番薯菠菜炒蛋', 'Telur Hancur Ubi Keledek Bayam', [['eggs', 2], ['sweetpotato', 110], ['spinach', 60], ['oliveoil', 3]]),
  rec('r23', 'W', 'BL', 5, 0, ['P', 'W'], '🥛', 'cream-lightblue', 'Yogurt Cucumber Tomato Wrap', '酸奶黄瓜番茄卷饼', 'Wrap Yogurt Timun Tomato', [['wrap', 1], ['yogurt', 100], ['cucumber', 50], ['tomato', 60]]),
  rec('r24', 'C', 'BD', 10, 12, ['S', 'T'], '🍜', 'lightblue-cream', 'Ginger Spinach Rice Porridge', '姜香菠菜粥', 'Bubur Nasi Halia Bayam', [['rice', 60], ['ginger', 8], ['spinach', 60], ['carrot', 40]]),
];
