import { http } from './client';
import { EP } from './endpoints';
import type {
  ExplainResult,
  GlucoseHistory,
  GlucoseInputResult,
  PredictResult,
  PredictWaiting,
} from '@/types/api';

// 血糖旧线（接口文档第 5 章）。注意这些接口 HTTP 200 也可能是业务失败（status 字段）。
export const glucoseApi = {
  history: () => http.get<GlucoseHistory>(EP.glucoseHistory),

  predict: () => http.get<PredictResult | PredictWaiting>(EP.glucosePredict),

  explain: () => http.get<ExplainResult>(EP.glucoseExplain),

  input: (glucose: number) => http.post<GlucoseInputResult>(EP.glucoseInput, { glucose }),

  reset: () =>
    http.post<{ status: string; message: string; deleted: number; user: string }>(EP.glucoseReset),
};
