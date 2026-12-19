import { parseReceiptText, type ParsedReceiptItem } from '../domain/ocrParser';
import type { CurrencyCode } from '../domain/types';
import { validateImageFile } from '../storage/indexedDb';

const MAX_OCR_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const OCR_TIMEOUT_MS = 60_000;

export async function runReceiptOcr(
  file: File,
  currency: CurrencyCode,
  onProgress?: (pct: number, status: string) => void,
  signal?: AbortSignal,
): Promise<ParsedReceiptItem[]> {
  if (signal?.aborted) {
    throw new Error('Scan cancelled.');
  }

  const check = await validateImageFile(file, MAX_OCR_FILE_BYTES);
  if (!check.valid) {
    throw new Error(check.reason);
  }

  onProgress?.(5, 'Loading local OCR engine...');

  const { createWorker } = await import('tesseract.js');
  if (signal?.aborted) {
    throw new Error('Scan cancelled.');
  }

  let workerInstance: Awaited<ReturnType<typeof createWorker>> | null = null;
  let workerErrorReject: ((err: Error) => void) | null = null;

  const workerErrorPromise = new Promise<never>((_resolve, reject) => {
    workerErrorReject = reject;
  });

  const abortAndTimeoutPromise = new Promise<never>((_resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('Receipt scan timed out. Please try a clearer photo.'));
    }, OCR_TIMEOUT_MS);

    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new Error('Scan cancelled.'));
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
      } else {
        signal.addEventListener('abort', onAbort, { once: true });
      }
    }
  });

  try {
    workerInstance = await Promise.race([
      createWorker('eng', 1, {
        logger: (msg) => {
          if (signal?.aborted) return;
          if (typeof msg.progress === 'number') {
            const pct = Math.min(99, Math.max(10, Math.round(msg.progress * 100)));
            onProgress?.(pct, msg.status || 'Reading receipt...');
          }
        },
        errorHandler: () => {
          workerErrorReject?.(
            new Error('Local OCR engine encountered an error. Check your connection and retry.'),
          );
        },
      }),
      workerErrorPromise,
      abortAndTimeoutPromise,
    ]);

    const result = await Promise.race([
      workerInstance.recognize(file),
      workerErrorPromise,
      abortAndTimeoutPromise,
    ]);

    if (signal?.aborted) {
      throw new Error('Scan cancelled.');
    }

    onProgress?.(100, 'Extracting dishes...');
    return parseReceiptText(result.data.text, currency);
  } finally {
    if (workerInstance) {
      await workerInstance.terminate().catch(() => {});
    }
  }
}
