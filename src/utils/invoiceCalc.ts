import type { InvoiceLineItem } from '../types';

export interface InvoiceCalculationResult {
  subtotal: number;
  discountAmount: number;
  taxableBase: number;
  taxAmount: number;
  total: number;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateInvoiceTotals(
  items: InvoiceLineItem[],
  discountPercent: number,
  taxPercent: number,
): InvoiceCalculationResult {
  const subtotal = roundMoney(
    items.reduce((sum, item) => {
      const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
      const price = Number.isFinite(item.unitPrice) ? Math.max(0, item.unitPrice) : 0;
      return sum + qty * price;
    }, 0),
  );

  const clampedDiscount = Math.max(0, Math.min(100, Number(discountPercent) || 0));
  const clampedTax = Math.max(0, Math.min(100, Number(taxPercent) || 0));

  const discountAmount = roundMoney(subtotal * (clampedDiscount / 100));
  const taxableBase = roundMoney(subtotal - discountAmount);
  const taxAmount = roundMoney(subtotal * (clampedTax / 100));
  const total = roundMoney(taxableBase + taxAmount);

  return {
    subtotal,
    discountAmount,
    taxableBase,
    taxAmount,
    total,
  };
}
