import { parseReceiptText, type ParsedReceiptItem } from '../domain/ocrParser';
import type { CurrencyCode } from '../domain/types';
import { validateImageFile } from '../storage/indexedDb';

const MAX_OCR_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function runReceiptOcr(
  file: File,
  currency: CurrencyCode,
  onProgress?: (pct: number, status: string) => void,
): Promise<ParsedReceiptItem[]> {
  const check = await validateImageFile(file, MAX_OCR_FILE_BYTES);
  if (!check.valid) {
    throw new Error(check.reason);
  }

  onProgress?.(5, 'Loading local OCR engine...');

  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (msg) => {
      if (typeof msg.progress === 'number') {
        const pct = Math.min(99, Math.max(10, Math.round(msg.progress * 100)));
        onProgress?.(pct, msg.status || 'Reading receipt...');
      }
    },
  });

  try {
    const {
      data: { text },
    } = await worker.recognize(file);
    onProgress?.(100, 'Extracting dishes...');
    return parseReceiptText(text, currency);
  } finally {
    await worker.terminate();
  }
}
