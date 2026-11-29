import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Bell,
  CircleHelp,
  ClipboardCheck,
  Droplet,
  HeartPulse,
  ShieldAlert,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { alertsApi } from '@/api/alerts';
import { errorMessage } from '@/api/client';
import { glucoseApi } from '@/api/glucose';
import { recheckApi } from '@/api/recheck';
import { riskApi } from '@/api/risk';
import { Badge, LevelBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Skeleton, SkeletonLines } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { isPredictSuccess } from '@/features/glucose';
import { P30TrendChart, buildRiskSamples } from '@/features/risk';
import { cn } from '@/lib/cn';
import { ALERT_LEVEL_TEXT, LEVEL_TEXT } from '@/lib/constants';
import { formatDateTime, fromNow } from '@/lib/format';
import { qk, queryClient } from '@/lib/query';
import { formatNumber, toPercent } from '@/lib/units';
import { DASHBOARD_COPY } from '../copy';

function SectionCard({
  title,
  hint,
  actions,
  className,
  children,
}: {
  title: string;
  hint?: string;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('card p-5', className)}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="h-4 w-[3px] rounded-full bg-accent-600" aria-hidden />
        <h2 className="text-base font-semibold text-text-primary">{title}</h2>
        {hint && (
          <span title={hint}>
            <CircleHelp className="h-4 w-4 text-text-secondary" aria-label={hint} />
          </span>
        )}
        {actions && <div className="ml-auto">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  isLoading,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  sub: string;
  isLoading: boolean;
}) {
  return (
    <div className="card px-5 py-4">
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-100 text-accent-700">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      {isLoading ? (
        <Skeleton className="mt-3 h-8 w-20" />
      ) : (
        <p className="mt-3 text-[28px] font-bold leading-none text-text-primary">{value}</p>
      )}
      <p className="mt-1.5 text-sm text-text-secondary">{label}</p>
      <p className="mt-0.5 text-xs text-text-secondary">{sub}</p>
    </div>
  );
}

function InlineEmpty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="flex h-40 flex-col items-center justify-center gap-2 text-sm text-text-secondary">
      <p>{text}</p>
      {action}
    </div>
  );
}

