import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export const inputClass =
  'tap-target w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base text-text-primary placeholder:text-text-secondary focus:border-focus';

interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}

export function Field({ label, htmlFor, hint, error, required = false, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-base font-medium text-text-primary">
        {label}
        {required && (
          <span className="ml-1 text-risk-high" aria-hidden>
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && <p className="text-sm text-text-secondary">{hint}</p>}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="text-sm text-risk-high">
          {error}
        </p>
      )}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

/**
 * 必须 forwardRef：react-hook-form 的 register 依赖 ref 读取字段值，
 * 函数组件不转发 ref 会导致校验永远拿到 undefined（浏览器冒烟曾因此登录失败）。
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid = false, className, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(inputClass, invalid && 'border-risk-high', className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
});

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { invalid = false, className, ...rest },
  ref,
) {
  return (
    <textarea
      ref={ref}
      className={cn(inputClass, 'min-h-[120px]', invalid && 'border-risk-high', className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
});

interface SwitchRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function SwitchRow({ label, description, checked, onChange, disabled }: SwitchRowProps) {
  return (
    <label className="flex min-h-[44px] items-start justify-between gap-4 py-1">
      <span>
        <span className="block text-base text-text-primary">{label}</span>
        {description && <span className="block text-sm text-text-secondary">{description}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-6 w-11 shrink-0 cursor-pointer accent-[var(--focus)]"
      />
    </label>
  );
}
