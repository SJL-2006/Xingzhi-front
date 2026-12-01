import { RefreshCw, Shuffle, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { cn } from '@/lib/cn';
import {
  DIET_DISCLAIMER,
  calcTargets,
  calcBmi,
  bmiLevel,
  foodImageUrl,
  generatePlan,
  swapMeal,
  type ActivityLevel,
  type DiabetesType,
  type DietPlan,
  type DietProfile,
  type MealType,
  type Sex,
} from '../diet';

const AVOID_OPTIONS: { value: string; label: string }[] = [
  { value: 'seafood', label: '海鲜' },
  { value: 'milk', label: '奶制品' },
  { value: 'egg', label: '蛋类' },
  { value: 'spicyFood', label: '辛辣' },
  { value: 'bean', label: '豆制品' },
  { value: 'peanutNuts', label: '花生坚果' },
];

const TASTE_OPTIONS: { value: string; label: string }[] = [
  { value: 'light', label: '清淡' },
  { value: 'savory', label: '咸鲜' },
  { value: 'spicy', label: '微辣' },
  { value: 'sweet', label: '偏甜' },
];

const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string }[] = [
  { value: 'sedentary', label: '久坐（几乎不运动）' },
  { value: 'light', label: '轻度（每周 1–3 次）' },
  { value: 'moderate', label: '中等（每周 3–5 次）' },
  { value: 'active', label: '较高（每周 6 次以上）' },
];

const MEAL_LABEL: Record<MealType, string> = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐' };

const DEFAULT_PROFILE: DietProfile = {
  sex: 'male',
  age: 60,
  heightCm: 168,
  weightKg: 68,
  activity: 'light',
  diabetesType: 'diabetic',
  avoidFoods: ['none'],
  tastes: ['light'],
};

