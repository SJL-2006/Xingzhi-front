import { useMutation, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Clock } from 'lucide-react';
import { errorMessage } from '@/api/client';
import { recheckApi } from '@/api/recheck';
import { Badge, LevelBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Field, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { SkeletonLines } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import type { RecheckTask } from '@/types/api';
import { CHANNELS_TEXT, LEVEL_COLOR, LEVEL_TEXT } from '@/lib/constants';
import { formatDateTime } from '@/lib/format';
import { qk, queryClient } from '@/lib/query';
import { RECHECK_COPY } from '../copy';

export default function RecheckPage() {
  const toast = useToast();
  const [selected, setSelected] = useState<RecheckTask | null>(null);
  const [note, setNote] = useState('');

  const tasksQuery = useQuery({
    queryKey: qk.recheckTasks,
    queryFn: () => recheckApi.tasks(),
    staleTime: 60_000,
  });

  const sorted = useMemo(() => {
    return [...(tasksQuery.data?.tasks ?? [])].sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
    });
  }, [tasksQuery.data]);

  const doneMutation = useMutation({
    mutationFn: (payload: { id: number; note: string }) =>
      recheckApi.done(payload.id, payload.note || undefined),
    onSuccess: () => {
      toast.show(RECHECK_COPY.doneSuccess, 'success');
      setSelected(null);
      setNote('');
      queryClient.invalidateQueries({ queryKey: qk.recheckTasks });
      queryClient.invalidateQueries({ queryKey: qk.riskCurrent });
    },
    onError: (error) => {
      toast.show(errorMessage(error), 'error');
      setSelected(null);
      setNote('');
      // 任务可能已被结束，刷新列表以服务端为准
      queryClient.invalidateQueries({ queryKey: qk.recheckTasks });
    },
  });

  return (
    <div>
      <PageHeader
        title={RECHECK_COPY.title}
        description={RECHECK_COPY.description}
        actions={
          <Link
            to="/ecg"
            className="tap-target inline-flex items-center rounded-lg bg-focus px-4 py-2 text-base text-white"
          >
            {RECHECK_COPY.goMeasure}
          </Link>
        }
      />

      {tasksQuery.isLoading ? (
        <Card>
          <SkeletonLines lines={5} />
        </Card>
      ) : tasksQuery.error ? (
        <Card>
          <ErrorState
            message={errorMessage(tasksQuery.error)}
            onRetry={() => tasksQuery.refetch()}
            isRetrying={tasksQuery.isFetching}
          />
        </Card>
      ) : sorted.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardCheck}
            title={RECHECK_COPY.emptyTitle}
            description={RECHECK_COPY.emptyDescription}
            action={
              <Link
                to="/ecg"
                className="tap-target inline-flex items-center rounded-lg bg-focus px-4 py-2 text-base text-white"
              >
                {RECHECK_COPY.goMeasure}
              </Link>
            }
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {sorted.map((task) => (
            <li key={task.id}>
              <Card className={task.overdue ? 'border-2 border-risk-high' : undefined}>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <LevelBadge level={task.level} text={`${LEVEL_TEXT[task.level]}复核`} />
                    {task.overdue && <Badge tone="high">{RECHECK_COPY.overdue}</Badge>}
                    <span className="ml-auto text-sm text-text-secondary">
                      {RECHECK_COPY.attemptsLabel}：{task.attempts}
                    </span>
                  </div>

                  <p className="flex items-center gap-2 text-base">
                    <Clock
                      className="h-4 w-4"
                      style={{ color: task.overdue ? 'var(--risk-high)' : undefined }}
                      aria-hidden
                    />
                    <span
                      style={{
                        color: task.overdue ? 'var(--risk-high)' : LEVEL_COLOR[task.level],
                      }}
                    >
                      截止 {formatDateTime(task.due_at)}
                    </span>
                  </p>

                  {task.note && <p className="text-sm text-text-secondary">{task.note}</p>}

                  <p className="text-sm text-text-secondary">
                    {RECHECK_COPY.channelsLabel}：
                    {task.channels.length > 0
                      ? task.channels.map((channel) => CHANNELS_TEXT[channel]).join('、')
                      : '—'}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      onClick={() => {
                        setSelected(task);
                        setNote('');
                      }}
                    >
                      {RECHECK_COPY.markDone}
                    </Button>
                    <Link
                      to="/ecg"
                      className="tap-target inline-flex items-center rounded-lg border border-border px-4 py-2 text-base"
                    >
                      上传心电
                    </Link>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={selected !== null}
        title={RECHECK_COPY.modalTitle}
        description={RECHECK_COPY.modalDescription}
        onClose={() => {
          setSelected(null);
          setNote('');
        }}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setSelected(null);
                setNote('');
              }}
              disabled={doneMutation.isPending}
            >
              取消
            </Button>
            <Button
              onClick={() => {
                if (selected) doneMutation.mutate({ id: selected.id, note });
              }}
              isLoading={doneMutation.isPending}
            >
              {RECHECK_COPY.confirmDone}
            </Button>
          </>
        }
      >
        <Field label={RECHECK_COPY.noteLabel} htmlFor="recheck-note">
          <Textarea
            id="recheck-note"
            value={note}
            maxLength={200}
            placeholder={RECHECK_COPY.notePlaceholder}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      </Modal>
    </div>
  );
}
