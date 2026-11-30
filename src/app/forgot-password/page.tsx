/*
 * Forgot Password Page — Admin Dashboard
 *
 * Three-step flow:
 *   1. Email        → POST /auth/admin/password-reset/request
 *   2. 6-digit code → POST /auth/admin/password-reset/verify   (auto-submits on 6th digit)
 *   3. New password → POST /auth/admin/password-reset/confirm
 *
 * On success the admin is sent to /login?reset=1 to sign in normally.
 */

'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/ui/password-input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';

type Step = 'email' | 'code' | 'password';

const CODE_LENGTH = 6;
const RESEND_COOLDOWN = 60;
const PASSWORD_MIN = 8;

function getFriendlyError(err: any): string {
  const status: number | undefined = err?.response?.status;
  const raw = err?.response?.data?.message;
  const msg: string | undefined = Array.isArray(raw) ? raw[0] : typeof raw === 'string' ? raw : undefined;
  if (msg) return msg;
  switch (status) {
    case 400: return 'The reset code is invalid or has expired.';
    case 429: return 'Too many attempts. Please wait a moment and try again.';
    case 500:
    case 502:
    case 503: return 'Our servers are having trouble right now. Please try again shortly.';
    default: return 'Something went wrong. Please try again.';
  }
}

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [step, setStep] = React.useState<Step>('email');
  const [email, setEmail] = React.useState('');
  const [code, setCode] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [isResending, setIsResending] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [expiresInMinutes, setExpiresInMinutes] = React.useState(15);

  const [resendAvailableAt, setResendAvailableAt] = React.useState(0);
  const [now, setNow] = React.useState(() => Date.now());
  const secondsLeft = Math.max(0, Math.ceil((resendAvailableAt - now) / 1000));

  React.useEffect(() => {
    if (resendAvailableAt <= Date.now()) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= resendAvailableAt) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendAvailableAt]);

  const normalizedEmail = email.trim().toLowerCase();

  const sendCode = async () => {
    const { data } = await apiClient.post<{ message: string; expiresInSeconds?: number }>(
      '/auth/admin/password-reset/request',
      { email: normalizedEmail },
    );
    if (data?.expiresInSeconds) setExpiresInMinutes(Math.max(1, Math.round(data.expiresInSeconds / 60)));
    const t = Date.now();
    setNow(t);
    setResendAvailableAt(t + RESEND_COOLDOWN * 1000);
  };

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!normalizedEmail) return;
    setIsLoading(true);
    setError('');
    setNotice('');
    try {
      await sendCode();
      setCode('');
      setStep('code');
    } catch (err) {
      setError(getFriendlyError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || isResending) return;
    setIsResending(true);
    setError('');
    setNotice('');
    try {
      await sendCode();
      setCode('');
      setNotice(`A new code was sent to ${normalizedEmail}.`);
    } catch (err) {
      setError(getFriendlyError(err));
    } finally {
      setIsResending(false);
    }
  };

  const verifyCode = async (value: string) => {
    if (value.length !== CODE_LENGTH || isLoading) return;
    setIsLoading(true);
    setError('');
    setNotice('');
    try {
      await apiClient.post('/auth/admin/password-reset/verify', { email: normalizedEmail, code: value });
      setStep('password');
    } catch (err) {
      setError(getFriendlyError(err));
      setCode('');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (error) setError('');
    if (digits.length === CODE_LENGTH) void verifyCode(digits);
  };

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void verifyCode(code);
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < PASSWORD_MIN) {
      setError(`Password must be at least ${PASSWORD_MIN} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setIsLoading(true);
    try {
      await apiClient.post('/auth/admin/password-reset/confirm', {
        email: normalizedEmail,
        code,
        password,
      });
      sessionStorage.removeItem('access_token');
      router.replace('/login?reset=1');
    } catch (err) {
      const message = getFriendlyError(err);
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 400) {
        setStep('code');
        setCode('');
        setPassword('');
        setConfirmPassword('');
        setError(`${message} Request a new code below.`);
      } else {
        setError(message);
      }
      setIsLoading(false);
    }
  };

  const description =
    step === 'email'
      ? "Enter your admin email and we'll send you a 6-digit reset code."
      : step === 'code'
        ? `Enter the 6-digit code sent to ${normalizedEmail}`
        : 'Choose a new password for your admin account.';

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
          <CardTitle className="text-2xl font-bold tracking-tight">
            {step === 'password' ? 'Set a new password' : 'Reset your password'}
          </CardTitle>
          <CardDescription className="break-words">{description}</CardDescription>
        </CardHeader>

        {step === 'email' && (
          <form onSubmit={handleRequest}>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="email" className="text-sm font-medium">Email</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={cn(
                    'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
                    'ring-offset-background placeholder:text-muted-foreground',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    'disabled:cursor-not-allowed disabled:opacity-50',
                    error && 'border-red-500',
                  )}
                  required
                  autoFocus
                  disabled={isLoading}
                />
              </div>
              {error && <ErrorBox message={error} />}
            </CardContent>
            <CardFooter className="flex flex-col space-y-4">
              <Button type="submit" className="w-full" disabled={isLoading || !normalizedEmail}>
                {isLoading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending code…</>
                ) : 'Send code'}
              </Button>
              <BackToLogin />
            </CardFooter>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={handleCodeSubmit}>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="code" className="text-sm font-medium">Reset code</label>
                <input
                  id="code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  maxLength={CODE_LENGTH}
                  value={code}
                  onChange={handleCodeChange}
                  className={cn(
                    'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
                    'ring-offset-background text-center text-lg font-semibold tracking-[0.5em]',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    'disabled:cursor-not-allowed disabled:opacity-50',
                    error && 'border-red-500',
                  )}
                  aria-describedby="code-help"
                  required
                  autoFocus
                  disabled={isLoading}
                />
                <p id="code-help" className="text-xs text-muted-foreground">
                  Code expires in {expiresInMinutes} minutes. Check your spam folder if you can&apos;t find it.
                </p>
              </div>

              {notice && !error && (
                <div role="status" className="rounded-md bg-primary/10 p-3 text-sm text-primary">
                  {notice}
                </div>
              )}
              {error && <ErrorBox message={error} />}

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
                  onClick={() => { setStep('email'); setCode(''); setError(''); setNotice(''); setResendAvailableAt(0); }}
                  disabled={isLoading}
                  className="text-muted-foreground hover:text-primary transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Use a different email
                </button>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col space-y-4">
              <Button type="submit" className="w-full" disabled={isLoading || code.length !== CODE_LENGTH}>
                {isLoading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Checking code…</>
                ) : 'Verify code'}
              </Button>
              <BackToLogin />
            </CardFooter>
          </form>
        )}

        {step === 'password' && (
          <form onSubmit={handleConfirm}>
            <CardContent className="space-y-4">
              <input type="email" name="email" autoComplete="username" value={normalizedEmail} readOnly hidden />
              <div className="space-y-2">
                <label htmlFor="new-password" className="text-sm font-medium">New password</label>
                <PasswordInput
                  id="new-password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={cn(error && 'border-red-500')}
                  minLength={PASSWORD_MIN}
                  required
                  autoFocus
                  disabled={isLoading}
                />
                <p className="text-xs text-muted-foreground">Must be at least {PASSWORD_MIN} characters</p>
              </div>
              <div className="space-y-2">
                <label htmlFor="confirm-password" className="text-sm font-medium">Confirm new password</label>
                <PasswordInput
                  id="confirm-password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={cn(error && 'border-red-500')}
                  required
                  disabled={isLoading}
                />
              </div>
              {error && <ErrorBox message={error} />}
            </CardContent>
            <CardFooter className="flex flex-col space-y-4">
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving password…</>
                ) : 'Change password'}
              </Button>
              <BackToLogin />
            </CardFooter>
          </form>
        )}
      </Card>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-md bg-red-500/10 p-3 text-sm text-red-500">
      {message}
    </div>
  );
}

function BackToLogin() {
  return (
    <Link
      href="/login"
      className="inline-flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-primary transition-colors"
    >
      <ArrowLeft className="h-4 w-4" />
      Back to sign in
    </Link>
  );
}
