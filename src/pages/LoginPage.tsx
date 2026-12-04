import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../context/ToastContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

const DEMO_USERS = [
  { roleKey: 'role.admin' as const, email: 'admin@pulseops.io', password: 'Admin123!' },
  { roleKey: 'role.manager' as const, email: 'manager@pulseops.io', password: 'Manager123!' },
  { roleKey: 'role.viewer' as const, email: 'viewer@pulseops.io', password: 'Viewer123!' },
];

export function LoginPage() {
  const { login } = useAuth();
  const { t } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (!email.trim() || !email.includes('@')) {
      setError(t('auth.errEmailRequired'));
      return;
    }
    if (!password) {
      setError(t('auth.errPasswordRequired'));
      return;
    }

    setSubmitting(true);
    try {
      const loggedIn = await login(email.trim(), password);
      showToast(t('auth.welcomeBack', { name: loggedIn.name }), 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-gradient-to-br from-slate-50 via-indigo-50/30 to-slate-100 p-4 sm:p-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between pt-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
            <Activity className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900">{t('app.name')}</span>
        </div>
        <LanguageSwitcher />
      </div>

      <div className="mx-auto my-8 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {t('auth.loginTitle')}
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">{t('auth.loginSubtitle')}</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="mb-1 block text-sm font-medium text-slate-700">
              {t('auth.email')}
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@pulseops.io"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1 block text-sm font-medium text-slate-700">
              {t('auth.password')}
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? t('auth.signingIn') : t('auth.signIn')}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Quick Demo Fill */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
            <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
            <span>{t('auth.demoAccounts')}</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">{t('auth.demoHint')}</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {DEMO_USERS.map((demo) => (
              <button
                key={demo.email}
                type="button"
                onClick={() => {
                  setEmail(demo.email);
                  setPassword(demo.password);
                  setError('');
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                {t(demo.roleKey)}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-500">
            {t('auth.signUp')}
          </Link>
        </p>
      </div>

      <p className="pb-2 text-center text-xs text-slate-400">
        {t('app.name')} — {t('app.tagline')}
      </p>
    </div>
  );
}
