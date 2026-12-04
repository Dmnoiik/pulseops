import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import { api, type OrderInput } from '../services/api';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../context/ToastContext';
import { addDaysIsoDate, todayIsoDate } from '../utils/format';
import type { Order, OrderStatus, Priority, User } from '../types';

interface OrderModalProps {
  open: boolean;
  onClose: () => void;
  order?: Order | null;
  teamMembers: User[];
  onSaved: (order: Order) => void;
}

export function OrderModal({ open, onClose, order, teamMembers, onSaved }: OrderModalProps) {
  const { t } = useI18n();
  const { showToast } = useToast();

  const [customer, setCustomer] = useState('');
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<OrderStatus>('pending');
  const [priority, setPriority] = useState<Priority>('medium');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (order) {
      setCustomer(order.customer);
      setTitle(order.title);
      setStatus(order.status);
      setPriority(order.priority);
      setAmount(String(order.amount));
      setDueDate(order.dueDate);
      setAssigneeId(order.assigneeId);
      setNotes(order.notes);
    } else {
      setCustomer('');
      setTitle('');
      setStatus('pending');
      setPriority('medium');
      setAmount('');
      setDueDate(addDaysIsoDate(todayIsoDate(), 14));
      setAssigneeId(teamMembers[0]?.id ?? 'usr-1');
      setNotes('');
    }
  }, [open, order, teamMembers]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    const parsedAmount = Number.parseInt(amount, 10);
    if (!customer.trim()) {
      setError(t('orders.errCustomer'));
      return;
    }
    if (!title.trim()) {
      setError(t('orders.errTitle'));
      return;
    }
    if (!Number.isFinite(parsedAmount)) {
      setError(t('orders.errAmount'));
      return;
    }
    if (!dueDate) {
      setError(t('orders.errDueDate'));
      return;
    }

    const payload: OrderInput = {
      customer: customer.trim(),
      title: title.trim(),
      status,
      priority,
      amount: parsedAmount,
      dueDate,
      assigneeId: assigneeId || teamMembers[0]?.id || 'usr-1',
      notes: notes.trim(),
    };

    setSubmitting(true);
    try {
      if (order) {
        const res = await api.orders.update(order.id, payload);
        showToast(t('orders.updated', { id: res.data.id }), 'success');
        onSaved(res.data);
      } else {
        const res = await api.orders.create(payload);
        showToast(t('orders.created', { id: res.data.id }), 'success');
        onSaved(res.data);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? () => {} : onClose}
      title={order ? `${t('orders.editOrder')} — ${order.id}` : t('orders.newOrder')}
      size="lg"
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
            form="order-form"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-2xs hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? t('common.saving') : order ? t('common.save') : t('common.create')}
          </button>
        </>
      }
    >
      <form id="order-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="order-customer" className="mb-1 block text-sm font-medium text-slate-700">
              {t('orders.field.customer')} *
            </label>
            <input
              id="order-customer"
              type="text"
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              placeholder="Acme Corp"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="order-amount" className="mb-1 block text-sm font-medium text-slate-700">
              {t('orders.field.amount')} *
            </label>
            <input
              id="order-amount"
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="2500"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="order-title" className="mb-1 block text-sm font-medium text-slate-700">
            {t('orders.field.title')} *
          </label>
          <input
            id="order-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enterprise Cloud Migration"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="order-status" className="mb-1 block text-sm font-medium text-slate-700">
              {t('orders.field.status')}
            </label>
            <select
              id="order-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="pending">{t('orderStatus.pending')}</option>
              <option value="in_progress">{t('orderStatus.in_progress')}</option>
              <option value="completed">{t('orderStatus.completed')}</option>
              <option value="cancelled">{t('orderStatus.cancelled')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="order-priority" className="mb-1 block text-sm font-medium text-slate-700">
              {t('orders.field.priority')}
            </label>
            <select
              id="order-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="low">{t('priority.low')}</option>
              <option value="medium">{t('priority.medium')}</option>
              <option value="high">{t('priority.high')}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="order-due-date" className="mb-1 block text-sm font-medium text-slate-700">
              {t('orders.field.dueDate')} *
            </label>
            <input
              id="order-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="order-assignee" className="mb-1 block text-sm font-medium text-slate-700">
              {t('orders.field.assignee')}
            </label>
            <select
              id="order-assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {teamMembers.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name} ({t(`role.${member.role}`)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="order-notes" className="mb-1 block text-sm font-medium text-slate-700">
            {t('orders.field.notes')}
          </label>
          <textarea
            id="order-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </form>
    </Modal>
  );
}
