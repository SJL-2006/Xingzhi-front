import {
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
  type ChartDataset,
  type ChartOptions,
} from 'chart.js';
import { useEffect, useRef } from 'react';
import { cssVar } from '@/lib/chartTheme';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
  Legend,
);

export type LineDataset = ChartDataset<'line'>;

interface LineChartProps {
  labels: string[];
  datasets: LineDataset[];
  height?: number;
  yMin?: number;
  yMax?: number;
  yTickFormatter?: (value: number | string) => string;
  ariaLabel: string;
}

export function LineChart({
  labels,
  datasets,
  height = 260,
  yMin,
  yMax,
  yTickFormatter,
  ariaLabel,
}: LineChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const textSecondary = cssVar('--text-secondary');
    const border = cssVar('--border');

    const options: ChartOptions<'line'> = {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: cssVar('--text-primary'),
          padding: 10,
          boxPadding: 4,
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: textSecondary, maxTicksLimit: 7, autoSkip: true, font: { size: 12 } },
          border: { color: border },
        },
        y: {
          min: yMin,
          max: yMax,
          grid: { color: border },
          ticks: {
            color: textSecondary,
            font: { size: 12 },
            callback: (value) =>
              yTickFormatter ? yTickFormatter(value) : String(value),
          },
          border: { display: false },
        },
      },
    };

    const chart = new Chart(canvas, {
      type: 'line',
      data: { labels, datasets },
      options,
    });

    return () => chart.destroy();
  }, [labels, datasets, yMin, yMax, yTickFormatter]);

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
    </div>
  );
}

export function ChartLegend({
  items,
}: {
  items: { label: string; color: string; dashed?: boolean }[];
}) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-secondary">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="inline-block h-0 w-6 border-t-2"
            style={{
              borderColor: item.color,
              borderStyle: item.dashed ? 'dashed' : 'solid',
            }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
