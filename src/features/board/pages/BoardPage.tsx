import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { ApiError, errorMessage } from '@/api/client';
import { orgApi } from '@/api/org';
import { Badge, LevelBadge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageHeader } from '@/components/ui/PageHeader';
import { SkeletonLines } from '@/components/ui/Skeleton';
import type { Level } from '@/types/api';
import { LEVEL_OPTIONS, LEVEL_TEXT } from '@/lib/constants';
import { formatDateTime } from '@/lib/format';
import { qk } from '@/lib/query';
import { toPercent } from '@/lib/units';
import { BOARD_COPY } from '../copy';

type LevelFilter = Level | 'all';

export default function BoardPage() {
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');

  const boardQuery = useQuery({
    queryKey: qk.board,
    queryFn: () => orgApi.riskBoard(),
    staleTime: 60_000,
    retry: false,
  });

  const forbidden = boardQuery.error instanceof ApiError && boardQuery.error.kind === 'forbidden';

  if (forbidden) {
    return (
      <div>
        <PageHeader title={BOARD_COPY.title} description={BOARD_COPY.description} />
        <Card>
          <EmptyState
            icon={Building2}
            title={BOARD_COPY.forbiddenTitle}
            description={BOARD_COPY.forbiddenDescription}
          />
        </Card>
      </div>
    );
  }

  const rows = boardQuery.data?.rows ?? [];
  const filtered = levelFilter === 'all' ? rows : rows.filter((row) => row.level === levelFilter);

  return (
    <div>
      <PageHeader
        title={BOARD_COPY.title}
        description={BOARD_COPY.description}
        actions={
          boardQuery.data ? (
            <span className="text-sm text-text-secondary">
              {BOARD_COPY.residents}：{boardQuery.data.count} · {BOARD_COPY.generatedAt}：
              {formatDateTime(boardQuery.data.generated_at)}
            </span>
          ) : undefined
        }
      />

      <Card>
        {boardQuery.isLoading ? (
          <SkeletonLines lines={8} />
        ) : boardQuery.error ? (
          <ErrorState
            message={errorMessage(boardQuery.error)}
            onRetry={() => boardQuery.refetch()}
            isRetrying={boardQuery.isFetching}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={BOARD_COPY.emptyTitle}
            description={BOARD_COPY.emptyDescription}
          />
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-sm text-text-secondary">等级筛选</span>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setLevelFilter('all')}
                  aria-pressed={levelFilter === 'all'}
                  className={
                    'tap-target rounded-full px-3 py-1.5 text-sm ' +
                    (levelFilter === 'all'
                      ? 'bg-focus text-white'
                      : 'border border-border bg-surface text-text-primary')
                  }
                >
                  {BOARD_COPY.all}
                </button>
                {LEVEL_OPTIONS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setLevelFilter(level)}
                    aria-pressed={levelFilter === level}
                    className={
                      'tap-target rounded-full px-3 py-1.5 text-sm ' +
                      (levelFilter === level
                        ? 'bg-focus text-white'
                        : 'border border-border bg-surface text-text-primary')
                    }
                  >
                    {LEVEL_TEXT[level]}
                  </button>
                ))}
              </div>
            </div>

            <p className="mb-2 text-xs text-text-secondary">
              {BOARD_COPY.p30Column} 为模型未校准输出，仅用于筛查排序，不构成诊断。
            </p>

            {filtered.length === 0 ? (
              <EmptyState
                icon={Building2}
                title={BOARD_COPY.filteredEmptyTitle}
                description={BOARD_COPY.filteredEmptyDescription}
              />
            ) : (
              <>
                {/* 手机端：表格改为卡片列表，避免 860px 横向滚动 */}
                <ul className="space-y-3 md:hidden">
                {filtered.map((row) => (
                  <li key={row.resident_id} className="rounded-xl border border-border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-base font-medium">{row.display_name}</p>
                        <p className="truncate text-xs text-text-secondary">{row.resident_id}</p>
                      </div>
                      <LevelBadge level={row.level} text={row.level_text} />
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
                      <div>
                        <dt className="text-xs text-text-secondary">p30（未校准）</dt>
                        <dd className="text-sm">{row.p30 !== null ? toPercent(row.p30) : '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-text-secondary">{BOARD_COPY.unreadColumn}</dt>
                        <dd className="text-sm">
                          <Badge tone={row.unread_alerts > 0 ? 'high' : 'neutral'}>
                            {row.unread_alerts}
                          </Badge>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-text-secondary">评估时间</dt>
                        <dd className="text-xs">{formatDateTime(row.assessed_at)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-text-secondary">下次复核</dt>
                        <dd className="text-xs">{formatDateTime(row.next_recheck_at)}</dd>
                      </div>
                    </dl>
                    {row.reason && (
                      <p className="mt-2 line-clamp-2 text-xs text-text-secondary">{row.reason}</p>
                    )}
                  </li>
                ))}
              </ul>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[860px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border text-sm text-text-secondary">
                      <th scope="col" className="px-3 py-2">居民</th>
                      <th scope="col" className="px-3 py-2">等级</th>
                      <th scope="col" className="px-3 py-2">{BOARD_COPY.p30Column}</th>
                      <th scope="col" className="px-3 py-2">评估时间</th>
                      <th scope="col" className="px-3 py-2">下次复核</th>
                      <th scope="col" className="px-3 py-2">{BOARD_COPY.unreadColumn}</th>
                      <th scope="col" className="px-3 py-2">{BOARD_COPY.reasonColumn}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row) => (
                      <tr key={row.resident_id} className="border-b border-border last:border-0">
                        <td className="px-3 py-3">
                          <p className="text-base font-medium">{row.display_name}</p>
                          <p className="text-xs text-text-secondary">{row.resident_id}</p>
                        </td>
                        <td className="px-3 py-3">
                          <LevelBadge level={row.level} text={row.level_text} />
                        </td>
                        <td className="px-3 py-3">
                          {row.p30 !== null ? (
                            <span className="text-base">
                              {toPercent(row.p30)}
                              <span className="ml-1 text-xs text-text-secondary">未校准</span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-3 py-3 text-sm">{formatDateTime(row.assessed_at)}</td>
                        <td className="px-3 py-3 text-sm">{formatDateTime(row.next_recheck_at)}</td>
                        <td className="px-3 py-3">
                          <Badge tone={row.unread_alerts > 0 ? 'high' : 'neutral'}>
                            {row.unread_alerts}
                          </Badge>
                        </td>
                        <td className="max-w-xs px-3 py-3 text-sm text-text-secondary">
                          <span className="line-clamp-2" title={row.reason ?? ''}>
                            {row.reason ?? '—'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}

            {boardQuery.data && boardQuery.data.count >= 200 && (
              <p className="mt-3 text-sm text-text-secondary">{BOARD_COPY.limitNote}</p>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
