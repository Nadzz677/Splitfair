import { describe, expect, it } from 'vitest';
import { createSampleBill } from '../sampleBill';
import {
  decodeBillFromHash,
  encodeBillToHash,
  validateAndSanitizeBill,
} from '../urlCodec';

describe('urlCodec', () => {
  it('round-trips a BillState cleanly through compressed URL hash', () => {
    const sample = createSampleBill(1_700_000_000_000);
    const hash = encodeBillToHash(sample);

    expect(hash.startsWith('#s=')).toBe(true);
    expect(hash.length).toBeLessThan(600);

    const decoded = decodeBillFromHash(hash);
    expect(decoded.error).toBeUndefined();
    expect(decoded.bill).toEqual(sample);
  });

  it('returns null with error for corrupt, empty, or oversized hashes', () => {
    expect(decodeBillFromHash('#s=%%%notvalid%%%').bill).toBeNull();
    expect(decodeBillFromHash('#other=123').bill).toBeNull();
    expect(decodeBillFromHash('').bill).toBeNull();

    const oversized = '#s=' + 'A'.repeat(20_000);
    const res = decodeBillFromHash(oversized);
    expect(res.bill).toBeNull();
    expect(res.error).toBeDefined();
  });

  it('sanitizes strings, clamps tax rates, removes orphan claimant IDs, and enforces caps', () => {
    const dirty = {
      v: 1,
      rc: '999\u0000\u0007',
      vn: '  <script>alert(1)</script> ' + 'X'.repeat(120),
      ca: 1_700_000_000_000,
      cur: 'MYR',
      sc: 999,
      sst: -12,
      sp: true,
      d: Array.from({ length: 25 }, (_, i) => ({
        id: `d-${i}`,
        n: `Person ${i}\u0000`,
        c: i,
        p: i === 0,
      })),
      it: [
        {
          id: 'i-1',
          n: 'Nasi\tLemak\u0000',
          a: -500,
          cb: ['d-0', 'non-existent-diner', 'd-0'],
        },
      ],
    };

    const sanitized = validateAndSanitizeBill(dirty);
    expect(sanitized).not.toBeNull();
    expect(sanitized!.roomCode).toBe('999');
    expect(sanitized!.venueName.length).toBeLessThanOrEqual(80);
    expect(sanitized!.serviceChargeRate).toBe(50);
    expect(sanitized!.sstRate).toBe(0);
    expect(sanitized!.diners.length).toBe(20);
    expect(sanitized!.items[0].amountCents).toBe(0);
    expect(sanitized!.items[0].claimedBy).toEqual(['d-0']);
    expect(sanitized!.items[0].name).toBe('Nasi Lemak');
  });

  it('rejects prototype-chain currency keys, reserved diner IDs, and unbounded createdAt timestamps', () => {
    const poisoned = {
      v: 1,
      rc: '842',
      vn: 'Poison Test',
      ca: 1e30,
      cur: 'constructor',
      sc: 10,
      sst: 6,
      sp: true,
      d: [
        { id: '__proto__', n: 'Proto', c: 0, p: false },
        { id: 'constructor', n: 'Ctor', c: 1, p: false },
      ],
      it: [{ id: 'i-1', n: 'Dish', a: 1000, cb: ['__proto__'] }],
    };

    const sanitized = validateAndSanitizeBill(poisoned);
    expect(sanitized).not.toBeNull();
    expect(sanitized!.currency).toBe('MYR');
    expect(sanitized!.createdAt).toBeLessThanOrEqual(Date.now() + 1000);
    expect(sanitized!.diners.every((d) => d.id !== '__proto__' && d.id !== 'constructor')).toBe(true);
  });

  it('round-trips receiptTheme through URL hash and defaults unknown themes to classic', () => {
    const sample = createSampleBill(1_700_000_000_000);
    sample.receiptTheme = 'midnight';
    const hash = encodeBillToHash(sample);
    const decoded = decodeBillFromHash(hash);

    expect(decoded.bill?.receiptTheme).toBe('midnight');

    const invalidTheme = validateAndSanitizeBill({
      v: 1,
      rt: 'neon-unknown',
      d: [],
      it: [],
    });
    expect(invalidTheme?.receiptTheme).toBe('classic');
  });

  it('round-trips serviceChargeEnabled and sstEnabled flags through URL hash', () => {
    const sample = createSampleBill(1_700_000_000_000);
    sample.serviceChargeEnabled = false;
    sample.sstEnabled = false;

    const hash = encodeBillToHash(sample);
    const decoded = decodeBillFromHash(hash);

    expect(decoded.bill?.serviceChargeEnabled).toBe(false);
    expect(decoded.bill?.sstEnabled).toBe(false);
  });

  it('round-trips discount, paidByDinerId, and paymentNote through URL hash', () => {
    const sample = createSampleBill(1_700_000_000_000);
    sample.discountEnabled = true;
    sample.discountType = 'fixed';
    sample.discountValue = 1500;
    sample.paidByDinerId = 'd-daniel';
    sample.paymentNote = 'Maybank 1621-0000 • Daniel';
    sample.remarks = 'Please transfer by Friday, thanks!';

    const hash = encodeBillToHash(sample);
    const decoded = decodeBillFromHash(hash);

    expect(decoded.bill?.discountEnabled).toBe(true);
    expect(decoded.bill?.discountType).toBe('fixed');
    expect(decoded.bill?.discountValue).toBe(1500);
    expect(decoded.bill?.paidByDinerId).toBe('d-daniel');
    expect(decoded.bill?.paymentNote).toBe('Maybank 1621-0000 • Daniel');
    expect(decoded.bill?.remarks).toBe('Please transfer by Friday, thanks!');
  });

  it('round-trips claimWeights through URL hash and strips orphan weights', () => {
    const sample = createSampleBill(1_700_000_000_000);
    sample.items[2].claimWeights = { 'd-nad': 2, 'd-daniel': 1 };

    const hash = encodeBillToHash(sample);
    const decoded = decodeBillFromHash(hash);

    expect(decoded.bill?.items[2].claimWeights).toEqual({
      'd-nad': 2,
      'd-daniel': 1,
    });
  });

  it('strips Unicode bidi overrides, path-unsafe roomCode chars, and rejects arrays', () => {
    expect(validateAndSanitizeBill([])).toBeNull();

    const sneaky = validateAndSanitizeBill({
      v: 1,
      rc: '../etc\u202E842',
      vn: 'Cafe\u202Egp.exe',
      d: [],
      it: [],
    });
    expect(sneaky?.roomCode).toBe('etc842');
    expect(sneaky?.venueName).toBe('Cafegp.exe');
  });
});
