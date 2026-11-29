import { Skeleton } from '@/components/ui/Skeleton';

export function FullPageLoading({ label = '正在加载' }: { label?: string }) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 p-6" aria-busy="true">
      <p className="text-sm text-text-secondary">{label}…</p>
      <Skeleton className="h-10 w-56" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    </div>
  );
}
