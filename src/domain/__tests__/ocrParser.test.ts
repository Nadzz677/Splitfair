import { describe, expect, it } from 'vitest';
import { parseReceiptText } from '../ocrParser';

describe('ocrParser', () => {
  it('extracts dish names and prices while filtering out totals, tax, and receipt noise', () => {
    const sampleOcr = `
      KOPI & CO. BANGSAR
      13 Dec 2026 13:45
      Table 04
      ----------------------------------
      1x Truffle Mushroom Carbonara   RM 32.00
      Nasi Lemak Ayam Berempah        24.00
      Charcoal Sourdough & Kaya       18.00
      Iced Matcha Oat Latte           RM16.00
      Burnt Cheesecake Slice          21.00
      ----------------------------------
      SUBTOTAL                        111.00
      Service Charge 10%              11.10
      SST 6%                          6.66
      GRAND TOTAL                     RM 128.76
      VISA **** 4242                  128.76
      THANK YOU PLEASE COME AGAIN
    `;

    const items = parseReceiptText(sampleOcr, 'MYR');
    expect(items).toHaveLength(5);
    expect(items[0]).toMatchObject({
      name: 'Truffle Mushroom Carbonara',
      amountCents: 3200,
    });
    expect(items[1]).toMatchObject({
      name: 'Nasi Lemak Ayam Berempah',
      amountCents: 2400,
    });
    expect(items[3]).toMatchObject({
      name: 'Iced Matcha Oat Latte',
      amountCents: 1600,
    });
    expect(items[4]).toMatchObject({
      name: 'Burnt Cheesecake Slice',
      amountCents: 2100,
    });
  });

  it('parses 0-decimal currencies like JPY and IDR cleanly', () => {
    const jpyReceipt = `
      Tonkotsu Ramen       ¥1,200
      Gyoza 6pcs           580
      TOTAL                1,780
    `;

    const items = parseReceiptText(jpyReceipt, 'JPY');
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ name: 'Tonkotsu Ramen', amountCents: 1200 });
    expect(items[1]).toMatchObject({ name: 'Gyoza 6pcs', amountCents: 580 });
  });

  it('caps item names at 80 characters and ignores lines with zero or invalid prices', () => {
    const noisy = `
      ${'A'.repeat(120)}   15.50
      Free Water           0.00
      Receipt #88412
    `;

    const items = parseReceiptText(noisy, 'MYR');
    expect(items).toHaveLength(1);
    expect(items[0].name.length).toBeLessThanOrEqual(80);
    expect(items[0].amountCents).toBe(1550);
  });

  it('parses Unicode dish names (Japanese/Chinese) and stays fast on adversarial long lines', () => {
    const unicodeReceipt = `
      豚骨ラーメン       ¥1,200
      海南鸡饭           18.00
    `;
    const jpItems = parseReceiptText(unicodeReceipt, 'JPY');
    expect(jpItems.some((i) => i.name === '豚骨ラーメン' && i.amountCents === 1200)).toBe(true);

    const cnItems = parseReceiptText(unicodeReceipt, 'MYR');
    expect(cnItems.some((i) => i.name === '海南鸡饭' && i.amountCents === 1800)).toBe(true);

    const start = performance.now();
    const adversarial = `${'.'.repeat(50_000)}a 10.00`;
    parseReceiptText(adversarial, 'MYR');
    expect(performance.now() - start).toBeLessThan(100);
  });
});
