import { Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonLines } from '@/components/ui/Skeleton';
import type { ExplainResult } from '@/types/api';
import { formatNumber } from '@/lib/units';
import { GLUCOSE_COPY } from '../copy';

interface GlucoseExplainCardProps {
  explain: ExplainResult | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  isRetrying: boolean;
}

export function GlucoseExplainCard({
  explain,
  isLoading,
  error,
  onRetry,
  isRetrying,
}: GlucoseExplainCardProps) {
  const features = explain?.top_features ?? [];
  const maxContribution = Math.max(0.0001, ...features.map((item) => Math.abs(item.contribution)));

  return (
    <Card title={GLUCOSE_COPY.explainTitle}>
      {isLoading ? (
        <SkeletonLines lines={4} />
      ) : error ? (
        <ErrorState
          message={error instanceof Error ? error.message : '归因解释加载失败'}
          onRetry={onRetry}
          isRetrying={isRetrying}
        />
      ) : explain?.status !== 'success' || features.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="暂无归因解释"
          description={explain?.message || GLUCOSE_COPY.explainEmptyDescription}
        />
      ) : (
        <div className="space-y-3">
          <ul className="space-y-3">
            {features.map((item) => {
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
          {explain.method_note && (
            <p className="text-xs text-text-secondary">解释方法：{explain.method_note}</p>
          )}
          <p className="text-xs text-text-secondary">
            归因仅说明模型本次判断的影响因素，不代表临床因果，也不能替代医生判读。
          </p>
        </div>
      )}
    </Card>
  );
}
