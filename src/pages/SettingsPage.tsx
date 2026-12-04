import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Building2, Lock, LogIn, RotateCcw, Save, ShieldAlert, User as UserIcon } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { CurrencyCode, LanguageCode, NotificationPreferences } from '../types';

type SettingsTab = 'profile' | 'notifications' | 'workspace';

export function SettingsPage() {
  const { user, workspace, isAuthenticated, canEdit, isAdmin, setUserState, setWorkspaceState } = useAuth();
  const { t, lang, setLang } = useI18n();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<SettingsTab>(isAuthenticated ? 'profile' : 'workspace');

  // Profile form state
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Notifications state
  const [notifications, setNotifications] = useState<NotificationPreferences>(
    user?.notifications ?? {
      emailAlerts: true,
      invoiceReminders: true,
      weeklyDigest: false,
      securityAlerts: true,
    },
  );
  const [savingNotifications, setSavingNotifications] = useState(false);

  // Workspace state
  const [companyName, setCompanyName] = useState(workspace.companyName);
  const [currency, setCurrency] = useState<CurrencyCode>(workspace.currency);
  const [defaultTaxRate, setDefaultTaxRate] = useState(String(workspace.defaultTaxRate));
  const [compactMode, setCompactMode] = useState(workspace.compactMode);
  const [workspaceLang, setWorkspaceLang] = useState<LanguageCode>(lang);
  const [savingWorkspace, setSavingWorkspace] = useState(false);

  // Reset confirmation
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    void api.settings
      .get()
      .then((res) => {
        if (res.profile) {
          setName(res.profile.name);
          setEmail(res.profile.email);
          setJobTitle(res.profile.jobTitle);
        }
        if (res.notifications) {
          setNotifications(res.notifications);
        }
        setCompanyName(res.workspace.companyName);
        setCurrency(res.workspace.currency);
        setDefaultTaxRate(String(res.workspace.defaultTaxRate));
        setCompactMode(res.workspace.compactMode);
        setWorkspaceLang(res.workspace.language);
      })
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.settings.updateProfile({
        name: name.trim(),
        email: email.trim(),
        jobTitle: jobTitle.trim(),
      });
      setUserState(res.user);
      showToast(t('settings.profile.saved'), 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveNotifications = async (event: FormEvent) => {
    event.preventDefault();
    setSavingNotifications(true);
    try {
      const res = await api.settings.updateNotifications(notifications);
      setNotifications(res.notifications);
      setUserState(res.user);
      showToast(t('settings.notifications.saved'), 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save notifications', 'error');
    } finally {
      setSavingNotifications(false);
    }
  };

  const handleSaveWorkspace = async (event: FormEvent) => {
    event.preventDefault();
    if (!canEdit) return;
    setSavingWorkspace(true);
    try {
      const res = await api.settings.updateWorkspace({
        companyName: companyName.trim(),
        currency,
        defaultTaxRate: Number(defaultTaxRate),
        compactMode,
        language: workspaceLang,
      });
      setWorkspaceState(res.workspace);
      setLang(res.workspace.language);
      showToast(t('settings.workspace.saved'), 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save workspace settings', 'error');
    } finally {
      setSavingWorkspace(false);
    }
  };

  const handleResetDemoData = async () => {
    setResetting(true);
    try {
      const res = await api.settings.resetDemoData();
      setWorkspaceState(res.workspace);
      if (res.user) {
        setUserState(res.user);
        setName(res.user.name);
        setEmail(res.user.email);
        setJobTitle(res.user.jobTitle);
        setNotifications(res.user.notifications);
      }
      setCompanyName(res.workspace.companyName);
      setCurrency(res.workspace.currency);
      setDefaultTaxRate(String(res.workspace.defaultTaxRate));
      setCompactMode(res.workspace.compactMode);
      setWorkspaceLang(res.workspace.language);
      setResetDialogOpen(false);
      showToast(t('settings.workspace.resetSuccess'), 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reset data', 'error');
    } finally {
      setResetting(false);
    }
  };

  const toggleNotification = (key: keyof NotificationPreferences) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const notificationItems: Array<{
    key: keyof NotificationPreferences;
    title: string;
    desc: string;
  }> = [
    {
      key: 'emailAlerts',
      title: t('settings.notifications.emailAlerts'),
      desc: t('settings.notifications.emailAlertsDesc'),
    },
    {
      key: 'invoiceReminders',
      title: t('settings.notifications.invoiceReminders'),
      desc: t('settings.notifications.invoiceRemindersDesc'),
    },
    {
      key: 'weeklyDigest',
      title: t('settings.notifications.weeklyDigest'),
      desc: t('settings.notifications.weeklyDigestDesc'),
    },
    {
      key: 'securityAlerts',
      title: t('settings.notifications.securityAlerts'),
      desc: t('settings.notifications.securityAlertsDesc'),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('settings.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('settings.subtitle')}</p>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <nav className="-mb-px flex gap-6" role="tablist">
          {[
            { id: 'profile' as const, label: t('settings.tab.profile'), icon: UserIcon },
            { id: 'notifications' as const, label: t('settings.tab.notifications'), icon: Bell },
            { id: 'workspace' as const, label: t('settings.tab.workspace'), icon: Building2 },
          ].map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 border-b-2 pb-3 text-sm font-medium transition ${
                  active
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Profile Tab */}
      {activeTab === 'profile' &&
        (isAuthenticated ? (
          <form
            onSubmit={handleSaveProfile}
            className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-2xs"
          >
            <h2 className="text-base font-semibold text-slate-900">{t('settings.profile.title')}</h2>
            <p className="mt-1 text-sm text-slate-500">{t('settings.profile.subtitle')}</p>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="profile-name" className="mb-1 block text-sm font-medium text-slate-700">
                  {t('auth.fullName')}
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="profile-email" className="mb-1 block text-sm font-medium text-slate-700">
                  {t('auth.email')}
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="profile-job" className="mb-1 block text-sm font-medium text-slate-700">
                  {t('auth.jobTitle')}
                </label>
                <input
                  id="profile-job"
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {savingProfile ? t('common.saving') : t('common.save')}
              </button>
            </div>
          </form>
        ) : (
          <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">{t('settings.profile.title')}</h2>
                <p className="mt-1 text-sm text-slate-500">{t('guest.signInForProfile')}</p>
                <Link
                  to="/login"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
                >
                  <LogIn className="h-4 w-4" />
                  {t('auth.signIn')}
                </Link>
              </div>
            </div>
          </div>
        ))}

      {/* Notifications Tab */}
      {activeTab === 'notifications' &&
        (isAuthenticated ? (
          <form
            onSubmit={handleSaveNotifications}
            className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-2xs"
          >
            <h2 className="text-base font-semibold text-slate-900">
              {t('settings.notifications.title')}
            </h2>
            <p className="mt-1 text-sm text-slate-500">{t('settings.notifications.subtitle')}</p>

            <div className="mt-5 divide-y divide-slate-200">
              {notificationItems.map(({ key, title, desc }) => {
                const checked = notifications[key];
                return (
                  <div key={key} className="flex items-center justify-between gap-4 py-4">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{title}</p>
                      <p className="text-xs text-slate-500">{desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      aria-label={title}
                      onClick={() => toggleNotification(key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        checked ? 'bg-indigo-600' : 'bg-slate-200'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                          checked ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="submit"
                disabled={savingNotifications}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {savingNotifications ? t('common.saving') : t('common.save')}
              </button>
            </div>
          </form>
        ) : (
          <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {t('settings.notifications.title')}
                </h2>
                <p className="mt-1 text-sm text-slate-500">{t('guest.signInForNotifications')}</p>
                <Link
                  to="/login"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
                >
                  <LogIn className="h-4 w-4" />
                  {t('auth.signIn')}
                </Link>
              </div>
            </div>
          </div>
        ))}

      {/* Workspace Tab */}
      {activeTab === 'workspace' && (
        <div className="max-w-2xl space-y-6">
          {!canEdit && (
            <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{t('settings.workspace.readOnly')}</span>
            </div>
          )}

          <form
            onSubmit={handleSaveWorkspace}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs"
          >
            <h2 className="text-base font-semibold text-slate-900">
              {t('settings.workspace.title')}
            </h2>
            <p className="mt-1 text-sm text-slate-500">{t('settings.workspace.subtitle')}</p>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="ws-company" className="mb-1 block text-sm font-medium text-slate-700">
                  {t('settings.workspace.companyName')}
                </label>
                <input
                  id="ws-company"
                  type="text"
                  disabled={!canEdit}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="ws-currency" className="mb-1 block text-sm font-medium text-slate-700">
                    {t('settings.workspace.currency')}
                  </label>
                  <select
                    id="ws-currency"
                    disabled={!canEdit}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="PLN">PLN (zł)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ws-tax" className="mb-1 block text-sm font-medium text-slate-700">
                    {t('settings.workspace.defaultTaxRate')}
                  </label>
                  <input
                    id="ws-tax"
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    disabled={!canEdit}
                    value={defaultTaxRate}
                    onChange={(e) => setDefaultTaxRate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="ws-lang" className="mb-1 block text-sm font-medium text-slate-700">
                    {t('settings.workspace.language')}
                  </label>
                  <select
                    id="ws-lang"
                    disabled={!canEdit}
                    value={workspaceLang}
                    onChange={(e) => setWorkspaceLang(e.target.value as LanguageCode)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
                  >
                    <option value="en">English (EN)</option>
                    <option value="pl">Polski (PL)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {t('settings.workspace.compactMode')}
                  </p>
                  <p className="text-xs text-slate-500">
                    {t('settings.workspace.compactModeDesc')}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  disabled={!canEdit}
                  aria-checked={compactMode}
                  aria-label={t('settings.workspace.compactMode')}
                  onClick={() => setCompactMode((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${
                    compactMode ? 'bg-indigo-600' : 'bg-slate-200'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                      compactMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {canEdit && (
              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  disabled={savingWorkspace}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {savingWorkspace ? t('common.saving') : t('common.save')}
                </button>
              </div>
            )}
          </form>

          {isAdmin && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-6">
              <h3 className="text-base font-semibold text-rose-900">
                {t('settings.workspace.dangerZone')}
              </h3>
              <p className="mt-1 text-sm text-rose-700">{t('settings.workspace.dangerDesc')}</p>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setResetDialogOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-700 shadow-2xs transition hover:bg-rose-600 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t('settings.workspace.resetButton')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={resetDialogOpen}
        onClose={() => setResetDialogOpen(false)}
        onConfirm={handleResetDemoData}
        loading={resetting}
        title={t('settings.workspace.resetTitle')}
        message={t('settings.workspace.resetMessage')}
        confirmLabel={t('settings.workspace.resetButton')}
      />
    </div>
  );
}
