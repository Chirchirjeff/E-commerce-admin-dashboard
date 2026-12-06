'use client';

/*
 * Admin Login Page
 *
 * Two-step flow:
 *   1. Credentials  → POST /auth/admin/login         → { otpRequired: true, email }
 *   2. 6-digit OTP  → POST /auth/admin/login/verify  → { access_token, admin, permissions }
 *
 * The OTP step follows the same pattern as forgot-password: a single
 * <input> that auto-submits on the 6th digit, with a 60-second resend
 * cooldown and a "use a different email" escape hatch.
 */

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Clock, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/ui/password-input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth, getDefaultRoute } from '@/contexts/AuthContext';
import { useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';

const CODE_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;

function formatCountdown(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  if (m > 0 && s > 0) return `${m} min ${s} sec`;
  if (m > 0) return `${m} minute${m > 1 ? 's' : ''}`;
  return `${s} second${s !== 1 ? 's' : ''}`;
}

export default function LoginPage() {
  // useSearchParams() needs a Suspense boundary for static prerendering.
  return (
    <React.Suspense fallback={null}>
      <LoginFlow />
    </React.Suspense>
  );
}

type Step = 'credentials' | 'otp';

function LoginFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const justReset = searchParams.get('reset') === '1';
  const { login, verifyOtp, loading: authLoading, admin, permissions } = useAuth();

  // ── step state ───────────────────────────────────────────────────────────
  const [step, setStep] = React.useState<Step>('credentials');
  const [otpEmail, setOtpEmail] = React.useState('');

  // ── form state ───────────────────────────────────────────────────────────
  const [formData, setFormData] = React.useState({ email: '', password: '' });
  const [otp, setOtp] = React.useState('');

  // ── UI state ─────────────────────────────────────────────────────────────
  const [isLoading, setIsLoading] = React.useState(false);
  const [isResending, setIsResending] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [lockoutSeconds, setLockoutSeconds] = React.useState(0);
  const countdownRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  // Resend cooldown
  const [resendAvailableAt, setResendAvailableAt] = React.useState(0);
  const [now, setNow] = React.useState(() => Date.now());
  const secondsLeft = Math.max(0, Math.ceil((resendAvailableAt - now) / 1000));

  // ── Redirect if already authenticated ────────────────────────────────────
  React.useEffect(() => {
    if (!authLoading && admin) {
      router.replace(getDefaultRoute(permissions));
    }
  }, [admin, authLoading, router, permissions]);

  // ── Lockout countdown ─────────────────────────────────────────────────────
  React.useEffect(() => {
    if (lockoutSeconds <= 0) return;
    countdownRef.current = setInterval(() => {
      setLockoutSeconds((s) => {
        if (s <= 1) { clearInterval(countdownRef.current!); setError(''); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(countdownRef.current!);
  }, [lockoutSeconds]);

  // ── Resend cooldown ticker ────────────────────────────────────────────────
  React.useEffect(() => {
    if (resendAvailableAt <= Date.now()) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= resendAvailableAt) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendAvailableAt]);

  const isLocked = lockoutSeconds > 0;

  // ── Step 1: submit credentials ────────────────────────────────────────────
  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    setIsLoading(true);
    setError('');

    const result = await login(formData.email, formData.password);

    if (result.success && result.otpRequired) {
      const t = Date.now();
      setNow(t);
      setResendAvailableAt(t + RESEND_COOLDOWN_SECONDS * 1000);
      setOtpEmail(result.otpEmail ?? formData.email.trim().toLowerCase());
      setOtp('');
      setStep('otp');
      setIsLoading(false);
    } else if (!result.success) {
      if (result.retryAfterSeconds && result.retryAfterSeconds > 0) {
        setLockoutSeconds(result.retryAfterSeconds);
      }
      setError(result.error || 'Invalid email or password');
      setIsLoading(false);
    }
  };

  // ── Step 2: verify OTP ────────────────────────────────────────────────────
  const handleVerifyOtp = async (value: string) => {
    if (value.length !== CODE_LENGTH || isLoading) return;
    setIsLoading(true);
    setError('');
    setNotice('');

    const result = await verifyOtp(otpEmail, value);

    if (result.success) {
      // Redirect handled by the useEffect watching `admin` state
    } else {
      setError(result.error || 'The sign-in code is invalid or expired.');
      setOtp('');
      setIsLoading(false);
    }
  };

  const handleOtpChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setOtp(digits);
    if (error) setError('');
    if (digits.length === CODE_LENGTH) void handleVerifyOtp(digits);
  };

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleVerifyOtp(otp);
  };

  // ── Resend OTP ────────────────────────────────────────────────────────────
  const handleResend = async () => {
    if (secondsLeft > 0 || isResending) return;
    setIsResending(true);
    setError('');
    setNotice('');
    try {
      await apiClient.post('/auth/admin/login', {
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      });
      const t = Date.now();
      setNow(t);
      setResendAvailableAt(t + RESEND_COOLDOWN_SECONDS * 1000);
      setOtp('');
      setNotice(`A new code was sent to ${otpEmail}.`);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Could not resend the code. Please try again.';
      setError(msg);
    } finally {
      setIsResending(false);
    }
  };

  const handleUseDifferentEmail = () => {
    setStep('credentials');
    setOtp('');
    setError('');
    setNotice('');
    setResendAvailableAt(0);
  };

  // ── Loading / already-authenticated screens ───────────────────────────────
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="mt-4 text-muted-foreground text-sm">Checking authentication…</p>
        </div>
      </div>
    );
  }

  if (admin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="mt-4 text-muted-foreground text-sm">Redirecting…</p>
        </div>
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5 p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <Card className="w-full max-w-md relative z-10 shadow-2xl border-primary/10">
        <CardHeader className="space-y-1 text-center">
          <div className="flex justify-center mb-5">
            <Image
              src="/brand/QU_logo_light_mode.svg"
              alt="Quzaurban"
              width={120}
              height={48}
              className="block dark:hidden h-12 w-auto"
              priority
            />
            <Image
              src="/brand/QU_logo_dark_mode.svg"
              alt="Quzaurban"
              width={120}
              height={48}
              className="hidden dark:block h-12 w-auto"
              priority
            />
          </div>

          {step === 'otp' ? (
            <>
              <div className="flex justify-center mb-2">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
                  <MailCheck className="h-7 w-7" />
                </div>
              </div>
              <CardTitle className="text-2xl font-bold tracking-tight">Check your email</CardTitle>
              <CardDescription className="break-words">
                Enter the 6-digit code sent to <strong>{otpEmail}</strong>
              </CardDescription>
            </>
          ) : (
            <>
              <CardTitle className="text-2xl font-bold tracking-tight">Welcome Back</CardTitle>
              <CardDescription>Enter your credentials to access the admin dashboard</CardDescription>
            </>
          )}
        </CardHeader>

        {/* ── Step 1: credentials ── */}
        {step === 'credentials' && (
          <form onSubmit={handleCredentialsSubmit}>
            <CardContent className="space-y-4">
              {justReset && !error && (
                <div role="status" className="flex items-start gap-2 rounded-md bg-green-500/10 p-3 text-sm text-green-600 dark:text-green-400">
                  Password changed. Sign in with your new password.
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="email" className="text-sm font-medium">Email</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className={cn(
                    'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
                    'ring-offset-background placeholder:text-muted-foreground',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    'disabled:cursor-not-allowed disabled:opacity-50',
                    error && !isLocked && 'border-red-500 focus-visible:ring-red-500',
                  )}
                  required
                  autoFocus
                  disabled={isLoading || isLocked}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="text-sm font-medium">Password</label>
                  <Link
                    href="/forgot-password"
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <PasswordInput
                  id="password"
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className={cn(error && !isLocked && 'border-red-500 focus-visible:ring-red-500')}
                  required
                  disabled={isLoading || isLocked}
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className={cn(
                    'rounded-md p-3 text-sm flex items-start gap-2',
                    isLocked
                      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                      : 'bg-red-500/10 text-red-500',
                  )}
                >
                  {isLocked && <Clock className="h-4 w-4 mt-0.5 flex-shrink-0" aria-hidden="true" />}
                  <div>
                    <p>{error}</p>
                    {isLocked && (
                      <p className="mt-1 font-semibold tabular-nums">
                        Retry in {formatCountdown(lockoutSeconds)}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </CardContent>

            <CardFooter>
              <Button
                type="submit"
                className="w-full"
                disabled={isLoading || isLocked}
                aria-busy={isLoading}
              >
                {isLoading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />Sending code…</>
                ) : isLocked ? (
                  <><Clock className="mr-2 h-4 w-4" aria-hidden="true" />Locked — {formatCountdown(lockoutSeconds)}</>
                ) : (
                  'Continue'
                )}
              </Button>
            </CardFooter>
          </form>
        )}

        {/* ── Step 2: OTP ── */}
        {step === 'otp' && (
          <form onSubmit={handleOtpSubmit}>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="otp" className="text-sm font-medium">Sign-in code</label>
                <input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  maxLength={CODE_LENGTH}
                  value={otp}
                  onChange={handleOtpChange}
                  className={cn(
                    'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
                    'ring-offset-background text-center text-lg font-semibold tracking-[0.5em]',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    'disabled:cursor-not-allowed disabled:opacity-50',
                    error && 'border-red-500',
                  )}
                  aria-describedby="otp-help"
                  required
                  autoFocus
                  disabled={isLoading}
                />
                <p id="otp-help" className="text-xs text-muted-foreground">
                  Code expires in 10 minutes. Check your spam folder if you can&apos;t find it.
                </p>
              </div>

              {notice && !error && (
                <div role="status" className="rounded-md bg-primary/10 p-3 text-sm text-primary">
                  {notice}
                </div>
              )}
              {error && (
                <div role="alert" className="rounded-md bg-red-500/10 p-3 text-sm text-red-500">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={secondsLeft > 0 || isResending || isLoading}
                  className="text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
                >
                  {isResending ? 'Sending…' : secondsLeft > 0 ? `Resend in ${secondsLeft}s` : 'Resend code'}
                </button>
                <button
                  type="button"
                  onClick={handleUseDifferentEmail}
                  disabled={isLoading}
                  className="text-muted-foreground hover:text-primary transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Use a different email
                </button>
              </div>
            </CardContent>

            <CardFooter>
              <Button
                type="submit"
                className="w-full"
                disabled={isLoading || otp.length !== CODE_LENGTH}
                aria-busy={isLoading}
              >
                {isLoading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />Verifying…</>
                ) : (
                  'Verify & sign in'
                )}
              </Button>
            </CardFooter>
          </form>
        )}
      </Card>
    </div>
  );
}
