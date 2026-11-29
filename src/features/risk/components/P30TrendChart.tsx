import { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import { ChartLegend, LineChart, type LineDataset } from '@/components/charts/LineChart';
import { EmptyState } from '@/components/ui/EmptyState';
import type { RiskHistoryPoint } from '@/types/api';
import { cssVar, withAlpha } from '@/lib/chartTheme';
import { formatTime } from '@/lib/format';
import { toPercent } from '@/lib/units';

interface P30TrendChartProps {
  points: RiskHistoryPoint[];
  p30High: number;
  p30Medium: number;
}

/**
 * p30 曲线：折线 + CI 半透明带 + 两条来自 config 的阈值虚线（守则 8.3）。
 * 阈值禁止在前端硬编码。
 */
export function P30TrendChart({ points, p30High, p30Medium }: P30TrendChartProps) {
  const labels = useMemo(() => points.map((point) => formatTime(point.t)), [points]);

  const datasets = useMemo<LineDataset[]>(() => {
    const ciHigh = points.map((point) => point.ci_high);
    const ciLow = points.map((point) => point.ci_low);
    const p30 = points.map((point) => point.p30);
    const highLine = points.map(() => p30High);
    const mediumLine = points.map(() => p30Medium);
    const bandColor = withAlpha(cssVar('--risk-medium'), 0.2);

    return [
      {
        label: 'CI 上界',
        data: ciHigh,
        borderColor: 'transparent',
        backgroundColor: bandColor,
        pointRadius: 0,
        borderWidth: 0,
        fill: '+1',
        tension: 0.25,
      },
      {
        label: 'CI 下界',
        data: ciLow,
        borderColor: 'transparent',
        backgroundColor: 'transparent',
        pointRadius: 0,
        borderWidth: 0,
        tension: 0.25,
      },
      {
        label: 'p30',
        data: p30,
        borderColor: cssVar('--focus'),
        backgroundColor: cssVar('--focus'),
        pointRadius: points.length > 48 ? 0 : 2,
        borderWidth: 2,
        tension: 0.25,
      },
      {
        label: '高风险阈值',
        data: highLine,
        borderColor: cssVar('--risk-high'),
        backgroundColor: cssVar('--risk-high'),
        borderDash: [6, 4],
        pointRadius: 0,
        borderWidth: 1.5,
      },
      {
        label: '中风险阈值',
        data: mediumLine,
        borderColor: cssVar('--risk-medium'),
        backgroundColor: cssVar('--risk-medium'),
        borderDash: [4, 4],
        pointRadius: 0,
        borderWidth: 1.5,
      },
    ];
  }, [points, p30High, p30Medium]);

  if (points.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="暂无 p30 曲线"
        description="还没有风险评估快照。完成一次风险评估或上传心电后，这里会显示 24 小时趋势。"
      />
    );
  }

  return (
    <div>
      <LineChart
        labels={labels}
        datasets={datasets}
        height={300}
        yMin={0}
        yMax={1}
        ariaLabel="未来 30 分钟风险概率趋势，含置信区间与风险阈值线"
        yTickFormatter={(value) => toPercent(Number(value), 0)}
      />
      <ChartLegend
        items={[
          { label: 'p30', color: cssVar('--focus') },
          { label: '高风险阈值', color: cssVar('--risk-high'), dashed: true },
          { label: '中风险阈值', color: cssVar('--risk-medium'), dashed: true },
        ]}
      />
      <p className="mt-1 text-xs text-text-secondary">
        阴影为置信区间；概率为模型未校准输出，仅用于筛查排序。最多展示 96 个采样点。
      </p>
    </div>
  );
}
