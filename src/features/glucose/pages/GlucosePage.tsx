import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, errorMessage } from '@/api/client';
import { glucoseApi } from '@/api/glucose';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { useCountdown } from '@/hooks/useCountdown';
import { qk, queryClient } from '@/lib/query';
import { formatNumber } from '@/lib/units';
import type { GlucoseInputResult, PredictResult, PredictWaiting } from '@/types/api';
import { GlucoseExplainCard } from '../components/GlucoseExplainCard';
import { GlucoseHistoryCard } from '../components/GlucoseHistoryCard';
import { GlucoseInputForm } from '../components/GlucoseInputForm';
import { GlucosePredictionPanel } from '../components/GlucosePredictionPanel';
import { isPredictSuccess } from '../guards';
import { GLUCOSE_COPY } from '../copy';

export default function GlucosePage() {
  const toast = useToast();
  const navigate = useNavigate();
  const cooldown = useCountdown();
  const [serverError, setServerError] = useState<string | undefined>();
  const [lastInput, setLastInput] = useState<GlucoseInputResult | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [alarmOpen, setAlarmOpen] = useState(false);
  const alarmShown = useRef(false);

  const historyQuery = useQuery({
    queryKey: qk.glucoseHistory,
    queryFn: () => glucoseApi.history(),
    staleTime: 5 * 60_000,
  });

  const predictQuery = useQuery({
    queryKey: qk.glucosePredict,
    queryFn: () => glucoseApi.predict(),
    staleTime: 5 * 60_000,
  });

  const explainQuery = useQuery({
    queryKey: qk.glucoseExplain,
    queryFn: () => glucoseApi.explain(),
    staleTime: 5 * 60_000,
  });

  const inputMutation = useMutation({
    mutationFn: (value: number) => glucoseApi.input(value),
    onSuccess: (result) => {
      setServerError(undefined);
      setLastInput(result);
      cooldown.stop();
      toast.show(GLUCOSE_COPY.inputSuccess, 'success');
      // 服务端已确认后才更新 UI（守则铁律 8），不做乐观更新
      if (result.prediction) {
        queryClient.setQueryData(
          qk.glucosePredict,
          (previous: PredictResult | PredictWaiting | undefined) => {
            if (!previous || previous.status !== 'success') return previous;
            return { ...previous, ...result.prediction, count: result.count };
          },
        );
      }
      queryClient.invalidateQueries({ queryKey: qk.glucoseHistory });
      queryClient.invalidateQueries({ queryKey: qk.glucosePredict });
      queryClient.invalidateQueries({ queryKey: qk.glucoseExplain });
      queryClient.invalidateQueries({ queryKey: qk.riskCurrent });
      queryClient.invalidateQueries({ queryKey: qk.recheckTasks });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.kind === 'throttle') {
        cooldown.start(error.retryAfter ?? 60);
      }
      setServerError(errorMessage(error));
    },
  });

  const resetMutation = useMutation({
    mutationFn: () => glucoseApi.reset(),
    onSuccess: () => {
      setResetOpen(false);
      setLastInput(null);
      toast.show(GLUCOSE_COPY.resetSuccess, 'success');
      queryClient.invalidateQueries({ queryKey: qk.glucoseHistory });
      queryClient.invalidateQueries({ queryKey: qk.glucosePredict });
      queryClient.invalidateQueries({ queryKey: qk.glucoseExplain });
      queryClient.invalidateQueries({ queryKey: qk.riskCurrent });
    },
    onError: (error) => {
      setResetOpen(false);
      toast.show(errorMessage(error), 'error');
    },
  });

  const prediction = predictQuery.data;

  useEffect(() => {
    if (!alarmShown.current && isPredictSuccess(prediction) && prediction.should_alarm) {
      alarmShown.current = true;
      setAlarmOpen(true);
    }
  }, [prediction]);

  return (
    <div>
      <PageHeader
        title={GLUCOSE_COPY.title}
        description={GLUCOSE_COPY.description}
        actions={
          <Button variant="secondary" onClick={() => setResetOpen(true)}>
            {GLUCOSE_COPY.resetButton}
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={GLUCOSE_COPY.inputTitle} className="lg:col-span-1">
          <GlucoseInputForm
            onSubmit={(value) => inputMutation.mutate(value)}
            isPending={inputMutation.isPending}
            cooldownSeconds={cooldown.remaining}
            serverError={serverError}
          />
          {lastInput?.prediction && (
            <div className="mt-4 rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm">
              最近一次录入已生效：当前 {formatNumber(lastInput.current, 1)} mmol/L，预测最低{' '}
              {formatNumber(lastInput.prediction.predicted_min, 1)} mmol/L。
            </div>
          )}
        </Card>

        <div className="lg:col-span-2">
          <GlucosePredictionPanel
            prediction={prediction}
            history={historyQuery.data}
            isLoading={predictQuery.isLoading}
            error={predictQuery.error}
            onRetry={() => predictQuery.refetch()}
            isRetrying={predictQuery.isFetching}
          />
        </div>

        <div className="lg:col-span-2">
          <GlucoseHistoryCard
            history={historyQuery.data}
            isLoading={historyQuery.isLoading}
            error={historyQuery.error}
            onRetry={() => historyQuery.refetch()}
            isRetrying={historyQuery.isFetching}
          />
        </div>

        <GlucoseExplainCard
          explain={explainQuery.data}
          isLoading={explainQuery.isLoading}
          error={explainQuery.error}
          onRetry={() => explainQuery.refetch()}
          isRetrying={explainQuery.isFetching}
        />
      </div>

      <ConfirmDialog
        open={resetOpen}
        title={GLUCOSE_COPY.resetTitle}
        description={GLUCOSE_COPY.resetDescription}
        confirmText={GLUCOSE_COPY.resetButton}
        danger
        isLoading={resetMutation.isPending}
        onConfirm={() => resetMutation.mutate()}
        onCancel={() => setResetOpen(false)}
      />

      <Modal
        open={alarmOpen}
        title={GLUCOSE_COPY.alarmTitle}
        onClose={() => setAlarmOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAlarmOpen(false)}>
              我知道了
            </Button>
            <Button
              onClick={() => {
                setAlarmOpen(false);
                navigate('/ecg');
              }}
            >
              去上传心电
            </Button>
          </>
        }
      >
        {isPredictSuccess(prediction) && (
          <div className="space-y-2">
            <p className="text-base">
              当前预测最低血糖 {formatNumber(prediction.predicted_min, 1)} mmol/L，建议按提示复测并关注症状变化。
            </p>
            <p className="text-sm text-text-secondary">{prediction.suggestion}</p>
            {prediction.advice && <p className="text-sm text-text-secondary">{prediction.advice}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
