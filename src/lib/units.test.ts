import { describe, expect, it } from 'vitest';
import {
  asPercent100,
  ecgToMv,
  formatCi,
  formatGlucose,
  formatPercent100,
  ratioFromPercent100,
  round,
  toMmol,
  toPercent,
} from './units';

describe('units', () => {
  it('round 统一四舍五入', () => {
    expect(round(1.25, 1)).toBe(1.3);
    expect(round(6.388, 1)).toBe(6.4);
  });

  it('toPercent 输入 0–1，输出百分比字符串', () => {
    expect(toPercent(0.184)).toBe('18.4%');
    expect(toPercent(0.4123, 2)).toBe('41.23%');
    expect(toPercent(1)).toBe('100.0%');
  });

  it('Django 旧接口的百分数不再乘 100', () => {
    const percent = asPercent100(41.2);
    expect(formatPercent100(percent)).toBe('41.2%');
    expect(ratioFromPercent100(percent)).toBeCloseTo(0.412, 5);
  });

  it('血糖 mg/dL 换算与展示', () => {
    expect(toMmol(115, 'mg/dL')).toBe(6.4);
    expect(formatGlucose(115, 'mg/dL')).toBe('6.4 mmol/L');
    expect(formatGlucose(6.4)).toBe('6.4 mmol/L');
  });

  it('心电幅值换算到 mV', () => {
    expect(ecgToMv(500, 'uV')).toBe(0.5);
    expect(ecgToMv(1, 'V')).toBe(1000);
    expect(ecgToMv(1.2, 'mV')).toBe(1.2);
  });

  it('置信区间展示', () => {
    expect(formatCi([0.121, 0.268])).toBe('12.1%–26.8%');
    expect(formatCi(null)).toBe('—');
  });
});
