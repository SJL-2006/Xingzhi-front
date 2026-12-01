import { useMutation, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import {
  Activity,
  Bell,
  ChevronRight,
  Droplet,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  ShieldAlert,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { alertsApi } from '@/api/alerts';
import { authApi } from '@/api/auth';
import { glucoseApi } from '@/api/glucose';
import { Button } from '@/components/ui/Button';
import { AssistantWidget } from '@/features/assistant/AssistantWidget';
import { cn } from '@/lib/cn';
import { qk, queryClient } from '@/lib/query';
import { useAuthStore } from '@/store/auth';
import type { GlucoseHistory } from '@/types/api';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  hash?: string;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: '我的健康',
    items: [
      { to: '/', label: '健康总览', icon: LayoutDashboard, end: true },
      { to: '/glucose', label: '血糖记录', icon: Droplet },
      { to: '/ecg', label: '心电记录', icon: Activity },
    ],
  },
  {
    label: '健康管理',
    items: [
      { to: '/risk', label: '风险提示', icon: ShieldAlert },
      { to: '/alerts', label: '提醒中心', icon: Bell },
    ],
  },
  {
    label: '服务',
    items: [{ to: '/feedback', label: '意见反馈', icon: MessageSquare }],
  },
];

const PAGE_TITLES: Record<string, string> = {
  '/': '健康总览',
  '/risk': '风险提示',
  '/glucose': '血糖记录',
  '/ecg': '心电记录',
  '/recheck': '健康计划',
  '/alerts': '提醒中心',
  '/board': '机构看板',
  '/feedback': '意见反馈',
};

function countRecordDays(history: GlucoseHistory | undefined): number {
  if (!history) return 0;
  const cutoff = dayjs().subtract(6, 'day').startOf('day');
  const days = history.time
    .map((time) => dayjs(time))
    .filter((time) => time.isValid() && !time.isBefore(cutoff))
    .map((time) => time.format('YYYY-MM-DD'));
  return Math.min(new Set(days).size, 7);
}

