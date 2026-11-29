import { Link } from 'react-router-dom';
import { AlertTriangle, HeartPulse, Waves } from 'lucide-react';
import { Badge, LevelBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Disclaimer } from '@/components/ui/Disclaimer';
import type { EcgUploadResult } from '@/types/api';
import { ECG_STATUS_TEXT, LEVEL_COLOR, QUALITY_FLAG_TEXT } from '@/lib/constants';
import { formatDate, formatDateTime } from '@/lib/format';
import { formatNumber } from '@/lib/units';
import { canSetBaseline, isEcgAnalyzed } from '../guards';
import { ECG_COPY } from '../copy';

interface EcgResultCardProps {
  result: EcgUploadResult;
  onSetBaseline: () => void;
  isBaselinePending: boolean;
  onRetest: () => void;
}

export function EcgResultCard({
  result,
  onSetBaseline,
  isBaselinePending,
  onRetest,
}: EcgResultCardProps) {
  const analyzed = isEcgAnalyzed(result);
  const isSuspected = result.conclusion === 'suspected_af';
  const conclusionColor = isSuspected
    ? 'var(--risk-high)'
    : result.conclusion === 'normal'
      ? 'var(--risk-low)'
      : 'var(--risk-none)';

  return (
    <Card
      title={ECG_COPY.resultTitle}
      actions={<Badge tone={analyzed ? 'success' : 'warning'}>{ECG_STATUS_TEXT[result.status]}</Badge>}
    >
      <div className="space-y-4">
        <div>
          <p className="text-sm text-text-secondary">筛查结论</p>
          <p className="text-[32px] font-bold leading-tight" style={{ color: conclusionColor }}>
            {result.conclusion_text}
          </p>
          <p className="mt-1 text-sm text-text-secondary">{result.message}</p>
        </div>

        {!analyzed && (
          <div
            className="flex items-start gap-2 rounded-lg px-3 py-3 text-sm"
            style={{ backgroundColor: 'var(--risk-medium-soft)' }}
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--risk-medium)' }} aria-hidden />
            <div>
              <p className="font-medium">{ECG_COPY.rejectedHint}</p>
              {result.quality.flags.length > 0 && (
                <p className="mt-1 text-text-secondary">
                  质量提示：
                  {result.quality.flags
                    .map((flag) => QUALITY_FLAG_TEXT[flag] ?? flag)
                    .join('、')}
                </p>
              )}
            </div>
          </div>
        )}

        {isSuspected && (
          <div
            className="rounded-lg px-3 py-3 text-sm"
            style={{ backgroundColor: 'var(--risk-high-soft)', color: 'var(--risk-high)' }}
          >
            <p className="font-semibold">{ECG_COPY.doctorAdvice}</p>
            <p className="mt-1">建议尽快就医评估，并按复核任务上传复查心电。</p>
            <Link to="/recheck" className="mt-2 inline-flex text-sm underline">
              {ECG_COPY.goRecheck}
            </Link>
          </div>
        )}

        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-text-secondary">心率</dt>
            <dd className="text-[28px] font-bold leading-tight">
              {result.heart_rate ?? '—'}
              <span className="ml-1 text-base font-normal text-text-secondary">bpm</span>
            </dd>
          </div>
          <div>
            <dt className="text-sm text-text-secondary">波形质量分</dt>
            <dd className="text-[28px] font-bold leading-tight">
              {result.quality.score}
              <span className="ml-1 text-base font-normal text-text-secondary">/100</span>
            </dd>
          </div>
        </dl>

        {result.quality.flags.length > 0 && (
          <div>
            <h3 className="mb-1 text-base font-semibold">{ECG_COPY.qualityTitle}</h3>
            <ul className="flex flex-wrap gap-2">
              {result.quality.flags.map((flag) => (
                <li key={flag}>
                  <Badge tone="warning">{QUALITY_FLAG_TEXT[flag] ?? flag}</Badge>
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.hv && (
          <div>
            <h3 className="mb-2 flex items-center gap-2 text-base font-semibold">
              <Waves className="h-5 w-5" aria-hidden />
              {ECG_COPY.hvTitle}
            </h3>
            <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-text-secondary">有效心搏</dt>
                <dd className="text-base font-medium">{result.hv.count}</dd>
              </div>
              <div>
                <dt className="text-text-secondary">SDNN</dt>
                <dd className="text-base font-medium">{formatNumber(result.hv.sdnn_ms, 1)} ms</dd>
              </div>
              <div>
                <dt className="text-text-secondary">RMSSD</dt>
                <dd className="text-base font-medium">{formatNumber(result.hv.rmssd_ms, 1)} ms</dd>
              </div>
              <div>
                <dt className="text-text-secondary">pNN50</dt>
                <dd className="text-base font-medium">{formatNumber(result.hv.pnn50, 1)}%</dd>
              </div>
            </dl>
          </div>
        )}

        <div>
          <h3 className="mb-1 text-base font-semibold">{ECG_COPY.baselineTitle}</h3>
          {result.baseline ? (
            <p className="text-sm text-text-secondary">
              已建立个人基线 v{result.baseline.version}，有效期至 {formatDate(result.baseline.valid_until)}。
            </p>
          ) : canSetBaseline(result) ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                onClick={onSetBaseline}
                isLoading={isBaselinePending}
              >
                {ECG_COPY.setBaseline}
              </Button>
              <span className="text-sm text-text-secondary">
                本次质量合格且未见明显节律异常，可作为后续比对的参考。
              </span>
            </div>
          ) : (
            <p className="text-sm text-text-secondary">
              {!result.baseline_comparison.available
                ? ECG_COPY.baselineEmptyHint
                : result.baseline_comparison.message}
            </p>
          )}
          {result.baseline_comparison.available && result.baseline_comparison.message && (
            <p className="mt-1 text-sm text-text-secondary">
              与基线比对：{result.baseline_comparison.message}
            </p>
          )}
        </div>

        {result.level && (
          <div className="rounded-lg border border-border px-3 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-text-secondary">风险等级已更新为</span>
              <LevelBadge level={result.level.level} text={result.level.level_text} />
              {result.level.note && (
                <span className="text-sm text-text-secondary">{result.level.note}</span>
              )}
            </div>
            {result.level.next_recheck_at && (
              <p className="mt-1 text-sm text-text-secondary">
                下次复核：{formatDateTime(result.level.next_recheck_at)}
              </p>
            )}
            {result.level.reasons && result.level.reasons.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text-secondary">
                {result.level.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {result.level && result.level.level !== 'unassessed' && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
            <HeartPulse className="h-4 w-4" aria-hidden />
            当前等级：
            <span className="font-semibold" style={{ color: LEVEL_COLOR[result.level.level] }}>
              {result.level.level_text}
            </span>
          </div>
        )}

        <Disclaimer text={result.disclaimer} />

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={onRetest}>
            {ECG_COPY.retest}
          </Button>
          <Link
            to="/risk"
            className="tap-target inline-flex items-center rounded-lg border border-border px-4 py-2 text-base"
          >
            查看风险详情
          </Link>
        </div>
      </div>
    </Card>
  );
}
