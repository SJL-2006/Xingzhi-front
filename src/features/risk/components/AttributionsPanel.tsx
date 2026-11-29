import { Badge } from '@/components/ui/Badge';
import type { Attribution } from '@/types/api';
import { RULES_TEXT } from '@/lib/constants';
import { formatNumber } from '@/lib/units';

interface AttributionsPanelProps {
  attributions: Attribution[] | null | undefined;
  reasons?: string[] | null;
  rulesFired?: string[] | null;
  note?: string | null;
}

/** Top 归因柱状图 + 判定理由 + 命中规则（守则 8.3）。 */
export function AttributionsPanel({
  attributions,
  reasons,
  rulesFired,
  note,
}: AttributionsPanelProps) {
  const items = attributions ?? [];
  const maxContribution = Math.max(0.0001, ...items.map((item) => Math.abs(item.contribution)));

  return (
    <div className="space-y-4">
      {items.length > 0 ? (
        <ul className="space-y-3">
          {items.map((item) => {
            const isIncrease = item.direction === 'increase';
            const color = isIncrease ? 'var(--risk-high)' : 'var(--risk-low)';
            const width = Math.max(4, (Math.abs(item.contribution) / maxContribution) * 100);
            return (
              <li key={item.feature}>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-base">{item.label}</span>
                  <span className="text-sm text-text-secondary">
                    {isIncrease ? '升高风险' : '降低风险'} ·{' '}
                    {item.contribution > 0 ? '+' : ''}
                    {formatNumber(item.contribution, 2)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-surface-muted">
                  <div
                    className="h-2 rounded-full"
                    style={{ width: `${width}%`, backgroundColor: color }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-text-secondary">暂无归因数据。</p>
      )}

      {reasons && reasons.length > 0 && (
        <div>
          <h3 className="mb-1 text-base font-semibold">判定理由</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}

      {rulesFired && rulesFired.length > 0 && (
        <div>
          <h3 className="mb-1 text-base font-semibold">命中规则</h3>
          <ul className="flex flex-wrap gap-2">
            {rulesFired.map((rule) => (
              <li key={rule}>
                <Badge tone="neutral">{RULES_TEXT[rule] ?? rule}</Badge>
              </li>
            ))}
          </ul>
        </div>
      )}

      {note && <p className="text-sm text-text-secondary">{note}</p>}

      <p className="text-xs text-text-secondary">
        归因说明模型本次判断的影响因素，不代表临床因果，也不能替代医生判读。
      </p>
    </div>
  );
}
