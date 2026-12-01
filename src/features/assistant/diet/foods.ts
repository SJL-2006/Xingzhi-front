/**
 * 精选食物库（58 项）：覆盖三餐常用主食 / 蛋白 / 蔬菜 / 水果 / 坚果 / 油
 *
 * 数据取自「膳时·控糖管家」src/data/foodDatabase.ts（每 100g 可食部，
 * 参考《中国食物成分表》近似值，仅供日常饮食参考，非医疗数据）。
 * 每项保留：适宜度（diabetic / prevention）、GI、八项营养、默认克数、分类（忌口用）、图片名。
 */
import type { FoodCategory, FoodItem, FoodTag, Nutrients, TasteTag } from './types'

/** 营养简写工厂：n(千卡, 蛋白 g, 脂肪 g, 碳水 g, 糖 g, 纤维 g, GI, 钠 mg) */
const n = (
  kcal: number,
  protein: number,
  fat: number,
  carb: number,
  sugar: number,
  fiber: number,
  gi: number,
  sodium: number,
): Nutrients => ({
  caloriesKcal: kcal,
  proteinG: protein,
  fatG: fat,
  carbG: carb,
  sugarG: sugar,
  fiberG: fiber,
  gi,
  sodiumMg: sodium,
})

/** 条目简写工厂：图片文件名默认与食物名一致（public/foods/<名称>.jpg） */
const f = (
  id: string,
  name: string,
  category: FoodCategory,
  per100g: Nutrients,
  flavors: TasteTag[],
  tags: FoodTag[],
  defaultPortionG: number,
  diabetic: 0 | 1 | 2,
  prevention: 0 | 1 | 2,
): FoodItem => ({
  id,
  name,
  category,
  per100g,
  flavors,
  tags,
  defaultPortionG,
  suitability: { diabetic, prevention },
  image: name,
})

