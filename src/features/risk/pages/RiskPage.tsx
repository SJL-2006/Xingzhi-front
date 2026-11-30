import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { errorMessage } from '@/api/client';
import { glucoseApi } from '@/api/glucose';
import { riskApi } from '@/api/risk';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton, SkeletonLines } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { LEVEL_TEXT } from '@/lib/constants';
import { qk, queryClient } from '@/lib/query';
import { useAuthStore } from '@/store/auth';
import type { RiskAssessResult } from '@/types/api';
import { AttributionsPanel } from '../components/AttributionsPanel';
import { P30TrendChart } from '../components/P30TrendChart';
import { ProfilePanel } from '../components/ProfilePanel';
import { RiskAssessSummary } from '../components/RiskAssessSummary';
import { RiskConfigPanel } from '../components/RiskConfigPanel';
import { RiskLevelCard } from '../components/RiskLevelCard';
import { buildRiskSamples } from '../utils';

export default function RiskPage() {
  const toast = useToast();
  const user = useAuthStore((state) => state.user);
  const canEditConfig = Boolean(user?.is_staff || user?.is_superuser);
  const [assessResult, setAssessResult] = useState<RiskAssessResult | null>(null);

  const currentQuery = useQuery({
    queryKey: qk.riskCurrent,
    queryFn: () => riskApi.current(),
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const historyQuery = useQuery({
    queryKey: qk.riskHistory(24),
    queryFn: () => riskApi.history(24),
    staleTime: 60_000,
  });

  const configQuery = useQuery({
    queryKey: qk.riskConfig,
    queryFn: () => riskApi.getConfig(),
    staleTime: 5 * 60_000,
  });

  const profileQuery = useQuery({
    queryKey: qk.riskProfile,
    queryFn: () => riskApi.getProfile(),
    staleTime: 5 * 60_000,
  });

  const glucoseQuery = useQuery({
    queryKey: qk.glucoseHistory,
    queryFn: () => glucoseApi.history(),
    staleTime: 5 * 60_000,
  });

  const assess = useMutation({
    mutationFn: () =>
      riskApi.assess({
        samples: buildRiskSamples(glucoseQuery.data),
        unit: 'mmol/L',
        persist: true,
      }),
    onSuccess: (result) => {
      setAssessResult(result);
      toast.show(
        '评估完成，当前等级：' + (result.state.level_text || LEVEL_TEXT[result.state.level]),
        'success',
      );
      queryClient.invalidateQueries({ queryKey: qk.riskCurrent });
      queryClient.invalidateQueries({ queryKey: qk.riskHistoryAll });
      queryClient.invalidateQueries({ queryKey: qk.recheckTasks });
      queryClient.invalidateQueries({ queryKey: qk.board });
    },
    onError: (error) => toast.show(errorMessage(error), 'error'),
  });

  const current = currentQuery.data;

  return (
    <div>
      <PageHeader
        title="风险提示"
        description="根据血糖和心电记录生成的综合风险提示与近期变化。结果仅用于健康辅助筛查，不能替代医生诊断。"
        actions={
          <Button onClick={() => assess.mutate()} isLoading={assess.isPending}>
            更新评估
          </Button>
        }
      />

      <div className="space-y-4">
        {currentQuery.isLoading ? (
          <Card title="当前风险等级">
            <Skeleton className="h-10 w-40" />
            <Skeleton className="mt-4 h-8 w-64" />
            <Skeleton className="mt-4 h-16 w-full" />
          </Card>
        ) : currentQuery.error ? (
          <Card title="当前风险等级">
            <ErrorState
              message={errorMessage(currentQuery.error)}
              onRetry={() => currentQuery.refetch()}
              isRetrying={currentQuery.isFetching}
            />
          </Card>
        ) : current ? (
          <RiskLevelCard state={current.state} disclaimer={current.disclaimer} />
        ) : null}

        {assessResult && <RiskAssessSummary result={assessResult} />}

        <Card
          title="风险趋势（24 小时）"
          description="概率为模型输出，仅用于筛查排序；阈值线来自当前生效配置。"
        >
          {historyQuery.isLoading ? (
            <Skeleton className="h-72 w-full" />
          ) : historyQuery.error ? (
            <ErrorState
              message={errorMessage(historyQuery.error)}
              onRetry={() => historyQuery.refetch()}
              isRetrying={historyQuery.isFetching}
            />
          ) : historyQuery.data ? (
            <P30TrendChart
              points={historyQuery.data.points}
              p30High={configQuery.data?.config.p30_high ?? 0.3}
              p30Medium={configQuery.data?.config.p30_medium ?? 0.1}
            />
          ) : null}
        </Card>

        <Card title="风险影响因素">
          {currentQuery.isLoading ? (
            <SkeletonLines lines={4} />
          ) : current ? (
            <AttributionsPanel
              attributions={current.state.attributions}
              reasons={current.state.reason ? [current.state.reason] : undefined}
            />
          ) : null}
        </Card>

        {canEditConfig &&
          (configQuery.isLoading ? (
            <Card title="风险分级配置">
              <SkeletonLines lines={5} />
            </Card>
          ) : configQuery.error ? (
            <Card title="风险分级配置">
              <ErrorState
                message={errorMessage(configQuery.error)}
                onRetry={() => configQuery.refetch()}
                isRetrying={configQuery.isFetching}
              />
            </Card>
          ) : configQuery.data ? (
            <RiskConfigPanel config={configQuery.data.config} canEdit />
          ) : null)}

        {profileQuery.isLoading ? (
          <Card title="我的健康档案">
            <SkeletonLines lines={5} />
          </Card>
        ) : profileQuery.error ? (
          <Card title="我的健康档案">
            <ErrorState
              message={errorMessage(profileQuery.error)}
              onRetry={() => profileQuery.refetch()}
              isRetrying={profileQuery.isFetching}
            />
          </Card>
        ) : profileQuery.data ? (
          <ProfilePanel profile={profileQuery.data.profile} />
        ) : null}
      </div>
    </div>
  );
}
