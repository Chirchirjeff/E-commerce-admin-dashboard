'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/ui/password-input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth, getDefaultRoute } from '@/contexts/AuthContext';
import { useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';

/** Formats seconds as "4 min 30 sec" / "30 seconds" etc. */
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
      <LoginForm />
    </React.Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const justReset = searchParams.get('reset') === '1';
  const { login, loading: authLoading, admin, permissions } = useAuth();
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  /**
   * When the backend returns a lockout, this holds the remaining seconds.
   * A countdown timer ticks it down to 0, then re-enables the form.
   * This is purely UX — the real enforcement is server-side.
   */
  const [lockoutSeconds, setLockoutSeconds] = React.useState(0);
  const countdownRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const [formData, setFormData] = React.useState({ email: '', password: '' });

  // ── Redirect if already authenticated ──────────────────────────────────
  React.useEffect(() => {
    if (!authLoading && admin) {
      router.replace(getDefaultRoute(permissions));
    }
  }, [admin, authLoading, router, permissions]);

  // ── Countdown timer for lockout ─────────────────────────────────────────
  React.useEffect(() => {
    if (lockoutSeconds <= 0) return;
    countdownRef.current = setInterval(() => {
      setLockoutSeconds((s) => {
        if (s <= 1) {
          clearInterval(countdownRef.current!);
          setError('');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(countdownRef.current!);
  }, [lockoutSeconds]);

  const isLocked = lockoutSeconds > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    setIsLoading(true);
    setError('');

    try {
      const result = await login(formData.email, formData.password);
      if (result.success) {
        // Redirect handled by the useEffect above watching `admin` state
      } else {
        // Surface lockout countdown if the backend provided retryAfterSeconds
        if (result.retryAfterSeconds && result.retryAfterSeconds > 0) {
          setLockoutSeconds(result.retryAfterSeconds);
        }
        setError(result.error || 'Invalid email or password');
        setIsLoading(false);
      }
    } catch {
      setError('An unexpected error occurred');
      setIsLoading(false);
    }
  };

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

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5 p-4">
      {/* Decorative blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <Card className="w-full max-w-md relative z-10 shadow-2xl border-primary/10">
        <CardHeader className="space-y-1 text-center">
          {/* ── Quzaurban logo ── */}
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
          <CardTitle className="text-2xl font-bold tracking-tight">Welcome Back</CardTitle>
          <CardDescription>Enter your credentials to access the admin dashboard</CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit}>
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

            {/* ── Error / lockout banner ── */}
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

          <CardFooter className="flex flex-col space-y-4">
            <Button
              type="submit"
              className="w-full"
              disabled={isLoading || isLocked}
              aria-busy={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Signing in…
                </>
              ) : isLocked ? (
                <>
                  <Clock className="mr-2 h-4 w-4" aria-hidden="true" />
                  Locked — {formatCountdown(lockoutSeconds)}
                </>
              ) : (
                'Sign In'
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