const FOOD_LIST: FoodItem[] = [
  /* ============ 主食谷物 ============ */
  f('oat', '燕麦片', 'grain', n(367, 15, 6.7, 61, 1, 5.3, 55, 4),
    ['light'], ['lowGi', 'wholeGrain', 'highFiber'], 50, 2, 2),
  f('rice', '白米饭', 'grain', n(116, 2.6, 0.3, 25.9, 0.1, 0.3, 83, 2),
    ['light'], [], 150, 1, 2),
  f('mixedRice', '杂粮饭', 'grain', n(140, 3.4, 0.9, 30, 0.2, 1.6, 49, 2),
    ['light'], ['lowGi', 'wholeGrain', 'highFiber'], 150, 2, 2),
  f('mixedPorridge', '杂粮粥', 'grain', n(60, 1.8, 0.5, 13, 0.3, 1.2, 50, 2),
    ['light'], ['lowGi', 'wholeGrain'], 250, 2, 2),
  f('milletPorridge', '小米粥', 'grain', n(46, 1.4, 0.7, 9.7, 0.1, 0.2, 61, 1),
    ['light'], ['lowGi'], 250, 1, 2),
  f('corn', '鲜玉米', 'grain', n(112, 4, 1.2, 22.8, 6.3, 2.9, 55, 1),
    ['light'], ['lowGi', 'highFiber'], 200, 2, 2),
  f('sweetPotato', '蒸红薯', 'grain', n(99, 1.4, 0.2, 23.1, 4.5, 1.6, 63, 28),
    ['light'], ['highFiber'], 150, 1, 2),
  f('buckwheatNoodle', '荞麦面', 'grain', n(129, 4.8, 1.5, 26, 0.4, 1.6, 59, 60),
    ['light'], ['lowGi', 'wholeGrain'], 150, 2, 2),
  f('wholeWheatBun', '全麦馒头', 'grain', n(220, 7.9, 1.1, 45, 1.5, 2.5, 55, 80),
    ['light'], ['wholeGrain'], 80, 2, 2),
  f('noodle', '白面条', 'grain', n(110, 3.9, 0.4, 24.3, 0.5, 0.8, 81, 85),
    ['light'], [], 150, 1, 2),

  /* ============ 蔬菜 ============ */
  f('broccoli', '西兰花', 'vegetable', n(36, 4.1, 0.6, 4.3, 1.7, 1.6, 15, 18),
    ['light'], ['lowGi', 'highFiber', 'leafyGreen'], 200, 2, 2),
  f('spinach', '菠菜', 'vegetable', n(28, 2.6, 0.3, 4.5, 0.4, 1.7, 15, 85),
    ['light'], ['lowGi', 'leafyGreen'], 200, 2, 2),
  f('rape', '油菜', 'vegetable', n(25, 1.8, 0.5, 3.8, 1, 1.1, 15, 73),
    ['light'], ['lowGi', 'leafyGreen'], 200, 2, 2),
  f('celery', '芹菜', 'vegetable', n(22, 1.2, 0.2, 4.5, 1.3, 1.6, 15, 159),
    ['light'], ['lowGi', 'highFiber'], 150, 2, 2),
  f('tomato', '番茄', 'vegetable', n(20, 0.9, 0.2, 4, 2.9, 0.5, 15, 5),
    ['light'], ['lowGi'], 200, 2, 2),
  f('cucumber', '黄瓜', 'vegetable', n(16, 0.8, 0.2, 2.9, 1.8, 0.5, 15, 5),
    ['light'], ['lowGi'], 200, 2, 2),
  f('carrot', '胡萝卜', 'vegetable', n(39, 1, 0.2, 8.8, 4.7, 1.1, 47, 71),
    ['light'], ['lowGi'], 100, 2, 2),
  f('winterMelon', '冬瓜', 'vegetable', n(12, 0.4, 0.2, 2.6, 1.4, 0.7, 15, 3),
    ['light'], ['lowGi'], 150, 2, 2),
  f('shiitake', '鲜香菇', 'vegetable', n(26, 2.2, 0.3, 5.2, 0.3, 3.3, 15, 1),
    ['light', 'savory'], ['highFiber'], 80, 2, 2),
  f('onion', '洋葱', 'vegetable', n(40, 1.1, 0.2, 9, 4.5, 0.9, 15, 4),
    ['light', 'savory'], ['lowGi'], 100, 2, 2),
  f('greenPepper', '青椒', 'vegetable', n(22, 1.4, 0.3, 5.4, 2.5, 1.4, 15, 3),
    ['light'], ['lowGi'], 100, 2, 2),
  f('lettuce', '油麦菜', 'vegetable', n(15, 1.4, 0.4, 2.1, 0.8, 0.6, 15, 80),
    ['light'], ['lowGi', 'leafyGreen'], 200, 2, 2),

  /* ============ 水果 ============ */
  f('apple', '苹果', 'fruit', n(53, 0.2, 0.2, 13.7, 9.6, 2.4, 36, 2),
    ['sweet', 'light'], ['lowGi'], 200, 1, 2),
  f('pear', '梨', 'fruit', n(44, 0.4, 0.2, 11.5, 8.2, 2.6, 36, 2),
    ['sweet', 'light'], ['lowGi'], 200, 1, 2),
  f('peach', '桃', 'fruit', n(42, 0.6, 0.1, 10.1, 8.8, 0.9, 28, 4),
    ['sweet'], ['lowGi'], 150, 1, 2),
  f('orange', '橙子', 'fruit', n(48, 0.8, 0.2, 11.1, 8.6, 0.6, 43, 1),
    ['sweet'], ['lowGi'], 150, 1, 2),
  f('pomelo', '柚子', 'fruit', n(42, 0.8, 0.2, 9.5, 7, 0.4, 25, 3),
    ['sweet', 'light'], ['lowGi'], 150, 2, 2),
  f('strawberry', '草莓', 'fruit', n(32, 1, 0.2, 7.1, 5.7, 1.1, 40, 4),
    ['sweet'], ['lowGi'], 150, 2, 2),
  f('blueberry', '蓝莓', 'fruit', n(57, 0.7, 0.3, 14.5, 7.4, 3.3, 53, 1),
    ['sweet'], ['lowGi'], 100, 2, 2),
  f('kiwi', '猕猴桃', 'fruit', n(61, 0.8, 0.6, 14.5, 8, 2.6, 52, 10),
    ['sweet'], ['lowGi'], 100, 1, 2),
  f('cherryTomato', '樱桃番茄', 'fruit', n(25, 0.9, 0.2, 5.8, 3.9, 1, 15, 4),
    ['sweet', 'light'], ['lowGi'], 100, 2, 2),

  /* ============ 肉禽 ============ */
  f('porkLoin', '猪里脊', 'meat', n(155, 20.2, 7.9, 0.7, 0.3, 0, 0, 43),
    ['light', 'savory'], ['highProtein'], 80, 2, 2),
  f('chickenBreast', '鸡胸肉', 'meat', n(133, 19.4, 5, 2.5, 0.5, 0, 0, 34),
    ['light'], ['highProtein', 'lowFat'], 100, 2, 2),
  f('beefLean', '瘦牛肉', 'meat', n(106, 20.3, 2.4, 1.7, 0.4, 0, 0, 53),
    ['savory'], ['highProtein'], 80, 2, 2),

  /* ============ 鱼虾 ============ */
  f('seaBass', '鲈鱼', 'fish', n(105, 18.6, 3.4, 0, 0, 0, 0, 144),
    ['light'], ['highProtein', 'lowFat'], 100, 2, 2),
  f('salmon', '三文鱼', 'fish', n(139, 17.2, 7.8, 0, 0, 0, 0, 59),
    ['light'], ['highProtein'], 100, 2, 2),
  f('hairtail', '带鱼', 'fish', n(127, 17.7, 4.9, 0, 0, 0, 0, 150),
    ['savory'], ['highProtein'], 100, 1, 2),
  f('shrimp', '虾仁', 'fish', n(48, 10.4, 0.7, 0.5, 0.1, 0, 0, 165),
    ['light'], ['highProtein', 'lowFat'], 80, 2, 2),

  /* ============ 蛋奶豆 ============ */
  f('egg', '水煮蛋', 'egg', n(144, 13.3, 8.8, 2.8, 1.4, 0, 0, 130),
    ['light'], ['highProtein'], 50, 2, 2),
  f('milk', '牛奶', 'dairy', n(65, 3.3, 3.6, 4.9, 4.8, 0, 28, 40),
    ['light'], ['highProtein'], 250, 2, 2),
  f('lowFatMilk', '低脂奶', 'dairy', n(45, 3.2, 1.3, 4.9, 4.8, 0, 32, 40),
    ['light'], ['highProtein', 'lowFat'], 250, 2, 2),
  f('soyMilk', '无糖豆浆', 'bean', n(31, 3, 1.6, 1.2, 0.5, 0.8, 15, 3),
    ['light'], ['highProtein', 'lowGi'], 250, 2, 2),
  f('tofu', '北豆腐', 'bean', n(98, 12.2, 5, 2, 0.5, 0.5, 15, 7),
    ['light'], ['highProtein', 'lowGi'], 100, 2, 2),
  f('driedTofu', '豆腐干', 'bean', n(197, 14.9, 12.1, 5.5, 1, 1.4, 15, 336),
    ['savory'], ['highProtein'], 50, 1, 2),

  /* ============ 坚果油脂 ============ */
  f('walnut', '核桃', 'nut', n(646, 14.9, 58.8, 9.6, 2, 9.5, 15, 6),
    ['light'], ['highFiber'], 15, 1, 2),
  f('almond', '杏仁', 'nut', n(578, 22.5, 45.4, 23.9, 4, 8, 15, 8),
    ['light'], ['highFiber', 'highProtein'], 15, 1, 2),
  f('peanut', '花生', 'nut', n(574, 24.8, 44.3, 21.7, 2.7, 5.5, 15, 3),
    ['savory'], [], 15, 1, 2),
  f('cookingOil', '食用油', 'oil', n(899, 0, 99.7, 0, 0, 0, 0, 2),
    ['light'], [], 10, 2, 2),

  /* ============ 常见成品菜（家庭做法估算） ============ */
  f('stirBroccoli', '清炒西兰花', 'dish', n(51, 3, 2.5, 4.4, 1.8, 1.7, 15, 320),
    ['light'], ['lowGi', 'leafyGreen'], 150, 2, 2),
  f('garlicSpinach', '蒜蓉菠菜', 'dish', n(45, 2.4, 2.2, 4.6, 0.6, 1.8, 15, 340),
    ['light', 'savory'], ['lowGi', 'leafyGreen'], 150, 2, 2),
  f('steamedFish', '清蒸鲈鱼', 'dish', n(118, 17.5, 4.8, 1, 0.5, 0, 0, 380),
    ['light'], ['highProtein'], 100, 2, 2),
  f('tomatoEgg', '番茄炒蛋', 'dish', n(88, 4.4, 6.4, 3.5, 2.4, 0.5, 15, 350),
    ['light', 'sweet'], ['highProtein'], 150, 2, 2),
  f('smashedCucumber', '拍黄瓜', 'dish', n(30, 0.8, 1.1, 3.2, 2, 0.5, 15, 380),
    ['light', 'savory'], ['lowGi'], 150, 2, 2),
  f('tofuSalad', '拌豆腐', 'dish', n(72, 8.2, 3.6, 2.2, 0.6, 0.5, 15, 310),
    ['light'], ['highProtein', 'lowGi'], 120, 2, 2),
  f('stirGreens', '清炒时蔬', 'dish', n(35, 1.5, 1.8, 3.5, 1.2, 1, 15, 330),
    ['light'], ['lowGi', 'leafyGreen'], 150, 2, 2),
  f('boiledShrimp', '白灼虾', 'dish', n(85, 14.2, 1.3, 1.2, 0.2, 0, 0, 400),
    ['light'], ['highProtein'], 80, 2, 2),
  f('braisedBeef', '卤牛肉', 'dish', n(143, 20.6, 5.8, 1.2, 0.6, 0, 0, 600),
    ['savory'], ['highProtein'], 60, 2, 2),
  f('steamedEgg', '蒸蛋羹', 'dish', n(90, 7.2, 5.8, 1.6, 0.8, 0, 0, 220),
    ['light'], ['highProtein'], 120, 2, 2),
]

