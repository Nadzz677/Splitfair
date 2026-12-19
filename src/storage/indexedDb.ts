import type { BillState } from '../domain/types';
import { validateAndSanitizeBill } from '../domain/urlCodec';

export const BILL_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_QR_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

const DB_NAME = 'splitfair_db';
const DB_VERSION = 1;
const STORE_BILLS = 'bills';
const STORE_ASSETS = 'assets';
const BILL_KEY = 'current';
const RECENT_BILLS_KEY = 'recent_bills';
const QR_KEY = 'host_qr';
const MAX_RECENT_BILLS = 5;

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

interface StoredBillRecord {
  bill: BillState;
  expiresAt: number;
}

export function isBillExpired(
  createdAt: number,
  now: number = Date.now(),
): boolean {
  if (!Number.isFinite(createdAt)) return true;
  return now - createdAt >= BILL_TTL_MS;
}

export function getRemainingHours(
  createdAt: number,
  now: number = Date.now(),
): number {
  if (!Number.isFinite(createdAt)) return 0;
  const remainingMs = Math.min(
    BILL_TTL_MS,
    Math.max(0, createdAt + BILL_TTL_MS - now),
  );
  return Math.ceil(remainingMs / (60 * 60 * 1000));
}

export async function validateImageBlob(
  blob: Blob,
  maxBytes: number = MAX_QR_FILE_BYTES,
): Promise<{ valid: true; mime: string } | { valid: false; reason: string }> {
  if (!ALLOWED_IMAGE_MIMES.has(blob.type)) {
    return {
      valid: false,
      reason: 'Only PNG, JPEG, or WebP images are supported.',
    };
  }
  if (blob.size === 0) {
    return { valid: false, reason: 'Selected image file is empty.' };
  }
  if (blob.size > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(0);
    return { valid: false, reason: `Image must be smaller than ${mb} MB.` };
  }

  let bytes: Uint8Array;
  try {
    const header = blob.slice(0, 12);
    const buf =
      typeof header.arrayBuffer === 'function'
        ? await header.arrayBuffer()
        : await new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as ArrayBuffer);
            reader.onerror = () => reject(reader.error);
            reader.readAsArrayBuffer(header);
          });
    bytes = new Uint8Array(buf);
  } catch {
    return { valid: false, reason: 'Could not read image file.' };
  }

  if (bytes.length < 12) {
    return { valid: false, reason: 'File is not a valid image.' };
  }

  // Full 8-byte PNG signature: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;

  // JPEG signature: FF D8 FF
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

  // WebP signature: RIFF....WEBP
  const isWebp =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  // Strict MIME-to-signature pairing
  const matchesMime =
    (blob.type === 'image/png' && isPng) ||
    (blob.type === 'image/jpeg' && isJpeg) ||
    (blob.type === 'image/webp' && isWebp);

  if (!matchesMime) {
    return {
      valid: false,
      reason: 'File header does not match its declared PNG, JPEG, or WebP type.',
    };
  }

  return { valid: true, mime: blob.type };
}

