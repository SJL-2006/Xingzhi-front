import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ErrorState } from '@/components/ui/ErrorState';
import { FullPageLoading } from '@/components/ui/FullPageLoading';
import { isAuthError, useMe } from '@/hooks/useMe';

export function RequireAuth() {
  const location = useLocation();
  const { data, isLoading, error, refetch, isFetching } = useMe();

  if (isLoading) return <FullPageLoading label="正在确认登录状态" />;

  if (error && !isAuthError(error)) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <ErrorState
          message={error instanceof Error ? error.message : '登录状态校验失败，请稍后重试'}
          onRetry={() => refetch()}
          isRetrying={isFetching}
        />
      </div>
    );
  }

  if (!data) {
    const next = location.pathname + location.search;
    return <Navigate to={'/login?next=' + encodeURIComponent(next)} replace />;
  }

  return <Outlet />;
}
