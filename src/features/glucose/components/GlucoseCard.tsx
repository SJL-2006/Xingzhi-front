import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Droplet } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonLines } from '@/components/ui/Skeleton';
import { ChartLegend, LineChart, type LineDataset } from '@/components/charts/LineChart';
import type { GlucoseHistory, PredictResult, PredictWaiting } from '@/types/api';
import { GLUCOSE_RISK_COLOR, GLUCOSE_RISK_TEXT } from '@/lib/constants';
import { formatTime } from '@/lib/format';
import { formatNumber, toPercent } from '@/lib/units';
import { cssVar } from '@/lib/chartTheme';
import { isPredictSuccess } from '../guards';

interface GlucoseCardProps {
  prediction: PredictResult | PredictWaiting | undefined;
  history: GlucoseHistory | undefined;
  isLoading: boolean;
  isHistoryLoading: boolean;
  error: unknown;
  onRetry: () => void;
  isRetrying: boolean;
}

export function GlucoseCard({
  prediction,
  history,
  isLoading,
  isHistoryLoading,
  error,
  onRetry,
  isRetrying,
}: GlucoseCardProps) {
  const chart = useMemo(() => {
    if (!prediction || !isPredictSuccess(prediction)) return null;
    const historyValues = (history?.glucose ?? []).slice(-24);
    const historyTimes = (history?.time ?? []).slice(-24);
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
    <Card title="血糖概览" className="h-full">
      {isLoading || isHistoryLoading ? (
        <SkeletonLines lines={6} />
      ) : error ? (
        <ErrorState
          message={
            error instanceof Error ? error.message : '血糖数据加载失败，请稍后重试'
          }
          onRetry={onRetry}
          isRetrying={isRetrying}
        />
      ) : !prediction ? (
        <EmptyState
          icon={Droplet}
          title="还没有血糖数据"
          description="录入血糖后即可看到 30 分钟预测与低血糖概率。首次使用建议先补录最近几次测量值。"
          action={
            <Link
              to="/glucose"
              className="tap-target inline-flex items-center rounded-lg bg-focus px-4 py-2 text-base text-white"
            >
              去录入血糖
            </Link>
          }
        />
      ) : !isPredictSuccess(prediction) ? (
        <div className="space-y-3">
          <EmptyState
            icon={Droplet}
            title="还不足以预测"
            description={prediction.message}
            action={
              <Link
                to="/glucose"
                className="tap-target inline-flex items-center rounded-lg bg-focus px-4 py-2 text-base text-white"
              >
                继续补录
              </Link>
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <p className="text-sm text-text-secondary">当前血糖</p>
              <p className="text-[28px] font-bold leading-tight text-text-primary">
                {formatNumber(prediction.current, 1)}
                <span className="ml-1 text-base font-normal text-text-secondary">mmol/L</span>
              </p>
            </div>
            <div>
              <p className="text-sm text-text-secondary">30 分钟预测最低</p>
              <p className="text-[28px] font-bold leading-tight text-text-primary">
                {formatNumber(prediction.predicted_min, 1)}
                <span className="ml-1 text-base font-normal text-text-secondary">mmol/L</span>
              </p>
            </div>
            <div>
              <p className="text-sm text-text-secondary">低血糖概率</p>
              <p className="text-[28px] font-bold leading-tight text-text-primary">
                {toPercent(prediction.probability)}
              </p>
            </div>
          </div>

          <p className="text-sm text-text-secondary">
            预测风险：
            <span
              className="ml-1 font-semibold"
              style={{ color: GLUCOSE_RISK_COLOR[prediction.risk] }}
            >
              {GLUCOSE_RISK_TEXT[prediction.risk]}
            </span>
            <span className="ml-3">{prediction.suggestion}</span>
          </p>

          {chart && (
            <div>
              <LineChart
                labels={chart.labels}
                datasets={chart.datasets}
                height={220}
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
                血糖曲线仅展示最近 24 个采样点；预测为模型输出，需结合实际情况判断。
              </p>
            </div>
          )}

          <Link to="/glucose" className="inline-flex text-base text-focus">
            查看血糖详情
          </Link>
        </div>
      )}
    </Card>
  );
}
