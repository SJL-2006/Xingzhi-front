import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import { authApi } from '@/api/auth';
import { qk } from '@/lib/query';
import { useAuthStore } from '@/store/auth';

/** 当前用户：应用启动/进入受保护路由时调用一次（接口文档 4.4）。 */
export function useMe() {
  const setUser = useAuthStore((state) => state.setUser);
  const clear = useAuthStore((state) => state.clear);

  return useQuery({
    queryKey: qk.me,
    queryFn: async () => {
      const result = await authApi.me();
      setUser(result.user);
      return result.user;
    },
    retry: false,
    staleTime: 5 * 60_000,
    meta: { clearOnAuthError: () => clear() },
  });
}

export function isAuthError(error: unknown): boolean {
  return error instanceof ApiError && error.kind === 'auth';
}
