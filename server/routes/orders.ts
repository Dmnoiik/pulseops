import { Router } from 'express';
import { requireAuth, requireRole } from '../auth.ts';
import { roundMoney } from '../seedData.ts';
import { nextOrderId, readDb, writeDb } from '../store.ts';
import type { Order, OrderStatus, Priority } from '../types.ts';

const router = Router();

const VALID_STATUSES: OrderStatus[] = ['pending', 'in_progress', 'completed', 'cancelled'];
const VALID_PRIORITIES: Priority[] = ['low', 'medium', 'high'];
const PRIORITY_RANK: Record<Priority, number> = { low: 1, medium: 2, high: 3 };

router.get('/', (req, res) => {
  const search = String(req.query.search ?? '').trim().toLowerCase();
  const status = String(req.query.status ?? '').trim();
  const priority = String(req.query.priority ?? '').trim();
  const sortBy = String(req.query.sortBy ?? 'createdAt').trim();
  const sortDir = String(req.query.sortDir ?? 'desc').trim().toLowerCase() === 'asc' ? 'asc' : 'desc';
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '10'), 10) || 10));

  const db = readDb();
  let items = [...db.orders];

  if (search) {
    items = items.filter(
      (order) =>
        order.id.toLowerCase().includes(search) ||
        order.customer.toLowerCase().includes(search) ||
        order.title.toLowerCase().includes(search) ||
        order.notes.toLowerCase().includes(search),
    );
  } else if (status && status !== 'all') {
    items = items.filter((order) => order.status === status);
  }

  if (priority && priority !== 'all') {
    items = items.filter((order) => order.priority === priority);
  }

  const direction = sortDir === 'asc' ? 1 : -1;
  items.sort((a, b) => {
    switch (sortBy) {
      case 'id':
        return a.id.localeCompare(b.id) * direction;
      case 'customer':
        return a.customer.localeCompare(b.customer) * direction;
      case 'title':
        return a.title.localeCompare(b.title) * direction;
      case 'status':
        return a.status.localeCompare(b.status) * direction;
      case 'priority':
        return (PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]) * direction;
      case 'amount':
        return String(a.amount).localeCompare(String(b.amount)) * direction;
      case 'dueDate':
        return a.dueDate.localeCompare(b.dueDate) * direction;
      case 'createdAt':
      default:
        return a.createdAt.localeCompare(b.createdAt) * direction;
    }
  });

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;
  const paginated = items.slice(offset, offset + limit);

  res.json({
    data: paginated,
    meta: {
      total,
      page,
      limit,
      totalPages,
    },
  });
});

router.get('/:id', (req, res) => {
  const db = readDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  res.json({ data: order });
});

router.post('/', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const customer = String(req.body?.customer ?? '').trim();
  const title = String(req.body?.title ?? '').trim();
  const status = String(req.body?.status ?? 'pending') as OrderStatus;
  const priority = String(req.body?.priority ?? 'medium') as Priority;
  const amount = Number(req.body?.amount);
  const dueDate = String(req.body?.dueDate ?? '').trim();
  const assigneeId = String(req.body?.assigneeId ?? '').trim();
  const notes = String(req.body?.notes ?? '').trim();

  if (!customer) {
    res.status(400).json({ error: 'Customer name is required' });
    return;
  }
  if (!title) {
    res.status(400).json({ error: 'Order title is required' });
    return;
  }
  if (!VALID_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Invalid order status' });
    return;
  }
  if (!VALID_PRIORITIES.includes(priority)) {
    res.status(400).json({ error: 'Invalid order priority' });
    return;
  }
  if (!Number.isFinite(amount)) {
    res.status(400).json({ error: 'Amount must be a valid number' });
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    res.status(400).json({ error: 'Valid due date (YYYY-MM-DD) is required' });
    return;
  }

  const db = readDb();
  const resolvedAssignee = db.users.some((u) => u.id === assigneeId)
    ? assigneeId
    : db.users[0]?.id ?? 'usr-1';

  const order: Order = {
    id: nextOrderId(db),
    customer,
    title,
    status,
    priority,
    amount: roundMoney(amount),
    createdAt: new Date().toISOString(),
    dueDate,
    assigneeId: resolvedAssignee,
    notes,
  };

  db.orders.unshift(order);
  writeDb(db);
  res.status(201).json({ data: order });
});

router.patch('/:id', requireAuth, (req, res) => {
  const db = readDb();
  const index = db.orders.findIndex((o) => o.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  const existing = db.orders[index];
  const updated: Order = { ...existing };

  if (req.body?.customer !== undefined) {
    const customer = String(req.body.customer).trim();
    if (!customer) {
      res.status(400).json({ error: 'Customer name cannot be empty' });
      return;
    }
    updated.customer = customer;
  }

  if (req.body?.title !== undefined) {
    const title = String(req.body.title).trim();
    if (!title) {
      res.status(400).json({ error: 'Order title cannot be empty' });
      return;
    }
    updated.title = title;
  }

  if (req.body?.status !== undefined) {
    const status = String(req.body.status) as OrderStatus;
    if (!VALID_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid order status' });
      return;
    }
    updated.status = status;
  }

  if (req.body?.priority !== undefined) {
    const priority = String(req.body.priority) as Priority;
    if (!VALID_PRIORITIES.includes(priority)) {
      res.status(400).json({ error: 'Invalid order priority' });
      return;
    }
    updated.priority = priority;
  }

  if (req.body?.amount !== undefined) {
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Amount must be a positive number' });
      return;
    }
    updated.amount = roundMoney(amount);
  }

  if (req.body?.dueDate !== undefined) {
    const dueDate = String(req.body.dueDate).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      res.status(400).json({ error: 'Valid due date (YYYY-MM-DD) is required' });
      return;
    }
    updated.dueDate = dueDate;
  }

  if (req.body?.assigneeId !== undefined) {
    const assigneeId = String(req.body.assigneeId).trim();
    if (db.users.some((u) => u.id === assigneeId)) {
      updated.assigneeId = assigneeId;
    }
  }

  if (req.body?.notes) {
    updated.notes = String(req.body.notes).trim();
  }

  db.orders[index] = updated;
  writeDb(db);
  res.json({ data: updated });
});

router.delete('/:id', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const db = readDb();
  const index = db.orders.findIndex((o) => o.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  const target = db.orders[index];
  const linkedInvoice = db.invoices.find((invoice) => invoice.orderId === target.id);
  if (linkedInvoice) {
    throw new Error(`Order ${target.id} is referenced by invoice ${linkedInvoice.id}`);
  }

  const [removed] = db.orders.splice(index, 1);
  for (const task of db.tasks) {
    if (task.orderId === removed.id) {
      delete task.orderId;
    }
  }

  writeDb(db);
  res.json({ deleted: true, id: removed.id });
});

export default router;
