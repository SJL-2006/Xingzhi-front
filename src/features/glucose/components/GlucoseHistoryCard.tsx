import { useMemo } from 'react';
import { Droplet } from 'lucide-react';
import { ChartLegend, LineChart, type LineDataset } from '@/components/charts/LineChart';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonLines } from '@/components/ui/Skeleton';
import type { GlucoseHistory } from '@/types/api';
import { formatDateTime, formatTime } from '@/lib/format';
import { formatNumber } from '@/lib/units';
import { cssVar } from '@/lib/chartTheme';
import { GLUCOSE_COPY } from '../copy';

interface GlucoseHistoryCardProps {
  history: GlucoseHistory | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  isRetrying: boolean;
}

export function GlucoseHistoryCard({
  history,
  isLoading,
  error,
  onRetry,
  isRetrying,
}: GlucoseHistoryCardProps) {
  const chart = useMemo(() => {
    if (!history || history.glucose.length === 0) return null;
    const labels = history.time.map((time) => formatTime(time));
    const datasets: LineDataset[] = [
      {
        label: '血糖',
        data: history.glucose,
        borderColor: cssVar('--focus'),
        backgroundColor: cssVar('--focus'),
        pointRadius: 2,
        borderWidth: 2,
        tension: 0.25,
      },
    ];
    return { labels, datasets };
  }, [history]);

  const latest = useMemo(() => {
    if (!history) return [];
    return history.glucose
      .map((value, index) => ({ value, time: history.time[index] }))
      .slice(-10)
      .reverse();
  }, [history]);

  return (
    <Card title={GLUCOSE_COPY.historyTitle}>
      {isLoading ? (
        <SkeletonLines lines={6} />
      ) : error ? (
        <ErrorState
          message={error instanceof Error ? error.message : '血糖记录加载失败'}
          onRetry={onRetry}
          isRetrying={isRetrying}
        />
      ) : !chart ? (
        <EmptyState
          icon={Droplet}
          title={GLUCOSE_COPY.historyEmptyTitle}
          description={GLUCOSE_COPY.historyEmptyDescription}
        />
      ) : (
        <div className="space-y-4">
          <LineChart
            labels={chart.labels}
            datasets={chart.datasets}
            height={240}
            ariaLabel="血糖历史曲线"
            yTickFormatter={(value) => formatNumber(Number(value), 1)}
          />
          <ChartLegend items={[{ label: '血糖（mmol/L）', color: cssVar('--focus') }]} />
          <p className="text-xs text-text-secondary">
            数据库每用户最多保留 200 个采样点；此处展示全部返回点。
          </p>

          <div>
            <h3 className="mb-2 text-base font-semibold">最近 10 条</h3>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {latest.map((item, index) => (
                <li
                  key={`${item.time ?? ''}-${index}`}
                  className="flex items-center justify-between px-3 py-2"
                >
                  <span className="text-sm text-text-secondary">
                    {item.time ? formatDateTime(item.time) : '时间未知'}
                  </span>
                  <span className="text-base font-medium">
                    {formatNumber(item.value, 1)} mmol/L
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Card>
  );
}
