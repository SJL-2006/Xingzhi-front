import type { RiskAssessPayload } from '@/api/risk';

/** 把血糖历史拼成 /api/risk/assess 的 samples（接口文档 7.2）。 */
export function buildRiskSamples(
  history: { glucose: number[]; time: string[] } | undefined,
): RiskAssessPayload['samples'] {
  if (!history || history.glucose.length === 0) return undefined;
  return history.glucose.map((value, index) => {
    const time = history.time[index];
    return time ? { t: time, value } : { value };
  });
}
