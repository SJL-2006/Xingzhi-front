import { Link } from 'react-router-dom';
import { CalendarClock, ChevronRight, ShieldQuestion } from 'lucide-react';
import { useEffect } from 'react';
import { Badge, LevelBadge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Disclaimer, UncalibratedBadge } from '@/components/ui/Disclaimer';
import { EmptyState } from '@/components/ui/EmptyState';
import type { CurrentState } from '@/types/api';
import { EVIDENCE_TEXT, LEVEL_COLOR, MODEL_STATUS_TEXT } from '@/lib/constants';
import { formatCooldown, formatDateTime, secondsUntil } from '@/lib/format';
import { formatCi, toPercent } from '@/lib/units';
import { useCountdown } from '@/hooks/useCountdown';

interface RiskLevelCardProps {
  state: CurrentState;
  disclaimer: string;
  actions?: React.ReactNode;
}

/** 首页/风险中心核心卡（守则 8.3）：大号等级 + 色彩/文字双编码 + p30 未校准徽标 + 复核倒计时。 */
export function RiskLevelCard({ state, disclaimer, actions }: RiskLevelCardProps) {
  const countdown = useCountdown();

  useEffect(() => {
    countdown.start(secondsUntil(state.next_recheck_at));
    // countdown.start 是稳定引用，这里只需跟随时间字段变化
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.next_recheck_at]);

  if (state.level === 'unassessed') {
    return (
      <Card title="30 分钟风险等级" actions={actions}>
        <EmptyState
          icon={ShieldQuestion}
          title="尚未评估"
          description="还没有形成风险等级结论。完善临床画像并上传一次高质量心电后即可获得评估。未评估不等于低风险。"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                to="/glucose"
                className="tap-target inline-flex items-center rounded-lg border border-border bg-surface px-4 py-2 text-base"
              >
                去录入血糖
              </Link>
              <Link
                to="/ecg"
                className="tap-target inline-flex items-center rounded-lg bg-focus px-4 py-2 text-base text-white"
              >
                去上传心电
              </Link>
            </div>
          }
        />
        <Disclaimer text={disclaimer} />
      </Card>
    );
  }

  return (
    <Card title="30 分钟风险等级" actions={actions}>
      <div className="flex flex-wrap items-center gap-3">
        <span
          className="text-[40px] font-bold leading-none"
          style={{ color: LEVEL_COLOR[state.level] }}
        >
          {state.level_text}
        </span>
        <LevelBadge level={state.level} text={state.level_text} />
      </div>

      {state.p30 !== null && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[28px] font-bold text-text-primary">{toPercent(state.p30)}</span>
          <span className="text-sm text-text-secondary">
            未来 30 分钟风险概率 · 区间 {formatCi(state.ci)}
          </span>
          <UncalibratedBadge />
        </div>
      )}

      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {state.evidence_level && (
          <div>
            <dt className="text-sm text-text-secondary">证据强度</dt>
            <dd className="text-base font-medium text-text-primary">
              {EVIDENCE_TEXT[state.evidence_level]}
            </dd>
          </div>
        )}
        {state.model_status && (
          <div>
            <dt className="text-sm text-text-secondary">模型状态</dt>
            <dd className="text-base text-text-primary">{MODEL_STATUS_TEXT[state.model_status]}</dd>
          </div>
        )}
        <div>
          <dt className="text-sm text-text-secondary">下次复核</dt>
          <dd className="flex flex-wrap items-center gap-2 text-base font-medium text-text-primary">
            <CalendarClock className="h-4 w-4" aria-hidden />
            {state.next_recheck_at ? formatDateTime(state.next_recheck_at) : '暂无安排'}
            {state.next_recheck_at &&
              (countdown.isCounting ? (
                <Badge tone="info">剩余 {formatCooldown(countdown.remaining)}</Badge>
              ) : (
                <Badge tone="warning">已到复核时间</Badge>
              ))}
          </dd>
        </div>
      </dl>

      {state.reason && <p className="mt-4 text-sm text-text-secondary">判定理由：{state.reason}</p>}

      <Disclaimer text={disclaimer} />

      <Link
        to="/risk"
        className="tap-target mt-3 inline-flex items-center gap-1 text-base text-focus"
      >
        查看风险详情
        <ChevronRight className="h-4 w-4" aria-hidden />
      </Link>
    </Card>
  );
}
