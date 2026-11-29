import { useMutation } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  Building2,
  ChevronRight,
  ClipboardCheck,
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
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '@/api/auth';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { queryClient } from '@/lib/query';
import { useAuthStore } from '@/store/auth';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: '数据概览',
    items: [
      { to: '/', label: '健康总览', icon: LayoutDashboard, end: true },
      { to: '/risk', label: '风险中心', icon: ShieldAlert },
    ],
  },
  {
    label: '监测管理',
    items: [
      { to: '/glucose', label: '血糖管理', icon: Droplet },
      { to: '/ecg', label: '心电监测', icon: Activity },
    ],
  },
  {
    label: '待办与告警',
    items: [
      { to: '/recheck', label: '复核任务', icon: ClipboardCheck },
      { to: '/alerts', label: '告警与设置', icon: Bell },
    ],
  },
  {
    label: '机构与反馈',
    items: [
      { to: '/board', label: '机构看板', icon: Building2 },
      { to: '/feedback', label: '意见反馈', icon: MessageSquare },
    ],
  },
];

const PAGE_TITLES: Record<string, string> = {
  '/': '健康总览',
  '/risk': '风险中心',
  '/glucose': '血糖管理',
  '/ecg': '心电监测',
  '/recheck': '复核任务',
  '/alerts': '告警与设置',
  '/board': '机构看板',
  '/feedback': '意见反馈',
};

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-accent-600 text-white">
          <HeartPulse className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="truncate text-base font-bold leading-tight text-text-primary">
            慢病智能预警
          </p>
          <p className="text-xs text-text-secondary">筛查辅助工具</p>
        </div>
      </div>

      <nav aria-label="主导航" className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-xs font-medium text-text-secondary">{group.label}</p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-base transition',
                          isActive
                            ? 'bg-accent-100 font-medium text-accent-700'
                            : 'text-text-secondary hover:bg-white/70 hover:text-text-primary',
                        )
                      }
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                      {item.label}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border px-5 py-4">
        <p className="text-xs leading-relaxed text-text-secondary">
          本系统仅为筛查辅助工具，不能替代医院临床诊断。
        </p>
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
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const currentTitle = PAGE_TITLES[location.pathname] ?? '健康总览';
  const role = user?.is_staff || user?.is_superuser ? '管理员' : '普通用户';
  const avatarText = user?.username ? user.username.slice(0, 1).toUpperCase() : '—';

  return (
    <div className="app-bg min-h-screen">
      <div className="lg:flex lg:min-h-screen">
        <aside className="app-sidebar hidden w-[232px] shrink-0 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
          <SidebarNav />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="app-header sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border px-4 lg:px-8">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="打开导航菜单"
              className="tap-target flex items-center justify-center rounded-lg text-text-primary hover:bg-white/70 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-sm text-text-secondary">
              <span className="hidden sm:inline">慢病管理</span>
              <ChevronRight className="hidden h-4 w-4 sm:block" aria-hidden />
              <span className="truncate text-base font-medium text-text-primary">
                {currentTitle}
              </span>
            </div>

            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-sm font-bold text-text-secondary ring-1 ring-border">
                  {avatarText}
                </span>
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-medium leading-tight text-text-primary">
                    {user?.username ?? '未知用户'}
                  </p>
                  <p className="text-xs text-text-secondary">{role}</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<LogOut className="h-4 w-4" aria-hidden />}
                onClick={() => logout.mutate()}
                isLoading={logout.isPending}
              >
                退出
              </Button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 lg:px-8 lg:py-7">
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
          <aside className="app-sidebar absolute inset-y-0 left-0 flex w-[268px] max-w-[82vw] flex-col shadow-xl">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="关闭导航菜单"
              className="tap-target absolute right-2 top-2 flex items-center justify-center rounded-lg text-text-secondary hover:bg-white/70"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
            <SidebarNav onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}
    </div>
  );
}
