import { http } from './client';
import { EP } from './endpoints';
import type { FeedbackCreateResult, FeedbackKind, FeedbackList } from '@/types/api';

export const feedbackApi = {
  list: () => http.get<FeedbackList>(EP.feedback),

  create: (payload: { kind: FeedbackKind; content: string; related_id?: number | null }) =>
    http.post<FeedbackCreateResult>(EP.feedback, payload),
};
