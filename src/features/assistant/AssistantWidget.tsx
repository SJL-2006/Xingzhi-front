import { useQuery } from '@tanstack/react-query';
import { Bot, Sparkles, Utensils, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { assistantApi } from '@/api/assistant';
import { cn } from '@/lib/cn';
import type { AssistantMode } from '@/types/assistant';
import { ChatPanel } from './components/ChatPanel';
import { DietPanel } from './components/DietPanel';

type Tab = 'chat' | 'diet';

const DEFAULT_SUGGESTIONS = [
  '我的风险等级是什么意思？',
  '血糖多久测一次合适？',
  '心电报告怎么看？',
  '帮我看看下一步该做什么',
];

/**
 * 登录后的悬浮球：主面板 = 小知 AI 问答（支持语音输入/播报），副面板 = 饮食规划。
 * 挂在 AppLayout 外层容器，未登录页面（登录/注册）不会渲染。
 */
export function AssistantWidget() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('chat');

  const statusQuery = useQuery({
    queryKey: ['assistant', 'status'],
    queryFn: () => assistantApi.status(),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const status = statusQuery.data;
  // 状态接口失败时按本地知识库模式展示，保证悬浮球可用
  const mode: AssistantMode = status?.mode === 'llm' ? 'llm' : 'kb';
  const suggestions = status?.suggestions?.length ? status.suggestions : DEFAULT_SUGGESTIONS;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? '收起小知助手' : '打开小知助手'}
        aria-expanded={open}
        title={open ? '收起小知助手' : '小知 · 健康助手（AI 问答 + 饮食规划）'}
        className={cn(
          'fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-[45] flex h-14 w-14 items-center justify-center rounded-full text-white shadow-xl transition',
          'bg-gradient-to-br from-accent-500 to-accent-800 hover:scale-[1.04] active:scale-95',
          'lg:bottom-6 lg:right-6',
        )}
      >
        {open ? (
          <X className="h-6 w-6" aria-hidden />
        ) : (
          <Bot className="h-6 w-6" aria-hidden />
        )}
        {!open && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-risk-medium ring-2 ring-surface">
            <Sparkles className="h-2.5 w-2.5 text-white" aria-hidden />
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[44] bg-black/20 lg:hidden"
          aria-hidden
          onClick={() => setOpen(false)}
        />
      )}

      <section
        role="dialog"
        aria-modal="false"
        aria-label="小知健康助手"
        className={cn(
          'fixed z-[46] flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl',
          'inset-x-3 top-[76px] bottom-[max(1rem,env(safe-area-inset-bottom))]',
          'lg:inset-auto lg:bottom-24 lg:right-6 lg:top-auto lg:h-[min(640px,calc(100vh-9rem))] lg:w-[400px]',
          !open && 'hidden',
        )}
      >
        <header className="shrink-0 border-b border-border bg-gradient-to-r from-accent-50 to-surface px-4 pb-2.5 pt-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent-500 to-accent-800 text-white shadow">
              <Bot className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-text-primary">
                {status?.name ?? '小知'} · 健康助手
              </p>
              <p className="truncate text-[10px] text-text-secondary">
                {mode === 'llm'
                  ? `在线模型 ${status?.model || 'qwen-plus'} · 答案仅供健康参考`
                  : '本地知识库模式 · 仅答系统使用问题'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="关闭助手"
              className="tap-target flex h-9 w-9 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-muted"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <div className="patient-seg mt-2.5 w-full">
            <button
              type="button"
              data-active={tab === 'chat'}
              onClick={() => setTab('chat')}
              className="flex flex-1 items-center justify-center gap-1.5"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              智能问答
            </button>
            <button
              type="button"
              data-active={tab === 'diet'}
              onClick={() => setTab('diet')}
              className="flex flex-1 items-center justify-center gap-1.5"
            >
              <Utensils className="h-3.5 w-3.5" aria-hidden />
              饮食规划
            </button>
          </div>
        </header>

        {tab === 'chat' ? (
          <ChatPanel mode={mode} modelName={status?.model ?? ''} suggestions={suggestions} page={location.pathname} />
        ) : (
          <DietPanel />
        )}
      </section>
    </>
  );
}