/** public/ 下的静态图片路径要用 BASE_URL 拼，避免深层路由（/app/glucose/...）下解析错目录。 */
function assetUrl(path: string): string {
  if (!path) return '';
  return import.meta.env.BASE_URL.replace(/\/?$/, '/') + path.replace(/^\//, '');
}

const inputClass =
  'tap-target w-full rounded-xl border border-border bg-surface px-3 text-sm text-text-primary outline-none transition focus:border-accent-500';
const labelClass = 'mb-1 block text-xs font-medium text-text-secondary';

function clampNumber(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function DietPanel() {
  const [profile, setProfile] = useState<DietProfile>(DEFAULT_PROFILE);
  const [plan, setPlan] = useState<DietPlan | null>(null);
  const [error, setError] = useState('');

  const preview = useMemo(() => {
    try {
      const bmi = calcBmi(profile.weightKg, profile.heightCm);
      const targets = calcTargets(profile);
      return { bmi, level: bmiLevel(bmi), kcal: targets.caloriesKcal, carb: targets.carbG };
    } catch {
      return null;
    }
  }, [profile]);

  const patch = (next: Partial<DietProfile>) => {
    setProfile((previous) => ({ ...previous, ...next }));
    setError('');
  };

  const toggleList = (field: 'avoidFoods' | 'tastes', value: string) => {
    setProfile((previous) => {
      if (field === 'avoidFoods') {
        const exists = previous.avoidFoods.includes(value);
        if (value === 'none') return { ...previous, avoidFoods: ['none'] };
        const rest = previous.avoidFoods.filter((item) => item !== 'none' && item !== value);
        return { ...previous, avoidFoods: exists ? (rest.length ? rest : ['none']) : [...rest, value] };
      }
      const exists = previous.tastes.includes(value);
      return {
        ...previous,
        tastes: exists ? previous.tastes.filter((item) => item !== value) : [...previous.tastes, value],
      };
    });
  };

  const valid = profile.age >= 18 && profile.age <= 100 && profile.heightCm >= 120 && profile.heightCm <= 220 && profile.weightKg >= 30 && profile.weightKg <= 250;

  const create = () => {
    if (!valid) {
      setError('请填写有效的年龄（18–100）、身高（120–220cm）、体重（30–250kg）');
      return;
    }
    try {
      setPlan(generatePlan(profile, Date.now()));
      setError('');
    } catch {
      setError('方案生成失败，请调整条件后再试');
    }
  };

  const swap = (mealType: MealType) => {
    if (!plan) return;
    try {
      setPlan(swapMeal(plan, mealType, profile, Date.now()));
      setError('');
    } catch {
      setError('换餐失败，请稍后再试');
    }
  };

  const toggleImprove = (id: string) => {
    setPlan((previous) =>
      previous
        ? {
            ...previous,
            improveList: previous.improveList.map((item) =>
              item.id === id ? { ...item, done: !item.done } : item,
            ),
          }
        : previous,
    );
  };

  if (!plan) {
    return (
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
        <p className="text-xs leading-relaxed text-text-secondary">
          填写下面的饮食问卷，系统按糖尿病膳食规则生成全天三餐方案。方案只作日常饮食参考，不替代医生和营养师指导。
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className={labelClass}>生理性别</span>
            <div className="flex gap-2">
              {(['male', 'female'] as Sex[]).map((sex) => (
                <button
                  key={sex}
                  type="button"
                  onClick={() => patch({ sex })}
                  className={cn(
                    'tap-target flex-1 rounded-xl border px-2 py-2 text-sm transition',
                    profile.sex === sex
                      ? 'border-accent-600 bg-accent-50 font-semibold text-accent-700'
                      : 'border-border bg-surface text-text-secondary hover:bg-surface-muted',
                  )}
                >
                  {sex === 'male' ? '男' : '女'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="diet-age">
              年龄（岁）
            </label>
            <input
              id="diet-age"
              type="number"
              min={18}
              max={100}
              className={inputClass}
              value={profile.age}
              onChange={(event) => patch({ age: clampNumber(event.target.value, profile.age) })}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="diet-height">
              身高（cm）
            </label>
            <input
              id="diet-height"
              type="number"
              min={120}
              max={220}
              className={inputClass}
              value={profile.heightCm}
              onChange={(event) => patch({ heightCm: clampNumber(event.target.value, profile.heightCm) })}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="diet-weight">
              体重（kg）
            </label>
            <input
              id="diet-weight"
              type="number"
              min={30}
              max={250}
              className={inputClass}
              value={profile.weightKg}
              onChange={(event) => patch({ weightKg: clampNumber(event.target.value, profile.weightKg) })}
            />
          </div>
        </div>

        <div>
          <label className={labelClass} htmlFor="diet-activity">
            日常活动量
          </label>
          <select
            id="diet-activity"
            className={cn(inputClass, 'h-11')}
            value={profile.activity}
            onChange={(event) => patch({ activity: event.target.value as ActivityLevel })}
          >
            {ACTIVITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className={labelClass}>人群</span>
          <div className="flex gap-2">
            {(
              [
                { value: 'diabetic', label: '已确诊糖尿病' },
                { value: 'prevention', label: '预防/血糖偏高' },
              ] as { value: DiabetesType; label: string }[]
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => patch({ diabetesType: option.value })}
                className={cn(
                  'tap-target flex-1 rounded-xl border px-2 py-2 text-sm transition',
                  profile.diabetesType === option.value
                    ? 'border-accent-600 bg-accent-50 font-semibold text-accent-700'
                    : 'border-border bg-surface text-text-secondary hover:bg-surface-muted',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className={labelClass}>忌口（可多选）</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => patch({ avoidFoods: ['none'] })}
              className={cn(
                'rounded-full border px-3 py-1.5 text-xs transition',
                profile.avoidFoods.includes('none')
                  ? 'border-accent-600 bg-accent-50 font-semibold text-accent-700'
                  : 'border-border bg-surface text-text-secondary hover:bg-surface-muted',
              )}
            >
              无忌口
            </button>
            {AVOID_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => toggleList('avoidFoods', option.value)}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs transition',
                  profile.avoidFoods.includes(option.value)
                    ? 'border-accent-600 bg-accent-50 font-semibold text-accent-700'
                    : 'border-border bg-surface text-text-secondary hover:bg-surface-muted',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className={labelClass}>口味偏好（可多选）</span>
          <div className="flex flex-wrap gap-2">
            {TASTE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => toggleList('tastes', option.value)}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs transition',
                  profile.tastes.includes(option.value)
                    ? 'border-accent-600 bg-accent-50 font-semibold text-accent-700'
                    : 'border-border bg-surface text-text-secondary hover:bg-surface-muted',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {preview && (
          <div className="rounded-xl bg-accent-50 px-3 py-2.5 text-xs text-accent-800">
            BMI {preview.bmi.toFixed(1)}（{preview.level}）· 每日建议热量约 {Math.round(preview.kcal)} 千卡 ·
            碳水约 {Math.round(preview.carb)} 克
          </div>
        )}

        {error && <p className="rounded-xl bg-risk-high/5 px-3 py-2 text-xs text-risk-high">{error}</p>}

        <button
          type="button"
          onClick={create}
          className="tap-target flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent-600 to-accent-700 py-3 text-sm font-semibold text-white transition hover:opacity-95"
        >
          <Sparkles className="h-4 w-4" aria-hidden />
          生成今日饮食方案
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-text-primary">今日三餐方案</p>
          <p className="text-[11px] text-text-secondary">
            BMI {plan.profileSnapshot.bmi.toFixed(1)}（{plan.profileSnapshot.bmiLevel}）·
            目标 {Math.round(plan.targets.caloriesKcal)} 千卡
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPlan(null);
            setError('');
          }}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-accent-700 hover:bg-accent-50"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          改条件
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          { label: '热量', value: Math.round(plan.totals.caloriesKcal), unit: 'kcal' },
          { label: '碳水', value: Math.round(plan.totals.carbG), unit: 'g' },
          { label: '蛋白', value: Math.round(plan.totals.proteinG), unit: 'g' },
          { label: '脂肪', value: Math.round(plan.totals.fatG), unit: 'g' },
        ].map((item) => (
          <div key={item.label} className="rounded-xl bg-surface-muted px-1 py-2">
            <p className="text-base font-bold text-text-primary">{item.value}</p>
            <p className="text-[10px] text-text-secondary">
              {item.label} / {item.unit}
            </p>
          </div>
        ))}
      </div>

      {plan.totals.caloriesKcal < plan.targets.caloriesKcal * 0.85 ? (
        <p className="rounded-xl bg-accent-50/70 px-3 py-2 text-[11px] leading-relaxed text-text-secondary">
          方案按控糖份量搭配，测算热量（{Math.round(plan.totals.caloriesKcal)} 千卡）低于目标
          {" "}
          {Math.round(plan.targets.caloriesKcal)} 千卡；两餐之间可加 1 份加餐补足，例如无糖酸奶
          100 g、或水果 100 g 左右。
        </p>
      ) : null}

      {plan.meals.map((meal) => (
        <div key={meal.mealType} className="rounded-2xl border border-border bg-surface p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-text-primary">
              {MEAL_LABEL[meal.mealType]}
              <span className="ml-1.5 text-[11px] font-normal text-text-secondary">
                {Math.round(meal.nutrients.caloriesKcal)} kcal · GL {meal.gl.toFixed(0)}
              </span>
            </p>
            <button
              type="button"
              onClick={() => swap(meal.mealType)}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-accent-700 hover:bg-accent-50"
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden />
              换一换
            </button>
          </div>

          <ul className="mt-2 space-y-1.5">
            {meal.dishes.map((dish) => {
              const image = assetUrl(dish.image ?? foodImageUrl(dish.name));
              return (
                <li key={dish.name} className="flex items-center gap-2.5">
                  {image ? (
                    <img
                      src={image}
                      alt={dish.name}
                      loading="lazy"
                      className="h-9 w-9 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-sm">
                      🍽
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-text-primary">{dish.name}</p>
                    <p className="text-[11px] text-text-secondary">
                      {dish.grams}g · {Math.round(dish.nutrients.caloriesKcal)} kcal · GI {dish.gi}
                      {dish.note ? ` · ${dish.note}` : ''}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>

          <p className="mt-2 rounded-lg bg-accent-50/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-accent-800">
            {meal.tip}
          </p>
        </div>
      ))}

      {plan.tips.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface-muted p-3">
          <p className="text-xs font-semibold text-text-primary">饮食小建议</p>
          <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-text-secondary">
            {plan.tips.map((tip) => (
              <li key={tip}>· {tip}</li>
            ))}
          </ul>
        </div>
      )}

      {plan.improveList.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-3">
          <p className="text-xs font-semibold text-text-primary">今天可以做到的小改变</p>
          <ul className="mt-1.5 space-y-1.5">
            {plan.improveList.slice(0, 6).map((item) => (
              <li key={item.id}>
                <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-relaxed text-text-secondary">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => toggleImprove(item.id)}
                    className="mt-0.5 h-4 w-4 accent-[var(--accent-600)]"
                  />
                  <span className={item.done ? 'text-text-secondary/60 line-through' : ''}>
                    {item.title}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && <p className="rounded-xl bg-risk-high/5 px-3 py-2 text-xs text-risk-high">{error}</p>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={create}
          className="tap-target flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-accent-600 bg-surface py-2.5 text-sm font-medium text-accent-700 transition hover:bg-accent-50"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
          换一份方案
        </button>
      </div>

      <p className="pb-1 text-[10px] leading-relaxed text-text-secondary">{DIET_DISCLAIMER}</p>
    </div>
  );
}
