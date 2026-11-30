import { useMutation, useQuery } from '@tanstack/react-query';
import { Bell, Droplet, HeartPulse } from 'lucide-react';
import { alertsApi } from '@/api/alerts';
import { errorMessage } from '@/api/client';
import { EP } from '@/api/endpoints';
import { riskApi } from '@/api/risk';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageHeader } from '@/components/ui/PageHeader';
import { SkeletonLines } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import type { AlertItem, AlertsList } from '@/types/api';
import { ALERT_CATEGORY_TEXT, ALERT_LEVEL_TEXT } from '@/lib/constants';
import { formatDateTime, fromNow } from '@/lib/format';
import { qk, queryClient } from '@/lib/query';
import { useAuthStore } from '@/store/auth';
import { RiskConfigPanel } from '@/features/risk';
import { AlertSettingsForm } from '../components/AlertSettingsForm';
import { ALERTS_COPY } from '../copy';

function AlertRow({
  alert,
  onMarkRead,
  isMarking,
}: {
  alert: AlertItem;
  onMarkRead: () => void;
  isMarking: boolean;
}) {
  const CategoryIcon = alert.category === 'glucose' ? Droplet : HeartPulse;
  return (
    <li
      className="rounded-lg border px-3 py-3.5 sm:px-4"
      style={{
        borderColor: alert.is_read ? 'var(--border)' : 'var(--risk-high)',
        backgroundColor: alert.is_read ? 'transparent' : 'var(--risk-high-soft)',
      }}
    >
      <div className="flex items-start gap-2">
        {!alert.is_read && (
          <span
            className="mt-2 inline-block h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: 'var(--risk-high)' }}
            aria-label={ALERTS_COPY.unreadPrefix}
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={alert.is_read ? 'text-base' : 'text-base font-semibold'}>
              {alert.title}
            </span>
            <Badge
              tone={alert.level === 'HIGH' ? 'high' : alert.level === 'MEDIUM' ? 'medium' : 'low'}
            >
              {ALERT_LEVEL_TEXT[alert.level]}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-text-secondary">{alert.message}</p>
          {alert.email_note && (
            <p className="mt-1 text-xs text-text-secondary">{alert.email_note}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-2">
            <Badge tone="neutral" className="text-xs">
              <CategoryIcon className="h-3.5 w-3.5" aria-hidden />
              {ALERT_CATEGORY_TEXT[alert.category]}
            </Badge>
            {alert.email_sent && (
              <Badge tone="info" className="text-xs">
                邮件已发送
              </Badge>
            )}
            <span
              className="text-xs text-text-secondary"
              title={formatDateTime(alert.created_at)}
            >
              {fromNow(alert.created_at)}
            </span>
            {!alert.is_read && (
              <Button
                className="ml-auto"
                variant="secondary"
                size="sm"
                onClick={onMarkRead}
                isLoading={isMarking}
              >
                {ALERTS_COPY.markRead}
              </Button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

export default function AlertsPage() {
  const toast = useToast();
  const user = useAuthStore((state) => state.user);
  const canEditConfig = Boolean(user?.is_staff || user?.is_superuser);

  const alertsQuery = useQuery({
    queryKey: qk.alerts,
    queryFn: () => alertsApi.list(),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const configQuery = useQuery({
    queryKey: qk.riskConfig,
    queryFn: () => riskApi.getConfig(),
    staleTime: 5 * 60_000,
    enabled: canEditConfig,
  });

  const markReadMutation = useMutation({
    mutationFn: (alertId: number) => alertsApi.markRead(alertId),
    onSuccess: (result, alertId) => {
      // 服务端确认后局部更新未读数与单条状态（守则 8.3）
      queryClient.setQueryData<AlertsList>(qk.alerts, (previous) =>
        previous
          ? {
              ...previous,
              unread: result.unread,
              alerts: previous.alerts.map((item) =>
                item.id === alertId ? { ...item, is_read: true } : item,
              ),
            }
          : previous,
      );
      toast.show(ALERTS_COPY.readSuccess, 'success');
    },
    onError: (error) => toast.show(errorMessage(error), 'error'),
  });

  const alerts = alertsQuery.data?.alerts ?? [];

  return (
    <div>
      <PageHeader
        title={ALERTS_COPY.title}
        description={ALERTS_COPY.description}
        actions={
          <Button
            variant="secondary"
            onClick={() => window.open(EP.exportCsv, '_blank', 'noopener,noreferrer')}
          >
            {ALERTS_COPY.exportButton}
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3 lg:items-stretch">
        <div className="lg:col-span-2">
          <Card
            title={ALERTS_COPY.listTitle}
            className="h-full"
            actions={
              alertsQuery.data ? (
                <Badge tone={alertsQuery.data.unread > 0 ? 'high' : 'neutral'}>
                  {ALERTS_COPY.unreadPrefix} {alertsQuery.data.unread}
                </Badge>
              ) : undefined
            }
          >
            {alertsQuery.isLoading ? (
              <SkeletonLines lines={6} />
            ) : alertsQuery.error ? (
              <ErrorState
                message={errorMessage(alertsQuery.error)}
                onRetry={() => alertsQuery.refetch()}
                isRetrying={alertsQuery.isFetching}
              />
            ) : alerts.length === 0 ? (
              <EmptyState
                icon={Bell}
                title={ALERTS_COPY.emptyTitle}
                description={ALERTS_COPY.emptyDescription}
              />
            ) : (
              <ul className="space-y-2">
                {alerts.map((alert) => (
                  <AlertRow
                    key={alert.id}
                    alert={alert}
                    isMarking={
                      markReadMutation.isPending && markReadMutation.variables === alert.id
                    }
                    onMarkRead={() => markReadMutation.mutate(alert.id)}
                  />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card title={ALERTS_COPY.settingsTitle}>
            <AlertSettingsForm />
          </Card>

          <Card title={ALERTS_COPY.exportTitle} description={ALERTS_COPY.exportDescription}>
            <p className="text-sm text-text-secondary">{ALERTS_COPY.exportNote}</p>
            <Button
              className="mt-3"
              variant="secondary"
              onClick={() => window.open(EP.exportCsv, '_blank', 'noopener,noreferrer')}
            >
              {ALERTS_COPY.exportButton}
            </Button>
          </Card>
        </div>

        {canEditConfig && configQuery.data && (
          <div className="lg:col-span-3">
            <RiskConfigPanel config={configQuery.data.config} canEdit />
          </div>
        )}
      </div>
    </div>
  );
}
