import { ecgToMv } from '@/lib/units';

export type EcgUnit = 'mV' | 'uV' | 'V';

export interface EcgValidationInput {
  sampleCount: number;
  sampleRate: number;
  durationSeconds: number;
  unit: EcgUnit;
  maxAbsMv: number;
}

export interface EcgValidationResult {
  ok: boolean;
  message?: string;
}

/** 上传前本地校验（接口文档 6.6 表）。前端校验只是体验，服务端仍会校验。 */
export function validateEcgInput(input: EcgValidationInput): EcgValidationResult {
  if (input.sampleCount === 0) {
    return { ok: false, message: '没有解析到有效的波形采样点，请检查文件格式' };
  }
  if (!(input.sampleRate >= 100 && input.sampleRate <= 1000)) {
    return { ok: false, message: '设备采样率不在支持范围（100–1000Hz）' };
  }
  if (!(input.durationSeconds >= 10 && input.durationSeconds <= 120)) {
    return { ok: false, message: '请录制 10–120 秒的心电' };
  }
  if (input.sampleCount > 120000) {
    return { ok: false, message: '波形过长，请缩短到 120 秒内' };
  }
  if (input.unit !== 'mV' && input.unit !== 'uV' && input.unit !== 'V') {
    return { ok: false, message: '请选择正确的幅值单位' };
  }
  if (input.maxAbsMv > 5) {
    return { ok: false, message: '幅值异常，请检查单位是否为 mV' };
  }
  return { ok: true };
}

export function maxAbsInMv(samples: number[], unit: EcgUnit): number {
  let max = 0;
  for (const sample of samples) {
    const value = Math.abs(ecgToMv(sample, unit));
    if (value > max) max = value;
  }
  return max;
}

/**
 * 解析设备导出的文本：支持 JSON 数组、{samples|signal|data: []}，以及逗号/空白/分号分隔。
 * 解析失败返回空数组，由调用方提示。
 */
export function parseSamplesFromText(text: string): number[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      const candidate = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object'
          ? ((parsed as Record<string, unknown>).samples ??
            (parsed as Record<string, unknown>).signal ??
            (parsed as Record<string, unknown>).data)
          : null;
      if (Array.isArray(candidate)) {
        return candidate
          .map((value) => Number(value))
          .filter((value) => Number.isFinite(value));
      }
    } catch {
      // 非合法 JSON 时回退到分隔文本解析
    }
  }

  return trimmed
    .split(/[\s,;]+/)
    .map((token) => Number(token))
    .filter((value) => Number.isFinite(value));
}
