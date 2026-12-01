import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { FullPageLoading } from '@/components/ui/FullPageLoading';
import { AuthBridge } from './AuthBridge';
import { RequireAuth } from './RequireAuth';

// 每个一级页面 React.lazy 路由分割（守则 10）
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
const GlucosePage = lazy(() => import('@/features/glucose/pages/GlucosePage'));
const EcgPage = lazy(() => import('@/features/ecg/pages/EcgPage'));
const RiskPage = lazy(() => import('@/features/risk/pages/RiskPage'));
const RecheckPage = lazy(() => import('@/features/recheck/pages/RecheckPage'));
const BoardPage = lazy(() => import('@/features/board/pages/BoardPage'));
const AlertsPage = lazy(() => import('@/features/alerts/pages/AlertsPage'));
const FeedbackPage = lazy(() => import('@/features/feedback/pages/FeedbackPage'));

function page(element: ReactNode) {
  return <Suspense fallback={<FullPageLoading />}>{element}</Suspense>;
}

// 生产部署在 /app/ 下（vite base=/app/），路由必须带同样的 basename，否则刷新 404。
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

export const router = createBrowserRouter(
  [
  {
    element: <AuthBridge />,
    children: [
      { path: '/login', element: page(<LoginPage />) },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { index: true, element: page(<DashboardPage />) },
              { path: 'glucose', element: page(<GlucosePage />) },
              { path: 'ecg', element: page(<EcgPage />) },
              { path: 'risk', element: page(<RiskPage />) },
              { path: 'recheck', element: page(<RecheckPage />) },
              { path: 'board', element: page(<BoardPage />) },
              { path: 'alerts', element: page(<AlertsPage />) },
              { path: 'feedback', element: page(<FeedbackPage />) },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
  ],
  { basename },
);
