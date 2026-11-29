import { describe, expect, it } from 'vitest';
import { downsampleMinMax } from './downsample';

describe('downsampleMinMax', () => {
  it('空数组返回空', () => {
    expect(downsampleMinMax([], 10)).toEqual([]);
    expect(downsampleMinMax([1, 2, 3], 0)).toEqual([]);
  });

  it('按桶保留 min/max，保住尖峰', () => {
    expect(downsampleMinMax([0, 10, -5, 4], 2)).toEqual([
      { min: 0, max: 10 },
      { min: -5, max: 4 },
    ]);
  });

  it('桶数大于样本数时退化为逐点', () => {
    expect(downsampleMinMax([1, 5, 2], 10)).toHaveLength(3);
  });

  it('30000 点降采样到 800 桶仍保留全局极值', () => {
    const samples = Array.from({ length: 30000 }, (_, index) =>
      index === 15000 ? -4 : index === 22000 ? 4 : Math.sin(index / 100),
    );
    const buckets = downsampleMinMax(samples, 800);
    expect(buckets).toHaveLength(800);
    expect(Math.min(...buckets.map((bucket) => bucket.min))).toBe(-4);
    expect(Math.max(...buckets.map((bucket) => bucket.max))).toBe(4);
  });
});
