import { useEffect, useRef } from 'react';
import { cssVar } from '@/lib/chartTheme';
import { downsampleMinMax } from '@/lib/downsample';
import { formatNumber } from '@/lib/units';

interface WaveformChartProps {
  samples: number[];
  sampleRate: number;
  height?: number;
}

/**
 * 心电波形：Canvas + min/max 降采样（守则 6.5 / 10）。
 * 首版不做交互缩放，时间轴单位秒。
 */
export function WaveformChart({ samples, sampleRate, height = 240 }: WaveformChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const draw = () => {
      const width = container.clientWidth;
      if (width <= 0) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const context = canvas.getContext('2d');
      if (!context) return;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);

      const padding = { left: 48, right: 12, top: 12, bottom: 28 };
      const plotWidth = Math.max(1, width - padding.left - padding.right);
      const plotHeight = Math.max(1, height - padding.top - padding.bottom);

      const textSecondary = cssVar('--text-secondary');
      const border = cssVar('--border');
      const waveformColor = cssVar('--risk-low');

      let min = Number.POSITIVE_INFINITY;
      let max = Number.NEGATIVE_INFINITY;
      for (const value of samples) {
        if (value < min) min = value;
        if (value > max) max = value;
      }
      if (!Number.isFinite(min) || !Number.isFinite(max)) {
        min = -1;
        max = 1;
      }
      if (max - min < 0.2) {
        const center = (max + min) / 2;
        min = center - 0.1;
        max = center + 0.1;
      }
      const range = max - min;

      // 网格与 Y 轴刻度（mV）
      context.font = '11px system-ui, sans-serif';
      context.fillStyle = textSecondary;
      context.strokeStyle = border;
      context.lineWidth = 1;
      const gridLines = 4;
      for (let index = 0; index <= gridLines; index += 1) {
        const ratio = index / gridLines;
        const y = padding.top + plotHeight * ratio;
        context.beginPath();
        context.moveTo(padding.left, y);
        context.lineTo(padding.left + plotWidth, y);
        context.stroke();
        const value = max - range * ratio;
        context.fillText(`${formatNumber(value, 2)}`, 4, y + 4);
      }

      // X 轴时间（秒）
      const duration = sampleRate > 0 ? samples.length / sampleRate : 0;
      const xTicks = 5;
      for (let index = 0; index <= xTicks; index += 1) {
        const ratio = index / xTicks;
        const x = padding.left + plotWidth * ratio;
        const seconds = duration * ratio;
        context.fillText(`${formatNumber(seconds, 0)}s`, x - 8, height - 8);
      }

      if (samples.length === 0) return;

      const buckets = downsampleMinMax(samples, Math.floor(plotWidth * 2));
      if (buckets.length === 0) return;

      const baselineY = padding.top + plotHeight / 2;
      context.strokeStyle = border;
      context.setLineDash([4, 4]);
      context.beginPath();
      context.moveTo(padding.left, baselineY);
      context.lineTo(padding.left + plotWidth, baselineY);
      context.stroke();
      context.setLineDash([]);

      context.strokeStyle = waveformColor;
      context.lineWidth = 1;
      context.beginPath();
      buckets.forEach((bucket, index) => {
        const x = padding.left + (index / (buckets.length - 1 || 1)) * plotWidth;
        const yMax = padding.top + ((max - bucket.max) / range) * plotHeight;
        const yMin = padding.top + ((max - bucket.min) / range) * plotHeight;
        if (index === 0) {
          context.moveTo(x, yMax);
        } else {
          context.lineTo(x, yMax);
        }
        context.lineTo(x, yMin);
      });
      context.stroke();
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(container);
    return () => observer.disconnect();
  }, [samples, sampleRate, height]);

  return (
    <div>
      <div ref={containerRef} className="w-full">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`心电波形，采样率 ${sampleRate} Hz，共 ${samples.length} 个采样点`}
          className="block w-full"
        />
      </div>
      <p className="mt-1 text-xs text-text-secondary">
        采样率 {sampleRate} Hz · 时间轴单位秒 · 已按画布宽度降采样，仅用于查看节律形态
      </p>
    </div>
  );
}
