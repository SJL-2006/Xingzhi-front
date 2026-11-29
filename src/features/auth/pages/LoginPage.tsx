import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { CircleAlert, Clock, Droplet, Eye, EyeOff, HeartPulse } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { authApi } from '@/api/auth';
import { ApiError, errorMessage, resetUnauthorizedGuard } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { FullPageLoading } from '@/components/ui/FullPageLoading';
import { useCountdown } from '@/hooks/useCountdown';
import { useMe } from '@/hooks/useMe';
import { qk, queryClient } from '@/lib/query';
import { useAuthStore } from '@/store/auth';
import { AUTH_COPY } from '../copy';

const baseSchema = z.object({
  username: z.string().trim().min(1, '请输入账号'),
  password: z.string().min(1, '请输入密码'),
  password_confirm: z.string().optional(),
});

type FormValues = z.infer<typeof baseSchema>;

/**
 * 登录/注册共用一份 schema，通过 ref 读取当前模式。
 * useForm 只在首次读取 resolver，因此不能在切换模式时替换 schema。
 */
function buildResolver(isRegister: () => boolean): Resolver<FormValues> {
  return zodResolver(
    baseSchema.superRefine((values, context) => {
      if (!isRegister()) return;
      if (values.password.length < 8) {
        context.addIssue({ code: 'custom', path: ['password'], message: '密码长度至少 8 位' });
      }
      if (!values.password_confirm) {
        context.addIssue({
          code: 'custom',
          path: ['password_confirm'],
          message: '请再次输入密码',
        });
      } else if (values.password_confirm !== values.password) {
        context.addIssue({
          code: 'custom',
          path: ['password_confirm'],
          message: '两次输入的密码不一致',
        });
      }
    }),
  ) as Resolver<FormValues>;
}

function safeNext(raw: string | null): string {
  if (!raw) return '/';
  if (!raw.startsWith('/') || raw.startsWith('//')) return '/';
  return raw;
}

