import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { api, type InvoiceInput } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../context/ToastContext';
import { calculateInvoiceTotals } from '../utils/invoiceCalc';
import { addDaysIsoDate, formatCurrency, todayIsoDate } from '../utils/format';
import type { Invoice, InvoiceLineItem, InvoiceStatus, Order } from '../types';

interface InvoiceModalProps {
  open: boolean;
  onClose: () => void;
  invoice?: Invoice | null;
  orders: Order[];
  onSaved: (invoice: Invoice) => void;
}

function createEmptyItem(): InvoiceLineItem {
  return {
    id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    description: '',
    quantity: 1,
    unitPrice: 0,
  };
}

export function InvoiceModal({ open, onClose, invoice, orders, onSaved }: InvoiceModalProps) {
  const { workspace } = useAuth();
  const { t, lang } = useI18n();
  const { showToast } = useToast();

  const [customer, setCustomer] = useState('');
  const [orderId, setOrderId] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<InvoiceStatus>('draft');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [taxPercent, setTaxPercent] = useState(String(workspace.defaultTaxRate));
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<InvoiceLineItem[]>([createEmptyItem()]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (invoice) {
      setCustomer(invoice.customer);
      setOrderId(invoice.orderId ?? '');
      setIssueDate(invoice.issueDate);
      setDueDate(invoice.dueDate);
      setStatus(invoice.status);
      setDiscountPercent(String(invoice.discountPercent));
      setTaxPercent(String(invoice.taxPercent));
      setNotes(invoice.notes);
      setItems(invoice.items.length > 0 ? invoice.items.map((item) => ({ ...item })) : [createEmptyItem()]);
    } else {
      const today = todayIsoDate();
      setCustomer('');
      setOrderId('');
      setIssueDate(today);
      setDueDate(addDaysIsoDate(today, 30));
      setStatus('draft');
      setDiscountPercent('0');
      setTaxPercent(String(workspace.defaultTaxRate));
      setNotes('');
      setItems([createEmptyItem()]);
    }
  }, [open, invoice, workspace.defaultTaxRate]);

  const totals = useMemo(
    () => calculateInvoiceTotals(items, Number(discountPercent) || 0, Number(taxPercent) || 0),
    [items, discountPercent, taxPercent],
  );

  const handleOrderSelect = (nextOrderId: string) => {
    setOrderId(nextOrderId);
    const linked = orders.find((o) => o.id === nextOrderId);
    if (linked && !customer.trim()) {
      setCustomer(linked.customer);
    }
  };

  const updateItem = (id: string, patch: Partial<InvoiceLineItem>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const addItem = () => {
    setItems((prev) => [...prev, createEmptyItem()]);
  };

  const removeItem = (id: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (!customer.trim()) {
      setError(t('invoices.errCustomer'));
      return;
    }
    if (!issueDate || !dueDate) {
      setError(t('invoices.errDates'));
      return;
    }

    const discountNum = Number(discountPercent);
    const taxNum = Number(taxPercent);
    if (
      !Number.isFinite(discountNum) ||
      discountNum < 0 ||
      discountNum > 100 ||
      !Number.isFinite(taxNum) ||
      taxNum < 0 ||
      taxNum > 100
    ) {
      setError(t('invoices.errPercent'));
      return;
    }

    const validItems = items.every(
      (item) =>
        item.description.trim().length > 0 &&
        Number.isFinite(item.quantity) &&
        item.quantity > 0 &&
        Number.isFinite(item.unitPrice) &&
        item.unitPrice >= 0,
    );
    if (items.length === 0 || !validItems) {
      setError(t('invoices.errItems'));
      return;
    }

    const payload: InvoiceInput = {
      customer: customer.trim(),
      orderId: orderId || undefined,
      issueDate,
      dueDate,
      status,
      items: items.map((item) => ({
        ...item,
        description: item.description.trim(),
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
      })),
      discountPercent: discountNum,
      taxPercent: taxNum,
      notes: notes.trim(),
    };

    setSubmitting(true);
    try {
      if (invoice) {
        const res = await api.invoices.update(invoice.id, payload);
        showToast(t('invoices.updated', { id: res.data.id }), 'success');
        onSaved(res.data);
      } else {
        const res = await api.invoices.create(payload);
        showToast(t('invoices.created', { id: res.data.id }), 'success');
        onSaved(res.data);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save invoice');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? () => {} : onClose}
      title={invoice ? `${t('invoices.editInvoice')} — ${invoice.id}` : t('invoices.newInvoice')}
      size="xl"
      footer={
        <>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            form="invoice-form"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-2xs hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? t('common.saving') : invoice ? t('common.save') : t('common.create')}
          </button>
        </>
      }
    >
      <form id="invoice-form" onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="inv-customer" className="mb-1 block text-sm font-medium text-slate-700">
              {t('invoices.field.customer')} *
            </label>
            <input
              id="inv-customer"
              type="text"
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              placeholder="Acme Corp"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="inv-order" className="mb-1 block text-sm font-medium text-slate-700">
              {t('invoices.field.order')} ({t('common.optional')})
            </label>
            <select
              id="inv-order"
              value={orderId}
              onChange={(e) => handleOrderSelect(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">{t('common.none')}</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id} — {o.customer}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="inv-status" className="mb-1 block text-sm font-medium text-slate-700">
              {t('invoices.field.status')}
            </label>
            <select
              id="inv-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="draft">{t('invoiceStatus.draft')}</option>
              <option value="sent">{t('invoiceStatus.sent')}</option>
              <option value="paid">{t('invoiceStatus.paid')}</option>
              <option value="overdue">{t('invoiceStatus.overdue')}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="inv-issue-date" className="mb-1 block text-sm font-medium text-slate-700">
              {t('invoices.field.issueDate')} *
            </label>
            <input
              id="inv-issue-date"
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="inv-due-date" className="mb-1 block text-sm font-medium text-slate-700">
              {t('invoices.field.dueDate')} *
            </label>
            <input
              id="inv-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="inv-discount" className="mb-1 block text-sm font-medium text-slate-700">
              {t('invoices.field.discount')}
            </label>
            <input
              id="inv-discount"
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="inv-tax" className="mb-1 block text-sm font-medium text-slate-700">
              {t('invoices.field.tax')}
            </label>
            <input
              id="inv-tax"
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={taxPercent}
              onChange={(e) => setTaxPercent(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        {/* Dynamic Line Items */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">{t('invoices.lineItems')}</h3>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
            >
              <Plus className="h-3.5 w-3.5" />
              {t('invoices.addItem')}
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left">{t('invoices.item.description')}</th>
                  <th className="w-24 px-3 py-2 text-right">{t('invoices.item.qty')}</th>
                  <th className="w-32 px-3 py-2 text-right">{t('invoices.item.unitPrice')}</th>
                  <th className="w-32 px-3 py-2 text-right">{t('invoices.item.lineTotal')}</th>
                  <th className="w-12 px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {items.map((item, idx) => {
                  const lineTotal = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
                  return (
                    <tr key={item.id}>
                      <td className="p-2">
                        <input
                          type="text"
                          aria-label={`${t('invoices.item.description')} ${idx + 1}`}
                          value={item.description}
                          onChange={(e) => updateItem(item.id, { description: e.target.value })}
                          placeholder="Consulting services..."
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          aria-label={`${t('invoices.item.qty')} ${idx + 1}`}
                          min="1"
                          step="1"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(item.id, { quantity: Number(e.target.value) })
                          }
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-right text-sm focus:border-indigo-500 focus:outline-none"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          aria-label={`${t('invoices.item.unitPrice')} ${idx + 1}`}
                          min="0"
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateItem(item.id, { unitPrice: Number(e.target.value) })
                          }
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-right text-sm focus:border-indigo-500 focus:outline-none"
                        />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-medium text-slate-900">
                        {formatCurrency(lineTotal, workspace.currency, lang)}
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          disabled={items.length <= 1}
                          onClick={() => removeItem(item.id)}
                          aria-label={`${t('common.delete')} ${idx + 1}`}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Notes & Live Summary */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="inv-notes" className="mb-1 block text-sm font-medium text-slate-700">
              {t('invoices.field.notes')}
            </label>
            <textarea
              id="inv-notes"
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Net 30 wire transfer terms..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <dl className="space-y-2">
              <div className="flex items-center justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd className="font-medium text-slate-900">
                  {formatCurrency(totals.subtotal, workspace.currency, lang)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Discount ({Number(discountPercent) || 0}%)</dt>
                <dd className="font-medium text-rose-600">
                  -{formatCurrency(totals.discountAmount, workspace.currency, lang)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Taxable Base</dt>
                <dd className="font-medium text-slate-900">
                  {formatCurrency(totals.taxableBase, workspace.currency, lang)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Tax / VAT ({Number(taxPercent) || 0}%)</dt>
                <dd className="font-medium text-slate-900">
                  {formatCurrency(totals.taxAmount, workspace.currency, lang)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
                <dt>Grand Total</dt>
                <dd className="text-indigo-700">
                  {formatCurrency(totals.total, workspace.currency, lang)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </form>
    </Modal>
  );
}
