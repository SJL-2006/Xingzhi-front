import dayjs from 'dayjs';
import { Droplet } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { GLUCOSE_TARGET_HIGH, GLUCOSE_TARGET_LOW } from '@/lib/constants';
import { formatDate, formatTime } from '@/lib/format';
import { clamp, formatNumber } from '@/lib/units';

export interface PatientGlucosePoint {
  value: number;
  time: string;
}

interface PatientGlucoseTrendProps {
  points: PatientGlucosePoint[];
  days: number;
}

const WIDTH = 780;
const HEIGHT = 190;
const PAD_X = 10;
const PAD_TOP = 14;
const PAD_BOTTOM = 10;
const Y_MIN = 2;
const Y_MAX = 14;

interface Coordinate extends PatientGlucosePoint {
  x: number;
  y: number;
}

function smoothPath(points: Coordinate[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const only = points[0];
    return only ? `M${only.x},${only.y}` : '';
  }

  const firstPoint = points[0];
  if (!firstPoint) return '';

  let path = `M${firstPoint.x},${firstPoint.y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    if (!current || !next) continue;
    const previous = points[index - 1] ?? current;
    const afterNext = points[index + 2] ?? next;

    const control1X = current.x + (next.x - previous.x) / 6;
    const control1Y = current.y + (next.y - previous.y) / 6;
    const control2X = next.x - (afterNext.x - current.x) / 6;
    const control2Y = next.y - (afterNext.y - current.y) / 6;

    path += ` C${control1X},${control1Y} ${control2X},${control2Y} ${next.x},${next.y}`;
  }
  return path;
}

/**
 * 患者端血糖趋势：真实记录 + 参考目标带。
 * 不使用风险模型阈值，坐标只做展示映射。
 */
export function PatientGlucoseTrend({ points, days }: PatientGlucoseTrendProps) {
  const visible = useMemo(() => {
    const cutoff = dayjs().subtract(days, 'day').startOf('day');
    return points
      .filter((point) => {
        const time = dayjs(point.time);
        return time.isValid() && !time.isBefore(cutoff);
      })
      .sort((a, b) => dayjs(a.time).valueOf() - dayjs(b.time).valueOf());
  }, [points, days]);

  const coordinates = useMemo<Coordinate[]>(() => {
    if (visible.length === 0) return [];

    const timestamps = visible.map((point) => dayjs(point.time).valueOf());
    const minTime = Math.min(...timestamps);
    const maxTime = Math.max(...timestamps);
    const span = maxTime - minTime;
    const plotWidth = WIDTH - PAD_X * 2;
    const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;

    return visible.map((point, index) => {
      const timestamp = timestamps[index] ?? minTime;
      const x =
        span > 0
          ? PAD_X + ((timestamp - minTime) / span) * plotWidth
          : visible.length === 1
            ? WIDTH / 2
            : PAD_X + (index / (visible.length - 1)) * plotWidth;
      const value = clamp(point.value, Y_MIN, Y_MAX);
      const y = PAD_TOP + ((Y_MAX - value) / (Y_MAX - Y_MIN)) * plotHeight;
      return { ...point, x, y };
    });
  }, [visible]);

  if (coordinates.length === 0) {
    return (
      <div className="flex h-[190px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-4 text-center">
        <Droplet className="h-8 w-8 text-text-secondary" aria-hidden />
        <p className="text-sm font-medium text-text-primary">还没有近 {days} 天的血糖记录</p>
        <p className="text-xs text-text-secondary">记录血糖后，这里会显示趋势和参考目标范围。</p>
        <Link to="/glucose" className="text-sm font-medium text-accent-700 underline">
          去记录
        </Link>
      </div>
    );
  }

  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const yFor = (value: number) =>
    PAD_TOP + ((Y_MAX - clamp(value, Y_MIN, Y_MAX)) / (Y_MAX - Y_MIN)) * plotHeight;

  const targetTop = yFor(GLUCOSE_TARGET_HIGH);
  const targetBottom = yFor(GLUCOSE_TARGET_LOW);
  const linePath = smoothPath(coordinates);
  const first = coordinates[0];
  const last = coordinates[coordinates.length - 1];
  if (!first || !last) return null;
  const areaPath =
    coordinates.length > 1
      ? `${linePath} L${last.x},${HEIGHT} L${first.x},${HEIGHT} Z`
      : '';

  const status =
    last.value > GLUCOSE_TARGET_HIGH
      ? { text: '高于目标范围', color: 'var(--risk-medium)' }
      : last.value < GLUCOSE_TARGET_LOW
        ? { text: '低于目标范围', color: 'var(--risk-high)' }
        : { text: '目标范围内', color: 'var(--risk-low)' };

  const labelPoints =
    coordinates.length <= 2
      ? coordinates
      : [first, coordinates[Math.floor(coordinates.length / 2)] ?? last, last];

  const tipLeft = clamp((last.x / WIDTH) * 100, 15, 85);

  return (
    <div className="relative mt-2 w-full">
      {/* 手机端：把最新值摘要放在图上方，避免浮层压住曲线 */}
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-secondary sm:hidden">
        <span>
          {formatDate(last.time)} {formatTime(last.time)}
        </span>
        <span className="font-semibold text-text-primary">
          {formatNumber(last.value, 1)} mmol/L
        </span>
        <span className="font-medium" style={{ color: status.color }}>
          {status.text}
        </span>
      </div>

      <div
        className="pointer-events-none absolute top-0 z-10 hidden -translate-x-1/2 rounded-xl border border-accent-200 bg-surface px-3 py-2 sm:block"
        style={{
          left: `${tipLeft}%`,
          boxShadow: '0 16px 36px -16px rgb(20 70 55 / 40%)',
        }}
      >
        <p className="text-xs text-text-secondary">
          {formatDate(last.time)} {formatTime(last.time)}
        </p>
        <p className="mt-0.5 text-sm font-semibold text-text-primary">
          {formatNumber(last.value, 1)} mmol/L
        </p>
        <p className="mt-0.5 text-xs font-medium" style={{ color: status.color }}>
          {status.text}
        </p>
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="h-[168px] w-full sm:h-[190px]"
        role="img"
        aria-label={`近 ${days} 天血糖趋势，参考目标 ${GLUCOSE_TARGET_LOW} 到 ${GLUCOSE_TARGET_HIGH} mmol/L`}
      >
        <defs>
          <linearGradient id="patientGlucoseArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--focus)" stopOpacity="0.24" />
            <stop offset="72%" stopColor="var(--focus)" stopOpacity="0.06" />
            <stop offset="100%" stopColor="var(--focus)" stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect
          x="0"
          y={targetTop}
          width={WIDTH}
          height={Math.max(0, targetBottom - targetTop)}
          fill="var(--focus)"
          opacity="0.045"
        />

        {[4, 7, 10, 13].map((value) => (
          <line
            key={value}
            x1="0"
            x2={WIDTH}
            y1={yFor(value)}
            y2={yFor(value)}
            stroke="var(--border)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}

        <line
          x1="0"
          x2={WIDTH}
          y1={yFor(GLUCOSE_TARGET_HIGH)}
          y2={yFor(GLUCOSE_TARGET_HIGH)}
          stroke="var(--risk-medium)"
          strokeWidth="1"
          strokeDasharray="5 6"
          opacity="0.7"
          vectorEffect="non-scaling-stroke"
        />

        {areaPath && <path d={areaPath} fill="url(#patientGlucoseArea)" />}
        <path
          d={linePath}
          fill="none"
          stroke="var(--focus)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />

        <circle cx={last.x} cy={last.y} r="10" fill="var(--focus)" opacity="0.12" />
        <circle
          cx={last.x}
          cy={last.y}
          r="4"
          fill="var(--focus)"
          stroke="var(--surface)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        >
          <title>
            {formatDate(last.time)} {formatTime(last.time)} {formatNumber(last.value, 1)} mmol/L
          </title>
        </circle>
      </svg>

      <div className="mt-1 flex justify-between text-xs text-text-secondary">
        {labelPoints.map((point, index) => (
          <span key={`${point.time}-${index}`}>{formatDate(point.time)}</span>
        ))}
      </div>
    </div>
  );
}
