// 单位与数值换算只写在这里（守则 2 章铁律 6、7.3）。
// 业务组件禁止自己乘除、禁止散落 toFixed。

/** 0–1 的比值（p30、probability、af_probability、data_completeness 等）。 */
export type Ratio = number & { readonly __brand: 'Ratio' };
/**
 * 已经乘过 100 的百分数（仅 Django /django/api/org/overview/ 的 probability 与 af）。
 * 拿 Ratio 与 Percent100 混用正是「4100%」那类线上事故的根源。
 */
export type Percent100 = number & { readonly __brand: 'Percent100' };

export function round(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** 显式标记「这是 0–1 比值」，仅用于已知口径的接口字段。 */
export function asRatio(value: number): Ratio {
  return value as Ratio;
}

/** 显式标记「这是已乘 100 的百分数」，仅用于 Django 旧接口。 */
export function asPercent100(value: number): Percent100 {
  return value as Percent100;
}

/** 统一的定点小数展示（替代散落的 toFixed）。 */
export function formatNumber(value: number, digits = 1): string {
  return round(value, digits).toFixed(digits);
}

/** Ratio(0–1) → 展示用百分比字符串，例：0.184 → '18.4%'。 */
export function toPercent(ratio: number, digits = 1): string {
  return `${formatNumber(ratio * 100, digits)}%`;
}

/** Percent100 → 展示用百分比字符串，例：41.2 → '41.2%'（不再乘 100）。 */
export function formatPercent100(value: Percent100, digits = 1): string {
  return `${formatNumber(value, digits)}%`;
}

/** Percent100 → Ratio，只在确实需要 0–1 时使用。 */
export function ratioFromPercent100(value: Percent100): Ratio {
  return asRatio(value / 100);
}

const MG_DL_PER_MMOL = 18;

/** 血糖换算：接口内部统一 mmol/L；mg/dL 需 /18。 */
export function toMmol(value: number, unit: 'mmol/L' | 'mg/dL' = 'mmol/L'): number {
  return unit === 'mg/dL' ? round(value / MG_DL_PER_MMOL, 1) : round(value, 1);
}

export function formatGlucose(value: number, unit: 'mmol/L' | 'mg/dL' = 'mmol/L'): string {
  return `${formatNumber(toMmol(value, unit), 1)} mmol/L`;
}

/** 心电幅值换算到 mV（入库固定 mV）。 */
export function ecgToMv(value: number, unit: 'mV' | 'uV' | 'V' = 'mV'): number {
  if (unit === 'uV') return value / 1000;
  if (unit === 'V') return value * 1000;
  return value;
}

/** 置信区间 [low, high]（0–1）→ '12.1%–26.8%'。 */
export function formatCi(ci: [number, number] | null | undefined, digits = 1): string {
  if (!ci) return '—';
  return `${toPercent(ci[0], digits)}–${toPercent(ci[1], digits)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
