import type { PredictResult, PredictWaiting } from '@/types/api';

/** 血糖预测的「软失败」判断（守则 6.3）：HTTP 200 也要看 status 字段。 */
export function isPredictSuccess(
  value: PredictResult | PredictWaiting | undefined,
): value is PredictResult {
  return Boolean(value && value.status === 'success' && 'current' in value);
}
