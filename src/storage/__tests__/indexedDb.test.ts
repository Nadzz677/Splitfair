import { describe, expect, it } from 'vitest';
import {
  BILL_TTL_MS,
  getRemainingHours,
  isBillExpired,
  validateImageFile,
} from '../indexedDb';

function makeFile(bytes: number[], name: string, type: string): File {
  const arr = new Uint8Array(bytes);
  return new File([arr], name, { type });
}

describe('indexedDb utilities & validation', () => {
  it('computes 24h TTL expiry and remaining hours accurately', () => {
    const start = 1_700_000_000_000;
    expect(isBillExpired(start, start + BILL_TTL_MS - 1_000)).toBe(false);
    expect(isBillExpired(start, start + BILL_TTL_MS + 1_000)).toBe(true);
    expect(getRemainingHours(start, start)).toBe(24);
    expect(getRemainingHours(start, start + 12 * 3600 * 1000)).toBe(12);
    expect(getRemainingHours(start, start + BILL_TTL_MS + 5000)).toBe(0);
    expect(getRemainingHours(start + 100 * 3600 * 1000, start)).toBe(24);
  });

  it('accepts valid PNG, JPEG, and WebP files within size limits', async () => {
    const png = makeFile(
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0],
      'qr.png',
      'image/png',
    );
    const jpeg = makeFile(
      [0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0],
      'qr.jpg',
      'image/jpeg',
    );
    const webp = makeFile(
      [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
      'qr.webp',
      'image/webp',
    );

    expect((await validateImageFile(png, 2 * 1024 * 1024)).valid).toBe(true);
    expect((await validateImageFile(jpeg, 2 * 1024 * 1024)).valid).toBe(true);
    expect((await validateImageFile(webp, 2 * 1024 * 1024)).valid).toBe(true);
  });

  it('rejects disguised SVG files, invalid signatures, and oversized uploads', async () => {
    const svgBytes = Array.from(new TextEncoder().encode('<svg onload=alert(1)></svg>'));
    const disguisedSvg = makeFile(svgBytes, 'evil.png', 'image/png');
    const resSvg = await validateImageFile(disguisedSvg, 2 * 1024 * 1024);
    expect(resSvg.valid).toBe(false);

    const trueSvg = makeFile(svgBytes, 'evil.svg', 'image/svg+xml');
    const resMime = await validateImageFile(trueSvg, 2 * 1024 * 1024);
    expect(resMime.valid).toBe(false);

    const bigPng = makeFile(
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array<number>(500).fill(0)],
      'big.png',
      'image/png',
    );
    const resSize = await validateImageFile(bigPng, 100);
    expect(resSize.valid).toBe(false);

    // Reject MIME/signature mismatch (JPEG bytes claiming to be image/png)
    const mismatched = makeFile(
      [0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0],
      'fake.png',
      'image/png',
    );
    expect((await validateImageFile(mismatched, 2 * 1024 * 1024)).valid).toBe(false);

    // Reject truncated 4-byte PNG header (missing 0D 0A 1A 0A)
    const badPng = makeFile(
      [0x89, 0x50, 0x4e, 0x47, 0x00, 0x00, 0x00, 0x00, 0, 0, 0, 0],
      'bad.png',
      'image/png',
    );
    expect((await validateImageFile(badPng, 2 * 1024 * 1024)).valid).toBe(false);
  });
});