function SidebarNav({
  onNavigate,
  unread,
  recordDays,
}: {
  onNavigate?: () => void;
  unread: number;
  recordDays: number;
}) {
  const user = useAuthStore((state) => state.user);
  const avatarText = user?.username ? user.username.slice(0, 1).toUpperCase() : '—';
  const subtitle =
    user?.is_staff || user?.is_superuser ? '健康管理 · 机构账号' : '糖尿病 · 房颤管理';
  const recordPercent = Math.min(100, Math.round((recordDays / 7) * 100));

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-4 pb-5 pt-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-gradient-to-br from-accent-500 to-accent-800 text-white shadow-lg">
          <HeartPulse className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold leading-tight text-text-primary">
            慢病智能预警
          </p>
          <p className="mt-0.5 text-[10px] tracking-[0.16em] text-text-secondary">XINGZHI CARE</p>
        </div>
      </div>

      <nav aria-label="主导航" className="flex-1 overflow-y-auto px-2 pb-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-4">
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-text-secondary">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const itemClass = cn(
                  'flex min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition',
                  'text-text-secondary hover:bg-accent-50 hover:text-text-primary',
                );

                if (item.hash) {
                  return (
                    <li key={`${item.to}${item.hash}`}>
                      <Link
                        to={{ pathname: item.to, hash: item.hash }}
                        onClick={onNavigate}
                        className={itemClass}
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                        {item.label}
                      </Link>
                    </li>
                  );
                }

                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          itemClass,
                          isActive &&
                            'bg-surface font-semibold text-accent-700 shadow-sm ring-1 ring-white',
                        )
                      }
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                      {item.label}
                      {item.to === '/alerts' && unread > 0 && (
                        <span
                          className="ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--risk-high-soft)',
                            color: 'var(--risk-high)',
                          }}
                        >
                          {unread}
                        </span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mx-2 rounded-2xl border border-white/80 bg-surface p-3 shadow-sm">
        <div className="flex items-center justify-between text-[10px] font-medium tracking-wide text-text-secondary">
          <span>本周记录</span>
          <span>{recordDays} / 7 天</span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-2xl font-bold leading-none text-text-primary">{recordDays}</span>
          <span className="text-xs text-text-secondary">天已记录</span>
        </div>
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--accent-100)' }}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent-600 to-accent-500"
            style={{ width: `${recordPercent}%` }}
          />
        </div>
        <p className="mt-2 text-[10px] text-text-secondary">
          {recordDays >= 7 ? '本周目标已完成' : `再记录 ${7 - recordDays} 天，完成本周目标`}
        </p>
      </div>

      <p className="px-4 py-3 text-[10px] leading-relaxed text-text-secondary">
        本系统仅用于健康辅助筛查，不能替代医生诊断。
      </p>

      <div className="flex items-center gap-2.5 border-t border-white/80 px-3 pt-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-100 to-accent-200 text-sm font-bold text-accent-800 ring-1 ring-white">
          {avatarText}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-text-primary">
            {user?.username ?? '未登录'}
          </p>
          <p className="truncate text-[10px] text-text-secondary">{subtitle}</p>
        </div>
        <ChevronRight className="ml-auto h-4 w-4 text-text-secondary" aria-hidden />
      </div>
    </div>
  );
}

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const user = useAuthStore((state) => state.user);
  const clear = useAuthStore((state) => state.clear);

  const alertsQuery = useQuery({
    queryKey: qk.alerts,
    queryFn: () => alertsApi.list(),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const glucoseQuery = useQuery({
    queryKey: qk.glucoseHistory,
    queryFn: () => glucoseApi.history(),
    staleTime: 5 * 60_000,
  });

  const unread = alertsQuery.data?.unread ?? 0;
  const recordDays = useMemo(() => countRecordDays(glucoseQuery.data), [glucoseQuery.data]);

  const logout = useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => {
      clear();
      queryClient.removeQueries();
      navigate('/login', { replace: true });
    },
  });

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    // 抽屉打开时锁定背景滚动，避免手指滑动穿透
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  const currentTitle = PAGE_TITLES[location.pathname] ?? '健康总览';
  const avatarText = user?.username ? user.username.slice(0, 1).toUpperCase() : '—';
  const roleText =
    user?.is_staff || user?.is_superuser ? '健康管理 · 机构账号' : '糖尿病 · 房颤管理';

  return (
    <div className="patient-shell min-h-screen">
      <div className="flex min-h-screen gap-3 p-0 lg:p-3">
        <aside className="patient-sidebar hidden w-[236px] shrink-0 lg:sticky lg:top-3 lg:flex lg:h-[calc(100vh-1.5rem)] lg:flex-col lg:rounded-[24px]">
          <SidebarNav unread={unread} recordDays={recordDays} />
        </aside>

        <div className="patient-main flex min-w-0 flex-1 flex-col lg:h-[calc(100vh-1.5rem)] lg:overflow-y-auto lg:rounded-[26px]">
          <header
            className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-white/60 px-4 backdrop-blur sm:h-16 lg:px-6"
            style={{ backgroundColor: 'rgb(255 255 255 / 82%)' }}
          >
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="打开导航菜单"
              className="tap-target flex items-center justify-center rounded-xl text-text-primary hover:bg-accent-50 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-xs text-text-secondary">
              <span className="hidden sm:inline">我的健康</span>
              <ChevronRight className="hidden h-3.5 w-3.5 sm:block" aria-hidden />
              <span className="truncate text-sm font-semibold text-text-primary">
                {currentTitle}
              </span>
            </div>

            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <Link
                to="/glucose"
                className="tap-target hidden items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium text-accent-700 transition hover:bg-accent-50 sm:inline-flex"
              >
                <Droplet className="h-4 w-4" aria-hidden />
                记录血糖
              </Link>

              <Link
                to="/alerts"
                aria-label={unread > 0 ? `提醒中心，${unread} 条未读` : '提醒中心'}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-text-secondary transition hover:bg-accent-50"
              >
                <Bell className="h-4 w-4" aria-hidden />
                {unread > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-risk-high ring-2 ring-surface" />
                )}
              </Link>

              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-accent-100 to-accent-200 text-sm font-bold text-accent-800 ring-1 ring-white">
                  {avatarText}
                </span>
                <div className="hidden text-right sm:block">
                  <p className="max-w-[9rem] truncate text-sm font-medium leading-tight text-text-primary">
                    {user?.username ?? '未知用户'}
                  </p>
                  <p className="text-[10px] text-text-secondary">{roleText}</p>
                </div>
              </div>

              <Button
                variant="ghost"
                size="sm"
                leftIcon={<LogOut className="h-4 w-4" aria-hidden />}
                onClick={() => logout.mutate()}
                isLoading={logout.isPending}
              >
                <span className="hidden sm:inline">退出</span>
              </Button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:py-5 lg:px-6 lg:py-6 lg:pb-6">
            <Outlet />
          </main>
        </div>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-black/30"
            aria-hidden
            onClick={() => setMenuOpen(false)}
          />
          <aside className="patient-sidebar absolute inset-y-0 left-0 flex w-[280px] max-w-[84vw] flex-col rounded-r-[24px] shadow-xl">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="关闭导航菜单"
              className="tap-target absolute right-2 top-2 z-10 flex items-center justify-center rounded-xl text-text-secondary hover:bg-accent-50"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
            <SidebarNav
              onNavigate={() => setMenuOpen(false)}
              unread={unread}
              recordDays={recordDays}
            />
          </aside>
        </div>
      )}

      <AssistantWidget />
    </div>
  );
}
