import { formatMinorUnits } from './calculator';
import type { BillState, BillSummary } from './types';

export function formatChatSummary(bill: BillState, summary: BillSummary): string {
  const lines: string[] = [];

  lines.push(`SplitFair — ${bill.venueName}`);
  lines.push(`Table #${bill.roomCode} • ${bill.currency}`);
  lines.push('');

  for (const diner of bill.diners) {
    const s = summary.settlements[diner.id];
    if (!s) continue;
    const total = formatMinorUnits(s.totalCents, bill.currency);
    const base = formatMinorUnits(s.baseCents, bill.currency);
    const taxSvc = formatMinorUnits(s.taxSvcCents, bill.currency);
    const status = diner.paid ? '[Paid]' : '[Pending]';
    lines.push(`• ${diner.name}: ${total} (${base} + ${taxSvc} tax/svc) ${status}`);
  }

  lines.push('');
  lines.push(`Subtotal: ${formatMinorUnits(summary.subtotalCents, bill.currency)}`);
  if (bill.serviceChargeEnabled && bill.serviceChargeRate > 0) {
    lines.push(
      `Service Charge (${bill.serviceChargeRate}%): ${formatMinorUnits(summary.serviceChargeCents, bill.currency)}`,
    );
  }
  if (bill.sstEnabled && bill.sstRate > 0) {
    lines.push(
      `SST (${bill.sstRate}%): ${formatMinorUnits(summary.sstCents, bill.currency)}`,
    );
  }
  lines.push(`Grand Total: ${formatMinorUnits(summary.grandTotalCents, bill.currency)}`);

  if (summary.unassignedItemCount > 0) {
    const noun = summary.unassignedItemCount === 1 ? 'item' : 'items';
    lines.push(
      `Note: ${summary.unassignedItemCount} ${noun} still unassigned (${formatMinorUnits(summary.unassignedSubtotalCents, bill.currency)}).`,
    );
  }

  return lines.join('\n');
}
