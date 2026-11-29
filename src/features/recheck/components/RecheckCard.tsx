import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonLines } from '@/components/ui/Skeleton';
import type { RecheckTask } from '@/types/api';
import { CHANNELS_TEXT, LEVEL_COLOR, LEVEL_TEXT } from '@/lib/constants';
import { formatDateTime } from '@/lib/format';

interface RecheckCardProps {
  tasks: RecheckTask[] | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  isRetrying: boolean;
}

export function RecheckCard({ tasks, isLoading, error, onRetry, isRetrying }: RecheckCardProps) {
  const sorted = useCallback(
    () =>
      [...(tasks ?? [])].sort((a, b) => {
        if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
        return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
      }),
    [tasks],
  );

  return (
    <Card
      title="复核待办"
      className="h-full"
      actions={
        <Link to="/recheck" className="tap-target inline-flex items-center text-sm text-focus">
          查看全部
        </Link>
      }
    >
      {isLoading ? (
        <SkeletonLines lines={4} />
      ) : error ? (
        <ErrorState
          message={error instanceof Error ? error.message : '复核任务加载失败'}
          onRetry={onRetry}
          isRetrying={isRetrying}
        />
      ) : sorted().length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="当前没有待复核任务"
          description="系统会按风险等级生成复核节奏。若刚完成评估，稍后会生成新的待办。"
          action={
            <Link
              to="/ecg"
              className="tap-target inline-flex items-center rounded-lg bg-focus px-4 py-2 text-base text-white"
            >
              去测一次
            </Link>
          }
        />
      ) : (
        <ul className="space-y-2">
          {sorted()
            .slice(0, 3)
            .map((task) => (
              <li
                key={task.id}
                className="rounded-lg border px-3 py-2"
                style={{
                  borderColor: task.overdue ? 'var(--risk-high)' : 'var(--border)',
                  backgroundColor: task.overdue ? 'var(--risk-high-soft)' : 'transparent',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="text-base font-semibold"
                    style={{ color: LEVEL_COLOR[task.level] }}
                  >
                    {LEVEL_TEXT[task.level]}复核
                  </span>
                  {task.overdue && <Badge tone="high">已逾期</Badge>}
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-text-secondary">
                  <Clock className="h-4 w-4" aria-hidden />
                  {formatDateTime(task.due_at)}
                </p>
                {task.channels.length > 0 && (
                  <p className="text-sm text-text-secondary">
                    通知渠道：{task.channels.map((channel) => CHANNELS_TEXT[channel]).join('、')}
                  </p>
                )}
                {task.note && <p className="mt-1 text-sm text-text-secondary">{task.note}</p>}
              </li>
            ))}
        </ul>
      )}
    </Card>
  );
}
