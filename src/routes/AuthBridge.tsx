import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { setUnauthorizedHandler } from '@/api/client';
import { queryClient, qk } from '@/lib/query';
import { useAuthStore } from '@/store/auth';

/**
 * 全局 401 / 302-HTML 拦截（守则 6.2）：
 * 清用户态 → 跳 /login?next=当前路径，且只跳一次（client.ts 内有防循环标志）。
 */
export function AuthBridge() {
  const navigate = useNavigate();

  useEffect(() => {
    setUnauthorizedHandler(() => {
      useAuthStore.getState().clear();
      queryClient.setQueryData(qk.me, null);
      const current = window.location.pathname + window.location.search;
      if (window.location.pathname === '/login') return;
      navigate('/login?next=' + encodeURIComponent(current), { replace: true });
    });
    return () => setUnauthorizedHandler(null);
  }, [navigate]);

  return <Outlet />;
}
