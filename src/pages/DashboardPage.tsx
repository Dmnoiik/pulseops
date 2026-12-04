import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Clock, DollarSign, Receipt } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { OrdersTable } from '../components/OrdersTable';
import { formatCurrency, formatMonthLabel } from '../utils/format';
import type { DashboardRange, DashboardSummary, OrderStatus, User } from '../types';

const RANGES: DashboardRange[] = ['7d', '30d', '90d', 'all'];

const STATUS_BAR_COLORS: Record<OrderStatus, string> = {
  pending: '#f59e0b',
  in_progress: '#0ea5e9',
  completed: '#10b981',
  cancelled: '#94a3b8',
};

export function DashboardPage() {
  const { workspace } = useAuth();
  const { t, lang } = useI18n();

  const [range, setRange] = useState<DashboardRange>('90d');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [teamMembers, setTeamMembers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.dashboard.summary(range);
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary]);

  useEffect(() => {
    void api.team
      .list()
      .then((res) => setTeamMembers(res.data))
      .catch(() => {});
  }, []);

  const revenueChartData = (summary?.revenueByMonth ?? []).map((item) => ({
    ...item,
    label: formatMonthLabel(item.month, lang),
  }));

  const statusChartData = (summary?.ordersByStatus ?? []).map((item) => ({
    ...item,
    label: t(`orderStatus.${item.status}`),
    color: STATUS_BAR_COLORS[item.status],
  }));

  return (
    <div className="space-y-6">
      {/* Page Header & Range Filter */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t('dashboard.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t('dashboard.subtitle')}</p>
        </div>

        <div
          className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-2xs"
          role="group"
          aria-label="Date range"
        >
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                range === r
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {t(`dashboard.range.${r}`)}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              {t('dashboard.kpi.totalRevenue')}
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {loading || !summary
              ? '—'
              : formatCurrency(summary.kpis.totalRevenue, workspace.currency, lang)}
          </div>
          <p className="mt-1 text-xs text-slate-500">{t('dashboard.kpi.totalRevenueHint')}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              {t('dashboard.kpi.activeOrders')}
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {loading || !summary ? '—' : summary.kpis.activeOrders}
          </div>
          <p className="mt-1 text-xs text-slate-500">{t('dashboard.kpi.activeOrdersHint')}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              {t('dashboard.kpi.pendingInvoices')}
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {loading || !summary
              ? '—'
              : formatCurrency(summary.kpis.pendingInvoicesAmount, workspace.currency, lang)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {loading || !summary
              ? '—'
              : t('dashboard.kpi.pendingInvoicesHint', {
                  count: summary.kpis.pendingInvoicesCount,
                })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              {t('dashboard.kpi.completionRate')}
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {loading || !summary ? '—' : `${summary.kpis.completionRate}%`}
          </div>
          <p className="mt-1 text-xs text-slate-500">{t('dashboard.kpi.completionRateHint')}</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900">
            {t('dashboard.chart.revenueByMonth')}
          </h2>
          <div className="mt-4 h-64">
            {revenueChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                {t('dashboard.chart.noData')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(value: number) =>
                      formatCurrency(Number(value), workspace.currency, lang)
                    }
                    contentStyle={{
                      borderRadius: '0.5rem',
                      borderColor: '#e2e8f0',
                      fontSize: '0.8rem',
                    }}
                  />
                  <Bar dataKey="revenue" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900">
            {t('dashboard.chart.ordersByStatus')}
          </h2>
          <div className="mt-4 h-64">
            {statusChartData.every((item) => item.count === 0) ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                {t('dashboard.chart.noData')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.5rem',
                      borderColor: '#e2e8f0',
                      fontSize: '0.8rem',
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {statusChartData.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Embedded Orders Table & Search */}
      <OrdersTable
        title={t('dashboard.recentOrders')}
        defaultLimit={5}
        teamMembers={teamMembers}
        onOrdersChanged={() => void fetchSummary()}
      />
    </div>
  );
}