export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const setUser = useAuthStore((state) => state.setUser);
  const me = useMe();
  const cooldown = useCountdown();
  const next = safeNext(searchParams.get('next'));
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const resolver = useMemo(() => buildResolver(() => modeRef.current === 'register'), []);

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    reset,
    getValues,
    formState: { errors },
  } = useForm<FormValues>({
    resolver,
    defaultValues: { username: '', password: '', password_confirm: '' },
  });

  useEffect(() => {
    clearErrors('root');
  }, [mode, clearErrors]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      mode === 'login'
        ? authApi.login(values.username, values.password)
        : authApi.register(values.username, values.password, values.password_confirm ?? ''),
    onSuccess: (result) => {
      resetUnauthorizedGuard();
      setUser(result.user);
      queryClient.setQueryData(qk.me, result.user);
      navigate(next, { replace: true });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.kind === 'throttle') {
        cooldown.start(error.retryAfter ?? 60);
      }
      setError('root', { message: errorMessage(error) });
      // 接口文档 4.1：登录失败时清空密码，保留账号方便重试
      reset({ ...getValues(), password: '', password_confirm: '' });
    },
  });

  useEffect(() => {
    if (me.data) navigate(next, { replace: true });
  }, [me.data, navigate, next]);

  if (me.isLoading) return <FullPageLoading label="正在确认登录状态" />;
  if (me.data) return <Navigate to={next} replace />;

  const isRegister = mode === 'register';
  const isBlocked = mutation.isPending || cooldown.isCounting;

  return (
    <div className="login-page-bg relative min-h-screen overflow-hidden">
      <div className="relative mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-6 py-8 lg:grid lg:min-h-screen lg:grid-cols-[minmax(0,1fr)_408px] lg:grid-rows-[1fr_auto] lg:gap-x-12 lg:px-[72px] lg:pb-6 lg:pt-[54px]">
        {/* 品牌侧：铺满页面，两种病纵向排列 */}
        <div className="relative z-10 lg:flex lg:h-full lg:flex-col">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-[15px] bg-accent-600 text-white shadow-md">
              <HeartPulse className="h-6 w-6" aria-hidden />
            </span>
            <span className="text-xl font-bold text-text-primary">{AUTH_COPY.appName}</span>
          </div>

          <div className="mt-10 lg:mt-[88px]">
            <h1 className="text-[32px] font-bold leading-[1.28] tracking-wide text-text-primary sm:text-[40px] lg:text-[42px] xl:text-[52px]">
              {AUTH_COPY.headlineLine1}
              <br />
              {AUTH_COPY.headlineLine2}
            </h1>
            <p className="mt-4 text-lg text-text-secondary lg:mt-[18px] lg:text-[19px]">
              {AUTH_COPY.platformSubtitle}
            </p>
          </div>

          {/* 移动端紧凑标签 */}
          <div className="mt-5 flex flex-wrap gap-2 lg:hidden">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-sm font-medium text-text-primary">
              <Droplet className="h-4 w-4" style={{ color: 'var(--risk-medium)' }} aria-hidden />
              {AUTH_COPY.mobileChipDiabetes}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-sm font-medium text-text-primary">
              <HeartPulse className="h-4 w-4 text-accent-700" aria-hidden />
              {AUTH_COPY.mobileChipAf}
            </span>
          </div>

          {/* 桌面端：两种病纵向排列的大卡 */}
          <div className="mt-8 hidden max-w-[580px] flex-col gap-[18px] lg:mt-[46px] lg:flex">
            <div className="flex min-h-[132px] items-start gap-4 rounded-2xl border border-white bg-white/90 p-6 shadow-lg">
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[17px]"
                style={{
                  backgroundColor: 'var(--risk-medium-soft)',
                  color: 'var(--risk-medium)',
                }}
              >
                <Droplet className="h-7 w-7" aria-hidden />
              </span>
              <div>
                <p className="text-xl font-bold leading-snug text-text-primary">
                  {AUTH_COPY.featureDiabetesTitle}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  {AUTH_COPY.featureDiabetesDesc}
                </p>
              </div>
            </div>

            <div className="flex min-h-[132px] items-start gap-4 rounded-2xl border border-white bg-white/90 p-6 shadow-lg">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[17px] bg-accent-100 text-accent-700">
                <HeartPulse className="h-7 w-7" aria-hidden />
              </span>
              <div>
                <p className="text-xl font-bold leading-snug text-text-primary">
                  {AUTH_COPY.featureAfTitle}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  {AUTH_COPY.featureAfDesc}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-auto hidden pt-10 lg:block">
            <svg
              viewBox="0 0 880 64"
              className="h-[62px] w-full max-w-[880px]"
              preserveAspectRatio="none"
              aria-hidden
            >
              <path
                d="M0 34 H380 l14 -16 l10 34 l12 -50 l10 56 l10 -24 H880"
                fill="none"
                stroke="var(--accent-500)"
                strokeOpacity="0.6"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
        </div>

        {/* 右侧小尺寸登录卡：悬浮在全屏背景上 */}
        <div className="relative z-20 mx-auto mt-8 w-full max-w-[430px] lg:mt-0 lg:flex lg:w-[408px] lg:items-center">
          <div className="login-form-card w-full px-7 py-8 lg:px-[34px] lg:py-[38px]">
            <p className="text-sm font-bold tracking-wide text-accent-700">
              {isRegister ? AUTH_COPY.eyebrowRegister : AUTH_COPY.eyebrowLogin}
            </p>
            <h2 className="mt-1.5 text-3xl font-bold leading-tight text-text-primary">
              {isRegister ? AUTH_COPY.welcomeRegister : AUTH_COPY.welcomeLogin}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
              {isRegister ? AUTH_COPY.registerHint : AUTH_COPY.loginHint}
            </p>

            <form
              className="mt-6 space-y-4"
              onSubmit={handleSubmit((values) => mutation.mutate(values))}
              noValidate
            >
              <Field
                label={AUTH_COPY.username}
                htmlFor="username"
                error={errors.username?.message}
                required
              >
                <div className="login-input">
                  <input
                    id="username"
                    autoComplete="username"
                    placeholder={AUTH_COPY.accountPlaceholder}
                    aria-invalid={Boolean(errors.username) || undefined}
                    {...register('username')}
                  />
                </div>
              </Field>

              <Field
                label={AUTH_COPY.password}
                htmlFor="password"
                error={errors.password?.message}
                required
              >
                <div className="login-input">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    placeholder={AUTH_COPY.passwordPlaceholder}
                    aria-invalid={Boolean(errors.password) || undefined}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? AUTH_COPY.passwordHide : AUTH_COPY.passwordShow}
                    aria-pressed={showPassword}
                    className="tap-target mr-1.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-[11px] text-text-secondary transition hover:bg-accent-50 hover:text-accent-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" aria-hidden />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden />
                    )}
                  </button>
                </div>
              </Field>

              {isRegister && (
                <Field
                  label={AUTH_COPY.passwordConfirm}
                  htmlFor="password_confirm"
                  error={errors.password_confirm?.message}
                  required
                >
                  <div className="login-input">
                    <input
                      id="password_confirm"
                      type="password"
                      autoComplete="new-password"
                      placeholder={AUTH_COPY.confirmPlaceholder}
                      aria-invalid={Boolean(errors.password_confirm) || undefined}
                      {...register('password_confirm')}
                    />
                  </div>
                </Field>
              )}

              {cooldown.isCounting && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm"
                  style={{
                    backgroundColor: 'var(--risk-medium-soft)',
                    color: 'var(--risk-medium)',
                  }}
                >
                  <Clock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                  <span>
                    {AUTH_COPY.cooldownPrefix} {cooldown.remaining} {AUTH_COPY.cooldownSuffix}
                  </span>
                </div>
              )}

              {errors.root?.message && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm"
                  style={{ backgroundColor: 'var(--risk-high-soft)', color: 'var(--risk-high)' }}
                >
                  <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                  <span>{errors.root.message}</span>
                </div>
              )}

              <Button
                type="submit"
                variant="accent"
                fullWidth
                size="lg"
                className="mt-2 h-[58px] text-lg"
                isLoading={mutation.isPending}
                disabled={isBlocked}
              >
                {isRegister ? AUTH_COPY.registerSubmit : AUTH_COPY.loginSubmit}
                {cooldown.isCounting ? `（${cooldown.remaining}s）` : ''}
              </Button>
            </form>

            <button
              type="button"
              className="tap-target mt-4 w-full text-center text-sm text-accent-700 hover:underline"
              onClick={() => setMode(isRegister ? 'login' : 'register')}
            >
              {isRegister ? AUTH_COPY.switchToLogin : AUTH_COPY.switchToRegister}
            </button>
          </div>
        </div>

        <footer className="mt-auto px-4 pt-8 text-center text-sm text-text-secondary lg:col-span-2 lg:row-start-2 lg:mt-0 lg:pt-6">
          {AUTH_COPY.footerNote}
        </footer>
      </div>
    </div>
  );
}
