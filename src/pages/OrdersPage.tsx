import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useI18n } from '../i18n/I18nContext';
import { OrdersTable } from '../components/OrdersTable';
import type { User } from '../types';

export function OrdersPage() {
  const { t } = useI18n();
  const [teamMembers, setTeamMembers] = useState<User[]>([]);

  useEffect(() => {
    void api.team
      .list()
      .then((res) => setTeamMembers(res.data))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('orders.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('orders.subtitle')}</p>
      </div>

      <OrdersTable defaultLimit={10} teamMembers={teamMembers} />
    </div>
  );
}
