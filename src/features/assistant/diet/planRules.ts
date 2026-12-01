/**
 * 饮食方案规则引擎（纯函数）
 *
 * 移植自「膳时·控糖管家」src/services/planRules.ts：
 * 忌口过滤 → 按适宜度 / GI / 口味挑食材 → 主食按碳水反推克数 → 三餐 30/40/30 →
 * GL 计算 → 改善清单 + 小建议。相同 profile + seed 结果完全确定。
 */
import { FOOD_DATABASE, findFoodByName, foodImageUrl, isAvoided } from './foods'
import { bmiLevel, calcBmi, calcTargets, round1, scaleNutrients, splitByMeal, sumNutrients } from './nutrition'
import type {
  DietPlan,
  DietProfile,
  DiabetesType,
  Dish,
  FoodCategory,
  FoodItem,
  ImproveCategory,
  ImproveItem,
  Meal,
  MealType,
  PlanTotals,
} from './types'

/** 免责声明：与源项目 DISCLAIMER_FULL 文案一致 */
export const DIET_DISCLAIMER =
  '本方案由系统根据您填写的问卷自动生成，属于糖尿病预防与控制的膳食建议，仅供日常饮食参考，' +
  '不构成医疗诊断或治疗方案，也不能替代医生和营养师的当面指导。' +
  '如有不适、病情变化或拿不准的地方，请及时就医；用药、剂量与血糖控制目标请遵医嘱。'

const MEAL_LABEL: Record<MealType, string> = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐' }

interface MealSlots {
  staples: FoodCategory[]
  proteins: FoodCategory[]
}

/** 三餐食材槽位（与源项目 MEAL_SLOTS 一致） */
const MEAL_SLOTS: Record<MealType, MealSlots> = {
  breakfast: { staples: ['grain'], proteins: ['egg', 'dairy', 'bean'] },
  lunch: { staples: ['grain'], proteins: ['meat', 'fish', 'dish'] },
  dinner: { staples: ['grain'], proteins: ['fish', 'bean', 'egg'] },
}

/** 兜底时放宽到的类别（保证极端忌口组合下三餐仍有内容） */
const ALL_STAPLE: FoodCategory[] = ['grain', 'fruit']
const ALL_PROTEIN: FoodCategory[] = ['meat', 'fish', 'egg', 'dairy', 'bean', 'dish']
const ALL_VEG: FoodCategory[] = ['vegetable', 'dish', 'fruit']