export async function validateImageFile(
  file: File,
  maxBytes: number = MAX_QR_FILE_BYTES,
): Promise<{ valid: true } | { valid: false; reason: string }> {
  const res = await validateImageBlob(file, maxBytes);
  return res.valid ? { valid: true } : res;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_BILLS)) {
          db.createObjectStore(STORE_BILLS);
        }
        if (!db.objectStoreNames.contains(STORE_ASSETS)) {
          db.createObjectStore(STORE_ASSETS);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadStoredBill(
  now: number = Date.now(),
): Promise<{ bill: BillState; expired: boolean } | null> {
  const db = await openDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BILLS, 'readonly');
      const req = tx.objectStore(STORE_BILLS).get(BILL_KEY);
      let settled = false;
      const finish = (val: { bill: BillState; expired: boolean } | null) => {
        if (settled) return;
        settled = true;
        db.close();
        resolve(val);
      };

      req.onsuccess = async () => {
        const record = req.result as StoredBillRecord | undefined;
        db.close();
        settled = true;
        if (!record || !record.bill) {
          resolve(null);
          return;
        }
        try {
          const sanitized = validateAndSanitizeBill(record.bill);
          if (!sanitized) {
            await clearStoredBill();
            await clearHostQr();
            resolve(null);
            return;
          }
          const expiresAtValid = Number.isFinite(record.expiresAt);
          if (
            !expiresAtValid ||
            now >= record.expiresAt ||
            isBillExpired(sanitized.createdAt, now)
          ) {
            await clearStoredBill();
            await clearHostQr();
            resolve({ bill: sanitized, expired: true });
            return;
          }
          resolve({ bill: sanitized, expired: false });
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => finish(null);
      tx.onerror = () => finish(null);
      tx.onabort = () => finish(null);
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveStoredBill(bill: BillState): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BILLS, 'readwrite');
      const record: StoredBillRecord = {
        bill,
        expiresAt: bill.createdAt + BILL_TTL_MS,
      };
      tx.objectStore(STORE_BILLS).put(record, BILL_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function writeRecentBillsList(list: BillState[]): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BILLS, 'readwrite');
      tx.objectStore(STORE_BILLS).put(list, RECENT_BILLS_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadRecentBills(
  now: number = Date.now(),
): Promise<BillState[]> {
  const db = await openDb();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BILLS, 'readonly');
      const req = tx.objectStore(STORE_BILLS).get(RECENT_BILLS_KEY);
      let settled = false;
      const finish = (val: BillState[]) => {
        if (settled) return;
        settled = true;
        db.close();
        resolve(val);
      };

      req.onsuccess = async () => {
        const list = Array.isArray(req.result) ? req.result : [];
        db.close();
        settled = true;
        const valid: BillState[] = [];
        for (const entry of list) {
          const sanitized = validateAndSanitizeBill(entry);
          if (sanitized && !isBillExpired(sanitized.createdAt, now)) {
            valid.push(sanitized);
          }
        }
        const trimmed = valid.slice(0, MAX_RECENT_BILLS);
        // Prune expired/invalid records from disk immediately
        if (trimmed.length !== list.length) {
          await writeRecentBillsList(trimmed);
        }
        resolve(trimmed);
      };
      req.onerror = () => finish([]);
      tx.onerror = () => finish([]);
      tx.onabort = () => finish([]);
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function saveRecentBill(
  bill: BillState,
  now: number = Date.now(),
): Promise<BillState[]> {
  const existing = await loadRecentBills(now);
  const filtered = existing.filter(
    (b) => !(b.roomCode === bill.roomCode && b.createdAt === bill.createdAt),
  );
  const next = [bill, ...filtered].slice(0, MAX_RECENT_BILLS);
  await writeRecentBillsList(next);
  return next;
}

export async function clearStoredBill(): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BILLS, 'readwrite');
      tx.objectStore(STORE_BILLS).delete(BILL_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadHostQr(): Promise<Blob | null> {
  const db = await openDb();
  if (!db) return null;

  const rawBlob = await new Promise<Blob | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, 'readonly');
      const req = tx.objectStore(STORE_ASSETS).get(QR_KEY);
      let settled = false;
      const finish = (val: Blob | null) => {
        if (settled) return;
        settled = true;
        db.close();
        resolve(val);
      };
      req.onsuccess = () => finish(req.result instanceof Blob ? req.result : null);
      req.onerror = () => finish(null);
      tx.onerror = () => finish(null);
      tx.onabort = () => finish(null);
    } catch {
      db.close();
      resolve(null);
    }
  });

  if (!rawBlob) return null;

  // Re-validate MIME, size, and magic bytes before exposing as a same-origin blob: URL
  const check = await validateImageBlob(rawBlob, MAX_QR_FILE_BYTES);
  if (!check.valid) {
    await clearHostQr();
    return null;
  }

  return new Blob([rawBlob], { type: check.mime });
}

export async function saveHostQr(blob: Blob): Promise<boolean> {
  const check = await validateImageBlob(blob, MAX_QR_FILE_BYTES);
  if (!check.valid) return false;

  const cleanBlob = new Blob([blob], { type: check.mime });
  const db = await openDb();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, 'readwrite');
      tx.objectStore(STORE_ASSETS).put(cleanBlob, QR_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function clearHostQr(): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, 'readwrite');
      tx.objectStore(STORE_ASSETS).delete(QR_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
