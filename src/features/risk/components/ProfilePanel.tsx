import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { errorMessage } from '@/api/client';
import { riskApi } from '@/api/risk';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, Input, SwitchRow } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import type { RiskProfile, RiskProfilePayload } from '@/types/api';
import { qk, queryClient } from '@/lib/query';

function numberOrEmpty(min: number, max: number, label: string) {
  return z
    .string()
    .trim()
    .refine(
      (value) =>
        value === '' ||
        (Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max),
      `${label}需在 ${min}–${max} 之间`,
    );
}

const schema = z.object({
  age: numberOrEmpty(18, 110, '年龄'),
  diabetes_years: numberOrEmpty(0, 70, '糖尿病病程'),
  hba1c: numberOrEmpty(4, 20, 'HbA1c'),
  bmi: numberOrEmpty(12, 60, 'BMI'),
  hypertension: z.boolean(),
  heart_failure: z.boolean(),
  stroke: z.boolean(),
  vascular_disease: z.boolean(),
  osa: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

function toText(value: number | null, min = 0): string {
  if (value === null || value < min) return '';
  return String(value);
}

function toFormValues(profile: RiskProfile): FormValues {
  return {
    age: toText(profile.age, 18),
    diabetes_years: toText(profile.diabetes_years, 0),
    hba1c: toText(profile.hba1c, 4),
    bmi: toText(profile.bmi, 12),
    hypertension: profile.hypertension === 1,
    heart_failure: profile.heart_failure === 1,
    stroke: profile.stroke === 1,
    vascular_disease: profile.vascular_disease === 1,
    osa: profile.osa === 1,
  };
}

function optionalNumber(value: string): number | undefined {
  if (value.trim() === '') return undefined;
  return Number(value);
}

interface ProfilePanelProps {
  profile: RiskProfile;
}

export function ProfilePanel({ profile }: ProfilePanelProps) {
  const toast = useToast();
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: toFormValues(profile),
  });

  useEffect(() => {
    reset(toFormValues(profile));
  }, [profile, reset]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      // 空字段不提交，避免用 null 覆盖或触发服务端非法值校验
      const payload: RiskProfilePayload = {
        hypertension: values.hypertension ? 1 : 0,
        heart_failure: values.heart_failure ? 1 : 0,
        stroke: values.stroke ? 1 : 0,
        vascular_disease: values.vascular_disease ? 1 : 0,
        osa: values.osa ? 1 : 0,
      };
      const age = optionalNumber(values.age);
      if (age !== undefined) payload.age = age;
      const years = optionalNumber(values.diabetes_years);
      if (years !== undefined) payload.diabetes_years = years;
      const hba1c = optionalNumber(values.hba1c);
      if (hba1c !== undefined) payload.hba1c = hba1c;
      const bmi = optionalNumber(values.bmi);
      if (bmi !== undefined) payload.bmi = bmi;
      return riskApi.updateProfile(payload);
    },
    onSuccess: (result) => {
      reset(toFormValues(result.profile));
      toast.show('画像已更新，将用于后续风险评估', 'success');
      queryClient.invalidateQueries({ queryKey: qk.riskProfile });
      queryClient.invalidateQueries({ queryKey: qk.riskCurrent });
    },
    onError: (error) => toast.show(errorMessage(error), 'error'),
  });

  return (
    <Card
      title="临床画像"
      description="画像越完整，数据完整度越高，风险评估的参考价值越大。派生字段由服务端计算，不可直接编辑。"
    >
      <form
        className="space-y-4"
        noValidate
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="年龄（岁）" htmlFor="age" error={errors.age?.message}>
            <Input
              id="age"
              type="number"
              min="18"
              max="110"
              invalid={Boolean(errors.age)}
              {...register('age')}
            />
          </Field>
          <Field label="糖尿病病程（年）" htmlFor="diabetes_years" error={errors.diabetes_years?.message}>
            <Input
              id="diabetes_years"
              type="number"
              min="0"
              max="70"
              invalid={Boolean(errors.diabetes_years)}
              {...register('diabetes_years')}
            />
          </Field>
          <Field label="HbA1c（%）" htmlFor="hba1c" error={errors.hba1c?.message}>
            <Input
              id="hba1c"
              type="number"
              step="0.1"
              min="4"
              max="20"
              invalid={Boolean(errors.hba1c)}
              {...register('hba1c')}
            />
          </Field>
          <Field label="BMI" htmlFor="bmi" error={errors.bmi?.message}>
            <Input
              id="bmi"
              type="number"
              step="0.1"
              min="12"
              max="60"
              invalid={Boolean(errors.bmi)}
              {...register('bmi')}
            />
          </Field>
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-base font-semibold">合并症</legend>
          {(
            [
              ['hypertension', '高血压'],
              ['heart_failure', '心力衰竭'],
              ['stroke', '卒中'],
              ['vascular_disease', '血管疾病'],
              ['osa', '睡眠呼吸暂停'],
            ] as const
          ).map(([name, label]) => (
            <Controller
              key={name}
              control={control}
              name={name}
              render={({ field }) => (
                <SwitchRow label={label} checked={field.value} onChange={field.onChange} />
              )}
            />
          ))}
        </fieldset>

        <div>
          <h3 className="mb-1 text-base font-semibold">服务端派生字段</h3>
          <ul className="flex flex-wrap gap-2">
            <li>
              <Badge tone={profile.diabetes ? 'info' : 'neutral'}>
                糖尿病：{profile.diabetes ? '是' : '否'}
              </Badge>
            </li>
            <li>
              <Badge tone={profile.long_diabetes ? 'info' : 'neutral'}>
                病程≥10 年：{profile.long_diabetes ? '是' : '否'}
              </Badge>
            </li>
            <li>
              <Badge tone={profile.poor_glycemia ? 'warning' : 'neutral'}>
                血糖控制不佳：{profile.poor_glycemia ? '是' : '否'}
              </Badge>
            </li>
          </ul>
        </div>

        <Button type="submit" size="lg" isLoading={mutation.isPending}>
          保存画像
        </Button>
      </form>
    </Card>
  );
}