/** 简单种子随机（与源项目同款 LCG，保证同 seed 同结果） */
function makePicker(seed: number): () => number {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** 从非空数组里取一个（noUncheckedIndexedAccess 下收口 undefined） */
function pickRandom<T>(items: readonly T[], rand: () => number): T {
  const first = items[0]
  if (first === undefined) throw new Error('饮食规划：候选食物为空')
  const index = Math.min(items.length - 1, Math.floor(rand() * items.length))
  return items[index] ?? first
}

/** 5g 取整，最少 5g */
const round5 = (v: number): number => Math.max(5, Math.round(v / 5) * 5)

/** 按分类 + 适宜度 + 忌口筛出候选池（适宜度 >= 1 才可入菜） */
function pickPool(
  categories: readonly FoodCategory[],
  status: DiabetesType,
  avoidFoods: readonly string[],
): FoodItem[] {
  return FOOD_DATABASE.filter(
    (food) =>
      categories.includes(food.category) && food.suitability[status] >= 1 && !isAvoided(food, avoidFoods),
  )
}

/** 候选池为空时逐级放宽：本类 → 本类+放宽类 → 去掉忌口兜底 */
function resolvePool(
  categories: readonly FoodCategory[],
  widen: readonly FoodCategory[],
  status: DiabetesType,
  avoidFoods: readonly string[],
): FoodItem[] {
  const direct = pickPool(categories, status, avoidFoods)
  if (direct.length > 0) return direct
  const widened = pickPool([...categories, ...widen], status, avoidFoods)
  if (widened.length > 0) return widened
  const relaxed = FOOD_DATABASE.filter(
    (food) =>
      (categories.includes(food.category) || widen.includes(food.category)) &&
      food.suitability[status] >= 1,
  )
  if (relaxed.length > 0) return relaxed
  return FOOD_DATABASE.filter(
    (food) => categories.includes(food.category) || widen.includes(food.category),
  )
}

/**
 * 按适宜度 + GI + 口味排序后在前 4 名里随机挑选；
 * excludeIds 里今天已经上桌的食材尽量避开（池子不够时放回全量，宁重复不可缺）。
 */
function pickItem(
  pool: readonly FoodItem[],
  status: DiabetesType,
  tastes: readonly string[],
  rand: () => number,
  excludeIds?: ReadonlySet<string>,
): FoodItem {
  const available = excludeIds && excludeIds.size > 0 ? pool.filter((food) => !excludeIds.has(food.id)) : [...pool]
  const candidates = available.length > 0 ? available : [...pool]
  const scored = candidates.map((food) => ({
    food,
    tasteScore: food.flavors.filter((flavor) => tastes.includes(flavor)).length,
  }))
  scored.sort((x, y) => {
    const sx = x.food.suitability[status]
    const sy = y.food.suitability[status]
    if (sx !== sy) return sy - sx
    if (status === 'diabetic' && x.food.per100g.gi !== y.food.per100g.gi) {
      return x.food.per100g.gi - y.food.per100g.gi
    }
    if (x.tasteScore !== y.tasteScore) return y.tasteScore - x.tasteScore
    return rand() - 0.5
  })
  const topK = scored.slice(0, Math.min(4, scored.length))
  return pickRandom(topK, rand).food
}

/** 组装一道菜：营养按克数换算，GL = carbG × gi / 100 */
function makeDish(food: FoodItem, grams: number, note?: string): Dish {
  const nutrients = scaleNutrients(food.per100g, grams)
  const gi = food.per100g.gi
  const gl = round1((nutrients.carbG * gi) / 100)
  const image = foodImageUrl(food.name)
  const dish: Dish = { name: food.name, grams, nutrients, gi, gl }
  if (note) dish.note = note
  if (image) dish.image = image
  return dish
}

interface MealPools {
  staples: FoodItem[]
  proteins: FoodItem[]
  vegs: FoodItem[]
}

/**
 * 按餐次构建候选池。
 * 蔬菜槽固定放真蔬菜（源项目午餐/晚餐把 dish 也放进蔬菜池，会出现「清蒸鲈鱼当蔬菜」，
 * 移植时收窄为 vegetable，成品菜仍可出现在蛋白槽里）。
 */
function buildPools(p: DietProfile, mealType: MealType): MealPools {
  const status = p.diabetesType
  const slots = MEAL_SLOTS[mealType]
  const proteinBase = resolvePool(slots.proteins, ALL_PROTEIN, status, p.avoidFoods)
  // 成品菜里只有带 highProtein 标签的（清蒸鲈鱼 / 卤牛肉 / 蒸蛋羹…）能当蛋白；
  // 拍黄瓜、清炒时蔬这类素菜不进蛋白槽（源项目把它们也放进蛋白池，会拼出「拍黄瓜当荤菜」）。
  const proteinStrict = proteinBase.filter(
    (food) => food.category !== 'dish' || food.tags.includes('highProtein'),
  )
  return {
    staples: resolvePool(slots.staples, ALL_STAPLE, status, p.avoidFoods),
    proteins: proteinStrict.length > 0 ? proteinStrict : proteinBase,
    vegs: resolvePool(['vegetable'], ALL_VEG, status, p.avoidFoods),
  }
}

/**
 * 拼一餐：主食按该餐碳水目标反推克数（主食供约 6 成碳水），
 * 蛋白 / 蔬菜按默认份量，另加 10g 食用油；选中的食材记入 usedIds（同一天不重复）。
 */
function assembleMeal(
  mealType: MealType,
  carbTargetG: number,
  p: DietProfile,
  pools: MealPools,
  rand: () => number,
  tip: string,
  usedIds: Set<string>,
): Meal {
  // 边挑边登记，避免同一餐里出现两份同样的菜
  const staple = pickItem(pools.staples, p.diabetesType, p.tastes, rand, usedIds)
  usedIds.add(staple.id)
  const protein = pickItem(pools.proteins, p.diabetesType, p.tastes, rand, usedIds)
  usedIds.add(protein.id)
  const veg = pickItem(pools.vegs, p.diabetesType, p.tastes, rand, usedIds)
  usedIds.add(veg.id)

  const stapleGrams = Math.min(
    300,
    round5(((carbTargetG * 0.6) / Math.max(5, staple.per100g.carbG)) * 100),
  )
  const proteinGrams = protein.defaultPortionG
  const vegGrams = Math.min(200, veg.defaultPortionG)
  const oil = FOOD_DATABASE.find((food) => food.id === 'cookingOil')

  const dishes: Dish[] = [
    makeDish(staple, stapleGrams, staple.id === 'rice' ? '建议掺一半杂粮' : undefined),
    makeDish(protein, proteinGrams),
    makeDish(veg, vegGrams),
  ]
  if (oil) dishes.push(makeDish(oil, 10, '全天油盐适中'))

  return {
    mealType,
    title: `${MEAL_LABEL[mealType]} · ${dishes.filter((dish) => dish.name !== '食用油').map((dish) => dish.name).join(' + ')}`,
    dishes,
    nutrients: sumNutrients(dishes.map((dish) => dish.nutrients)),
    gl: round1(dishes.reduce((sum, dish) => sum + dish.gl, 0)),
    tip,
  }
}

/* ============ 小建议 / 改善清单（文案与源项目一致） ============ */

const TIPS_DIABETIC: readonly string[] = [
  '先吃蔬菜，再吃肉蛋，最后吃主食，血糖更平稳',
  '细嚼慢咽，每餐吃到七八分饱就停',
  '主食里掺一半杂粮或杂豆，升糖更慢',
  '白粥升糖快，尽量少喝，想喝粥选杂粮粥',
  '饭后休息半小时，再散步 20 到 30 分钟',
  '蔬菜和蛋白质先垫底，主食放最后',
  '血糖仪和试纸放在固定的地方，测起来不费事',
  '走路买菜、饭后遛弯，动一动都比坐着强',
]

const TIPS_PREVENTION: readonly string[] = [
  '甜饮料换成白开水或淡茶，是最省力的改变',
  '每餐先来一筷子蔬菜，再动主食',
  '晚饭别吃太晚，睡前 3 小时吃完最好',
  '每餐七八分饱，晚上不加餐',
  '每周称一次体重，记录变化',
  '白粥换成杂粮粥，甜度先减一半',
  '买包装食品先看配料表，糖排前三位的不买',
  '和家人一起吃饭，好习惯更容易坚持',
]

/** 方案页展示的小建议条数 */
const TIP_COUNT = 4

/** 改善清单通用条数（BMI 相关个人化条目额外追加） */
const IMPROVE_COUNT = 6

interface ImproveSeed {
  id: string
  category: ImproveCategory
  title: string
  detail: string
}

const IMPROVE_POOL: Record<DiabetesType, ImproveSeed[]> = {
  diabetic: [
    { id: 'walk', category: 'exercise', title: '餐后散步 30 分钟', detail: '三餐后休息半小时，再慢走活动' },
    { id: 'order', category: 'diet', title: '先吃菜再吃饭', detail: '调整进餐顺序，血糖上升更慢' },
    { id: 'monitor', category: 'monitor', title: '按时测血糖并记录', detail: '空腹和餐后各测一次，记到日志里' },
    { id: 'grain', category: 'diet', title: '主食掺一半杂粮', detail: '白米换杂粮饭或燕麦，升糖更慢' },
    { id: 'porridge', category: 'diet', title: '少喝白米粥', detail: '白粥升糖快，换成杂粮粥更稳妥' },
    { id: 'chart', category: 'monitor', title: '每周看一次趋势图', detail: '了解自己的血糖变化规律' },
    { id: 'vinegar', category: 'diet', title: '凉拌菜里加点醋', detail: '酸性调味能延缓餐后血糖上升' },
    { id: 'veg500', category: 'diet', title: '每天吃够 500 克蔬菜', detail: '绿叶菜占一半，餐餐都要有' },
    { id: 'waterFirst', category: 'habit', title: '渴了先喝白开水', detail: '不含糖的水最稳，小口慢喝' },
    { id: 'sleepEarly', category: 'habit', title: '23 点前入睡', detail: '睡够了第二天血糖更听话' },
    { id: 'weigh', category: 'monitor', title: '每周固定称一次体重', detail: '早晨空腹称，记下变化' },
  ],
  prevention: [
    { id: 'drink', category: 'diet', title: '甜饮料换白水或淡茶', detail: '少喝含糖饮料，是最有效的预防' },
    { id: 'sleep', category: 'habit', title: '23 点前入睡', detail: '睡眠充足，血糖代谢更稳定' },
    { id: 'walk150', category: 'exercise', title: '每周快走 150 分钟', detail: '分 5 次每次 30 分钟即可' },
    { id: 'supper', category: 'habit', title: '少吃夜宵', detail: '睡前 3 小时不再进食' },
    { id: 'checkup', category: 'monitor', title: '每年查一次空腹血糖', detail: '早发现早调整，防患未然' },
    { id: 'grain2', category: 'diet', title: '主食多选全谷物', detail: '燕麦、糙米、玉米轮换着吃' },
    { id: 'vegFirst', category: 'diet', title: '每餐先吃一筷子蔬菜', detail: '先垫蔬菜再动主食，血糖更稳' },
    { id: 'cookLight', category: 'diet', title: '做菜少放糖和酱', detail: '红烧、糖醋改清蒸白灼，甜味藏着的糖最多' },
    { id: 'standMore', category: 'exercise', title: '久坐一小时起来走走', detail: '设个提醒，接水、伸腿都算数' },
    { id: 'weighWeekly', category: 'monitor', title: '每周固定称一次体重', detail: '早晨空腹称，记下变化' },
    { id: 'waterFirst2', category: 'habit', title: '渴了先喝白开水', detail: '不含糖的水最稳，小口慢喝' },
  ],
}

/** BMI 个人化改善项：减重 / 增重分支 */
function personalImprove(bmi: number): ImproveSeed | null {
  if (bmi >= 24) {
    return {
      id: 'bmi-down',
      category: 'diet',
      title: '体重超标，主食先吃到八分饱',
      detail: '按方案里的克数吃，少油少糖，慢慢把体重降下来',
    }
  }
  if (bmi < 18.5) {
    return {
      id: 'bmi-up',
      category: 'diet',
      title: '体重偏瘦，主餐再加一点',
      detail: '主食和蛋白质都别省，必要时两餐之间加一份水果',
    }
  }
  return null
}

function mealTipPool(status: DiabetesType): readonly string[] {
  return status === 'diabetic' ? TIPS_DIABETIC : TIPS_PREVENTION
}

/** 随机挑 4 条小建议（同 seed 固定） */
function buildTips(status: DiabetesType, seed: number): string[] {
  const rand = makePicker(seed + 17)
  const pool = [...mealTipPool(status)]
  const picked: string[] = [pickRandom(pool, rand)]
  const rest = pool.filter((tip) => !picked.includes(tip))
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const a = rest[i]
    const b = rest[j]
    if (a !== undefined && b !== undefined) {
      rest[i] = b
      rest[j] = a
    }
  }
  for (const tip of rest) {
    if (picked.length >= TIP_COUNT) break
    picked.push(tip)
  }
  return picked
}

