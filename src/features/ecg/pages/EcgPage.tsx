import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, RefreshCw } from 'lucide-react';
import { errorMessage } from '@/api/client';
import { ecgApi, type EcgUploadPayload } from '@/api/ecg';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton, SkeletonLines } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { WaveformChart } from '@/components/charts/WaveformChart';
import type { EcgUploadResult } from '@/types/api';
import {
  CONCLUSION_COLOR,
  ECG_SOURCE_TEXT,
  ECG_STATUS_TEXT,
  QUALITY_FLAG_TEXT,
} from '@/lib/constants';
import { formatDateTime } from '@/lib/format';
import { qk, queryClient } from '@/lib/query';
import { getLastEcgRecordId, saveLastEcgRecordId } from '@/lib/storage';
import { EcgResultCard } from '../components/EcgResultCard';
import { EcgUploader } from '../components/EcgUploader';
import { isEcgAnalyzed } from '../guards';
import { ECG_COPY } from '../copy';

export default function EcgPage() {
  const toast = useToast();
  const [recordId, setRecordId] = useState<number | null>(() => getLastEcgRecordId());
  const [uploadResult, setUploadResult] = useState<EcgUploadResult | null>(null);
  const [serverError, setServerError] = useState<string | undefined>();
  const [baselineDoneId, setBaselineDoneId] = useState<number | null>(null);

  const detailQuery = useQuery({
    queryKey: qk.ecg(recordId ?? 'none'),
    queryFn: async () => {
      if (recordId === null) throw new Error('尚未选择心电记录');
      return ecgApi.detail(recordId);
    },
    enabled: recordId !== null,
    retry: false,
  });

  const waveformQuery = useQuery({
    queryKey: qk.ecgWaveform(recordId ?? 'none'),
    queryFn: async () => {
      if (recordId === null) throw new Error('尚未选择心电记录');
      return ecgApi.waveform(recordId);
    },
    enabled: recordId !== null,
    retry: false,
  });

  const uploadMutation = useMutation({
    mutationFn: (payload: EcgUploadPayload) => ecgApi.upload(payload),
    onSuccess: (result) => {
      setServerError(undefined);
      setUploadResult(result);
      if (result.record_id) {
        saveLastEcgRecordId(result.record_id);
        setRecordId(result.record_id);
      }
      toast.show(result.message, isEcgAnalyzed(result) ? 'success' : 'error');
      queryClient.invalidateQueries({ queryKey: qk.ecgAll });
      queryClient.invalidateQueries({ queryKey: qk.riskCurrent });
      queryClient.invalidateQueries({ queryKey: qk.riskHistoryAll });
      queryClient.invalidateQueries({ queryKey: qk.recheckTasks });
      queryClient.invalidateQueries({ queryKey: qk.board });
    },
    onError: (error) => {
      setServerError(errorMessage(error));
    },
  });

  const baselineMutation = useMutation({
    mutationFn: (id: number) => ecgApi.setBaseline(id),
    onSuccess: (result, id) => {
      if (result.ok) {
        setBaselineDoneId(id);
        toast.show(result.message ?? ECG_COPY.baselineSuccess, 'success');
        setUploadResult((previous) =>
          previous && previous.record_id === id && result.baseline
            ? { ...previous, baseline: result.baseline }
            : previous,
        );
        queryClient.invalidateQueries({ queryKey: qk.ecgAll });
        queryClient.invalidateQueries({ queryKey: qk.riskCurrent });
      } else {
        toast.show(result.message ?? '无法设为基线，请检查记录状态', 'error');
      }
    },
    onError: (error) => toast.show(errorMessage(error), 'error'),
  });

  const analyzeMutation = useMutation({
    mutationFn: (id: number) => ecgApi.analyze(id),
    onSuccess: (result) => {
      toast.show(result.message, result.ok ? 'success' : 'error');
      queryClient.invalidateQueries({ queryKey: qk.ecgAll });
      queryClient.invalidateQueries({ queryKey: qk.riskCurrent });
    },
    onError: (error) => toast.show(errorMessage(error), 'error'),
  });

  const record = detailQuery.data?.record;
  const canOfferBaseline =
    record &&
    record.status === 'analyzed' &&
    record.conclusion === 'normal' &&
    record.quality_score >= 60 &&
    baselineDoneId !== record.id;

  return (
    <div>
      <PageHeader
        title={ECG_COPY.title}
        description={ECG_COPY.description}
        actions={
          <Link
            to="/"
            className="tap-target inline-flex items-center rounded-lg border border-border bg-surface px-4 py-2 text-base"
          >
            {ECG_COPY.goHome}
          </Link>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2 lg:items-stretch">
        <Card title={ECG_COPY.uploadTitle} className="h-full">
          <EcgUploader
            onUpload={(payload) => uploadMutation.mutate(payload)}
            isPending={uploadMutation.isPending}
            serverError={serverError}
          />
        </Card>

        <div className="h-full">
          {uploadResult ? (
            <EcgResultCard
              result={uploadResult}
              isBaselinePending={baselineMutation.isPending}
              onSetBaseline={() => {
                if (uploadResult.record_id) baselineMutation.mutate(uploadResult.record_id);
              }}
              onRetest={() => {
                setUploadResult(null);
                setServerError(undefined);
              }}
            />
          ) : (
            <Card title={ECG_COPY.resultTitle} className="h-full">
              <EmptyState
                icon={Activity}
                title="等待上传"
                description="选择文件并确认采集条件后开始分析；分析结果会显示在这里，并同步更新风险等级。"
              />
            </Card>
          )}
        </div>

        <div className="lg:col-span-2">
          <Card
            title={ECG_COPY.recentTitle}
            actions={
              record?.status === 'failed' && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<RefreshCw className="h-4 w-4" aria-hidden />}
                  onClick={() => analyzeMutation.mutate(record.id)}
                  isLoading={analyzeMutation.isPending}
                >
                  重新分析
                </Button>
              )
            }
          >
            {recordId === null ? (
              <EmptyState
                icon={Activity}
                title={ECG_COPY.noRecord}
                description={ECG_COPY.noRecordDescription}
              />
            ) : detailQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-8 w-56" />
                <SkeletonLines lines={4} />
              </div>
            ) : detailQuery.error ? (
              <ErrorState
                message={errorMessage(detailQuery.error)}
                onRetry={() => detailQuery.refetch()}
                isRetrying={detailQuery.isFetching}
              />
            ) : record ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={record.status === 'analyzed' ? 'success' : 'warning'}>
                    {ECG_STATUS_TEXT[record.status]}
                  </Badge>
                  <span
                    className="text-xl font-semibold"
                    style={{ color: CONCLUSION_COLOR[record.conclusion] }}
                  >
                    {record.conclusion_text}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-text-secondary">采样时间</dt>
                    <dd className="text-base">{formatDateTime(record.sampled_at)}</dd>
                  </div>
                  <div>
                    <dt className="text-text-secondary">来源</dt>
                    <dd className="text-base">{ECG_SOURCE_TEXT[record.source]}</dd>
                  </div>
                  <div>
                    <dt className="text-text-secondary">心率</dt>
                    <dd className="text-base">{record.heart_rate ?? '—'} bpm</dd>
                  </div>
                  <div>
                    <dt className="text-text-secondary">质量分</dt>
                    <dd className="text-base">{record.quality_score}/100</dd>
                  </div>
                </dl>

                {record.quality_flags.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {record.quality_flags.map((flag) => (
                      <li key={flag}>
                        <Badge tone="warning">{QUALITY_FLAG_TEXT[flag] ?? flag}</Badge>
                      </li>
                    ))}
                  </ul>
                )}

                {canOfferBaseline && (
                  <Button
                    variant="secondary"
                    onClick={() => baselineMutation.mutate(record.id)}
                    isLoading={baselineMutation.isPending}
                  >
                    {ECG_COPY.setBaseline}
                  </Button>
                )}

                <div>
                  <h3 className="mb-2 text-base font-semibold">{ECG_COPY.waveformTitle}</h3>
                  {waveformQuery.isLoading ? (
                    <Skeleton className="h-60 w-full" />
                  ) : waveformQuery.error ? (
                    <ErrorState message={errorMessage(waveformQuery.error)} />
                  ) : waveformQuery.data ? (
                    <WaveformChart
                      samples={waveformQuery.data.samples}
                      sampleRate={waveformQuery.data.sample_rate}
                    />
                  ) : null}
                </div>
              </div>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}
