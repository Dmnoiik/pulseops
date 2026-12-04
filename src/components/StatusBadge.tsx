import { useI18n } from '../i18n/I18nContext';
import type { InvoiceStatus, OrderStatus, Priority, UserRole, UserStatus } from '../types';

const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  in_progress: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  cancelled: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

const INVOICE_STATUS_STYLES: Record<InvoiceStatus, string> = {
  draft: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  sent: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  overdue: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

const PRIORITY_STYLES: Record<Priority, string> = {
  low: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  medium: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  high: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

const ROLE_STYLES: Record<UserRole, string> = {
  admin: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  manager: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  viewer: 'bg-slate-100 text-slate-700 ring-slate-500/20',
};

const MEMBER_STATUS_STYLES: Record<UserStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  invited: 'bg-amber-50 text-amber-700 ring-amber-600/20',
};

const BASE_BADGE =
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap';

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useI18n();
  return <span className={`${BASE_BADGE} ${ORDER_STATUS_STYLES[status]}`}>{t(`orderStatus.${status}`)}</span>;
}

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const { t } = useI18n();
  return (
    <span className={`${BASE_BADGE} ${INVOICE_STATUS_STYLES[status]}`}>
      {t(`invoiceStatus.${status}`)}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const { t } = useI18n();
  return <span className={`${BASE_BADGE} ${PRIORITY_STYLES[priority]}`}>{t(`priority.${priority}`)}</span>;
}

export function RoleBadge({ role }: { role: UserRole }) {
  const { t } = useI18n();
  return <span className={`${BASE_BADGE} ${ROLE_STYLES[role]}`}>{t(`role.${role}`)}</span>;
}

export function MemberStatusBadge({ status }: { status: UserStatus }) {
  const { t } = useI18n();
  return (
    <span className={`${BASE_BADGE} ${MEMBER_STATUS_STYLES[status]}`}>
      {t(`memberStatus.${status}`)}
    </span>
  );
}
