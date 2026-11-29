import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { RiskHistoryPoint } from '@/types/api';

vi.mock('@/components/charts/LineChart', () => ({
  LineChart: ({ labels, datasets }: { labels: string[]; datasets: unknown[] }) => (
    <div data-testid="line-chart">
      {labels.length}:{datasets.length}
    </div>
  ),
  ChartLegend: () => <div data-testid="chart-legend" />,
}));

import { P30TrendChart } from './P30TrendChart';

function point(p30: number, index = 0): RiskHistoryPoint {
  return {
    t: new Date(Date.now() - index * 15 * 60 * 1000).toISOString(),
    p30,
    ci_low: Math.max(0, p30 - 0.05),
    ci_high: Math.min(1, p30 + 0.08),
  };
}

describe('P30TrendChart', () => {
  it('空数据显示空态，不渲染图表', () => {
    render(<P30TrendChart points={[]} p30High={0.3} p30Medium={0.1} />);

    expect(screen.getByText('暂无 p30 曲线')).toBeInTheDocument();
    expect(screen.queryByTestId('line-chart')).not.toBeInTheDocument();
  });

  it('单点也能渲染（含 p30、CI 上下界、两条阈值线共 5 个数据集）', () => {
    render(<P30TrendChart points={[point(0.18)]} p30High={0.3} p30Medium={0.1} />);

    expect(screen.getByTestId('line-chart')).toHaveTextContent('1:5');
    expect(screen.getByTestId('chart-legend')).toBeInTheDocument();
  });

  it('多点渲染并提示最多 96 个采样点', () => {
    const points = [point(0.12, 2), point(0.19, 1), point(0.25, 0)];
    render(<P30TrendChart points={points} p30High={0.3} p30Medium={0.1} />);

    expect(screen.getByTestId('line-chart')).toHaveTextContent('3:5');
    expect(screen.getByText(/最多展示 96 个采样点/)).toBeInTheDocument();
  });
});
