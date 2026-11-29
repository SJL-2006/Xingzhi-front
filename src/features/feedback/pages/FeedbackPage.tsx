import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { errorMessage } from '@/api/client';
import { feedbackApi } from '@/api/feedback';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { SkeletonLines } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { FEEDBACK_KIND_OPTIONS, FEEDBACK_KIND_TEXT } from '@/lib/constants';
import { formatDateTime } from '@/lib/format';
import { qk, queryClient } from '@/lib/query';
import { FEEDBACK_COPY } from '../copy';

const schema = z.object({
  kind: z.enum(['effect', 'symptom', 'followup', 'other']),
  content: z
    .string()
    .trim()
    .min(1, '请填写反馈内容')
    .max(1000, '反馈内容最多 1000 字'),
  related_id: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d+$/.test(value), '请输入数字 id'),
});

type FormValues = z.infer<typeof schema>;

export default function FeedbackPage() {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { kind: 'effect', content: '', related_id: '' },
  });

  const content = watch('content');

  const listQuery = useQuery({
    queryKey: qk.feedback,
    queryFn: () => feedbackApi.list(),
    staleTime: 60_000,
  });

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      feedbackApi.create({
        kind: values.kind,
        content: values.content,
        related_id: values.related_id === '' ? null : Number(values.related_id),
      }),
    onSuccess: (result) => {
      toast.show(result.message || FEEDBACK_COPY.success, 'success');
      reset({ kind: 'effect', content: '', related_id: '' });
      queryClient.invalidateQueries({ queryKey: qk.feedback });
    },
    onError: (error) => toast.show(errorMessage(error), 'error'),
  });

  const items = listQuery.data?.items ?? [];

  return (
    <div>
      <PageHeader title={FEEDBACK_COPY.title} description={FEEDBACK_COPY.description} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={FEEDBACK_COPY.formTitle}>
          <form
            className="space-y-4"
            noValidate
            onSubmit={handleSubmit((values) => createMutation.mutate(values))}
          >
            <Field label={FEEDBACK_COPY.kindLabel} htmlFor="kind" required>
              <select
                id="kind"
                className="tap-target w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base"
                {...register('kind')}
              >
                {FEEDBACK_KIND_OPTIONS.map((kind) => (
                  <option key={kind} value={kind}>
                    {FEEDBACK_KIND_TEXT[kind]}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label={FEEDBACK_COPY.contentLabel}
              htmlFor="content"
              hint={`${content.length}/1000`}
              error={errors.content?.message}
              required
            >
              <Textarea
                id="content"
                maxLength={1000}
                placeholder={FEEDBACK_COPY.contentPlaceholder}
                invalid={Boolean(errors.content)}
                {...register('content')}
              />
            </Field>

            <Field
              label={FEEDBACK_COPY.relatedLabel}
              htmlFor="related_id"
              hint={FEEDBACK_COPY.relatedHint}
              error={errors.related_id?.message}
            >
              <Input
                id="related_id"
                inputMode="numeric"
                placeholder="例如 128"
                invalid={Boolean(errors.related_id)}
                {...register('related_id')}
              />
            </Field>

            <Button type="submit" size="lg" isLoading={createMutation.isPending}>
              {FEEDBACK_COPY.submit}
            </Button>
          </form>
        </Card>

        <Card title={FEEDBACK_COPY.listTitle}>
          {listQuery.isLoading ? (
            <SkeletonLines lines={6} />
          ) : listQuery.error ? (
            <ErrorState
              message={errorMessage(listQuery.error)}
              onRetry={() => listQuery.refetch()}
              isRetrying={listQuery.isFetching}
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title={FEEDBACK_COPY.emptyTitle}
              description={FEEDBACK_COPY.emptyDescription}
            />
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li key={item.id} className="rounded-lg border border-border px-3 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="info">{FEEDBACK_KIND_TEXT[item.kind]}</Badge>
                    <span className="text-xs text-text-secondary">
                      {formatDateTime(item.created_at)}
                    </span>
                    {item.related_id !== null && (
                      <span className="text-xs text-text-secondary">关联记录 {item.related_id}</span>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-base text-text-primary">
                    {item.content}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
