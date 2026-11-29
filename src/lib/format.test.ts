import { describe, expect, it } from 'vitest';
import {
  formatCooldown,
  formatDate,
  formatDateTime,
  formatTime,
  fromNow,
  secondsUntil,
} from './format';

describe('format', () => {
  it('时间格式化基于入参而非字符串截取', () => {
    expect(formatTime('2026-11-29T14:03:00')).toBe('14:03');
    expect(formatDate('2026-11-29T14:03:00')).toBe('11-29');
    expect(formatDateTime('2026-11-29T14:03:00')).toBe('2026-11-29 14:03');
  });

  it('空值与非法值返回占位符', () => {
    expect(formatTime(null)).toBe('—');
    expect(formatDate(undefined)).toBe('—');
    expect(formatTime('not-a-date')).toBe('—');
    expect(fromNow(null)).toBe('—');
  });

  it('倒计时 mm:ss', () => {
    expect(formatCooldown(297)).toBe('04:57');
    expect(formatCooldown(0)).toBe('00:00');
    expect(formatCooldown(-5)).toBe('00:00');
  });

  it('secondsUntil 对过期时间返回 0', () => {
    const future = new Date(Date.now() + 10_000).toISOString();
    const past = new Date(Date.now() - 10_000).toISOString();
    expect(secondsUntil(future)).toBeGreaterThanOrEqual(9);
    expect(secondsUntil(past)).toBe(0);
    expect(secondsUntil(null)).toBe(0);
  });

  it('相对时间使用中文', () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    expect(fromNow(twoHoursAgo)).toContain('小时前');
  });
});
