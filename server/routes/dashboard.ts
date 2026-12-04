import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import { roundMoney } from '../seedData.ts';
import { readDb } from '../store.ts';
import type { OrderStatus } from '../types.ts';

const router = Router();
router.use(requireAuth);

const RANGE_DAYS: Record<string, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

router.get('/summary', (req, res) => {
  const rangeParam = String(req.query.range ?? '30d');
  const range = ['30d', '90d', 'all'].includes(rangeParam) ? rangeParam : '30d';
  const db = readDb();

  let cutoffTime: number | null = null;
  if (range !== 'all') {
    const days = RANGE_DAYS[range];
    const cutoff = new Date();
    cutoff.setUTCHours(0, 0, 0, 0);
    cutoff.setUTCDate(cutoff.getUTCDate() - days);
    cutoffTime = cutoff.getTime();
  }

  const filteredOrders = cutoffTime
    ? db.orders.filter((order) => new Date(order.createdAt).getTime() >= cutoffTime)
    : db.orders;

  const filteredInvoices = cutoffTime
    ? db.invoices.filter((invoice) => new Date(`${invoice.issueDate}T00:00:00Z`).getTime() >= cutoffTime)
    : db.invoices;

  const nonCancelledOrders = filteredOrders.filter((o) => o.status !== 'cancelled');
  const totalRevenue = roundMoney(filteredOrders.reduce((sum, o) => sum + o.amount, 0));
  const activeOrdersCount = filteredOrders.filter(
    (o) => o.status === 'pending' || o.status === 'in_progress',
  ).length;
  const completedCount = filteredOrders.filter((o) => o.status === 'completed').length;
  const completionRate =
    nonCancelledOrders.length > 0
      ? Math.round((completedCount / nonCancelledOrders.length) * 1000) / 10
      : 0;

  const pendingInvoices = filteredInvoices.filter((inv) => inv.status === 'sent');
  const pendingInvoicesCount = pendingInvoices.length;
  const pendingInvoicesAmount = roundMoney(
    pendingInvoices.reduce((sum, inv) => sum + inv.total, 0),
  );

  const monthMap = new Map<string, { month: string; revenue: number; orders: number }>();
  for (const order of nonCancelledOrders) {
    const monthKey = order.createdAt.slice(0, 7);
    const existing = monthMap.get(monthKey) ?? { month: monthKey, revenue: 0, orders: 0 };
    existing.revenue = roundMoney(existing.revenue + order.amount);
    existing.orders += 1;
    monthMap.set(monthKey, existing);
  }
  const revenueByMonth = Array.from(monthMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month),
  );

  const statuses: OrderStatus[] = ['pending', 'in_progress', 'completed', 'cancelled'];
  const ordersByStatus = statuses.map((status) => ({
    status,
    count: filteredOrders.filter((o) => o.status === status).length,
  }));

  res.json({
    range,
    kpis: {
      totalRevenue,
      activeOrders: activeOrdersCount,
      pendingInvoicesCount,
      pendingInvoicesAmount,
      completionRate,
      totalOrders: filteredOrders.length,
    },
    revenueByMonth,
    ordersByStatus,
  });
});

export default router;
