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
});
