import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { errorMessage } from '@/api/client';
import { riskApi } from '@/api/risk';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, Input, SwitchRow } from '@/components/ui/Field';
import { ConfirmDialog } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import type { RiskConfig } from '@/types/api';
import { qk, queryClient } from '@/lib/query';
import { toPercent } from '@/lib/units';

const schema = z.object({
  p30_high: z.coerce.number({ invalid_type_error: '请输入数字' }).gt(0, '需大于 0').max(1, '需 ≤ 1'),
  p30_medium: z.coerce
    .number({ invalid_type_error: '请输入数字' })
    .gt(0, '需大于 0')
    .max(1, '需 ≤ 1'),
  low_interval_days: z.coerce.number().int().min(1).max(365),
  medium_per_day: z.coerce.number().int().min(1).max(12),
  medium_min_interval_hours: z.coerce.number().min(0.5).max(24),
  // 允许留空：后端配置里没有「具体时刻」这一项（只有每天次数与最小间隔），
  // 留空表示按最小间隔自行安排，不要把空值当成格式错误。
  medium_times: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d(,\s*([01]\d|2[0-3]):[0-5]\d)*$/, '格式为 HH:MM，多个用逗号分隔')
    .or(z.literal('')),
  downgrade_residency_hours: z.coerce.number().int().min(1).max(720),
  escalation_confirmations: z.coerce.number().int().min(1).max(10),
  max_same_level_days: z.coerce.number().int().min(1).max(365),
  daily_alert_cap: z.coerce.number().int().min(1).max(20),
  pierce_dnd_level: z.enum(['high', 'medium']),
  notify_family_on_high: z.boolean(),
  notify_org_on_high: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

function toFormValues(config: RiskConfig): FormValues {
  return {
    p30_high: config.p30_high,
    p30_medium: config.p30_medium,
    low_interval_days: config.low_interval_days,
    medium_per_day: config.medium_per_day,
    medium_min_interval_hours: config.medium_min_interval_hours,
    medium_times: (config.medium_times ?? []).join(', '),
    downgrade_residency_hours: config.downgrade_residency_hours,
    escalation_confirmations: config.escalation_confirmations,
    max_same_level_days: config.max_same_level_days,
    daily_alert_cap: config.daily_alert_cap,
    pierce_dnd_level: config.pierce_dnd_level === 'medium' ? 'medium' : 'high',
    notify_family_on_high: config.notify_family_on_high,
    notify_org_on_high: config.notify_org_on_high,
  };
}

function toPayload(values: FormValues): Partial<RiskConfig> {
  // medium_times 在表单里是 "HH:MM, HH:MM" 文本，提交前要拆成数组；
  // 后端配置表目前没有这一项（写进去会被当作未知键拒绝），留空就不发。
  const { medium_times: rawTimes, ...rest } = values;
  const payload: Partial<RiskConfig> = { ...rest };
  const times = rawTimes
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (times.length > 0) {
    payload.medium_times = times;
  }
  return payload;
}

interface RiskConfigPanelProps {
  config: RiskConfig;
  canEdit: boolean;
}

export function RiskConfigPanel({ config, canEdit }: RiskConfigPanelProps) {
  const toast = useToast();
  const [pendingValues, setPendingValues] = useState<FormValues | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: toFormValues(config),
  });

  useEffect(() => {
    reset(toFormValues(config));
  }, [config, reset]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) => riskApi.updateConfig(toPayload(values)),
    onSuccess: (result) => {
      reset(toFormValues(result.config));
      setRejected(result.rejected);
      setConfirmOpen(false);
      setPendingValues(null);
      toast.show(
        result.applied.length > 0
          ? `已应用 ${result.applied.length} 项配置`
          : '配置未发生变化',
        result.rejected.length > 0 ? 'info' : 'success',
      );
      result.rejected.forEach((key) => {
        if (key in schema.shape) {
          setError(key as keyof FormValues, {
            type: 'server',
            message: '服务端拒绝了该值，已保留原配置',
          });
        }
      });
      queryClient.invalidateQueries({ queryKey: qk.riskConfig });
      queryClient.invalidateQueries({ queryKey: qk.riskCurrent });
    },
    onError: (error) => {
      setConfirmOpen(false);
      setPendingValues(null);
      toast.show(errorMessage(error), 'error');
    },
  });

  if (!canEdit) {
    return (
      <Card title="风险分级配置" description="当前账号没有修改权限；如需调整请联系管理员。">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-text-secondary">p30 高风险阈值</dt>
            <dd className="text-base">{toPercent(config.p30_high)}</dd>
          </div>
          <div>
            <dt className="text-text-secondary">p30 中风险阈值</dt>
            <dd className="text-base">{toPercent(config.p30_medium)}</dd>
          </div>
          <div>
            <dt className="text-text-secondary">低风险复核间隔</dt>
            <dd className="text-base">{config.low_interval_days} 天</dd>
          </div>
          <div>
            <dt className="text-text-secondary">中风险复核</dt>
            <dd className="text-base">
              {config.medium_per_day} 次/天
              {config.medium_times && config.medium_times.length > 0
                ? `（${config.medium_times.join(' / ')}）`
                : `（间隔不少于 ${config.medium_min_interval_hours} 小时）`}
            </dd>
          </div>
          <div>
            <dt className="text-text-secondary">升级确认次数</dt>
            <dd className="text-base">{config.escalation_confirmations} 次</dd>
          </div>
          <div>
            <dt className="text-text-secondary">每日告警上限</dt>
            <dd className="text-base">{config.daily_alert_cap} 条</dd>
          </div>
          <div>
            <dt className="text-text-secondary">高风险通知</dt>
            <dd className="text-base">
              家属{config.notify_family_on_high ? '会' : '不会'}收到，机构
              {config.notify_org_on_high ? '会' : '不会'}收到
            </dd>
          </div>
        </dl>
      </Card>
    );
  }

  return (
    <Card
      title="风险分级配置"
      description="修改会立即影响风险分级、复核节奏与通知策略。保存前需要二次确认。"
    >
      <form
        className="space-y-6"
        noValidate
        onSubmit={handleSubmit((values) => {
          setPendingValues(values);
          setConfirmOpen(true);
        })}
      >
        {rejected.length > 0 && (
          <p className="rounded-lg bg-surface-muted px-3 py-2 text-sm text-text-secondary">
            以下配置未被服务端接受，已保留原值：{rejected.join('、')}
          </p>
        )}

        <fieldset className="space-y-3">
          <legend className="mb-1 text-base font-semibold">概率阈值</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="p30 高风险阈值（0–1）"
              htmlFor="p30_high"
              hint="例如 0.3 表示 30%"
              error={errors.p30_high?.message}
            >
              <Input
                id="p30_high"
                type="number"
                step="0.01"
                min="0.01"
                max="1"
                invalid={Boolean(errors.p30_high)}
                {...register('p30_high')}
              />
            </Field>
            <Field
              label="p30 中风险阈值（0–1）"
              htmlFor="p30_medium"
              hint="例如 0.1 表示 10%"
              error={errors.p30_medium?.message}
            >
              <Input
                id="p30_medium"
                type="number"
                step="0.01"
                min="0.01"
                max="1"
                invalid={Boolean(errors.p30_medium)}
                {...register('p30_medium')}
              />
            </Field>
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-1 text-base font-semibold">复核节奏</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="低风险复核间隔（天）"
              htmlFor="low_interval_days"
              error={errors.low_interval_days?.message}
            >
              <select
                id="low_interval_days"
                className="tap-target w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base"
                {...register('low_interval_days')}
              >
                {config.low_interval_options.map((option) => (
                  <option key={option} value={option}>
                    {option} 天
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="中风险每日次数"
              htmlFor="medium_per_day"
              error={errors.medium_per_day?.message}
            >
              <Input
                id="medium_per_day"
                type="number"
                min="1"
                max="12"
                invalid={Boolean(errors.medium_per_day)}
                {...register('medium_per_day')}
              />
            </Field>
            <Field
              label="中风险最小间隔（小时）"
              htmlFor="medium_min_interval_hours"
              error={errors.medium_min_interval_hours?.message}
            >
              <Input
                id="medium_min_interval_hours"
                type="number"
                step="0.5"
                min="0.5"
                max="24"
                invalid={Boolean(errors.medium_min_interval_hours)}
                {...register('medium_min_interval_hours')}
              />
            </Field>
            <Field
              label="中风险复核时间点"
              htmlFor="medium_times"
              hint="HH:MM，多个用逗号分隔"
              error={errors.medium_times?.message}
            >
              <Input
                id="medium_times"
                invalid={Boolean(errors.medium_times)}
                {...register('medium_times')}
              />
            </Field>
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-1 text-base font-semibold">过渡规则</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="降级驻留时间（小时）"
              htmlFor="downgrade_residency_hours"
              error={errors.downgrade_residency_hours?.message}
            >
              <Input
                id="downgrade_residency_hours"
                type="number"
                min="1"
                max="720"
                invalid={Boolean(errors.downgrade_residency_hours)}
                {...register('downgrade_residency_hours')}
              />
            </Field>
            <Field
              label="升级确认次数"
              htmlFor="escalation_confirmations"
              error={errors.escalation_confirmations?.message}
            >
              <Input
                id="escalation_confirmations"
                type="number"
                min="1"
                max="10"
                invalid={Boolean(errors.escalation_confirmations)}
                {...register('escalation_confirmations')}
              />
            </Field>
            <Field
              label="同级最长天数"
              htmlFor="max_same_level_days"
              error={errors.max_same_level_days?.message}
            >
              <Input
                id="max_same_level_days"
                type="number"
                min="1"
                max="365"
                invalid={Boolean(errors.max_same_level_days)}
                {...register('max_same_level_days')}
              />
            </Field>
            <Field
              label="每日告警上限"
              htmlFor="daily_alert_cap"
              error={errors.daily_alert_cap?.message}
            >
              <Input
                id="daily_alert_cap"
                type="number"
                min="1"
                max="20"
                invalid={Boolean(errors.daily_alert_cap)}
                {...register('daily_alert_cap')}
              />
            </Field>
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-1 text-base font-semibold">通知策略</legend>
          <Field
            label="穿透免打扰的等级"
            htmlFor="pierce_dnd_level"
            error={errors.pierce_dnd_level?.message}
          >
            <select
              id="pierce_dnd_level"
              className="tap-target w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base"
              {...register('pierce_dnd_level')}
            >
              <option value="high">高风险穿透</option>
              <option value="medium">中风险及以上穿透</option>
            </select>
          </Field>
          <Controller
            control={control}
            name="notify_family_on_high"
            render={({ field }) => (
              <SwitchRow
                label="高风险时通知家属"
                description="开启后高风险会同时通知已绑定家属"
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <Controller
            control={control}
            name="notify_org_on_high"
            render={({ field }) => (
              <SwitchRow
                label="高风险时通知机构"
                description="开启后高风险会同步到机构端"
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </fieldset>

        <Button type="submit" size="lg">
          保存配置
        </Button>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        title="确认修改风险配置？"
        description="修改会立即影响所有用户的风险分级阈值、复核节奏与通知策略，请确认已核对数值。"
        confirmText="确认保存"
        danger
        isLoading={mutation.isPending}
        onConfirm={() => {
          if (pendingValues) mutation.mutate(pendingValues);
        }}
        onCancel={() => {
          setConfirmOpen(false);
          setPendingValues(null);
        }}
      />
    </Card>
  );
}
