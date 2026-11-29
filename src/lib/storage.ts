// 本地存储白名单（守则 3.3 / 7.1）：
// 只允许 UI 偏好、最近一次心电的 record_id（纯数字）、分页游标。
// 严禁写入血糖值、心率、波形、p30 等任何健康数据。

const LAST_ECG_KEY = 'xz.lastEcgRecordId';
const UI_PREFIX = 'xz.ui.';

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 隐私模式/配额不足时静默失败，不影响主流程
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

/** 仅保存数字 id，供「最近一次检测」入口回看（接口文档 6.7 的变通方案）。 */
export function saveLastEcgRecordId(id: number): void {
  if (!Number.isFinite(id) || id <= 0) return;
  safeSet(LAST_ECG_KEY, String(id));
}

export function getLastEcgRecordId(): number | null {
  const raw = safeGet(LAST_ECG_KEY);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function clearLastEcgRecordId(): void {
  safeRemove(LAST_ECG_KEY);
}

export function getUiPreference(key: string): string | null {
  return safeGet(UI_PREFIX + key);
}

export function setUiPreference(key: string, value: string): void {
  safeSet(UI_PREFIX + key, value);
}
