import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/zh-cn';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(relativeTime);
dayjs.locale('zh-cn');

// 时间展示统一走这里（守则 7.3），禁止各页面自己 slice ISO 字符串。
export function formatTime(iso: string | null | undefined, pattern = 'HH:mm'): string {
  if (!iso) return '—';
  const value = dayjs(iso);
  return value.isValid() ? value.format(pattern) : '—';
}

export function formatDate(iso: string | null | undefined): string {
  return formatTime(iso, 'MM-DD');
}

export function formatDateTime(iso: string | null | undefined): string {
  return formatTime(iso, 'YYYY-MM-DD HH:mm');
}

export function fromNow(iso: string | null | undefined): string {
  if (!iso) return '—';
  const value = dayjs(iso);
  return value.isValid() ? value.fromNow() : '—';
}

/** 倒计时展示：秒 → mm:ss（429 冷却、下次复核倒计时）。 */
export function formatCooldown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** 距离某个 ISO 时间还剩多少秒（已过期返回 0）。 */
export function secondsUntil(iso: string | null | undefined, now = Date.now()): number {
  if (!iso) return 0;
  const target = dayjs(iso).valueOf();
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.floor((target - now) / 1000));
}
