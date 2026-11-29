import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonLines } from '@/components/ui/Skeleton';
import type { AlertsList } from '@/types/api';
import { ALERT_CATEGORY_TEXT, ALERT_LEVEL_TEXT } from '@/lib/constants';
import { fromNow } from '@/lib/format';

interface AlertsCardProps {
  data: AlertsList | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  isRetrying: boolean;
}

export function AlertsCard({ data, isLoading, error, onRetry, isRetrying }: AlertsCardProps) {
  return (
    <Card
      title="告警"
      className="h-full"
      actions={
        <Link to="/alerts" className="tap-target inline-flex items-center text-sm text-focus">
          查看全部
        </Link>
      }
    >
      {isLoading ? (
        <SkeletonLines lines={4} />
      ) : error ? (
        <ErrorState
          message={error instanceof Error ? error.message : '告警加载失败'}
          onRetry={onRetry}
          isRetrying={isRetrying}
        />
      ) : !data || data.alerts.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="暂无告警"
          description="当前没有新的风险告警。等级变化或复核逾期时，系统会在这里提醒您。"
        />
      ) : (
        <>
          <div className="mb-2 flex items-center gap-2">
            <span className="text-sm text-text-secondary">未读</span>
            <Badge tone={data.unread > 0 ? 'high' : 'neutral'}>{data.unread} 条</Badge>
          </div>
          <ul className="space-y-2">
            {data.alerts.slice(0, 3).map((alert) => (
              <li key={alert.id} className="rounded-lg border border-border px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  {!alert.is_read && (
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--risk-high)' }}
                      aria-label="未读"
                    />
                  )}
                  <span className={alert.is_read ? 'text-base' : 'text-base font-semibold'}>
                    {alert.title}
                  </span>
                  <Badge tone={alert.level === 'HIGH' ? 'high' : alert.level === 'MEDIUM' ? 'medium' : 'low'}>
                    {ALERT_LEVEL_TEXT[alert.level]}
                  </Badge>
                  <span className="text-xs text-text-secondary">
                    {ALERT_CATEGORY_TEXT[alert.category]}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-text-secondary">{alert.message}</p>
                <p className="mt-1 text-xs text-text-secondary">{fromNow(alert.created_at)}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