function InlineError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex h-40 flex-col items-center justify-center gap-2 text-sm text-text-secondary">
      <p>{message}</p>
      <button type="button" onClick={onRetry} className="text-accent-700 underline">
        重试
      </button>
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [alarmOpen, setAlarmOpen] = useState(false);
  const alarmShown = useRef(false);

  const riskQuery = useQuery({
    queryKey: qk.riskCurrent,
    queryFn: () => riskApi.current(),
    staleTime: 30_000,
    // 守则 6.4：60 秒一次，页面不可见时暂停
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const glucoseQuery = useQuery({
    queryKey: qk.glucoseHistory,
    queryFn: () => glucoseApi.history(),
    staleTime: 5 * 60_000,
  });

  const predictQuery = useQuery({
    queryKey: qk.glucosePredict,
    queryFn: () => glucoseApi.predict(),
    staleTime: 5 * 60_000,
  });

  const recheckQuery = useQuery({
    queryKey: qk.recheckTasks,
    queryFn: () => recheckApi.tasks(),
    staleTime: 60_000,
  });

  const alertsQuery = useQuery({
    queryKey: qk.alerts,
    queryFn: () => alertsApi.list(),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const trendQuery = useQuery({
    queryKey: qk.riskHistory(24),
    queryFn: () => riskApi.history(24),
    staleTime: 60_000,
  });

  const configQuery = useQuery({
    queryKey: qk.riskConfig,
    queryFn: () => riskApi.getConfig(),
    staleTime: 5 * 60_000,
  });

  const assess = useMutation({
    mutationFn: () =>
      riskApi.assess({
        samples: buildRiskSamples(glucoseQuery.data),
        unit: 'mmol/L',
        persist: true,
      }),
    onSuccess: (result) => {
      toast.show(
        DASHBOARD_COPY.assessSuccessPrefix +
          (result.state.level_text || LEVEL_TEXT[result.state.level]),
        'success',
      );
      queryClient.invalidateQueries({ queryKey: qk.riskCurrent });
      queryClient.invalidateQueries({ queryKey: qk.riskHistoryAll });
      queryClient.invalidateQueries({ queryKey: qk.recheckTasks });
      queryClient.invalidateQueries({ queryKey: qk.board });
      queryClient.invalidateQueries({ queryKey: qk.glucosePredict });
    },
    onError: (error) => toast.show(errorMessage(error), 'error'),
  });

  useEffect(() => {
    if (
      !alarmShown.current &&
      isPredictSuccess(predictQuery.data) &&
      predictQuery.data.should_alarm
    ) {
      alarmShown.current = true;
      setAlarmOpen(true);
    }
  }, [predictQuery.data]);

  const prediction = predictQuery.data;
  const state = riskQuery.data?.state;
  const glucoseValues = glucoseQuery.data?.glucose ?? [];
  const latestGlucose = glucoseValues[glucoseValues.length - 1];
  const tasks = useMemo(() => recheckQuery.data?.tasks ?? [], [recheckQuery.data]);
  const overdueCount = tasks.filter((task) => task.overdue).length;
  const alerts = alertsQuery.data?.alerts ?? [];
  const unread = alertsQuery.data?.unread ?? 0;

  const sortedTasks = useMemo(
    () =>
      [...tasks].sort((a, b) => {
        if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
        return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
      }),
    [tasks],
  );

  const hasError = [
    riskQuery,
    glucoseQuery,
    predictQuery,
    recheckQuery,
    alertsQuery,
    trendQuery,
    configQuery,
  ].some((query) => query.error);

  const retryAll = () => {
    void riskQuery.refetch();
    void glucoseQuery.refetch();
    void predictQuery.refetch();
    void recheckQuery.refetch();
    void alertsQuery.refetch();
    void trendQuery.refetch();
    void configQuery.refetch();
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">{DASHBOARD_COPY.pageHint}</p>
        <div className="flex items-center gap-3">
          {hasError && (
            <button
              type="button"
              onClick={retryAll}
              className="text-sm text-accent-700 underline"
            >
              {DASHBOARD_COPY.reload}
            </button>
          )}
          <Button
            size="sm"
            onClick={() => assess.mutate()}
            isLoading={assess.isPending}
            title={glucoseQuery.data ? undefined : '建议先录入血糖再评估'}
          >
            {DASHBOARD_COPY.assessNow}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={ShieldAlert}
          label={DASHBOARD_COPY.kpiRisk}
          value={riskQuery.error ? '—' : (state?.level_text ?? '未评估')}
          sub={
            riskQuery.error
              ? '加载失败'
              : state?.p30 !== null && state?.p30 !== undefined
                ? `p30 ${toPercent(state.p30)} · 模型未校准`
                : DASHBOARD_COPY.kpiRiskEmpty
          }
          isLoading={riskQuery.isLoading}
        />
        <KpiCard
          icon={Droplet}
          label={DASHBOARD_COPY.kpiGlucose}
          value={glucoseQuery.error ? '—' : String(glucoseValues.length)}
          sub={
            glucoseQuery.error
              ? '加载失败'
              : latestGlucose !== undefined
                ? `最近 ${formatNumber(latestGlucose, 1)} mmol/L`
                : DASHBOARD_COPY.kpiGlucoseEmpty
          }
          isLoading={glucoseQuery.isLoading}
        />
        <KpiCard
          icon={ClipboardCheck}
          label={DASHBOARD_COPY.kpiRecheck}
          value={recheckQuery.error ? '—' : String(tasks.length)}
          sub={
            recheckQuery.error
              ? '加载失败'
              : overdueCount > 0
                ? `逾期 ${overdueCount} 条`
                : DASHBOARD_COPY.kpiRecheckNone
          }
          isLoading={recheckQuery.isLoading}
        />
        <KpiCard
          icon={Bell}
          label={DASHBOARD_COPY.kpiAlerts}
          value={alertsQuery.error ? '—' : String(unread)}
          sub={
            alertsQuery.error
              ? '加载失败'
              : alerts.length > 0
                ? `共 ${alerts.length} 条告警`
                : DASHBOARD_COPY.kpiAlertsNone
          }
          isLoading={alertsQuery.isLoading}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <SectionCard title={DASHBOARD_COPY.trendTitle} hint={DASHBOARD_COPY.trendHint}>
          {trendQuery.isLoading || configQuery.isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : trendQuery.error || configQuery.error ? (
            <InlineError
              message={errorMessage(trendQuery.error ?? configQuery.error)}
              onRetry={() => {
                void trendQuery.refetch();
                void configQuery.refetch();
              }}
            />
          ) : trendQuery.data && configQuery.data ? (
            <P30TrendChart
              points={trendQuery.data.points}
              p30High={configQuery.data.config.p30_high}
              p30Medium={configQuery.data.config.p30_medium}
            />
          ) : null}
        </SectionCard>

        <SectionCard
          title={DASHBOARD_COPY.recheckTitle}
          actions={
            <Link to="/recheck" className="text-sm text-accent-700 hover:underline">
              {DASHBOARD_COPY.seeAll}
            </Link>
          }
          className="h-full"
        >
          {recheckQuery.isLoading ? (
            <SkeletonLines lines={4} />
          ) : recheckQuery.error ? (
            <InlineError
              message={errorMessage(recheckQuery.error)}
              onRetry={() => recheckQuery.refetch()}
            />
          ) : sortedTasks.length === 0 ? (
            <InlineEmpty
              text={DASHBOARD_COPY.recheckEmpty}
              action={
                <Link to="/ecg" className="text-accent-700 underline">
                  {DASHBOARD_COPY.goMeasure}
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-border">
              {sortedTasks.slice(0, 4).map((task) => (
                <li key={task.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <LevelBadge level={task.level} text={`${LEVEL_TEXT[task.level]}复核`} />
                      <span className="text-sm text-text-secondary">
                        {formatDateTime(task.due_at)}
                      </span>
                    </div>
                    {task.note && (
                      <p className="mt-1 truncate text-xs text-text-secondary">{task.note}</p>
                    )}
                  </div>
                  {task.overdue && <Badge tone="high">已逾期</Badge>}
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="mt-4">
        <SectionCard
          title={DASHBOARD_COPY.alertsTitle}
          actions={
            <Link to="/alerts" className="text-sm text-accent-700 hover:underline">
              {DASHBOARD_COPY.seeAll}
            </Link>
          }
        >
          {alertsQuery.isLoading ? (
            <SkeletonLines lines={4} />
          ) : alertsQuery.error ? (
            <InlineError
              message={errorMessage(alertsQuery.error)}
              onRetry={() => alertsQuery.refetch()}
            />
          ) : alerts.length === 0 ? (
            <InlineEmpty text={DASHBOARD_COPY.alertsEmpty} />
          ) : (
            <ul className="divide-y divide-border">
              {alerts.slice(0, 5).map((alert) => {
                const Icon = alert.category === 'glucose' ? Droplet : HeartPulse;
                return (
                  <li key={alert.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-accent-700">
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!alert.is_read && (
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: 'var(--risk-high)' }}
                            aria-label="未读"
                          />
                        )}
                        <span
                          className={
                            alert.is_read ? 'text-sm' : 'text-sm font-semibold text-text-primary'
                          }
                        >
                          {alert.title}
                        </span>
                        <Badge
                          tone={
                            alert.level === 'HIGH'
                              ? 'high'
                              : alert.level === 'MEDIUM'
                                ? 'medium'
                                : 'low'
                          }
                        >
                          {ALERT_LEVEL_TEXT[alert.level]}
                        </Badge>
                        <span className="ml-auto text-xs text-text-secondary">
                          {fromNow(alert.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-sm text-text-secondary">
                        {alert.message}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <Modal
        open={alarmOpen}
        title={DASHBOARD_COPY.alarmTitle}
        onClose={() => setAlarmOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAlarmOpen(false)}>
              我知道了
            </Button>
            <Button
              onClick={() => {
                setAlarmOpen(false);
                navigate('/glucose');
              }}
            >
              {DASHBOARD_COPY.alarmGoGlucose}
            </Button>
          </>
        }
      >
        {isPredictSuccess(prediction) && (
          <div className="space-y-2">
            <p className="text-base text-text-primary">
              当前预测最低血糖 {formatNumber(prediction.predicted_min, 1)} mmol/L，低血糖概率较高，建议按建议处理并复测。
            </p>
            <p className="text-sm text-text-secondary">{prediction.suggestion}</p>
            {prediction.advice && <p className="text-sm text-text-secondary">{prediction.advice}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