/** 改善清单：候选池按 seed 洗牌取 6 条 + BMI 个人化条目 */
function buildImproveList(p: DietProfile, bmi: number, seed: number): ImproveItem[] {
  const rand = makePicker(seed + 29)
  const pool = [...IMPROVE_POOL[p.diabetesType]]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const a = pool[i]
    const b = pool[j]
    if (a !== undefined && b !== undefined) {
      pool[i] = b
      pool[j] = a
    }
  }
  const items: ImproveItem[] = pool.slice(0, IMPROVE_COUNT).map((item) => ({ ...item, done: false }))
  const personal = personalImprove(bmi)
  return personal ? [{ ...personal, done: false }, ...items] : items
}

/** 全天合计（GL 单独求和；GI 按碳水加权） */
function calcTotals(meals: readonly Meal[]): PlanTotals {
  const sum = sumNutrients(meals.map((meal) => meal.nutrients))
  return {
    caloriesKcal: sum.caloriesKcal,
    carbG: sum.carbG,
    proteinG: sum.proteinG,
    fatG: sum.fatG,
    fiberG: sum.fiberG,
    gi: sum.gi,
    gl: round1(meals.reduce((acc, meal) => acc + meal.gl, 0)),
    sodiumMg: sum.sodiumMg,
  }
}

