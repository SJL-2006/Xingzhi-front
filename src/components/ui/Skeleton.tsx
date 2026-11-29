import { cn } from '@/lib/cn';

interface SkeletonProps {
  className?: string;
}

/** 首屏骨架屏（守则 8.2），不要用全屏 spinner。 */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      role="status"
      aria-label="加载中"
      className={cn('animate-pulse rounded-md bg-surface-muted', className)}
    />
  );
}

export function SkeletonLines({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton
          key={index}
          className={cn('h-4', index === lines - 1 ? 'w-2/3' : 'w-full')}
        />
      ))}
    </div>
  );
}
