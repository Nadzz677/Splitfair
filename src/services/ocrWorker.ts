import { parseReceiptText, type ParsedReceiptItem } from '../domain/ocrParser';
import type { CurrencyCode } from '../domain/types';

const MAX_OCR_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

async function hasValidImageSignature(file: File): Promise<boolean> {
  const slice = file.slice(0, 12);
  const buffer = await slice.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 12) return false;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return true;
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return true;
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  return false;
}

export async function runReceiptOcr(
  file: File,
  currency: CurrencyCode,
  onProgress?: (pct: number, status: string) => void,
): Promise<ParsedReceiptItem[]> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Please upload a PNG, JPEG, or WebP receipt photo.');
  }
  if (file.size === 0 || file.size > MAX_OCR_FILE_BYTES) {
    throw new Error('Receipt image must be smaller than 10 MB.');
  }
  const validSig = await hasValidImageSignature(file);
  if (!validSig) {
    throw new Error('File does not appear to be a valid PNG, JPEG, or WebP image.');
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
