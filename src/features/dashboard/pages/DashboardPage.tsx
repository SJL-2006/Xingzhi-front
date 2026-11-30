import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import {
  AlertTriangle,
  Bell,
  Check,
  ClipboardCheck,
  Clock,
  Download,
  Droplet,
  HeartPulse,
  ShieldAlert,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { alertsApi } from '@/api/alerts';
import { ApiError, errorMessage } from '@/api/client';
import { ecgApi } from '@/api/ecg';
import { EP } from '@/api/endpoints';
import { glucoseApi } from '@/api/glucose';
import { riskApi } from '@/api/risk';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { isPredictSuccess } from '@/features/glucose';
import { cn } from '@/lib/cn';
import {
  ECG_STATUS_TEXT,
  GLUCOSE_TARGET_HIGH,
  GLUCOSE_TARGET_LOW,
  LEVEL_COLOR,
  LEVEL_TEXT,
} from '@/lib/constants';
import { formatDateTime, formatTime, fromNow } from '@/lib/format';
import { qk } from '@/lib/query';
import { clearLastEcgRecordId, getLastEcgRecordId } from '@/lib/storage';
import { clamp, formatNumber } from '@/lib/units';
import type { AlertItem, Level } from '@/types/api';
import { PatientGlucoseTrend, type PatientGlucosePoint } from '../components/PatientGlucoseTrend';
import { DASHBOARD_COPY } from '../copy';

type Tone = 'mint' | 'amber' | 'rose' | 'sky' | 'neutral';

const TONE_STYLE: Record<Tone, { backgroundColor: string; color: string }> = {
  mint: { backgroundColor: 'var(--accent-100)', color: 'var(--accent-700)' },
  amber: { backgroundColor: 'var(--risk-medium-soft)', color: 'var(--risk-medium)' },
  rose: { backgroundColor: 'var(--risk-high-soft)', color: 'var(--risk-high)' },
  sky: { backgroundColor: 'var(--focus-soft)', color: 'var(--focus)' },
  neutral: { backgroundColor: 'var(--surface-muted)', color: 'var(--text-secondary)' },
};

const RISK_MARKER: Record<Level, number> = {
  low: 16,
  medium: 50,
  high: 84,
  unassessed: 50,
};

function KpiCard({
  tone,
  children,
  className,
}: {
  tone?: 'patient-kpi-mint' | 'patient-kpi-sky' | 'patient-kpi-amber' | 'patient-kpi-rose';
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'patient-card patient-card-lift relative min-h-[124px] overflow-hidden p-4 sm:min-h-[136px]',
        tone,
        className,
      )}
    >
      {children}
    </div>
  );
}

function KpiHead({
  icon: Icon,
  label,
  tone = 'mint',
}: {
  icon: LucideIcon;
  label: string;
  tone?: Tone;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm text-text-secondary">{label}</span>
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
        style={TONE_STYLE[tone]}
      >
        <Icon className="h-4 w-4" aria-hidden />
      </span>
    </div>
  );
}

function StatusChip({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn('rounded-full px-2 py-0.5 text-xs font-medium', className)}
      style={TONE_STYLE[tone]}
    >
      {children}
    </span>
  );
}

function RiskScale({ level }: { level: Level }) {
  return (
    <div className="relative mt-3 flex gap-1">
      <span
        className="h-1.5 flex-1 rounded-full"
        style={{ backgroundColor: 'var(--risk-low-soft)' }}
      />
      <span
        className="h-1.5 flex-1 rounded-full"
        style={{ backgroundColor: 'var(--risk-medium-soft)' }}
      />
      <span
        className="h-1.5 flex-1 rounded-full"
        style={{ backgroundColor: 'var(--risk-high-soft)' }}
      />
      <span
        className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-surface"
        style={{
          left: `${RISK_MARKER[level]}%`,
          borderColor: LEVEL_COLOR[level],
        }}
      />
    </div>
  );
}

