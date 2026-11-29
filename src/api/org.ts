import { http } from './client';
import { EP } from './endpoints';
import type { BoardResult } from '@/types/api';

export const orgApi = {
  riskBoard: () => http.get<BoardResult>(EP.orgRiskBoard),
};
