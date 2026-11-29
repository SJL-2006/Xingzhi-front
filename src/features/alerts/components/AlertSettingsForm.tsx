import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { alertsApi } from '@/api/alerts';
import { errorMessage } from '@/api/client';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import type { AlertSettings } from '@/types/api';
import { ALERTS_COPY } from '../copy';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const schema = z
  .object({
    email_choice: z.enum(['keep', 'on', 'off']),
    dnd_start: z
      .string()
      .trim()
      .refine((value) => value === '' || TIME_PATTERN.test(value), '时间格式应为 HH:MM'),
    dnd_end: z
      .string()
      .trim()
      .refine((value) => value === '' || TIME_PATTERN.test(value), '时间格式应为 HH:MM'),
  })
  .refine(
    (values) =>
      (values.dnd_start === '' && values.dnd_end === '') ||
      (values.dnd_start !== '' && values.dnd_end !== ''),
    { path: ['dnd_end'], message: '开始与结束时间需要同时填写，或同时留空' },
  );

type FormValues = z.infer<typeof schema>;

/**
 * 告警设置：接口文档 10.3 只提供 POST，没有读取接口。
 * 因此首次只提交用户明确修改的字段，避免覆盖未知的当前设置（守则铁律 9：不硬造接口）。
 */
export function AlertSettingsForm() {
  const toast = useToast();
  const [current, setCurrent] = useState<AlertSettings | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: { email_choice: 'keep', dnd_start: '', dnd_end: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const payload: { email_enabled?: boolean; dnd_start?: string; dnd_end?: string } = {};
      if (values.email_choice !== 'keep') payload.email_enabled = values.email_choice === 'on';
      // 已知当前设置时允许提交空串来关闭免打扰；首次未知时只在用户填写后提交
      if (current !== null || values.dnd_start !== '' || values.dnd_end !== '') {
        payload.dnd_start = values.dnd_start;
        payload.dnd_end = values.dnd_end;
      }
      return alertsApi.saveSettings(payload);
    },
    onSuccess: (result) => {
      setCurrent(result.settings);
      reset({
        email_choice: 'keep',
        dnd_start: result.settings.dnd_start,
        dnd_end: result.settings.dnd_end,
      });
      toast.show(ALERTS_COPY.settingsSaved, 'success');
    },
    onError: (error) => toast.show(errorMessage(error), 'error'),
  });

  return (
    <form
      className="space-y-3"
      noValidate
      onSubmit={handleSubmit((values) => {
        const nothingChanged =
          current === null &&
          values.email_choice === 'keep' &&
          values.dnd_start === '' &&
          values.dnd_end === '';
        if (nothingChanged) {
          toast.show('没有需要保存的修改', 'info');
          return;
        }
        mutation.mutate(values);
      })}
    >
      {current ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
          <span>当前邮件告警：</span>
          <Badge tone={current.email_enabled ? 'success' : 'neutral'}>
            {current.email_enabled ? '已开启' : '已关闭'}
          </Badge>
          <span>
            免打扰：{current.dnd_start && current.dnd_end ? `${current.dnd_start}–${current.dnd_end}` : '未启用'}
          </span>
        </div>
      ) : (
        <p className="rounded-lg bg-surface-muted px-3 py-2 text-sm text-text-secondary">
          后端未提供设置读取接口。为避免覆盖现有配置，请只选择/填写需要调整的项，未填写的部分保持服务端原值。
        </p>
      )}

      <Field label="邮件告警" htmlFor="email_choice">
        <select
          id="email_choice"
          className="tap-target w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base"
          {...register('email_choice')}
        >
          <option value="keep">保持不变</option>
          <option value="on">开启邮件告警</option>
          <option value="off">关闭邮件告警</option>
        </select>
      </Field>

      <Field
        label={ALERTS_COPY.dndStart}
        htmlFor="dnd_start"
        hint={ALERTS_COPY.dndHint}
        error={errors.dnd_start?.message}
      >
        <Input
          id="dnd_start"
          placeholder="22:00"
          invalid={Boolean(errors.dnd_start)}
          {...register('dnd_start')}
        />
      </Field>
      <Field label={ALERTS_COPY.dndEnd} htmlFor="dnd_end" error={errors.dnd_end?.message}>
        <Input
          id="dnd_end"
          placeholder="07:00"
          invalid={Boolean(errors.dnd_end)}
          {...register('dnd_end')}
        />
      </Field>

      <p className="text-sm text-text-secondary">{ALERTS_COPY.dndNote}</p>

      <Button type="submit" isLoading={mutation.isPending}>
        {ALERTS_COPY.saveSettings}
      </Button>
    </form>
  );
}
