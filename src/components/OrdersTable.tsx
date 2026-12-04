import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate } from '../utils/format';
import { PriorityBadge } from './StatusBadge';
import { OrderModal } from './OrderModal';
import { ConfirmDialog } from './ConfirmDialog';
import type { Order, OrderStatus, User } from '../types';

interface OrdersTableProps {
  title?: string;
  defaultLimit?: number;
  teamMembers: User[];
  onOrdersChanged?: () => void;
  showCreateButton?: boolean;
  externalRefreshKey?: number;
}

type SortField = 'id' | 'customer' | 'title' | 'status' | 'priority' | 'amount' | 'dueDate' | 'createdAt';

export function OrdersTable({
  title,
  defaultLimit = 5,
  teamMembers,
  onOrdersChanged,
  showCreateButton = true,
  externalRefreshKey = 0,
}: OrdersTableProps) {
  const { isAuthenticated, canEdit, workspace } = useAuth();
  const { t, lang } = useI18n();
  const { showToast } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortField>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(defaultLimit);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed && orders.length === 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.orders.list({
        search: debouncedSearch || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        priority: priorityFilter !== 'all' ? priorityFilter : undefined,
        sortBy,
        sortDir,
        page,
        limit,
      });
      setOrders(response.data);
      setTotal(response.meta.total);
      setTotalPages(response.meta.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, priorityFilter, sortBy, sortDir, page, limit]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders, externalRefreshKey]);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    setPage(1);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setPage(1);
  };

  const handleStatusFilterChange = (value: string) => {
    setStatusFilter(value);
  };

  const handlePriorityFilterChange = (value: string) => {
    setPriorityFilter(value);
  };

  const handleLimitChange = (nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
  };

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
    setPage(1);
  };

  const handleInlineStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    if (order.status === nextStatus) return;
    setUpdatingStatusId(order.id);
    try {
      const res = await api.orders.update(order.id, { status: nextStatus });
      setOrders((prev) => prev.map((item) => (item.id === order.id ? res.data : item)));
      showToast(t('orders.updated', { id: order.id }), 'success');
      onOrdersChanged?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingOrder) return;
    const targetId = deletingOrder.id;
    setDeleteLoading(true);
    setOrders((prev) => prev.filter((item) => item.id !== targetId));
    setDeletingOrder(null);
    try {
      await api.orders.delete(targetId);
      showToast(t('orders.deleted', { id: targetId }), 'success');
      if (orders.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        await fetchOrders();
      }
      onOrdersChanged?.();
    } catch (err) {
      console.error('Failed to delete order:', err);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleSaved = () => {
    void fetchOrders();
    onOrdersChanged?.();
  };

  const memberNameById = (id: string) =>
    teamMembers.find((m) => m.id === id)?.name ?? '—';

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-indigo-600" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-indigo-600" />
    );
  };

  const fromRow = total === 0 ? 0 : (page - 1) * limit + 1;
  const toRow = Math.min(page * limit, total);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-base font-semibold text-slate-900">{title}</h2>}
          <div className="ml-auto flex items-center gap-2">
            {showCreateButton && canEdit && (
              <button
                type="button"
                onClick={() => {
                  setEditingOrder(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-2xs transition hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                {t('orders.newOrder')}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              aria-label={t('orders.searchPlaceholder')}
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder={t('orders.searchPlaceholder')}
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-9 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label={t('common.clear')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="md:col-span-3">
            <select
              aria-label={t('orders.filterStatus')}
              value={statusFilter}
              onChange={(e) => handleStatusFilterChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="all">{t('orders.allStatuses')}</option>
              <option value="pending">{t('orderStatus.pending')}</option>
              <option value="in_progress">{t('orderStatus.in_progress')}</option>
              <option value="completed">{t('orderStatus.completed')}</option>
              <option value="cancelled">{t('orderStatus.cancelled')}</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label={t('orders.filterPriority')}
              value={priorityFilter}
              onChange={(e) => handlePriorityFilterChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="all">{t('orders.allPriorities')}</option>
              <option value="high">{t('priority.high')}</option>
              <option value="medium">{t('priority.medium')}</option>
              <option value="low">{t('priority.low')}</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label={t('common.rowsPerPage')}
              value={limit}
              onChange={(e) => handleLimitChange(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value={5}>5 / {t('common.rowsPerPage').toLowerCase().split(' ')[0]}</option>
              <option value={10}>10 / {t('common.rowsPerPage').toLowerCase().split(' ')[0]}</option>
              <option value={20}>20 / {t('common.rowsPerPage').toLowerCase().split(' ')[0]}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      {error ? (
        <div className="p-8 text-center">
          <p className="text-sm text-rose-600">{error}</p>
          <button
            type="button"
            onClick={() => void fetchOrders()}
            className="mt-3 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('id')}
                    className="inline-flex items-center gap-1 hover:text-slate-800"
                  >
                    {t('orders.col.id')}
                    {renderSortIcon('id')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('customer')}
                    className="inline-flex items-center gap-1 hover:text-slate-800"
                  >
                    {t('orders.col.customer')}
                    {renderSortIcon('customer')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('title')}
                    className="inline-flex items-center gap-1 hover:text-slate-800"
                  >
                    {t('orders.col.title')}
                    {renderSortIcon('title')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-800"
                  >
                    {t('orders.col.status')}
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('priority')}
                    className="inline-flex items-center gap-1 hover:text-slate-800"
                  >
                    {t('orders.col.priority')}
                    {renderSortIcon('priority')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('amount')}
                    className="inline-flex items-center gap-1 hover:text-slate-800"
                  >
                    {t('orders.col.amount')}
                    {renderSortIcon('amount')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('dueDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-800"
                  >
                    {t('orders.col.dueDate')}
                    {renderSortIcon('dueDate')}
                  </button>
                </th>
                <th className="px-4 py-3">{t('orders.col.assignee')}</th>
                <th className="px-4 py-3 text-right">{t('orders.col.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    {t('common.loading')}
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center">
                    <p className="font-medium text-slate-700">{t('orders.empty')}</p>
                    <p className="mt-1 text-xs text-slate-500">{t('orders.emptyHint')}</p>
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="transition hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-indigo-600">
                      {order.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      {order.customer}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-slate-600" title={order.title}>
                      {order.title}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <select
                        aria-label={`${t('orders.col.status')} ${order.id}`}
                        value={order.status}
                        disabled={!isAuthenticated || updatingStatusId === order.id}
                        onChange={(e) =>
                          void handleInlineStatusChange(order, e.target.value as OrderStatus)
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-70"
                      >
                        <option value="pending">{t('orderStatus.pending')}</option>
                        <option value="in_progress">{t('orderStatus.in_progress')}</option>
                        <option value="completed">{t('orderStatus.completed')}</option>
                        <option value="cancelled">{t('orderStatus.cancelled')}</option>
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <PriorityBadge priority={order.priority} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(order.amount, workspace.currency, lang)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatDate(order.dueDate, lang)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {memberNameById(order.assigneeId)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => {
                            setEditingOrder(order);
                            setModalOpen(true);
                          }}
                          aria-label={`${t('common.edit')} ${order.id}`}
                          className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => setDeletingOrder(order)}
                          aria-label={`${t('common.delete')} ${order.id}`}
                          className="rounded-md p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600 sm:px-5">
        <div>
          {total === 0
            ? t('orders.showingZero')
            : t('orders.showing', { from: fromRow, to: toRow, total })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">
            {t('orders.pageOf', { page, totalPages })}
          </span>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {t('common.previous')}
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {t('common.next')}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <OrderModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        order={editingOrder}
        teamMembers={teamMembers}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deletingOrder)}
        onClose={() => setDeletingOrder(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleteLoading}
        title={t('orders.deleteTitle')}
        message={
          deletingOrder
            ? t('orders.deleteMessage', {
                id: deletingOrder.id,
                customer: deletingOrder.customer,
              })
            : ''
        }
        confirmLabel={t('common.delete')}
      />
    </div>
  );
}
