/**
 * 波形降采样（守则 6.5 / 10）：按画布列宽分桶取 min/max，
 * 视觉上保住 R 峰，30k 点可降到约 2×画布宽度。
 */
export interface WaveformBucket {
  min: number;
  max: number;
}

export function downsampleMinMax(samples: number[], bucketCount: number): WaveformBucket[] {
  if (samples.length === 0 || bucketCount <= 0) return [];
  const buckets = Math.min(Math.floor(bucketCount), samples.length);
  const bucketSize = samples.length / buckets;
  const result: WaveformBucket[] = [];

  for (let index = 0; index < buckets; index += 1) {
    const start = Math.floor(index * bucketSize);
    const end = Math.max(start + 1, Math.floor((index + 1) * bucketSize));
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    for (let cursor = start; cursor < end; cursor += 1) {
      const value = samples[cursor];
      if (value === undefined) continue;
      if (value < min) min = value;
      if (value > max) max = value;
    }
    if (min !== Number.POSITIVE_INFINITY) result.push({ min, max });
  }
  return result;
}