function TargetScale({ value }: { value: number | null }) {
  const percent =
    value === null
      ? 50
      : clamp(((value - GLUCOSE_TARGET_LOW) / (GLUCOSE_TARGET_HIGH - GLUCOSE_TARGET_LOW)) * 100, 2, 98);
  const color =
    value === null
      ? 'var(--risk-none)'
      : value > GLUCOSE_TARGET_HIGH
        ? 'var(--risk-medium)'
        : value < GLUCOSE_TARGET_LOW
          ? 'var(--risk-high)'
          : 'var(--risk-low)';

  return (
    <div
      className="relative mt-3 h-1.5 overflow-hidden rounded-full"
      style={{ backgroundColor: 'var(--accent-100)' }}
    >
      <div className="h-full w-full rounded-full bg-gradient-to-r from-accent-500 to-accent-200" />
      <span
        className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-surface"
        style={{ left: `${percent}%`, borderColor: color }}
      />
    </div>
  );
}

function MiniProgress({ completed, total }: { completed: number; total: number }) {
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return (
    <div className="absolute bottom-4 right-4 w-20 text-right">
      <div
        className="h-1.5 overflow-hidden rounded-full"
        style={{ backgroundColor: 'var(--accent-100)' }}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-accent-600 to-accent-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-text-secondary">
        已完成 {completed} / {total}
      </p>
    </div>
  );
}

function PlanTag({ tone, children }: { tone: 'done' | 'wait' | 'remind'; children: ReactNode }) {
  const styles = {
    done: TONE_STYLE.mint,
    wait: TONE_STYLE.amber,
    remind: TONE_STYLE.sky,
  } as const;
  return (
    <span className="rounded-md px-1.5 py-0.5 text-xs font-medium" style={styles[tone]}>
      {children}
    </span>
  );
}

function PlanRow({
  barColor,
  title,
  tag,
  tagTone,
  detail,
  meta,
  action,
}: {
  barColor: string;
  title: string;
  tag: string;
  tagTone: 'done' | 'wait' | 'remind';
  detail: string;
  meta: string;
  action: ReactNode;
}) {
  return (
    <div className="patient-task group flex items-center gap-3 rounded-2xl border border-transparent p-3 transition hover:border-accent-200 hover:bg-accent-50/70">
      <span className="h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: barColor }} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-semibold text-text-primary">{title}</span>
          <PlanTag tone={tagTone}>{tag}</PlanTag>
        </div>
        <p className="mt-0.5 truncate text-xs text-text-secondary">{detail}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-text-secondary">
          <Clock className="h-3 w-3" aria-hidden />
          {meta}
        </p>
      </div>
      {action}
    </div>
  );
}

function PatientAlertRow({ alert }: { alert: AlertItem }) {
  const isHigh = alert.level === 'HIGH';
  const Icon = alert.category === 'glucose' ? Droplet : HeartPulse;
  const href = alert.category === 'glucose' ? '/glucose' : '/ecg';
  const action =
    alert.category === 'glucose' ? DASHBOARD_COPY.alertGlucoseAction : DASHBOARD_COPY.alertEcgAction;

  return (
    <Link
      to={href}
      className={cn(
        'group flex items-center gap-3 rounded-2xl border border-transparent p-3 transition',
        isHigh
          ? 'bg-[var(--risk-high-soft)] hover:border-risk-high'
          : 'hover:border-accent-200 hover:bg-accent-50',
      )}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={isHigh ? TONE_STYLE.rose : TONE_STYLE.amber}
      >
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-text-primary">
          {alert.title}
        </span>
        <span className="mt-0.5 block truncate text-xs text-text-secondary">{alert.message}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end whitespace-nowrap text-xs text-text-secondary">
        <span title={formatDateTime(alert.created_at)}>{fromNow(alert.created_at)}</span>
        <span className="mt-1 font-medium text-accent-700">{action} →</span>
      </span>
    </Link>
  );
}

