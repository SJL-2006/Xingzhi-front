import { useMemo } from 'react';
import { LineChart, ChartLegend, type LineDataset } from '@/components/charts/LineChart';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonLines } from '@/components/ui/Skeleton';
import { TriangleAlert } from 'lucide-react';
import type { GlucoseHistory, PredictResult, PredictWaiting } from '@/types/api';
import { GLUCOSE_RISK_COLOR, GLUCOSE_RISK_TEXT } from '@/lib/constants';
import { formatTime } from '@/lib/format';
import { formatNumber, toPercent } from '@/lib/units';
import { cssVar } from '@/lib/chartTheme';
import { isPredictSuccess } from '../guards';
import { GLUCOSE_COPY } from '../copy';

interface GlucosePredictionPanelProps {
  prediction: PredictResult | PredictWaiting | undefined;
  history: GlucoseHistory | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  isRetrying: boolean;
}

export function GlucosePredictionPanel({
  prediction,
  history,
  isLoading,
  error,
  onRetry,
  isRetrying,
}: GlucosePredictionPanelProps) {
  const chart = useMemo(() => {
    if (!isPredictSuccess(prediction)) return null;
    const historyValues = history?.glucose ?? [];
    const historyTimes = history?.time ?? [];
    const labels = [
      ...historyTimes.map((time) => formatTime(time)),
      ...prediction.prediction_labels,
    ];
    const historyData: (number | null)[] = [
      ...historyValues,
      ...prediction.prediction_curve.map(() => null),
    ];
    const predictionData: (number | null)[] = [
      ...historyValues.map(() => null),
      ...prediction.prediction_curve,
    ];
    const datasets: LineDataset[] = [
      {
        label: '历史血糖',
        data: historyData,
        borderColor: cssVar('--focus'),
        backgroundColor: cssVar('--focus'),
        pointRadius: 2,
        borderWidth: 2,
        tension: 0.25,
      },
      {
        label: '预测曲线',
        data: predictionData,
        borderColor: cssVar('--risk-medium'),
        backgroundColor: cssVar('--risk-medium'),
        borderDash: [6, 4],
        pointRadius: 2,
        borderWidth: 2,
        tension: 0.25,
      },
    ];
    return { labels, datasets };
  }, [prediction, history]);

  return (
    <Card title={GLUCOSE_COPY.predictionTitle}>
      {isLoading ? (
        <SkeletonLines lines={5} />
      ) : error ? (
        <ErrorState
          message={error instanceof Error ? error.message : '预测加载失败，请稍后重试'}
          onRetry={onRetry}
          isRetrying={isRetrying}
        />
      ) : !prediction ? (
        <EmptyState
          icon={TriangleAlert}
          title={GLUCOSE_COPY.waitingTitle}
          description="暂时拿不到预测结果，请稍后重试。"
        />
      ) : !isPredictSuccess(prediction) ? (
        <EmptyState
          icon={TriangleAlert}
          title={GLUCOSE_COPY.waitingTitle}
          description={prediction.message}
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <p className="text-sm text-text-secondary">当前血糖</p>
              <p className="text-[28px] font-bold leading-tight">
                {formatNumber(prediction.current, 1)}
                <span className="ml-1 text-base font-normal text-text-secondary">mmol/L</span>
              </p>
            </div>
            <div>
              <p className="text-sm text-text-secondary">30 分钟预测最低</p>
              <p className="text-[28px] font-bold leading-tight">
                {formatNumber(prediction.predicted_min, 1)}
                <span className="ml-1 text-base font-normal text-text-secondary">mmol/L</span>
              </p>
            </div>
            <div>
              <p className="text-sm text-text-secondary">低血糖概率</p>
              <p className="text-[28px] font-bold leading-tight">
                {toPercent(prediction.probability)}
              </p>
            </div>
          </div>

          <p className="text-base">
            预测风险：
            <span
              className="ml-1 font-semibold"
              style={{ color: GLUCOSE_RISK_COLOR[prediction.risk] }}
            >
              {GLUCOSE_RISK_TEXT[prediction.risk]}
            </span>
            <span className="ml-3 text-text-secondary">{prediction.suggestion}</span>
          </p>
          {prediction.advice && (
            <p className="text-sm text-text-secondary">{prediction.advice}</p>
          )}

          {chart && (
            <div>
              <LineChart
                labels={chart.labels}
                datasets={chart.datasets}
                height={280}
                ariaLabel="血糖历史与 30 分钟预测曲线"
                yTickFormatter={(value) => formatNumber(Number(value), 1)}
              />
              <ChartLegend
                items={[
                  { label: '历史血糖', color: cssVar('--focus') },
                  { label: '预测曲线', color: cssVar('--risk-medium'), dashed: true },
                ]}
              />
              <p className="mt-1 text-xs text-text-secondary">
                {prediction.curve_note || prediction.prediction_curve_note}
              </p>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
