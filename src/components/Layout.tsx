import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  FileText,
  KanbanSquare,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Settings,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import { RoleBadge } from './StatusBadge';
import { getInitials } from '../utils/format';
import type { TranslationKey } from '../i18n/en';

interface LayoutProps {
  children: ReactNode;
}

const NAV_ITEMS: Array<{ to: string; key: TranslationKey; icon: typeof LayoutDashboard }> = [
  { to: '/dashboard', key: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/orders', key: 'nav.orders', icon: ShoppingBag },
  { to: '/invoices', key: 'nav.invoices', icon: FileText },
  { to: '/tasks', key: 'nav.tasks', icon: KanbanSquare },
  { to: '/team', key: 'nav.team', icon: Users },
  { to: '/settings', key: 'nav.settings', icon: Settings },
];

export function Layout({ children }: LayoutProps) {
  const { user, workspace, isAuthenticated, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
          <Activity className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-base font-bold tracking-tight text-slate-900">
            {t('app.name')}
          </div>
          <div className="truncate text-xs text-slate-500">{workspace.companyName}</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label={t('nav.menu')}>
        {NAV_ITEMS.map(({ to, key, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{t(key)}</span>
          </NavLink>
        ))}
      </nav>

      {user ? (
        <div className="border-t border-slate-200 p-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: user.avatarColor }}
            >
              {getInitials(user.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="border-t border-slate-200 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                <Lock className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{t('guest.name')}</p>
                <p className="truncate text-xs text-slate-500">{t('guest.subtitle')}</p>
              </div>
            </div>
            <Link
              to="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="shrink-0 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              {t('auth.signIn')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className={`min-h-screen bg-slate-50 ${workspace.compactMode ? 'compact-mode' : ''}`}>
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">
        {navContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-xl">
            <div className="absolute right-3 top-4">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label={t('common.close')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label={t('nav.menu')}
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-500 hidden sm:inline">
              {workspace.companyName}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />

            {user ? (
              <>
                <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 sm:flex">
                  <span className="text-xs font-medium text-slate-700">{user.name}</span>
                  <RoleBadge role={user.role} />
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t('nav.logout')}</span>
                </button>
              </>
            ) : (
              <>
                <div className="hidden items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 sm:flex">
                  <Lock className="h-3.5 w-3.5" />
                  <span>{t('guest.badge')}</span>
                </div>

                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{t('auth.signIn')}</span>
                </Link>
              </>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {!isAuthenticated && (
            <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <Lock className="h-4 w-4 shrink-0 text-amber-700" />
                <span>{t('guest.bannerMessage')}</span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {t('auth.signIn')}
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100/70"
                >
                  {t('auth.signUp')}
                </Link>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
