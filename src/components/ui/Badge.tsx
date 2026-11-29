import type { ReactNode } from 'react';
import type { Level } from '@/types/api';
import { LEVEL_TEXT } from '@/lib/constants';
import { cn } from '@/lib/cn';

export type BadgeTone = 'neutral' | 'info' | 'warning' | 'success' | Level;

const TONE_STYLE: Record<BadgeTone, { color: string; backgroundColor: string }> = {
  high: { color: 'var(--risk-high)', backgroundColor: 'var(--risk-high-soft)' },
  medium: { color: 'var(--risk-medium)', backgroundColor: 'var(--risk-medium-soft)' },
  low: { color: 'var(--risk-low)', backgroundColor: 'var(--risk-low-soft)' },
  unassessed: { color: 'var(--risk-none)', backgroundColor: 'var(--risk-none-soft)' },
  neutral: { color: 'var(--text-secondary)', backgroundColor: 'var(--surface-muted)' },
  info: { color: 'var(--focus)', backgroundColor: 'var(--focus-soft)' },
  warning: { color: 'var(--risk-medium)', backgroundColor: 'var(--risk-medium-soft)' },
  success: { color: 'var(--risk-low)', backgroundColor: 'var(--risk-low-soft)' },
};

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = 'neutral', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium',
        className,
      )}
      style={TONE_STYLE[tone]}
    >
      {children}
    </span>
  );
}

/** 风险等级徽标：颜色 + 文字双编码（守则 3.4，不能只用颜色）。 */
export function LevelBadge({ level, text }: { level: Level; text?: string }) {
  return <Badge tone={level}>{text ?? LEVEL_TEXT[level]}</Badge>;
}
