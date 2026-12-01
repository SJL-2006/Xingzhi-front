/**
 * 饮食规划模块统一出口（纯 TS，零第三方依赖）
 *
 * 公开 API：
 * - 类型：DietProfile / Nutrients / Dish / Meal / DietPlan / ImproveItem / FoodItem ...
 * - 计算：calcBmi / bmiLevel / calcBmr / calcTdee / calcTargets / splitByMeal / scaleNutrients / sumNutrients
 * - 规则：generatePlan(profile, seed?) / swapMeal(plan, mealType, profile, seed?)
 * - 食物库：FOOD_DATABASE / findFoodByName / findFoodById / isAvoided / foodImageUrl
 * - 常量：DIET_DISCLAIMER
 */
export * from './types'
export * from './nutrition'
export * from './foods'
export * from './planRules'
