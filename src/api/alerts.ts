import { http } from './client';
import { EP } from './endpoints';
import type { AlertReadResult, AlertsList, AlertSettings, AlertSettingsResult } from '@/types/api';

// Django 兼容层：未登录会 302→HTML，写请求需 CSRF，统一由 client.ts 处理。
// 注意：接口文档未提供「读取告警设置」的 GET 接口，因此这里不硬造。
export const alertsApi = {
  list: () => http.get<AlertsList>(EP.alertsList),

  markRead: (alertId: number) => http.post<AlertReadResult>(EP.alertsRead, { alert_id: alertId }),

  saveSettings: (payload: Partial<AlertSettings>) =>
    http.post<AlertSettingsResult>(EP.alertsSettings, payload),
};
