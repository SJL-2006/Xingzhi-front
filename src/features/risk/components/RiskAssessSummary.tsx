import { AlertTriangle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Disclaimer, UncalibratedBadge } from '@/components/ui/Disclaimer';
import { LevelBadge } from '@/components/ui/Badge';
import type { RiskAssessResult } from '@/types/api';
import { ACTION_TEXT, EVIDENCE_TEXT } from '@/lib/constants';
import { formatCi, toPercent } from '@/lib/units';
import { formatDateTime } from '@/lib/format';
import { AttributionsPanel } from './AttributionsPanel';

/** 即时评估（POST /api/risk/assess）结果。所有数字旁必须带未校准标注。 */
export function RiskAssessSummary({ result }: { result: RiskAssessResult }) {
  const lowCompleteness = result.data_completeness < 0.5;

  return (
    <Card title="本次评估结果" description={result.disclaimer}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <LevelBadge level={result.state.level} text={result.state.level_text} />
          {result.state.action && (
            <span className="text-sm text-text-secondary">{ACTION_TEXT[result.state.action]}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[32px] font-bold leading-none text-text-primary">
            {toPercent(result.p30)}
          </span>
          <span className="text-sm text-text-secondary">
            未来 30 分钟风险概率 · 区间 {formatCi(result.ci)}
          </span>
          <UncalibratedBadge />
        </div>

        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-sm text-text-secondary">证据强度</dt>
            <dd className="text-base font-medium">{EVIDENCE_TEXT[result.evidence_level]}</dd>
          </div>
          <div>
            <dt className="text-sm text-text-secondary">数据完整度</dt>
            <dd className="text-base font-medium">{toPercent(result.data_completeness, 0)}</dd>
          </div>
          <div>
            <dt className="text-sm text-text-secondary">下次复核</dt>
            <dd className="text-base font-medium">
              {result.state.next_recheck_at ? formatDateTime(result.state.next_recheck_at) : '暂无安排'}
            </dd>
          </div>
        </dl>

        {(lowCompleteness || result.evidence_level === 'insufficient') && (
          <div
            className="flex items-start gap-2 rounded-lg px-3 py-2 text-sm"
            style={{ backgroundColor: 'var(--risk-medium-soft)' }}
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{ color: 'var(--risk-medium)' }}
              aria-hidden
            />
            <span>
              {lowCompleteness
                ? `血糖数据不完整（完整度 ${toPercent(result.data_completeness, 0)}），建议补录后再评估。`
                : '证据不足，结论仅供参考。'}
            </span>
          </div>
        )}

        <AttributionsPanel
          attributions={result.attributions}
          reasons={result.state.reasons}
          rulesFired={result.state.rules_fired}
          note={result.state.note}
        />

        <Disclaimer text={result.disclaimer} />
      </div>
    </Card>
  );
}
