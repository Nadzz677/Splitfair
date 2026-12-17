import { describe, expect, it } from 'vitest';
import { createSampleBill } from '../sampleBill';
import type { BillState } from '../types';
import {
  calculateBillSummary,
  distributeByWeights,
  formatMinorUnits,
  parsePriceToMinorUnits,
  rescaleBillCurrency,
} from '../calculator';

describe('calculator', () => {
  it('matches the Kopi & Co. Bangsar reference receipt math exactly', () => {
    const bill = createSampleBill(1_700_000_000_000);
    const summary = calculateBillSummary(bill);

    expect(summary.subtotalCents).toBe(11100);
    expect(summary.assignedSubtotalCents).toBe(11100);
    expect(summary.unassignedSubtotalCents).toBe(0);
    expect(summary.serviceChargeCents).toBe(1110);
    expect(summary.sstCents).toBe(666);
    expect(summary.totalTaxSvcCents).toBe(1776);
    expect(summary.grandTotalCents).toBe(12876);
    expect(summary.assignedItemCount).toBe(5);
    expect(summary.unassignedItemCount).toBe(0);

    expect(summary.settlements['d-nad']).toMatchObject({
      baseCents: 4800,
      taxSvcCents: 768,
      totalCents: 5568,
    });
    expect(summary.settlements['d-daniel']).toMatchObject({
      baseCents: 4000,
      taxSvcCents: 640,
      totalCents: 4640,
    });
    expect(summary.settlements['d-syahmi']).toMatchObject({
      baseCents: 2300,
      taxSvcCents: 368,
      totalCents: 2668,
    });

    const totalAcrossDiners = Object.values(summary.settlements).reduce(
      (acc, s) => acc + s.totalCents,
      0,
    );
    expect(totalAcrossDiners).toBe(summary.grandTotalCents);
  });

  it('distributes 1-cent remainders deterministically so diner totals always equal grand total', () => {
    const bill: BillState = {
      version: 1,
      roomCode: '101',
      venueName: 'Test Cafe',
      createdAt: 1_700_000_000_000,
      currency: 'MYR',
      receiptTheme: 'classic',
      serviceChargeEnabled: true,
      sstEnabled: true,
      serviceChargeRate: 10,
      sstRate: 6,
      discountEnabled: false,
      discountType: 'percent',
      discountValue: 0,
      paidByDinerId: null,
      paymentNote: '',
      remarks: '',
      splitTaxProportionally: true,
      diners: [
        { id: 'a', name: 'A', colorIndex: 0, paid: false },
        { id: 'b', name: 'B', colorIndex: 1, paid: false },
        { id: 'c', name: 'C', colorIndex: 2, paid: false },
      ],
      items: [
        {
          id: 'i1',
          name: 'Shared Platter',
          amountCents: 1000, // 334, 333, 333
          claimedBy: ['a', 'b', 'c'],
        },
      ],
    };

    const summary = calculateBillSummary(bill);
    expect(summary.settlements['a'].baseCents).toBe(334);
    expect(summary.settlements['b'].baseCents).toBe(333);
    expect(summary.settlements['c'].baseCents).toBe(333);

    const sumTotals =
      summary.settlements['a'].totalCents +
      summary.settlements['b'].totalCents +
      summary.settlements['c'].totalCents;
    expect(sumTotals).toBe(summary.grandTotalCents);
  });

  it('splits tax evenly only across active diners (baseCents > 0) when proportional toggle is off', () => {
    const bill: BillState = {
      version: 1,
      roomCode: '102',
      venueName: 'Even Tax Test',
      createdAt: 1_700_000_000_000,
      currency: 'MYR',
      receiptTheme: 'classic',
      serviceChargeEnabled: true,
      sstEnabled: true,
      serviceChargeRate: 10,
      sstRate: 6,
      discountEnabled: false,
      discountType: 'percent',
      discountValue: 0,
      paidByDinerId: null,
      paymentNote: '',
      remarks: '',
      splitTaxProportionally: false,
      diners: [
        { id: 'a', name: 'A', colorIndex: 0, paid: false },
        { id: 'b', name: 'B', colorIndex: 1, paid: false },
        { id: 'c', name: 'C (No dishes)', colorIndex: 2, paid: false },
      ],
      items: [
        { id: 'i1', name: 'Steak', amountCents: 8000, claimedBy: ['a'] },
        { id: 'i2', name: 'Tea', amountCents: 2000, claimedBy: ['b'] },
      ],
    };

    const summary = calculateBillSummary(bill);
    // Subtotal 10000 -> Svc 1000 + SST 600 = 1600 -> 800 each for A and B, 0 for C
    expect(summary.settlements['a']).toMatchObject({
      baseCents: 8000,
      taxSvcCents: 800,
      totalCents: 8800,
    });
    expect(summary.settlements['b']).toMatchObject({
      baseCents: 2000,
      taxSvcCents: 800,
      totalCents: 2800,
    });
    expect(summary.settlements['c']).toMatchObject({
      baseCents: 0,
      taxSvcCents: 0,
      totalCents: 0,
    });
  });

  it('handles partially assigned and completely unassigned bills without NaN or premature tax dumping', () => {
    const bill: BillState = {
      version: 1,
      roomCode: '103',
      venueName: 'Partial',
      createdAt: 1_700_000_000_000,
      currency: 'MYR',
      receiptTheme: 'classic',
      serviceChargeEnabled: true,
      sstEnabled: true,
      serviceChargeRate: 10,
      sstRate: 6,
      discountEnabled: false,
      discountType: 'percent',
      discountValue: 0,
      paidByDinerId: null,
      paymentNote: '',
      remarks: '',
      splitTaxProportionally: true,
      diners: [
        { id: 'a', name: 'A', colorIndex: 0, paid: false },
        { id: 'b', name: 'B', colorIndex: 1, paid: false },
      ],
      items: [
        { id: 'i1', name: 'Coffee', amountCents: 1000, claimedBy: ['a'] },
        { id: 'i2', name: 'Cake', amountCents: 1000, claimedBy: [] },
      ],
    };

    const summary = calculateBillSummary(bill);
    expect(summary.assignedItemCount).toBe(1);
    expect(summary.unassignedItemCount).toBe(1);
    expect(summary.assignedSubtotalCents).toBe(1000);
    expect(summary.unassignedSubtotalCents).toBe(1000);
    // Total tax/svc is 320; half assigned -> 160 allocated to A
    expect(summary.settlements['a']).toMatchObject({
      baseCents: 1000,
      taxSvcCents: 160,
      totalCents: 1160,
    });
    expect(summary.settlements['b'].totalCents).toBe(0);

    const emptyBill: BillState = { ...bill, items: [{ id: 'i1', name: 'Unclaimed', amountCents: 1000, claimedBy: [] }] };
    const emptySummary = calculateBillSummary(emptyBill);
    expect(emptySummary.settlements['a'].totalCents).toBe(0);
    expect(emptySummary.settlements['b'].totalCents).toBe(0);
  });

  it('distributes weighted totals using Hamilton largest-remainder method', () => {
    expect(distributeByWeights(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(distributeByWeights(10, [1, 2, 3])).toEqual([2, 3, 5]);
    expect(distributeByWeights(0, [1, 2])).toEqual([0, 0]);
    expect(distributeByWeights(50, [0, 0])).toEqual([0, 0]);
  });

  it('formats, parses, and rescales currencies including 0-decimal JPY and IDR', () => {
    expect(formatMinorUnits(12876, 'MYR')).toBe('RM 128.76');
    expect(formatMinorUnits(1200, 'JPY')).toBe('¥1,200');
    expect(formatMinorUnits(45000, 'IDR')).toBe('Rp 45,000');

    expect(parsePriceToMinorUnits('32.50', 'MYR')).toBe(3250);
    expect(parsePriceToMinorUnits('RM 18.00', 'MYR')).toBe(1800);
    expect(parsePriceToMinorUnits('1,200', 'JPY')).toBe(1200);
    expect(parsePriceToMinorUnits('-5', 'MYR')).toBeNull();
    expect(parsePriceToMinorUnits('abc', 'MYR')).toBeNull();

    const myrBill = createSampleBill(1_700_000_000_000);
    const jpyBill = rescaleBillCurrency(myrBill, 'JPY');
    expect(jpyBill.currency).toBe('JPY');
    expect(jpyBill.items[0].amountCents).toBe(32);

    const backToMyr = rescaleBillCurrency(jpyBill, 'MYR');
    expect(backToMyr.currency).toBe('MYR');
    expect(backToMyr.items[0].amountCents).toBe(3200);
  });

  it('zeroes Service Charge or SST when disabled while preserving stored rates', () => {
    const bill = createSampleBill(1_700_000_000_000);
    bill.serviceChargeEnabled = false;
    bill.sstEnabled = false;

    const summary = calculateBillSummary(bill);
    expect(summary.serviceChargeCents).toBe(0);
    expect(summary.sstCents).toBe(0);
    expect(summary.totalTaxSvcCents).toBe(0);
    expect(summary.grandTotalCents).toBe(11100);
    expect(summary.settlements['d-nad'].taxSvcCents).toBe(0);
    expect(summary.settlements['d-nad'].totalCents).toBe(4800);
  });

  it('allocates percent and fixed discounts proportionally with exact-cent reconciliation', () => {
    const bill = createSampleBill(1_700_000_000_000);
    bill.discountEnabled = true;
    bill.discountType = 'fixed';
    bill.discountValue = 2000; // RM 20.00 off

    const summary = calculateBillSummary(bill);
    expect(summary.discountCents).toBe(2000);
    expect(summary.grandTotalCents).toBe(11100 - 2000 + 1776);

    const sumDiscounts = Object.values(summary.settlements).reduce(
      (acc, s) => acc + s.discountCents,
      0,
    );
    const sumTotals = Object.values(summary.settlements).reduce(
      (acc, s) => acc + s.totalCents,
      0,
    );
    expect(sumDiscounts).toBe(2000);
    expect(sumTotals).toBe(summary.grandTotalCents);

    // Rescaling currency rescales fixed discount cleanly
    const jpyBill = rescaleBillCurrency(bill, 'JPY');
    expect(jpyBill.discountValue).toBe(20);
  });

  it('splits dish amounts by per-diner claimWeights (multi-portion claims) with exact cents', () => {
    const bill = createSampleBill(1_700_000_000_000);
    bill.items = [
      {
        id: 'i-latte',
        name: '3x Iced Latte',
        amountCents: 4800,
        claimedBy: ['d-nad', 'd-daniel'],
        claimWeights: { 'd-nad': 2, 'd-daniel': 1 },
      },
    ];
    bill.serviceChargeEnabled = false;
    bill.sstEnabled = false;

    const summary = calculateBillSummary(bill);
    expect(summary.settlements['d-nad'].baseCents).toBe(3200);
    expect(summary.settlements['d-daniel'].baseCents).toBe(1600);
    expect(summary.settlements['d-syahmi'].baseCents).toBe(0);
    expect(summary.grandTotalCents).toBe(4800);
  });
});