/**
 * 由用户画像生成完整三餐方案。
 * @param p 用户画像
 * @param seed 随机种子；不传时用时间戳（同 profile + 同 seed 结果完全一致）
 */
export function generatePlan(p: DietProfile, seed: number = Date.now()): DietPlan {
  const rand = makePicker(seed)
  const targets = calcTargets(p)
  const perMeal = splitByMeal(targets)
  const pools: Record<MealType, MealPools> = {
    breakfast: buildPools(p, 'breakfast'),
    lunch: buildPools(p, 'lunch'),
    dinner: buildPools(p, 'dinner'),
  }
  const tipPool = mealTipPool(p.diabetesType)
  const tipOf = (index: number): string => tipPool[index % tipPool.length] ?? ''

  // 三餐共用一个「已上桌」名单：同一天里同一种食材尽量只出现一次
  const usedIds = new Set<string>()
  const meals: Meal[] = [
    assembleMeal('breakfast', perMeal.breakfast.carbG, p, pools.breakfast, rand, tipOf(0), usedIds),
    assembleMeal('lunch', perMeal.lunch.carbG, p, pools.lunch, rand, tipOf(1), usedIds),
    assembleMeal('dinner', perMeal.dinner.carbG, p, pools.dinner, rand, tipOf(2), usedIds),
  ]

  const bmi = calcBmi(p.weightKg, p.heightCm)
  return {
    targets,
    meals,
    totals: calcTotals(meals),
    tips: buildTips(p.diabetesType, seed),
    improveList: buildImproveList(p, bmi, seed),
    disclaimer: DIET_DISCLAIMER,
    profileSnapshot: { bmi, bmiLevel: bmiLevel(bmi), age: p.age, sex: p.sex },
  }
}

