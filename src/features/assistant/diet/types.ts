/**
 * 饮食规划模块：类型定义
 *
 * 纯 TypeScript，不依赖 React / Vue / 任何第三方库，可直接被页面、store、测试复用。
 */

/** 生理性别（用于 BMR 公式） */
export type Sex = 'male' | 'female'

/** 活动水平（对应 TDEE 活动系数） */
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active'

/** 糖尿病人群分支：已确诊 / 预防 */
export type DiabetesType = 'diabetic' | 'prevention'

/** 方案餐次（方案固定三餐，不含加餐） */
export type MealType = 'breakfast' | 'lunch' | 'dinner'

/** 食物口味标签（用于和用户口味偏好匹配） */
export type TasteTag = 'light' | 'savory' | 'spicy' | 'sweet' | 'greasy'

/** 食物分类（同时用于忌口过滤：fish=海鲜、dairy=奶、egg=蛋、bean=豆、nut=坚果） */
export type FoodCategory =
  | 'grain'
  | 'vegetable'
  | 'fruit'
  | 'meat'
  | 'fish'
  | 'egg'
  | 'dairy'
  | 'bean'
  | 'nut'
  | 'oil'
  | 'dish'

/** 食物营养标签 */
export type FoodTag =
  | 'lowGi'
  | 'highFiber'
  | 'lowFat'
  | 'highProtein'
  | 'lowSugar'
  | 'wholeGrain'
  | 'leafyGreen'

/** 改善清单分类 */
export type ImproveCategory = 'diet' | 'exercise' | 'habit' | 'monitor'

/** 八项核心营养成分（单份 / 每 100g / 合计均使用同一形状） */
export interface Nutrients {
  caloriesKcal: number
  proteinG: number
  fatG: number
  carbG: number
  /** 糖（天然 + 添加糖口径） */
  sugarG: number
  fiberG: number
  /** 0-100；组合餐为按碳水加权的平均值 */
  gi: number
  sodiumMg: number
}

/** 生成方案所需的用户画像 */
export interface DietProfile {
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  activity: ActivityLevel
  diabetesType: DiabetesType
  /**
   * 忌口：'seafood' | 'milk' | 'egg' | 'spicyFood' | 'bean' | 'peanutNuts' | 'none'，
   * 也允许直接填自定义食物名（如 '虾'）。
   */
  avoidFoods: string[]
  /** 口味偏好：'light' | 'savory' | 'sweet' | 'sour' | 'spicy' 等，命中口味标签越多越优先 */
  tastes: string[]
}

/** 每日营养目标（gi 为目标上限口径，glMax 为全天 GL 上限） */
export interface Targets extends Nutrients {
  glMax: number
}

/** 食物库条目：每 100g 八项营养 + 适宜度 + 默认克数 + 图片名 */
export interface FoodItem {
  id: string
  name: string
  category: FoodCategory
  per100g: Nutrients
  flavors: TasteTag[]
  tags: FoodTag[]
  /** 配餐默认克数 */
  defaultPortionG: number
  /** 两类人群适宜度：2 推荐 / 1 可少量 / 0 不推荐 */
  suitability: { diabetic: 0 | 1 | 2; prevention: 0 | 1 | 2 }
  /** 图片文件名（不含目录与扩展名，如 '白米饭'），用于 foodImageUrl */
  image?: string
}

/** 一餐里的一道菜（营养已按 grams 换算） */
export interface Dish {
  name: string
  grams: number
  /** 备注，如「建议掺一半杂粮」 */
  note?: string
  nutrients: Nutrients
  /** 该食物每 100g 的 GI */
  gi: number
  /** 血糖负荷 GL = carbG × gi / 100 */
  gl: number
  /** 相对路径，如 'foods/白米饭.jpg'；无图时为 '' */
  image?: string
}

/** 一餐 */
export interface Meal {
  mealType: MealType
  /** 展示标题，如「早餐 · 燕麦片 + 水煮蛋 + 拍黄瓜」 */
  title: string
  dishes: Dish[]
  nutrients: Nutrients
  /** 该餐 GL = Σ(dish.carbG × dish.gi / 100) */
  gl: number
  tip: string
}

/** 全天合计 */
export interface PlanTotals {
  caloriesKcal: number
  carbG: number
  proteinG: number
  fatG: number
  fiberG: number
  gi: number
  gl: number
  sodiumMg: number
}

/** 改善清单条目（可勾选） */
export interface ImproveItem {
  id: string
  category: ImproveCategory
  title: string
  detail: string
  done: boolean
}

/** 一份完整的饮食方案 */
export interface DietPlan {
  targets: Targets
  meals: Meal[]
  totals: PlanTotals
  tips: string[]
  improveList: ImproveItem[]
  disclaimer: string
  profileSnapshot: {
    bmi: number
    bmiLevel: string
    age: number
    sex: Sex
  }
}
