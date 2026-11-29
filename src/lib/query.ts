import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';

// 缓存键工厂（守则 7.2）。所有 useQuery / invalidate 都必须引用这里的键，禁止手写数组。
export const qk = {
  me: ['me'] as const,
  riskCurrent: ['risk', 'current'] as const,
  riskHistoryAll: ['risk', 'history'] as const,
  riskHistory: (hours: number) => ['risk', 'history', hours] as const,
  riskConfig: ['risk', 'config'] as const,
  riskProfile: ['risk', 'profile'] as const,
  glucoseHistory: ['glucose', 'history'] as const,
  glucosePredict: ['glucose', 'predict'] as const,
  glucoseExplain: ['glucose', 'explain'] as const,
  ecg: (id: number | string) => ['ecg', id] as const,
  ecgAll: ['ecg'] as const,
  ecgWaveform: (id: number | string) => ['ecg', id, 'waveform'] as const,
  recheckTasks: ['recheck', 'tasks'] as const,
  board: ['org', 'board'] as const,
  alerts: ['alerts', 'list'] as const,
  feedback: ['feedback', 'list'] as const,
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 守则 10：current 30s / history 1min / config、profile 5min；这里给默认 30s，按页面覆盖。
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // 只对 5xx 重试一次；4xx（含 401/429）不自动重试
      retry: (failureCount, error) =>
        error instanceof ApiError && error.kind === 'server' && failureCount < 1,
    },
    mutations: {
      // 写请求禁止自动重试（可能重复落库，守则 6.2）
      retry: false,
    },
  },
});
