import { describe, expect, it } from 'vitest';
import { calculateBillSummary } from '../calculator';
import { createSampleBill } from '../sampleBill';
import { formatChatSummary } from '../chatSummary';

describe('chatSummary', () => {
  it('formats a clean WhatsApp/Telegram settlement summary with paid status and totals', () => {
    const bill = createSampleBill(1_700_000_000_000);
    const summary = calculateBillSummary(bill);
    const text = formatChatSummary(bill, summary);

    expect(text).toContain('SplitFair — Kopi & Co. Bangsar • Table 04');
    expect(text).toContain('Table #842');
    expect(text).toContain('Paid by: Nad');
    expect(text).toContain('Nad: RM 55.68 (RM 48.00 + RM 7.68 tax/svc) [Host]');
    expect(text).toContain('Daniel: RM 46.40 (RM 40.00 + RM 6.40 tax/svc) [Pending]');
    expect(text).toContain('Syahmi: RM 26.68 (RM 23.00 + RM 3.68 tax/svc) [Pending]');
    expect(text).toContain('Grand Total: RM 128.76');
  });

  it('includes discount and payment note when configured', () => {
    const bill = createSampleBill(1_700_000_000_000);
    bill.discountEnabled = true;
    bill.discountType = 'fixed';
    bill.discountValue = 1000;
    bill.paymentNote = 'Maybank 1621-8888 • Nad';
    bill.remarks = 'Service charge waived by manager!';

    const summary = calculateBillSummary(bill);
    const text = formatChatSummary(bill, summary);
    expect(text).toContain('Discount: -RM 10.00');
    expect(text).toContain('Pay to: Maybank 1621-8888 • Nad');
    expect(text).toContain('Remarks: Service charge waived by manager!');
  });

  it('includes an unassigned items notice when not all dishes are claimed', () => {
    const bill = createSampleBill(1_700_000_000_000);
    bill.items[4].claimedBy = [];
    const summary = calculateBillSummary(bill);
    const text = formatChatSummary(bill, summary);

    expect(text).toContain('1 item still unassigned');
  });
});