/** 换一餐时的小贴士：避开当前这条 */
function swapTip(p: DietProfile, currentTip: string | undefined, rand: () => number): string {
  const pool = mealTipPool(p.diabetesType)
  const rest = pool.filter((tip) => tip !== currentTip)
  return pickRandom(rest.length > 0 ? rest : pool, rand)
}

/** 换餐最多尝试次数：确保换出来的菜名与原来不同 */
const SWAP_ATTEMPTS = 12

/**
 * 换一餐：只重拼指定餐（避开全天已上桌的食材，让「换了」看得见），其余两餐原样保留。
 * @param plan 原方案
 * @param mealType 要换的餐次
 * @param p 用户画像（用于重算该餐碳水目标与候选池）
 * @param seed 随机种子；不传时用时间戳
 */
export function swapMeal(
  plan: DietPlan,
  mealType: MealType,
  p: DietProfile,
  seed: number = Date.now(),
): DietPlan {
  const targets = calcTargets(p)
  const carbTargetG = splitByMeal(targets)[mealType].carbG
  const pools = buildPools(p, mealType)

  // 收集这份方案里已经用到的所有食材 id（Dish 只存名字，按名字回查食物库）
  const used = new Set<string>()
  for (const meal of plan.meals) {
    for (const dish of meal.dishes) {
      const food = findFoodByName(dish.name)
      if (food) used.add(food.id)
    }
  }

  const currentMeal = plan.meals.find((meal) => meal.mealType === mealType)
  const before = currentMeal ? currentMeal.dishes.map((dish) => dish.name).join('|') : ''
  let chosen: Meal | null = null
  for (let attempt = 0; attempt < SWAP_ATTEMPTS; attempt++) {
    const rand = makePicker(seed + attempt * 104729)
    const attemptUsed = new Set(used)
    const tip = swapTip(p, currentMeal?.tip, rand)
    const meal = assembleMeal(mealType, carbTargetG, p, pools, rand, tip, attemptUsed)
    if (chosen === null) chosen = meal
    const after = meal.dishes.map((dish) => dish.name).join('|')
    if (after !== before) {
      chosen = meal
      break
    }
  }
  if (!chosen) return plan

  const replacement = chosen
  const meals = plan.meals.map((meal) => (meal.mealType === mealType ? replacement : meal))
  return { ...plan, targets, meals, totals: calcTotals(meals) }
}
