import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'accent';
type Size = 'md' | 'lg' | 'sm';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  isLoading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
}

const VARIANT_CLASS: Record<Variant, string> = {
  primary:
    'bg-gradient-to-r from-accent-600 to-accent-700 text-white border border-transparent hover:opacity-95',
  secondary: 'bg-surface text-text-primary border border-border hover:bg-surface-muted',
  danger: 'bg-risk-high text-white hover:opacity-90 border border-transparent',
  ghost: 'bg-transparent text-text-primary border border-transparent hover:bg-surface-muted',
  accent:
    'bg-gradient-to-r from-accent-600 to-accent-700 text-white border border-transparent hover:opacity-95',
};

const SIZE_CLASS: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2.5 text-base',
  lg: 'px-5 py-3 text-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  leftIcon,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      // 守则 8.4：提交按钮点击后立即禁用，直到返回
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className={cn(
        'tap-target inline-flex items-center justify-center gap-2 rounded-lg font-medium transition',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANT_CLASS[variant],
        SIZE_CLASS[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {isLoading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : leftIcon}
      {children}
    </button>
  );
}
