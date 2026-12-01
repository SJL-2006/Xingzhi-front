/**
 * 营养计算引擎（纯函数）：BMI / BMR / TDEE / 每日目标 / 三餐分配
 *
 * 逻辑照搬自「膳时·控糖管家」src/services/nutritionEngine.ts，去掉 store / Vue 依赖。
 */
import type { ActivityLevel, DiabetesType, DietProfile, MealType, Nutrients, Targets } from './types'

/** 保留 1 位小数 */
export function round1(v: number): number {
  return Math.round(v * 10) / 10
}

/** BMI = 体重 kg / 身高 m² */
export function calcBmi(weightKg: number, heightCm: number): number {
  if (heightCm <= 0) return 0
  const h = heightCm / 100
  return round1(weightKg / (h * h))
}

/** BMI 等级（中国成人标准） */
export function bmiLevel(bmi: number): string {
  if (bmi < 18.5) return '偏瘦'
  if (bmi < 24) return '正常'
  if (bmi < 28) return '超重'
  return '肥胖'
}

/** Mifflin-St Jeor 基础代谢率 */
export function calcBmr(p: Pick<DietProfile, 'sex' | 'age' | 'weightKg' | 'heightCm'>): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age
  return Math.round(p.sex === 'male' ? base + 5 : base - 161)
}

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
}

/** 每日总消耗 = BMR × 活动系数 */
export function calcTdee(p: DietProfile): number {
  return Math.round(calcBmr(p) * ACTIVITY_FACTOR[p.activity])
}

/** 全天 GL 上限基准（按 2000 kcal 折算，随热量需求缩放） */
const GL_MAX_BASE: Record<DiabetesType, number> = { diabetic: 100, prevention: 120 }

/** 每日营养目标 */
export function calcTargets(p: DietProfile): Targets {
  let kcal = calcTdee(p)
  const bmi = calcBmi(p.weightKg, p.heightCm)
  if (bmi >= 24) kcal -= 300 // 温和减重
  if (bmi < 18.5) kcal += 200 // 偏瘦增重

  // 供能占比：控糖版更严格
  const isDiabetic = p.diabetesType === 'diabetic'
  let proteinPct = isDiabetic ? 0.18 : 0.17
  let fatPct = isDiabetic ? 0.32 : 0.28
  const carbPct = isDiabetic ? 0.5 : 0.55
  if (p.age >= 65) {
    proteinPct += 0.02 // 防肌少症
    fatPct -= 0.02
  }
  const rest = 1 - carbPct - proteinPct - fatPct
  fatPct += rest

  const glMax = Math.min(180, Math.max(80, Math.round((GL_MAX_BASE[p.diabetesType] * kcal) / 2000)))

  return {
    caloriesKcal: Math.round(kcal),
    proteinG: Math.round((kcal * proteinPct) / 4),
    fatG: Math.round((kcal * fatPct) / 9),
    carbG: Math.round((kcal * carbPct) / 4),
    sugarG: isDiabetic ? 25 : 36,
    fiberG: 26,
    gi: isDiabetic ? 55 : 60, // 目标上限口径
    sodiumMg: 2000,
    glMax,
  }
}

/** 三餐分配比例：早 30% / 午 40% / 晚 30% */
const MEAL_SPLIT: Record<MealType, number> = { breakfast: 0.3, lunch: 0.4, dinner: 0.3 }

/** 把全天目标按 30/40/30 摊到三餐（GI 为全天口径，不按比例缩小） */
export function splitByMeal(t: Nutrients): Record<MealType, Nutrients> {
  const mk = (r: number): Nutrients => ({
    caloriesKcal: Math.round(t.caloriesKcal * r),
    proteinG: Math.round(t.proteinG * r),
    fatG: Math.round(t.fatG * r),
    carbG: Math.round(t.carbG * r),
    sugarG: Math.round(t.sugarG * r),
    fiberG: Math.round(t.fiberG * r),
    gi: t.gi,
    sodiumMg: Math.round(t.sodiumMg * r),
  })
  return {
    breakfast: mk(MEAL_SPLIT.breakfast),
    lunch: mk(MEAL_SPLIT.lunch),
    dinner: mk(MEAL_SPLIT.dinner),
  }
}

/** 每 100g 营养按克数缩放（GI 不缩放） */
export function scaleNutrients(per100g: Nutrients, grams: number): Nutrients {
  const r = grams / 100
  return {
    caloriesKcal: Math.round(per100g.caloriesKcal * r),
    proteinG: round1(per100g.proteinG * r),
    fatG: round1(per100g.fatG * r),
    carbG: round1(per100g.carbG * r),
    sugarG: round1(per100g.sugarG * r),
    fiberG: round1(per100g.fiberG * r),
    gi: per100g.gi,
    sodiumMg: Math.round(per100g.sodiumMg * r),
  }
}

/** 多项营养合计：GI 按碳水加权（无碳水项不参与） */
export function sumNutrients(items: readonly Nutrients[]): Nutrients {
  let caloriesKcal = 0
  let proteinG = 0
  let fatG = 0
  let carbG = 0
  let sugarG = 0
  let fiberG = 0
  let sodiumMg = 0
  let carbSum = 0
  let giCarbSum = 0
  for (const it of items) {
    caloriesKcal += it.caloriesKcal
    proteinG += it.proteinG
    fatG += it.fatG
    carbG += it.carbG
    sugarG += it.sugarG
    fiberG += it.fiberG
    sodiumMg += it.sodiumMg
    if (it.carbG > 0) {
      carbSum += it.carbG
      giCarbSum += it.gi * it.carbG
    }
  }
  return {
    caloriesKcal: Math.round(caloriesKcal),
    proteinG: round1(proteinG),
    fatG: round1(fatG),
    carbG: round1(carbG),
    sugarG: round1(sugarG),
    fiberG: round1(fiberG),
    gi: carbSum > 0 ? Math.round(giCarbSum / carbSum) : 0,
    sodiumMg: Math.round(sodiumMg),
  }
}
