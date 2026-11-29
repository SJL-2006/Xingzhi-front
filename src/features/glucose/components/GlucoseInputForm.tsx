import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { formatCooldown } from '@/lib/format';
import { GLUCOSE_COPY } from '../copy';

const schema = z.object({
  glucose: z
    .string()
    .trim()
    .min(1, '请输入血糖值')
    .refine((value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed >= 2.2 && parsed <= 33.3;
    }, '血糖值需在 2.2–33.3 mmol/L 之间'),
});

type FormValues = z.infer<typeof schema>;

interface GlucoseInputFormProps {
  onSubmit: (value: number) => void;
  isPending: boolean;
  cooldownSeconds: number;
  serverError?: string;
}

export function GlucoseInputForm({
  onSubmit,
  isPending,
  cooldownSeconds,
  serverError,
}: GlucoseInputFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { glucose: '' },
  });

  const isBlocked = isPending || cooldownSeconds > 0;

  return (
    <form
      className="space-y-3"
      noValidate
      onSubmit={handleSubmit((values) => {
        onSubmit(Number(values.glucose));
        reset({ glucose: '' });
      })}
    >
      <Field
        label={GLUCOSE_COPY.inputLabel}
        htmlFor="glucose"
        hint={GLUCOSE_COPY.inputHint}
        error={errors.glucose?.message}
        required
      >
        <Input
          id="glucose"
          inputMode="decimal"
          placeholder="例如 6.4"
          invalid={Boolean(errors.glucose)}
          {...register('glucose')}
        />
      </Field>

      {cooldownSeconds > 0 && (
        <p role="status" className="text-sm text-risk-medium">
          {GLUCOSE_COPY.cooldownPrefix} {formatCooldown(cooldownSeconds)} {GLUCOSE_COPY.cooldownSuffix}
        </p>
      )}

      {serverError && (
        <p role="alert" className="text-sm text-risk-high">
          {serverError}
        </p>
      )}

      <Button type="submit" size="lg" fullWidth isLoading={isPending} disabled={isBlocked}>
        {GLUCOSE_COPY.inputSubmit}
        {cooldownSeconds > 0 ? `（${formatCooldown(cooldownSeconds)}）` : ''}
      </Button>
    </form>
  );
}