function EmptyAlerts() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-4 py-10 text-center">
      <Bell className="h-8 w-8 text-text-secondary" aria-hidden />
      <p className="text-sm font-semibold text-text-primary">
        {DASHBOARD_COPY.alertsEmptyTitle}
      </p>
      <p className="max-w-md text-xs text-text-secondary">
        {DASHBOARD_COPY.alertsEmptyDescription}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [trendDays, setTrendDays] = useState(7);
  const [alertFilter, setAlertFilter] = useState<'all' | 'urgent' | 'read'>('all');
  const [alarmOpen, setAlarmOpen] = useState(false);
  const alarmShown = useRef(false);
  const [walkDone, setWalkDone] = useState(false);

  const riskQuery = useQuery({
    queryKey: qk.riskCurrent,
    queryFn: () => riskApi.current(),
    staleTime: 30_000,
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

  const alertsQuery = useQuery({
    queryKey: qk.alerts,
    queryFn: () => alertsApi.list(),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const lastEcgId = useMemo(() => getLastEcgRecordId(), []);
  const ecgQuery = useQuery({
    queryKey: qk.ecg(lastEcgId ?? 'none'),
    queryFn: () => {
      if (lastEcgId === null) throw new Error('尚无心电记录');
      return ecgApi.detail(lastEcgId);
    },
    enabled: lastEcgId !== null,
    retry: false,
    staleTime: 5 * 60_000,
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

  useEffect(() => {
    // 本地只保存了最近一次 record_id，记录被清理或 mock 重置后按「暂无记录」处理。
    if (ecgQuery.error instanceof ApiError && ecgQuery.error.kind === 'notfound') {
      clearLastEcgRecordId();
    }
  }, [ecgQuery.error]);

  useEffect(() => {
    if (location.hash !== '#plan') return;
    const element = document.getElementById('plan');
    element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [location.hash]);

  const glucosePoints = useMemo<PatientGlucosePoint[]>(() => {
    const history = glucoseQuery.data;
    if (!history) return [];
    return history.glucose
      .map((value, index) => ({ value, time: history.time[index] ?? '' }))
      .filter((point) => point.time.length > 0)
      .sort((a, b) => dayjs(a.time).valueOf() - dayjs(b.time).valueOf());
  }, [glucoseQuery.data]);

  const todayPoints = useMemo(
    () => glucosePoints.filter((point) => dayjs(point.time).isSame(dayjs(), 'day')),
    [glucosePoints],
  );
  const latestToday = todayPoints[todayPoints.length - 1];
  const morningGlucose = todayPoints.find((point) => dayjs(point.time).hour() < 10);
  const bedtimeGlucose = [...todayPoints]
    .reverse()
    .find((point) => dayjs(point.time).hour() >= 20);

  const planCompleted =
    Number(Boolean(morningGlucose)) + Number(walkDone) + Number(Boolean(bedtimeGlucose));
  const pendingPlan = 3 - planCompleted;

  const alerts = alertsQuery.data?.alerts ?? [];
  const unread = alertsQuery.data?.unread ?? 0;
  const urgentAlerts = alerts.filter((alert) => alert.level === 'HIGH');
  const watchAlerts = alerts.filter((alert) => alert.level !== 'HIGH');
  const filteredAlerts = alerts.filter((alert) => {
    if (alertFilter === 'urgent') return alert.level === 'HIGH';
    if (alertFilter === 'read') return alert.is_read;
    return true;
  });
  const filteredUrgent = filteredAlerts.filter((alert) => alert.level === 'HIGH');
  const filteredWatch = filteredAlerts.filter((alert) => alert.level !== 'HIGH');
  const attentionCount = alerts.filter((alert) => !alert.is_read).length;
  const readCount = alerts.filter((alert) => alert.is_read).length;

  const trendCount = useMemo(() => {
    const cutoff = dayjs().subtract(trendDays, 'day').startOf('day');
    return glucosePoints.filter((point) => !dayjs(point.time).isBefore(cutoff)).length;
  }, [glucosePoints, trendDays]);

  const state = riskQuery.data?.state;
  const riskLevel = state?.level ?? 'unassessed';
  const riskText = riskQuery.error ? '—' : (state?.level_text ?? LEVEL_TEXT[riskLevel]);
  const riskUpdatedAt = state?.assessed_at ?? state?.set_at ?? null;

  const ecgRecord = ecgQuery.data?.record;
  const ecgValue = ecgQuery.isLoading
    ? null
    : !ecgRecord
      ? DASHBOARD_COPY.ecgNoRecord
      : ecgRecord.status !== 'analyzed'
        ? DASHBOARD_COPY.ecgPending
        : ecgRecord.conclusion === 'normal'
          ? DASHBOARD_COPY.ecgNormal
          : ecgRecord.conclusion === 'suspected_af'
            ? DASHBOARD_COPY.ecgAttention
            : DASHBOARD_COPY.ecgPending;

  const latestGlucoseValue = latestToday?.value ?? null;
  const glucoseStatus =
    latestGlucoseValue === null
      ? { label: DASHBOARD_COPY.glucoseEmpty, tone: 'neutral' as Tone }
      : latestGlucoseValue > GLUCOSE_TARGET_HIGH
        ? { label: '高于目标范围', tone: 'amber' as Tone }
        : latestGlucoseValue < GLUCOSE_TARGET_LOW
          ? { label: '低于目标范围', tone: 'rose' as Tone }
          : { label: '目标范围内', tone: 'mint' as Tone };

  const hasError = Boolean(riskQuery.error || glucoseQuery.error || alertsQuery.error);
  const retryAll = () => {
    void riskQuery.refetch();
    void glucoseQuery.refetch();
    void alertsQuery.refetch();
  };

  const lastUpdated = Math.max(
    glucoseQuery.dataUpdatedAt,
    riskQuery.dataUpdatedAt,
    alertsQuery.dataUpdatedAt,
  );
  const isSyncing = glucoseQuery.isFetching || riskQuery.isFetching || alertsQuery.isFetching;
  const syncLabel = isSyncing
    ? '同步中…'
    : lastUpdated > 0
      ? `已同步 · ${formatTime(new Date(lastUpdated).toISOString())}`
      : '等待同步';

  const now = dayjs();
  const dateLabel = now.format('YYYY年M月D日 · dddd');
  const greeting =
    now.hour() < 11 ? '早上好，欢迎回来' : now.hour() < 18 ? '下午好，欢迎回来' : '晚上好，欢迎回来';

  const exportReport = () => {
    window.open(EP.exportCsv, '_blank', 'noopener,noreferrer');
  };

  const ringCircumference = 2 * Math.PI * 18;
  const ringDash = (planCompleted / 3) * ringCircumference;

  return (
    <div className="space-y-4">
      <section className="flex flex-col gap-3 px-1 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-text-secondary">
            {dateLabel}
          </p>
          <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-tight text-text-primary sm:text-3xl">
            {greeting}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            <span className="block sm:inline">
              {pendingPlan > 0 ? (
                <>
                  今天有 <strong className="text-text-primary">{pendingPlan}</strong>{' '}
                  {DASHBOARD_COPY.summaryPlan}
                </>
              ) : (
                DASHBOARD_COPY.allDone
              )}
              {attentionCount > 0 ? '，' : '。'}
            </span>
            {attentionCount > 0 && (
              <span className="block sm:inline">
                <strong className="text-risk-high">{attentionCount}</strong>{' '}
                {DASHBOARD_COPY.summaryAlerts}。
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center justify-between gap-3 sm:flex-none sm:justify-start">
          <span className="flex items-center gap-2 text-xs text-text-secondary">
            <span
              className="h-2 w-2 rounded-full bg-accent-500"
              style={{ boxShadow: '0 0 0 4px var(--accent-100)' }}
            />
            {syncLabel}
          </span>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Download className="h-4 w-4" aria-hidden />}
            onClick={exportReport}
          >
            {DASHBOARD_COPY.exportReport}
          </Button>
        </div>
      </section>

      {hasError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-[var(--risk-high-soft)] px-4 py-3 text-sm">
          <span className="flex items-center gap-2 text-text-primary">
            <AlertTriangle className="h-4 w-4 text-risk-high" aria-hidden />
            {DASHBOARD_COPY.loadError}
            <span className="text-text-secondary">
              {errorMessage(riskQuery.error ?? glucoseQuery.error ?? alertsQuery.error)}
            </span>
          </span>
          <button
            type="button"
            onClick={retryAll}
            className="font-medium text-accent-700 underline"
          >
            {DASHBOARD_COPY.reload}
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Link to="/glucose" className="block">
          <KpiCard tone="patient-kpi-mint">
            <KpiHead icon={Droplet} label={DASHBOARD_COPY.glucoseLabel} tone="sky" />
            {glucoseQuery.isLoading ? (
              <Skeleton className="mt-3 h-8 w-24" />
            ) : (
              <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-2xl font-bold leading-none text-text-primary">
                  {glucoseQuery.error || latestGlucoseValue === null
                    ? '—'
                    : formatNumber(latestGlucoseValue, 1)}
                </span>
                <span className="text-sm text-text-secondary">{DASHBOARD_COPY.glucoseUnit}</span>
                <StatusChip tone={glucoseStatus.tone} className="ml-auto">
                  {glucoseStatus.label}
                </StatusChip>
              </div>
            )}
            <p className="mt-1 text-xs text-text-secondary">
              {latestToday
                ? `参考目标 ${GLUCOSE_TARGET_LOW}–${GLUCOSE_TARGET_HIGH} · ${formatTime(latestToday.time)} 记录`
                : `参考目标 ${GLUCOSE_TARGET_LOW}–${GLUCOSE_TARGET_HIGH} · 今天还没有记录`}
            </p>
            <TargetScale value={latestGlucoseValue} />
          </KpiCard>
        </Link>

        <Link to="/ecg" className="block">
          <KpiCard tone="patient-kpi-sky">
            <KpiHead icon={HeartPulse} label={DASHBOARD_COPY.ecgLabel} tone="mint" />
            {ecgQuery.isLoading ? (
              <Skeleton className="mt-3 h-8 w-28" />
            ) : (
              <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-2xl font-bold leading-none text-text-primary">
                  {ecgValue}
                </span>
                {ecgRecord?.heart_rate !== null && ecgRecord?.heart_rate !== undefined && (
                  <StatusChip tone="neutral" className="ml-auto">
                    心率 {ecgRecord.heart_rate}
                  </StatusChip>
                )}
              </div>
            )}
            <p className="mt-1 pr-24 text-xs text-text-secondary">
              {ecgRecord
                ? `${formatDateTime(ecgRecord.sampled_at)} · ${ECG_STATUS_TEXT[ecgRecord.status]}`
                : ecgQuery.error instanceof ApiError && ecgQuery.error.kind === 'notfound'
                  ? '暂无最近记录，去记录一次心电'
                  : ecgQuery.error
                    ? '记录加载失败，点击查看'
                    : '上传一次心电，查看节律筛查提示'}
            </p>
            <svg
              className="absolute bottom-4 right-4 h-8 w-24"
              viewBox="0 0 96 32"
              fill="none"
              aria-hidden
            >
              <path
                d="M2 18h12l4-11 5 21 5-15 4 5h11l4-7 5 12 4-5h10l4-4 5 8h14"
                stroke="var(--focus)"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </KpiCard>
        </Link>

        <Link to="/risk" className="block">
          <KpiCard tone="patient-kpi-amber">
            <KpiHead icon={ShieldAlert} label={DASHBOARD_COPY.riskLabel} tone="amber" />
            {riskQuery.isLoading ? (
              <Skeleton className="mt-3 h-8 w-24" />
            ) : (
              <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-2xl font-bold leading-none text-text-primary">
                  {riskText}
                </span>
                {riskUpdatedAt && (
                  <StatusChip tone="neutral" className="ml-auto">
                    更新于 {formatTime(riskUpdatedAt)}
                  </StatusChip>
                )}
              </div>
            )}
            <p className="mt-1 text-xs text-text-secondary">
              {riskQuery.error ? '风险数据加载失败' : '糖尿病 + 房颤 · 仅用于筛查'}
            </p>
            <RiskScale level={riskLevel} />
          </KpiCard>
        </Link>

        <Link to="/#plan" className="block">
          <KpiCard tone="patient-kpi-rose">
            <KpiHead icon={ClipboardCheck} label={DASHBOARD_COPY.planLabel} tone="rose" />
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-2xl font-bold leading-none text-text-primary">3</span>
              <span className="text-sm text-text-secondary">{DASHBOARD_COPY.planUnit}</span>
              <StatusChip tone="amber" className="ml-auto">
                {planCompleted} 项已完成
              </StatusChip>
            </div>
            <p className="mt-1 pr-24 text-xs text-text-secondary">
              测血糖 · 散步 · 睡前记录
            </p>
            <MiniProgress completed={planCompleted} total={3} />
          </KpiCard>
        </Link>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.62fr_1fr]">
        <div className="patient-card p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-text-primary">
                近 {trendDays} 天{DASHBOARD_COPY.trendTitle}
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                {DASHBOARD_COPY.trendSubtitle} · 共 {trendCount} 条记录
              </p>
            </div>
            <div className="patient-seg">
              {[7, 14, 30].map((days) => (
                <button
                  key={days}
                  type="button"
                  data-active={trendDays === days}
                  onClick={() => setTrendDays(days)}
                >
                  {days} 天
                </button>
              ))}
            </div>
          </div>

          {glucoseQuery.isLoading ? (
            <Skeleton className="mt-4 h-[190px] w-full" />
          ) : glucoseQuery.error ? (
            <div className="mt-4 flex h-[190px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-sm text-text-secondary">
              <AlertTriangle className="h-6 w-6 text-risk-high" aria-hidden />
              <p>血糖趋势加载失败</p>
              <button
                type="button"
                onClick={() => glucoseQuery.refetch()}
                className="font-medium text-accent-700 underline"
              >
                {DASHBOARD_COPY.reload}
              </button>
            </div>
          ) : (
            <PatientGlucoseTrend points={glucosePoints} days={trendDays} />
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-focus" />
              血糖值
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 border-t border-dashed border-risk-medium" />
              目标上限 {GLUCOSE_TARGET_HIGH}
            </span>
            <span
              className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 font-medium"
              style={TONE_STYLE.amber}
            >
              <AlertTriangle className="h-3 w-3" aria-hidden />
              健康辅助筛查 · 不替代医生诊断
            </span>
          </div>
        </div>

        {/* 健康计划：右侧对齐 */}
        <div id="plan" className="patient-card scroll-mt-24 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-text-primary">
                {DASHBOARD_COPY.planTitle}
              </h2>
              <p className="mt-1 text-sm text-text-secondary">{DASHBOARD_COPY.planSubtitle}</p>
            </div>
            <div className="relative h-12 w-12 shrink-0">
              <svg viewBox="0 0 46 46" className="h-12 w-12 -rotate-90" fill="none" aria-hidden>
                <circle
                  cx="23"
                  cy="23"
                  r="18"
                  stroke="var(--accent-100)"
                  strokeWidth="3.5"
                />
                <circle
                  cx="23"
                  cy="23"
                  r="18"
                  stroke="var(--accent-600)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={`${ringDash} ${ringCircumference}`}
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-text-primary">
                {planCompleted}/3
              </span>
            </div>
          </div>

          <div className="mt-3 space-y-1">
            <PlanRow
              barColor={morningGlucose ? 'var(--risk-low)' : 'var(--risk-medium)'}
              title={DASHBOARD_COPY.planGlucose}
              tag={morningGlucose ? DASHBOARD_COPY.planDone : DASHBOARD_COPY.planPending}
              tagTone={morningGlucose ? 'done' : 'wait'}
              detail={
                morningGlucose
                  ? `${formatTime(morningGlucose.time)} · 已记录 ${formatNumber(morningGlucose.value, 1)} mmol/L`
                  : '建议 07:30 前完成空腹测量'
              }
              meta={morningGlucose ? `完成于 ${formatTime(morningGlucose.time)}` : '空腹测量'}
              action={
                morningGlucose ? (
                  <Check className="h-5 w-5 text-risk-low" aria-label={DASHBOARD_COPY.planDone} />
                ) : (
                  <Link
                    to="/glucose"
                    className="patient-task-action tap-target inline-flex items-center justify-center rounded-lg bg-accent-600 px-3 text-xs font-medium text-white"
                  >
                    {DASHBOARD_COPY.goRecord}
                  </Link>
                )
              }
            />

            <PlanRow
              barColor={walkDone ? 'var(--risk-low)' : 'var(--risk-medium)'}
              title={DASHBOARD_COPY.planWalk}
              tag={walkDone ? DASHBOARD_COPY.planDone : DASHBOARD_COPY.planPending}
              tagTone={walkDone ? 'done' : 'wait'}
              detail="12:30 · 餐后 30 分钟开始"
              meta="预计 20 分钟"
              action={
                <button
                  type="button"
                  onClick={() => setWalkDone((value) => !value)}
                  className={cn(
                    'patient-task-action tap-target inline-flex items-center justify-center rounded-lg px-3 text-xs font-medium transition',
                    walkDone
                      ? 'border border-accent-200 bg-surface text-accent-700'
                      : 'bg-accent-600 text-white',
                  )}
                >
                  {walkDone ? DASHBOARD_COPY.cancel : DASHBOARD_COPY.finish}
                </button>
              }
            />

            <PlanRow
              barColor={bedtimeGlucose ? 'var(--risk-low)' : 'var(--focus)'}
              title={DASHBOARD_COPY.planBedtime}
              tag={bedtimeGlucose ? DASHBOARD_COPY.planDone : DASHBOARD_COPY.planRemind}
              tagTone={bedtimeGlucose ? 'done' : 'remind'}
              detail={
                bedtimeGlucose
                  ? `${formatTime(bedtimeGlucose.time)} · 已记录 ${formatNumber(bedtimeGlucose.value, 1)} mmol/L`
                  : '21:00 · 睡前 30 分钟'
              }
              meta={bedtimeGlucose ? '已完成' : '已设置提醒'}
              action={
                bedtimeGlucose ? (
                  <Check className="h-5 w-5 text-risk-low" aria-label={DASHBOARD_COPY.planDone} />
                ) : (
                  <Link
                    to="/glucose"
                    className="patient-task-action tap-target inline-flex items-center justify-center rounded-lg bg-accent-600 px-3 text-xs font-medium text-white"
                  >
                    {DASHBOARD_COPY.goRecord}
                  </Link>
                )
              }
            />
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm">
            <Link to="/glucose" className="font-medium text-accent-700 hover:underline">
              {DASHBOARD_COPY.planFooter}
            </Link>
            <span className="text-text-secondary">
              {DASHBOARD_COPY.planDoneCount} {planCompleted} 项
            </span>
          </div>
        </div>
      </section>

      <section className="patient-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-text-primary">
              {DASHBOARD_COPY.alertsTitle}
            </h2>
            {unread > 0 && (
              <span
                className="rounded-full px-2 py-0.5 text-xs font-semibold"
                style={TONE_STYLE.rose}
              >
                {unread} 条未读
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1 text-sm">
            {(
              [
                { key: 'all', label: '全部' },
                { key: 'urgent', label: '需关注' },
                { key: 'read', label: '已读' },
              ] as const
            ).map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => setAlertFilter(filter.key)}
                className={cn(
                  'rounded-full px-3 py-1 transition',
                  alertFilter === filter.key
                    ? 'bg-accent-100 font-medium text-accent-700'
                    : 'text-text-secondary hover:bg-accent-50',
                )}
              >
                {filter.label}
              </button>
            ))}
            <Link to="/alerts" className="ml-2 font-medium text-accent-700 hover:underline">
              {DASHBOARD_COPY.seeAll} →
            </Link>
          </div>
        </div>

        {alertsQuery.isLoading ? (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : alertsQuery.error ? (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-muted px-4 py-4 text-sm text-text-secondary">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-risk-high" aria-hidden />
              {errorMessage(alertsQuery.error)}
            </span>
            <button
              type="button"
              onClick={() => alertsQuery.refetch()}
              className="font-medium text-accent-700 underline"
            >
              {DASHBOARD_COPY.reload}
            </button>
          </div>
        ) : alerts.length === 0 ? (
          <div className="mt-4">
            <EmptyAlerts />
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.08fr_.92fr]">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wide text-text-secondary">
                <span
                  className="h-2 w-2 rounded-full bg-risk-high"
                  style={{ boxShadow: '0 0 0 4px var(--risk-high-soft)' }}
                />
                {DASHBOARD_COPY.urgentGroup}
                <span className="ml-auto font-normal">
                  {urgentAlerts.length} {DASHBOARD_COPY.urgentCount}
                </span>
              </div>
              {filteredUrgent.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-xs text-text-secondary">
                  当前筛选下暂无需要关注的提醒
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredUrgent.slice(0, 2).map((alert) => (
                    <PatientAlertRow key={alert.id} alert={alert} />
                  ))}
                </div>
              )}
              {urgentAlerts.length > 0 && (
                <div className="mt-2 flex items-start gap-2 rounded-xl border border-dashed border-accent-200 bg-accent-50 px-3 py-2 text-xs text-text-secondary">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-700" aria-hidden />
                  <span>{DASHBOARD_COPY.alertInsight}</span>
                </div>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wide text-text-secondary">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: 'var(--risk-medium)', boxShadow: '0 0 0 4px var(--risk-medium-soft)' }}
                />
                {DASHBOARD_COPY.watchGroup}
                <span className="ml-auto font-normal">
                  {watchAlerts.length} {DASHBOARD_COPY.urgentCount}
                </span>
              </div>
              {filteredWatch.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-xs text-text-secondary">
                  当前筛选下暂无今日提醒
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredWatch.slice(0, 3).map((alert) => (
                    <PatientAlertRow key={alert.id} alert={alert} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-text-secondary">
          <span>
            {DASHBOARD_COPY.alertFooter}{' '}
            <strong className="text-text-primary">{alerts.length}</strong>{' '}
            {DASHBOARD_COPY.alertFooterUnit} · {DASHBOARD_COPY.alertFooterHandled}{' '}
            <strong className="text-text-primary">{readCount}</strong> 条
          </span>
          <Link to="/alerts" className="font-medium text-accent-700 hover:underline">
            {DASHBOARD_COPY.alertCenter} →
          </Link>
        </div>
      </section>

      <p className="px-1 text-xs leading-relaxed text-text-secondary">
        {DASHBOARD_COPY.disclaimer}
      </p>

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
        {isPredictSuccess(predictQuery.data) && (
          <div className="space-y-2">
            <p className="text-base text-text-primary">
              当前预测最低血糖 {formatNumber(predictQuery.data.predicted_min, 1)} mmol/L，低血糖概率较高，建议按建议处理并复测。
            </p>
            <p className="text-sm text-text-secondary">{predictQuery.data.suggestion}</p>
            {predictQuery.data.advice && (
              <p className="text-sm text-text-secondary">{predictQuery.data.advice}</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
