import type { EcgUploadResult } from '@/types/api';

/** 心电软失败判断集中一处（守则 6.3）：HTTP 200/422 都可能是业务结果。 */
export function isEcgAnalyzed(result: EcgUploadResult): boolean {
  return result.ok === true && result.status === 'analyzed';
}

/** 「设为基线」按钮可见条件（接口文档 6.5）：analyzed + normal + 质量分 ≥ 60。 */
export function canSetBaseline(result: EcgUploadResult): boolean {
  return (
    isEcgAnalyzed(result) &&
    result.conclusion === 'normal' &&
    result.quality.ok &&
    result.quality.score >= 60
  );
}
