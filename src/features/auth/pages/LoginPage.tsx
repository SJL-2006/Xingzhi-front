import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { CircleAlert, Clock, Eye, EyeOff, HeartPulse } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { authApi } from '@/api/auth';
import { ApiError, errorMessage, resetUnauthorizedGuard } from '@/api/client';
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
    <div className="login-page-bg relative flex min-h-screen flex-col overflow-hidden">
      {/* 左上 Logo + 应用名 */}
      <header className="relative z-20 flex items-center gap-3 px-6 pt-6 sm:px-8 sm:pt-8 lg:px-14 lg:pt-10 animate-[fadeUp_0.6s_ease-out] 2xl:px-20">
        <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-accent-600 text-white shadow-md shadow-accent-600/20 transition-transform hover:scale-105 2xl:h-14 2xl:w-14 min-[1920px]:h-16 min-[1920px]:w-16">
          <HeartPulse className="h-6 w-6 2xl:h-7 2xl:w-7 min-[1920px]:h-8 min-[1920px]:w-8" aria-hidden />
        </span>
        <span className="text-[17px] font-semibold tracking-wide text-text-primary/90 lg:text-[18px] 2xl:text-[20px] min-[1920px]:text-[22px]">
          {AUTH_COPY.appName}
        </span>
      </header>

      {/* 柔和装饰圆 */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-[-200px] top-[-140px] h-[480px] w-[480px] rounded-full opacity-50 blur-3xl lg:left-[-120px] lg:top-[-80px] 2xl:left-[-100px] 2xl:top-[-60px]"
        style={{ background: 'radial-gradient(circle, rgb(112 200 168 / 55%) 0%, transparent 70%)' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[-120px] right-[-160px] h-[420px] w-[420px] rounded-full opacity-40 blur-3xl lg:bottom-[-80px] lg:right-[-100px]"
        style={{ background: 'radial-gradient(circle, rgb(255 226 184 / 60%) 0%, transparent 70%)' }}
      />

      {/* 主内容区：垂直居中 */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 sm:px-6">
        {/* 品牌标题 */}
        <div className="text-center animate-[fadeUp_0.7s_ease-out_0.1s_both]">
          <h1 className="text-[31px] font-bold leading-[1.22] tracking-[-0.01em] text-text-primary [text-wrap:balance] sm:text-[48px] sm:leading-[1.2] lg:text-[56px] xl:text-[68px] 2xl:text-[80px] min-[1920px]:text-[92px]">
            {AUTH_COPY.headlineLine1}
            <br />
            <span className="bg-gradient-to-r from-accent-700 via-accent-600 to-accent-500 bg-clip-text text-transparent">
              {AUTH_COPY.headlineLine2}
            </span>
          </h1>
          <p className="mt-3 text-sm text-text-secondary sm:mt-5 sm:text-[15px] lg:mt-6 lg:text-[17px] 2xl:text-[19px] min-[1920px]:text-[22px]">
            {AUTH_COPY.platformSubtitle}
          </p>
        </div>

        {/* 毛玻璃登录卡 */}
        <div className="mt-7 w-full max-w-[440px] animate-[fadeUp_0.8s_ease-out_0.25s_both] sm:mt-10 lg:mt-14 2xl:mt-16 min-[1920px]:mt-20">
          <div className="login-glass-card w-full px-6 py-7 transition-all duration-400 hover:-translate-y-0.5 sm:px-8 sm:py-9 2xl:w-[520px] 2xl:px-12 2xl:py-12 lg:mx-auto min-[1920px]:w-[580px] min-[1920px]:px-16 min-[1920px]:py-[60px]">
            <p className="text-[13px] font-semibold tracking-[0.14em] text-accent-700 2xl:text-[14px] min-[1920px]:text-[16px]">
              {isRegister ? AUTH_COPY.eyebrowRegister : AUTH_COPY.eyebrowLogin}
            </p>
            <h2 className="mt-2 text-[26px] font-bold leading-tight text-text-primary sm:text-[30px] 2xl:text-[36px] min-[1920px]:text-[44px]">
              {isRegister ? AUTH_COPY.welcomeRegister : AUTH_COPY.welcomeLogin}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-text-secondary 2xl:text-[14px] min-[1920px]:text-[16px]">
              {isRegister ? AUTH_COPY.registerHint : AUTH_COPY.loginHint}
            </p>

            <form
              className="mt-5 space-y-4 2xl:mt-8 2xl:space-y-5 min-[1920px]:mt-9 min-[1920px]:space-y-6 sm:mt-6 sm:space-y-4.5"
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
                    className="tap-target mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-all duration-200 hover:bg-accent-50 hover:text-accent-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4.5 w-4.5" aria-hidden />
                    ) : (
                      <Eye className="h-4.5 w-4.5" aria-hidden />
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

              <button
                type="submit"
                disabled={isBlocked}
                className="login-submit-btn mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-accent-600 to-accent-700 px-5 py-3.5 text-[15px] font-semibold text-white shadow-[0_6px_20px_-6px_rgb(31_107_87_/_50%)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-10px_rgb(31_107_87_/_60%)] active:translate-y-0 active:shadow-[0_4px_14px_-4px_rgb(31_107_87_/_45%)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 2xl:py-4 2xl:text-[16px] min-[1920px]:py-[22px] min-[1920px]:text-[17px]"
              >
                {mutation.isPending ? (
                  <>
                    <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
                      <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    请稍候…
                  </>
                ) : isRegister ? (
                  <>
                    {AUTH_COPY.registerSubmit}
                    {cooldown.isCounting ? `（${cooldown.remaining}s）` : ''}
                  </>
                ) : (
                  <>
                    {AUTH_COPY.loginSubmit}
                    {cooldown.isCounting ? `（${cooldown.remaining}s）` : ''}
                  </>
                )}
              </button>
            </form>

            <button
              type="button"
              className="tap-target mt-4 w-full text-center text-[13px] text-text-secondary transition-colors hover:text-accent-700 hover:underline underline-offset-4"
              onClick={() => setMode(isRegister ? 'login' : 'register')}
            >
              {isRegister ? AUTH_COPY.switchToLogin : AUTH_COPY.switchToRegister}
            </button>
          </div>
        </div>
      </main>

      {/* 底部心电波形 */}
      <footer className="relative z-10 flex flex-col items-center pb-8 text-center lg:pb-12">
        <svg
          viewBox="0 0 1400 64"
          className="h-12 w-full max-w-[700px] opacity-35 sm:h-[56px] lg:h-[64px] 2xl:h-[72px] min-[1920px]:h-[84px] animate-[fadeUp_0.9s_ease-out_0.5s_both]"
          preserveAspectRatio="none"
          aria-hidden
        >
          <path
            d="M0 34 H600 l20 -22 l14 44 l16 -58 l14 64 l14 -28 H1400"
            fill="none"
            stroke="var(--accent-600)"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <p className="mt-5 text-[12px] text-text-secondary/60 2xl:text-[13px]">
          {AUTH_COPY.footerNote}
        </p>
      </footer>
    </div>
  );
}
