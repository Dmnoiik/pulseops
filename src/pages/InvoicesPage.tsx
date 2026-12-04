import { useCallback, useEffect, useState } from 'react';
import { Check, Eye, Pencil, Plus, Search, Send, Trash2, X } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../context/ToastContext';
import { InvoiceStatusBadge } from '../components/StatusBadge';
import { InvoiceModal } from '../components/InvoiceModal';
import { InvoicePreviewModal } from '../components/InvoicePreviewModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatCurrency, formatDate } from '../utils/format';
import type { Invoice, InvoiceStatus, Order } from '../types';

const STATUS_TABS: Array<'all' | InvoiceStatus> = ['all', 'draft', 'sent', 'paid', 'overdue'];

export function InvoicesPage() {
  const { canEdit, workspace } = useAuth();
  const { t, lang } = useI18n();
  const { showToast } = useToast();

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [deletingInvoice, setDeletingInvoice] = useState<Invoice | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.invoices.list({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: debouncedSearch || undefined,
      });
      setInvoices(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load invoices', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, debouncedSearch, showToast]);

  useEffect(() => {
    void fetchInvoices();
  }, [fetchInvoices]);

  useEffect(() => {
    void api.orders
      .list({ limit: 100 })
      .then((res) => setOrders(res.data))
      .catch(() => {});
  }, []);

  const handleStatusUpdate = async (invoice: Invoice, nextStatus: InvoiceStatus) => {
    try {
      const res = await api.invoices.update(invoice.id, { status: nextStatus });
      setInvoices((prev) => prev.map((item) => (item.id === invoice.id ? res.data : item)));
      showToast(
        nextStatus === 'paid'
          ? t('invoices.paidToast', { id: invoice.id })
          : t('invoices.sentToast', { id: invoice.id }),
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update invoice', 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingInvoice) return;
    setDeleteLoading(true);
    try {
      await api.invoices.delete(deletingInvoice.id);
      showToast(t('invoices.deleted', { id: deletingInvoice.id }), 'success');
      setDeletingInvoice(null);
      await fetchInvoices();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete invoice', 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t('invoices.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t('invoices.subtitle')}</p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setEditingInvoice(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-2xs transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {t('invoices.newInvoice')}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Invoice status filter">
            {STATUS_TABS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {status === 'all' ? t('common.all') : t(`invoiceStatus.${status}`)}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              aria-label={t('invoices.searchPlaceholder')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('invoices.searchPlaceholder')}
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-8 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                }}
                aria-label={t('common.clear')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{t('invoices.col.id')}</th>
                <th className="px-4 py-3">{t('invoices.col.customer')}</th>
                <th className="px-4 py-3">{t('invoices.col.order')}</th>
                <th className="px-4 py-3">{t('invoices.col.issueDate')}</th>
                <th className="px-4 py-3">{t('invoices.col.dueDate')}</th>
                <th className="px-4 py-3">{t('invoices.col.status')}</th>
                <th className="px-4 py-3 text-right">{t('invoices.col.total')}</th>
                <th className="px-4 py-3 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    {t('common.loading')}
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center">
                    <p className="font-medium text-slate-700">{t('invoices.empty')}</p>
                    <p className="mt-1 text-xs text-slate-500">{t('invoices.emptyHint')}</p>
                  </td>
                </tr>
              ) : (
                invoices.map((invoice) => (
                  <tr key={invoice.id} className="transition hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-indigo-600">
                      {invoice.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      {invoice.customer}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">
                      {invoice.orderId ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatDate(invoice.issueDate, lang)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatDate(invoice.dueDate, lang)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <InvoiceStatusBadge status={invoice.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(invoice.total, workspace.currency, lang)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canEdit && invoice.status === 'draft' && (
                          <button
                            type="button"
                            onClick={() => void handleStatusUpdate(invoice, 'sent')}
                            title={t('invoices.action.send')}
                            className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-100"
                          >
                            <Send className="h-3 w-3" />
                            {t('invoices.action.send')}
                          </button>
                        )}
                        {canEdit && (invoice.status === 'sent' || invoice.status === 'overdue') && (
                          <button
                            type="button"
                            onClick={() => void handleStatusUpdate(invoice, 'paid')}
                            title={t('invoices.action.markPaid')}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                          >
                            <Check className="h-3 w-3" />
                            {t('invoices.action.markPaid')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(invoice)}
                          aria-label={`${t('invoices.action.preview')} ${invoice.id}`}
                          className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingInvoice(invoice);
                                setModalOpen(true);
                              }}
                              aria-label={`${t('common.edit')} ${invoice.id}`}
                              className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingInvoice(invoice)}
                              aria-label={`${t('common.delete')} ${invoice.id}`}
                              className="rounded-md p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <InvoiceModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        invoice={editingInvoice}
        orders={orders}
        onSaved={() => void fetchInvoices()}
      />

      <InvoicePreviewModal
        invoice={previewInvoice}
        onClose={() => setPreviewInvoice(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingInvoice)}
        onClose={() => setDeletingInvoice(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleteLoading}
        title={t('invoices.deleteTitle')}
        message={
          deletingInvoice
            ? t('invoices.deleteMessage', {
                id: deletingInvoice.id,
                customer: deletingInvoice.customer,
              })
            : ''
        }
        confirmLabel={t('common.delete')}
      />
    </div>
  );
}
