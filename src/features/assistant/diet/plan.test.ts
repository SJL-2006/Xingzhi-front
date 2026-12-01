import { describe, expect, it } from 'vitest'
import {
  calcTargets,
  DIET_DISCLAIMER,
  FOOD_DATABASE,
  findFoodByName,
  foodImageUrl,
  generatePlan,
  isAvoided,
  swapMeal,
  type DietPlan,
  type DietProfile,
  type MealType,
} from './index'

/** 典型画像：男 35 岁 175cm 75kg，中等活动量，已确诊糖尿病 */
const PROFILE: DietProfile = {
  sex: 'male',
  age: 35,
  heightCm: 175,
  weightKg: 75,
  activity: 'moderate',
  diabetesType: 'diabetic',
  avoidFoods: ['none'],
  tastes: ['light'],
}

function getMeal(plan: DietPlan, mealType: MealType) {
  const meal = plan.meals.find((item) => item.mealType === mealType)
  if (!meal) throw new Error(`方案缺少 ${mealType} 餐`)
  return meal
}

describe('营养目标 calcTargets', () => {
  it('目标值落在合理范围，且控糖分支 GI/糖更严格', () => {
    const targets = calcTargets(PROFILE)
    expect(targets.caloriesKcal).toBeGreaterThan(1400)
    expect(targets.caloriesKcal).toBeLessThan(3000)
    expect(targets.proteinG).toBeGreaterThan(60)
    expect(targets.proteinG).toBeLessThan(160)
    expect(targets.carbG).toBeGreaterThan(150)
    expect(targets.carbG).toBeLessThan(350)
    expect(targets.fatG).toBeGreaterThan(40)
    expect(targets.fatG).toBeLessThan(110)
    expect(targets.gi).toBe(55)
    expect(targets.sugarG).toBe(25)
    expect(targets.glMax).toBeGreaterThan(80)
    expect(targets.glMax).toBeLessThan(200)

    const prevention = calcTargets({ ...PROFILE, diabetesType: 'prevention' })
    expect(prevention.gi).toBe(60)
    expect(prevention.sugarG).toBe(36)
    expect(prevention.carbG).toBeGreaterThan(targets.carbG)
  })
})

describe('generatePlan 生成三餐方案', () => {
  const plan = generatePlan(PROFILE, 20260101)

  it('生成早中晚 3 餐，每餐有菜且营养为正', () => {
    expect(plan.meals).toHaveLength(3)
    expect(plan.meals.map((meal) => meal.mealType)).toEqual(['breakfast', 'lunch', 'dinner'])
    for (const meal of plan.meals) {
      expect(meal.dishes.length).toBeGreaterThanOrEqual(3)
      expect(meal.nutrients.caloriesKcal).toBeGreaterThan(0)
      expect(meal.nutrients.carbG).toBeGreaterThan(0)
      expect(meal.title.length).toBeGreaterThan(0)
      expect(meal.tip.length).toBeGreaterThan(0)
      for (const dish of meal.dishes) {
        expect(dish.grams).toBeGreaterThan(0)
        expect(dish.gl).toBeGreaterThanOrEqual(0)
        expect(dish.nutrients.caloriesKcal).toBeGreaterThanOrEqual(0)
      }
      // mealGL = Σ carb × GI / 100
      const glSum = meal.dishes.reduce((sum, dish) => sum + dish.gl, 0)
      expect(Math.abs(meal.gl - glSum)).toBeLessThan(0.06)
    }
  })

  it('合计与三餐一致，方案信息完整', () => {
    const calorieSum = plan.meals.reduce((sum, meal) => sum + meal.nutrients.caloriesKcal, 0)
    expect(plan.totals.caloriesKcal).toBe(calorieSum)
    expect(plan.totals.gl).toBeGreaterThan(0)
    expect(plan.totals.gl).toBeLessThanOrEqual(plan.targets.glMax * 2)
    expect(plan.profileSnapshot.bmi).toBe(24.5)
    expect(plan.profileSnapshot.bmiLevel).toBe('超重')
    expect(plan.improveList.length).toBeGreaterThanOrEqual(6)
    expect(plan.improveList.every((item) => item.done === false)).toBe(true)
    expect(plan.tips).toHaveLength(4)
    expect(plan.disclaimer).toBe(DIET_DISCLAIMER)
  })

  it('相同 profile + seed 结果完全确定', () => {
    expect(generatePlan(PROFILE, 20260101)).toEqual(plan)
    expect(generatePlan({ ...PROFILE, diabetesType: 'prevention' }, 7)).toEqual(
      generatePlan({ ...PROFILE, diabetesType: 'prevention' }, 7),
    )
  })

  it('忌口过滤：忌口食材不会出现在任何一餐', () => {
    const avoidFoods = ['seafood', 'egg', 'milk', 'bean', 'peanutNuts']
    const avoidedPlan = generatePlan({ ...PROFILE, avoidFoods }, 99)
    for (const meal of avoidedPlan.meals) {
      for (const dish of meal.dishes) {
        const food = findFoodByName(dish.name)
        if (food) expect(isAvoided(food, avoidFoods)).toBe(false)
      }
    }
  })
})

describe('swapMeal 换一餐', () => {
  const plan = generatePlan(PROFILE, 20260101)

  it('目标餐菜品名变化，其余两餐保持不变', () => {
    const swapped = swapMeal(plan, 'lunch', PROFILE, 7)
    const before = getMeal(plan, 'lunch').dishes.map((dish) => dish.name)
    const after = getMeal(swapped, 'lunch').dishes.map((dish) => dish.name)
    expect(after).not.toEqual(before)

    for (const mealType of ['breakfast', 'dinner'] as const) {
      expect(getMeal(swapped, mealType)).toEqual(getMeal(plan, mealType))
    }
    expect(swapped.totals.caloriesKcal).toBe(
      swapped.meals.reduce((sum, meal) => sum + meal.nutrients.caloriesKcal, 0),
    )
    // 原方案不被就地修改
    expect(getMeal(plan, 'lunch').dishes.map((dish) => dish.name)).toEqual(before)
  })

  it('换餐同样可按 seed 复现', () => {
    expect(swapMeal(plan, 'dinner', PROFILE, 123)).toEqual(swapMeal(plan, 'dinner', PROFILE, 123))
  })
})

describe('食物库与图片', () => {
  it('食物数量 40-60，覆盖主食/蛋白/蔬菜/水果/坚果/油', () => {
    expect(FOOD_DATABASE.length).toBeGreaterThanOrEqual(40)
    expect(FOOD_DATABASE.length).toBeLessThanOrEqual(60)
    const categories = new Set(FOOD_DATABASE.map((food) => food.category))
    for (const required of ['grain', 'vegetable', 'fruit', 'meat', 'fish', 'egg', 'dairy', 'bean', 'nut', 'oil'] as const) {
      expect(categories.has(required)).toBe(true)
    }
  })

  it('foodImageUrl 返回相对路径，无图返回空串', () => {
    expect(foodImageUrl('白米饭')).toBe('foods/白米饭.jpg')
    expect(foodImageUrl('不存在的食物')).toBe('')
    expect(foodImageUrl('清蒸鲈鱼')).toBe('foods/清蒸鲈鱼.jpg')
  })
})
