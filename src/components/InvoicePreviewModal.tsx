import { Printer } from 'lucide-react';
import { Modal } from './Modal';
import { InvoiceStatusBadge } from './StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { formatCurrency, formatDate } from '../utils/format';
import type { Invoice } from '../types';

interface InvoicePreviewModalProps {
  invoice: Invoice | null;
  onClose: () => void;
}

export function InvoicePreviewModal({ invoice, onClose }: InvoicePreviewModalProps) {
  const { workspace } = useAuth();
  const { t, lang } = useI18n();

  if (!invoice) return null;

  const taxableBase = Math.round((invoice.subtotal - invoice.discountAmount) * 100) / 100;

  return (
    <Modal
      open={Boolean(invoice)}
      onClose={onClose}
      title={`${t('invoices.previewTitle')} — ${invoice.id}`}
      size="lg"
      footer={
        <>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            {t('common.print')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            {t('common.close')}
          </button>
        </>
      }
    >
      <div className="printable-invoice space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t('invoices.from')}
            </p>
            <h3 className="mt-1 text-xl font-bold text-slate-900">{workspace.companyName}</h3>
            <p className="text-sm text-slate-500">billing@pulseops.io</p>
          </div>
          <div className="text-right">
            <div className="font-mono text-lg font-bold text-indigo-700">{invoice.id}</div>
            <div className="mt-1">
              <InvoiceStatusBadge status={invoice.status} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t('invoices.billTo')}
            </p>
            <p className="mt-1 text-base font-semibold text-slate-900">{invoice.customer}</p>
            {invoice.orderId && (
              <p className="mt-0.5 text-xs text-slate-500">
                {t('invoices.col.order')}: <span className="font-mono font-medium">{invoice.orderId}</span>
              </p>
            )}
          </div>
          <div className="space-y-1 text-sm sm:text-right">
            <div>
              <span className="text-slate-500">{t('invoices.field.issueDate')}: </span>
              <span className="font-medium text-slate-900">
                {formatDate(invoice.issueDate, lang)}
              </span>
            </div>
            <div>
              <span className="text-slate-500">{t('invoices.field.dueDate')}: </span>
              <span className="font-medium text-slate-900">
                {formatDate(invoice.dueDate, lang)}
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-2.5 text-left">{t('invoices.item.description')}</th>
                <th className="px-4 py-2.5 text-right">{t('invoices.item.qty')}</th>
                <th className="px-4 py-2.5 text-right">{t('invoices.item.unitPrice')}</th>
                <th className="px-4 py-2.5 text-right">{t('invoices.item.lineTotal')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-2.5 text-slate-800">{item.description}</td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{item.quantity}</td>
                  <td className="px-4 py-2.5 text-right text-slate-600">
                    {formatCurrency(item.unitPrice, workspace.currency, lang)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                    {formatCurrency(item.quantity * item.unitPrice, workspace.currency, lang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col justify-between gap-4 sm:flex-row">
          <div className="max-w-sm text-sm text-slate-600">
            {invoice.notes && (
              <>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {t('invoices.field.notes')}
                </p>
                <p className="mt-1">{invoice.notes}</p>
              </>
            )}
          </div>

          <dl className="w-full max-w-xs space-y-2 rounded-lg bg-slate-50 p-4 text-sm">
            <div className="flex justify-between text-slate-600">
              <dt>Subtotal</dt>
              <dd className="font-medium text-slate-900">
                {formatCurrency(invoice.subtotal, workspace.currency, lang)}
              </dd>
            </div>
            <div className="flex justify-between text-slate-600">
              <dt>Discount ({invoice.discountPercent}%)</dt>
              <dd className="font-medium text-rose-600">
                -{formatCurrency(invoice.discountAmount, workspace.currency, lang)}
              </dd>
            </div>
            <div className="flex justify-between text-slate-600">
              <dt>Taxable Base</dt>
              <dd className="font-medium text-slate-900">
                {formatCurrency(taxableBase, workspace.currency, lang)}
              </dd>
            </div>
            <div className="flex justify-between text-slate-600">
              <dt>Tax / VAT ({invoice.taxPercent}%)</dt>
              <dd className="font-medium text-slate-900">
                {formatCurrency(invoice.taxAmount, workspace.currency, lang)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <dt>Grand Total</dt>
              <dd className="text-indigo-700">
                {formatCurrency(invoice.total, workspace.currency, lang)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </Modal>
  );
}
