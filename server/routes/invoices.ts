import { Router } from 'express';
import { requireAuth, requireRole } from '../auth.ts';
import { computeInvoiceTotals, roundMoney } from '../seedData.ts';
import { nextInvoiceId, readDb, writeDb } from '../store.ts';
import type { Invoice, InvoiceLineItem, InvoiceStatus } from '../types.ts';

const router = Router();

const VALID_STATUSES: InvoiceStatus[] = ['draft', 'sent', 'paid', 'overdue'];

function parseLineItems(rawItems: unknown): InvoiceLineItem[] | null {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return null;
  }

  const parsed: InvoiceLineItem[] = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const raw = rawItems[i] as Partial<InvoiceLineItem>;
    const description = String(raw?.description ?? '').trim();
    const quantity = Number(raw?.quantity);
    const unitPrice = Number(raw?.unitPrice);
    if (!description || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
      return null;
    }
    parsed.push({
      id: raw?.id ? String(raw.id) : `li-${Date.now()}-${i + 1}`,
      description,
      quantity,
      unitPrice: roundMoney(unitPrice),
    });
  }
  return parsed;
}

router.get('/', (req, res) => {
  const status = String(req.query.status ?? '').trim();
  const search = String(req.query.search ?? '').trim().toLowerCase();

  const db = readDb();
  let items = [...db.invoices];

  if (status && status !== 'all') {
    items = items.filter((inv) => inv.status === status);
  }

  if (search) {
    items = items.filter(
      (inv) =>
        inv.id.toLowerCase().includes(search) ||
        inv.customer.toLowerCase().includes(search) ||
        (inv.orderId ?? '').toLowerCase().includes(search) ||
        inv.notes.toLowerCase().includes(search),
    );
  }

  items.sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.id.localeCompare(a.id));

  res.json({ data: items });
});

router.post('/', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const customer = String(req.body?.customer ?? '').trim();
  const orderId = String(req.body?.orderId ?? '').trim() || undefined;
  const issueDate = String(req.body?.issueDate ?? '').trim();
  const dueDate = String(req.body?.dueDate ?? '').trim();
  const status = String(req.body?.status ?? 'draft') as InvoiceStatus;
  const discountPercent = Number(req.body?.discountPercent ?? 0);
  const taxPercent = Number(req.body?.taxPercent ?? 23);
  const notes = String(req.body?.notes ?? '').trim();
  const items = parseLineItems(req.body?.items);

  if (!customer) {
    res.status(400).json({ error: 'Customer name is required' });
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate) || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    res.status(400).json({ error: 'Valid issue date and due date are required' });
    return;
  }
  if (!VALID_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Invalid invoice status' });
    return;
  }
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    res.status(400).json({ error: 'Discount must be between 0 and 100%' });
    return;
  }
  if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
    res.status(400).json({ error: 'Tax rate must be between 0 and 100%' });
    return;
  }
  if (!items) {
    res.status(400).json({ error: 'At least one valid line item is required' });
    return;
  }

  const db = readDb();
  const totals = computeInvoiceTotals(items, discountPercent, taxPercent);
  const invoice: Invoice = {
    id: nextInvoiceId(db),
    orderId,
    customer,
    issueDate,
    dueDate,
    status,
    items,
    discountPercent,
    taxPercent,
    ...totals,
    notes,
  };

  db.invoices.unshift(invoice);
  writeDb(db);
  res.status(201).json({ data: invoice });
});

router.patch('/:id', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const db = readDb();
  const index = db.invoices.findIndex((inv) => inv.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  const existing = db.invoices[index];
  const updated: Invoice = { ...existing };

  if (req.body?.customer !== undefined) {
    const customer = String(req.body.customer).trim();
    if (!customer) {
      res.status(400).json({ error: 'Customer name cannot be empty' });
      return;
    }
    updated.customer = customer;
  }

  if (req.body?.orderId !== undefined) {
    const orderId = String(req.body.orderId).trim();
    updated.orderId = orderId || undefined;
  }

  if (req.body?.issueDate !== undefined) {
    const issueDate = String(req.body.issueDate).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate)) {
      res.status(400).json({ error: 'Invalid issue date' });
      return;
    }
    updated.issueDate = issueDate;
  }

  if (req.body?.dueDate !== undefined) {
    const dueDate = String(req.body.dueDate).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      res.status(400).json({ error: 'Invalid due date' });
      return;
    }
    updated.dueDate = dueDate;
  }

  if (updated.dueDate < updated.issueDate) {
    res.status(400).json({ error: 'Due date must be on or after the issue date' });
    return;
  }

  if (req.body?.status !== undefined) {
    const status = String(req.body.status) as InvoiceStatus;
    if (!VALID_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid invoice status' });
      return;
    }
    updated.status = status;
  }

  if (req.body?.discountPercent !== undefined) {
    const discountPercent = Number(req.body.discountPercent);
    if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
      res.status(400).json({ error: 'Discount must be between 0 and 100%' });
      return;
    }
    updated.discountPercent = discountPercent;
  }

  if (req.body?.taxPercent !== undefined) {
    const taxPercent = Number(req.body.taxPercent);
    if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
      res.status(400).json({ error: 'Tax rate must be between 0 and 100%' });
      return;
    }
    updated.taxPercent = taxPercent;
  }

  if (req.body?.items !== undefined) {
    const items = parseLineItems(req.body.items);
    if (!items) {
      res.status(400).json({ error: 'At least one valid line item is required' });
      return;
    }
    updated.items = items;
  }

  if (req.body?.notes !== undefined) {
    updated.notes = String(req.body.notes).trim();
  }

  const totals = computeInvoiceTotals(updated.items, updated.discountPercent, updated.taxPercent);
  Object.assign(updated, totals);

  db.invoices[index] = updated;
  writeDb(db);
  res.json({ data: updated });
});

router.delete('/:id', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const db = readDb();
  const index = db.invoices.findIndex((inv) => inv.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  const [removed] = db.invoices.splice(index, 1);
  writeDb(db);
  res.json({ deleted: true, id: removed.id });
});

export default router;
