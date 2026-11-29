import { http } from './client';
import { EP } from './endpoints';
import type { RecheckTask } from '@/types/api';

export const recheckApi = {
  tasks: () => http.get<{ status: string; tasks: RecheckTask[] }>(EP.recheckTasks),

  done: (id: number | string, note?: string) =>
    http.post<{ ok: boolean; task_id: number; completed_at: string }>(EP.recheckDone(id), {
      note,
    }),
};