/** 全部食物（只读使用，避免调用方就地修改） */
export const FOOD_DATABASE: readonly FoodItem[] = FOOD_LIST

const BY_ID = new Map<string, FoodItem>(FOOD_LIST.map((food) => [food.id, food]))
const BY_NAME = new Map<string, FoodItem>(FOOD_LIST.map((food) => [food.name, food]))

export function findFoodById(id: string): FoodItem | undefined {
  return BY_ID.get(id)
}

export function findFoodByName(name: string): FoodItem | undefined {
  return BY_NAME.get(name)
}

/**
 * 忌口过滤：avoid 值 → 是否排除该食物。
 * 'none' 跳过；其余标准项按分类判断；自定义词按名称双向子串匹配
 * （如「虾」拦下「虾仁」，「不吃羊肉」拦下「羊肉」）。
 */
export function isAvoided(food: FoodItem, avoidFoods: readonly string[]): boolean {
  for (const a of avoidFoods) {
    if (a === 'none' || a === '') continue
    if (a === 'seafood') {
      // 鱼类分类 + 名称带鱼/虾（成品菜如「清蒸鲈鱼」「白灼虾」也要拦下）
      if (food.category === 'fish' || food.name.includes('鱼') || food.name.includes('虾')) return true
    } else if (a === 'milk') {
      if (food.category === 'dairy') return true
    } else if (a === 'egg') {
      if (food.category === 'egg' || food.name.includes('蛋')) return true
    } else if (a === 'spicyFood') {
      if (food.flavors.includes('spicy')) return true
    } else if (a === 'bean') {
      if (food.category === 'bean' || food.name.includes('豆腐') || food.name.includes('豆浆')) return true
    } else if (a === 'peanutNuts') {
      if (food.category === 'nut' || food.name.includes('花生')) return true
    } else if (food.name.includes(a) || a.includes(food.name)) {
      return true
    }
  }
  return false
}

const IMAGE_BY_NAME: Record<string, string> = {}
for (const food of FOOD_LIST) {
  if (food.image) IMAGE_BY_NAME[food.name] = food.image
}

/**
 * 食物图片相对路径（相对 public/ 根）：有图返回 'foods/白米饭.jpg'，无图返回 ''。
 * 只对食物库里登记过图片的食物生效。
 */
export function foodImageUrl(name: string): string {
  const image = IMAGE_BY_NAME[name]
  return image ? `foods/${image}.jpg` : ''
}
