import { useState, type FormEvent } from 'react';
import { HeartHandshake } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { validateDisplayName, validateEmail, validatePassword } from '../lib/validation';
import { ErrorBanner } from './ui';

export function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  function validate(): boolean {
    const next: Record<string, string> = {};
    const nameError = validateDisplayName(displayName);
    if (mode === 'signup' && nameError) next.displayName = nameError;
    const emailError = validateEmail(email);
    if (emailError) next.email = emailError;
    const pwError = validatePassword(password);
    if (pwError) next.password = pwError;
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError('');
    setNotice('');
    if (!validate()) return;
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (error) throw error;
        setNotice('Account created. You are signed in — welcome!');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      }
    } catch (err) {
      setServerError(err instanceof Error ? friendlyAuthError(err.message) : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  }

  function friendlyAuthError(msg: string): string {
    if (msg.includes('already registered')) return 'That email already has an account — try signing in.';
    if (msg.includes('Invalid login')) return 'Wrong email or password. Please try again.';
    if (msg.toLowerCase().includes('rate limit')) return 'Too many attempts. Wait a moment and retry.';
    return msg;
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-rose-200 text-rose-700 mb-4 shadow-soft">
            <HeartHandshake className="w-8 h-8" aria-hidden />
          </div>
          <h1 className="font-display text-3xl font-bold text-rose-950">Reunite</h1>
          <p className="text-rose-500 mt-1">AI-powered lost &amp; found for your community</p>
        </div>

        <div className="bg-white/90 backdrop-blur rounded-3xl shadow-soft border border-rose-100 p-6 sm:p-8">
          <div className="flex rounded-full bg-rose-100 p-1 mb-6" role="tablist" aria-label="Authentication mode">
            {(['signin', 'signup'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setErrors({});
                  setServerError('');
                }}
                className={`flex-1 rounded-full py-2 text-sm font-semibold transition-all ${
                  mode === m ? 'bg-white text-rose-800 shadow' : 'text-rose-500 hover:text-rose-700'
                }`}
              >
                {m === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          {notice && (
            <div role="status" className="mb-4 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
              {notice}
            </div>
          )}
          {serverError && <div className="mb-4"><ErrorBanner message={serverError} /></div>}

          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {mode === 'signup' && (
              <Field label="Your name" error={errors.displayName}>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={inputClass(!!errors.displayName)}
                  placeholder="Jamie Rivera"
                  autoComplete="name"
                  maxLength={60}
                  required
                />
              </Field>
            )}
            <Field label="Email" error={errors.email}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass(!!errors.email)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </Field>
            <Field label="Password" error={errors.password}>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass(!!errors.password)}
                placeholder={mode === 'signup' ? 'At least 8 characters with a number' : 'Your password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
              />
            </Field>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-rose-500 py-3 font-semibold text-white shadow-soft hover:bg-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 disabled:opacity-60 transition-colors"
            >
              {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function inputClass(hasError: boolean): string {
  return `w-full rounded-2xl border px-4 py-2.5 text-rose-950 placeholder-rose-300 bg-rose-50/50 focus:outline-none focus:ring-2 transition-shadow ${
    hasError ? 'border-red-300 focus:ring-red-300' : 'border-rose-200 focus:ring-rose-300'
  }`;
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-rose-900">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-600" role="alert">{error}</span>}
    </label>
  );
}
