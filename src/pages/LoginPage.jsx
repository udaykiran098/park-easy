import React, { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../lib/api.js';
import { BrandLogo } from '../components/ui/BrandLogo.jsx';

export function LoginPage() {
  const { user, loading, signInWithGoogle, signInWithOtpCustomToken } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/search';

  const [step, setStep] = useState('email'); // 'email' | 'code'
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [resendSec, setResendSec] = useState(0);

  useEffect(() => {
    if (resendSec <= 0) return;
    const timer = setInterval(() => setResendSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [resendSec]);

  if (!loading && user) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleGoogle = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithGoogle();
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err?.message || 'Google sign-in could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  const sendOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setNotice('');
    const cleaned = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch('/api/auth-otp-send', {
        method: 'POST',
        body: { email: cleaned },
        auth: false,
      });
      setStep('code');
      setCode('');
      setResendSec(res.resendAfterSec || 60);
      setNotice('A 6-digit verification code has been emailed to you. It expires in 5 minutes.');
    } catch (err) {
      if (err?.data?.retryAfterSec) setResendSec(err.data.retryAfterSec);
      setError(err.message || 'Could not send verification code.');
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanedCode = code.replace(/\D/g, '');
    if (cleanedCode.length !== 6) {
      setError('Enter the exact 6-digit code from your email.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch('/api/auth-otp-verify', {
        method: 'POST',
        body: { email: email.trim().toLowerCase(), code: cleanedCode },
        auth: false,
      });
      await signInWithOtpCustomToken(res.customToken);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-12 sm:py-16">
      <div className="card p-6 sm:p-8 animate-fade-up">
        <div className="flex flex-col items-center text-center">
          <BrandLogo showText={false} className="w-12 h-12" />
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-ink">
            Sign in to ParkEasy
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Book parking spots, list your space, or manage bookings securely.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-5 rounded-xl border border-brand/25 bg-brand-tint px-4 py-3 text-sm text-brand-dark dark:bg-brand-tint-dark dark:text-[#86efac]"
          >
            {notice}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy}
          className="btn-outline mt-6 w-full py-3"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24Z" />
            <path fill="#FBBC05" d="M5.28 14.29a7.17 7.17 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.99-3.09Z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09C6.23 6.86 8.88 4.75 12 4.75Z" />
          </svg>
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-xs font-medium text-ink-tertiary">
          <span className="h-px flex-1 bg-surface-border" />
          <span>OR EMAIL OTP</span>
          <span className="h-px flex-1 bg-surface-border" />
        </div>

        {step === 'email' ? (
          <form onSubmit={sendOtp} className="space-y-4" noValidate>
            <div>
              <label htmlFor="otp-email" className="label">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-tertiary" aria-hidden="true" />
                <input
                  id="otp-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input pl-10"
                />
              </div>
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full py-3">
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Sending code...
                </>
              ) : (
                <>
                  Send 6-digit code
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtp} className="space-y-4" noValidate>
            <div>
              <label htmlFor="otp-code" className="label">
                Verification code sent to {email}
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-tertiary" aria-hidden="true" />
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="input pl-10 text-center font-mono text-lg tracking-[0.35em]"
                />
              </div>
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full py-3">
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Verifying...
                </>
              ) : (
                'Verify & Sign In'
              )}
            </button>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setCode('');
                  setError('');
                }}
                className="font-semibold text-ink-secondary hover:text-ink"
              >
                Change email
              </button>
              <button
                type="button"
                disabled={busy || resendSec > 0}
                onClick={() => sendOtp()}
                className="font-semibold text-brand hover:text-brand-dark disabled:text-ink-tertiary"
              >
                {resendSec > 0 ? `Resend in ${resendSec}s` : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 flex items-start gap-2 rounded-xl bg-surface-muted p-3 text-xs text-ink-secondary">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <p>
            OTP codes are hashed server-side, expire in 5 minutes, allow 5 attempts, and work once only.
          </p>
        </div>
      </div>
    </div>
  );
}
