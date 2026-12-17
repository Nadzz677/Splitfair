import {
  compressToEncodedURIComponent,
  decompressFromEncodedURIComponent,
} from 'lz-string';
import {
  CURRENCIES,
  DINER_PALETTE,
  RECEIPT_THEMES,
  type BillState,
  type CurrencyCode,
  type Diner,
  type DiscountType,
  type LineItem,
  type ReceiptTheme,
} from './types';

const HASH_PREFIX = '#s=';
const MAX_HASH_LENGTH = 16_384;
const MAX_DINERS = 20;
const MAX_ITEMS = 100;
const MAX_TEXT_LENGTH = 80;
const MAX_ROOM_CODE_LENGTH = 12;

interface CompactDiner {
  id: string;
  n: string;
  c: number;
  p: boolean;
}

interface CompactItem {
  id: string;
  n: string;
  a: number;
  cb: string[];
  cw?: Record<string, number>;
}

interface CompactBill {
  v: 1;
  rc: string;
  vn: string;
  ca: number;
  cur: CurrencyCode;
  rt?: ReceiptTheme;
  sce?: boolean;
  sste?: boolean;
  sc: number;
  sst: number;
  de?: boolean;
  dt?: DiscountType;
  dv?: number;
  pb?: string | null;
  pn?: string;
  rm?: string;
  sp: boolean;
  d: CompactDiner[];
  it: CompactItem[];
}

function sanitizePlainText(value: unknown, maxLen: number, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  // Strip ASCII control characters, normalize whitespace
  const cleaned = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

const RESERVED_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'toString',
  'valueOf',
  'hasOwnProperty',
]);

function sanitizeId(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  if (!cleaned || RESERVED_KEYS.has(cleaned)) return fallback;
  return cleaned;
}

function clampRate(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.round(Math.min(50, Math.max(0, value)) * 10) / 10;
}

export function validateAndSanitizeBill(raw: unknown): BillState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (obj.v !== 1 && obj.version !== 1) return null;

  const rawCurrency = obj.cur ?? obj.currency;
  const currency: CurrencyCode =
    typeof rawCurrency === 'string' && Object.hasOwn(CURRENCIES, rawCurrency)
      ? (rawCurrency as CurrencyCode)
      : 'MYR';

  const rawDiners = Array.isArray(obj.d)
    ? obj.d
    : Array.isArray(obj.diners)
      ? obj.diners
      : null;
  const rawItems = Array.isArray(obj.it)
    ? obj.it
    : Array.isArray(obj.items)
      ? obj.items
      : null;

  if (!rawDiners || !rawItems) return null;

  const seenDinerIds = new Set<string>();
  const diners: Diner[] = [];

  for (let i = 0; i < Math.min(rawDiners.length, MAX_DINERS); i++) {
    const entry = rawDiners[i];
    if (!entry || typeof entry !== 'object') continue;
    const d = entry as Record<string, unknown>;
    const id = sanitizeId(d.id, `d-${i + 1}`);
    if (seenDinerIds.has(id)) continue;
    seenDinerIds.add(id);

    const rawColor = typeof d.c === 'number' ? d.c : typeof d.colorIndex === 'number' ? d.colorIndex : i;
    const colorIndex = Number.isFinite(rawColor)
      ? ((Math.floor(rawColor) % DINER_PALETTE.length) + DINER_PALETTE.length) % DINER_PALETTE.length
      : i % DINER_PALETTE.length;

    diners.push({
      id,
      name: sanitizePlainText(d.n ?? d.name, MAX_TEXT_LENGTH, `Person ${i + 1}`),
      colorIndex,
      paid: Boolean(d.p ?? d.paid),
    });
  }

  const seenItemIds = new Set<string>();
  const items: LineItem[] = [];

  for (let i = 0; i < Math.min(rawItems.length, MAX_ITEMS); i++) {
    const entry = rawItems[i];
    if (!entry || typeof entry !== 'object') continue;
    const it = entry as Record<string, unknown>;
    const id = sanitizeId(it.id, `i-${i + 1}`);
    if (seenItemIds.has(id)) continue;
    seenItemIds.add(id);

    const rawAmount = typeof it.a === 'number' ? it.a : typeof it.amountCents === 'number' ? it.amountCents : 0;
    const amountCents = Number.isFinite(rawAmount)
      ? Math.min(1_000_000_000, Math.max(0, Math.round(rawAmount)))
      : 0;

    const rawClaimed = Array.isArray(it.cb)
      ? it.cb
      : Array.isArray(it.claimedBy)
        ? it.claimedBy
        : [];
    const claimedBy = Array.from(
      new Set(
        rawClaimed
          .filter((cid): cid is string => typeof cid === 'string')
          .filter((cid) => seenDinerIds.has(cid)),
      ),
    );

    const rawWeights = it.cw ?? it.claimWeights;
    let claimWeights: Record<string, number> | undefined;
    if (rawWeights && typeof rawWeights === 'object') {
      const weightObj = rawWeights as Record<string, unknown>;
      const validWeights: Record<string, number> = {};
      let hasNonDefault = false;
      for (const cid of claimedBy) {
        if (!Object.hasOwn(weightObj, cid)) continue;
        const val = weightObj[cid];
        if (typeof val === 'number' && Number.isFinite(val) && val >= 1) {
          const clamped = Math.min(20, Math.round(val));
          validWeights[cid] = clamped;
          if (clamped > 1) hasNonDefault = true;
        }
      }
      if (hasNonDefault) {
        claimWeights = validWeights;
      }
    }

    items.push({
      id,
      name: sanitizePlainText(it.n ?? it.name, MAX_TEXT_LENGTH, `Item ${i + 1}`),
      amountCents,
      claimedBy,
      ...(claimWeights ? { claimWeights } : {}),
    });
  }

  const now = Date.now();
  const MIN_VALID_EPOCH = 946_684_800_000; // 2000-01-01
  const rawCreatedAt =
    typeof obj.ca === 'number'
      ? obj.ca
      : typeof obj.createdAt === 'number'
        ? obj.createdAt
        : now;
  const createdAt =
    Number.isFinite(rawCreatedAt) && rawCreatedAt >= MIN_VALID_EPOCH
      ? Math.min(now, Math.floor(rawCreatedAt))
      : now;

  const rawTheme = obj.rt ?? obj.receiptTheme;
  const receiptTheme: ReceiptTheme =
    typeof rawTheme === 'string' &&
    RECEIPT_THEMES.some((t) => t.id === rawTheme)
      ? (rawTheme as ReceiptTheme)
      : 'classic';

  const rawDiscountType = obj.dt ?? obj.discountType;
  const discountType: DiscountType =
    rawDiscountType === 'fixed' ? 'fixed' : 'percent';
  const rawDiscountVal =
    typeof obj.dv === 'number'
      ? obj.dv
      : typeof obj.discountValue === 'number'
        ? obj.discountValue
        : 0;
  const discountValue = Number.isFinite(rawDiscountVal)
    ? discountType === 'percent'
      ? Math.round(Math.min(100, Math.max(0, rawDiscountVal)) * 10) / 10
      : Math.min(1_000_000_000, Math.max(0, Math.round(rawDiscountVal)))
    : 0;

  const rawPaidBy = obj.pb ?? obj.paidByDinerId;
  const paidByDinerId =
    typeof rawPaidBy === 'string' && seenDinerIds.has(rawPaidBy)
      ? rawPaidBy
      : null;

  const paymentNote = sanitizePlainText(obj.pn ?? obj.paymentNote, 120, '');
  const remarks = sanitizePlainText(obj.rm ?? obj.remarks, 200, '');

  return {
    version: 1,
    roomCode: sanitizePlainText(obj.rc ?? obj.roomCode, MAX_ROOM_CODE_LENGTH, '842'),
    venueName: sanitizePlainText(obj.vn ?? obj.venueName, MAX_TEXT_LENGTH, 'Shared Table Bill'),
    createdAt,
    currency,
    receiptTheme,
    serviceChargeEnabled: Boolean(obj.sce ?? obj.serviceChargeEnabled ?? true),
    sstEnabled: Boolean(obj.sste ?? obj.sstEnabled ?? true),
    serviceChargeRate: clampRate(obj.sc ?? obj.serviceChargeRate, 0),
    sstRate: clampRate(obj.sst ?? obj.sstRate, 0),
    discountEnabled: Boolean(obj.de ?? obj.discountEnabled ?? false),
    discountType,
    discountValue,
    paidByDinerId,
    paymentNote,
    remarks,
    splitTaxProportionally: Boolean(obj.sp ?? obj.splitTaxProportionally ?? true),
    diners,
    items,
  };
}

export function encodeBillToHash(bill: BillState): string {
  const compact: CompactBill = {
    v: 1,
    rc: bill.roomCode,
    vn: bill.venueName,
    ca: bill.createdAt,
    cur: bill.currency,
    ...(bill.receiptTheme !== 'classic' ? { rt: bill.receiptTheme } : {}),
    ...(bill.serviceChargeEnabled ? {} : { sce: false }),
    ...(bill.sstEnabled ? {} : { sste: false }),
    sc: bill.serviceChargeRate,
    sst: bill.sstRate,
    ...(bill.discountEnabled
      ? {
          de: true,
          dt: bill.discountType,
          dv: bill.discountValue,
        }
      : {}),
    ...(bill.paidByDinerId ? { pb: bill.paidByDinerId } : {}),
    ...(bill.paymentNote ? { pn: bill.paymentNote } : {}),
    ...(bill.remarks ? { rm: bill.remarks } : {}),
    sp: bill.splitTaxProportionally,
    d: bill.diners.map((d) => ({
      id: d.id,
      n: d.name,
      c: d.colorIndex,
      p: d.paid,
    })),
    it: bill.items.map((it) => {
      const hasCustomWeight =
        it.claimWeights &&
        Object.values(it.claimWeights).some((w) => w > 1);
      return {
        id: it.id,
        n: it.name,
        a: it.amountCents,
        cb: it.claimedBy,
        ...(hasCustomWeight ? { cw: it.claimWeights } : {}),
      };
    }),
  };

  const compressed = compressToEncodedURIComponent(JSON.stringify(compact));
  return `${HASH_PREFIX}${compressed}`;
}

export function decodeBillFromHash(hash: string): {
  bill: BillState | null;
  error?: string;
} {
  if (!hash || !hash.startsWith(HASH_PREFIX)) {
    return { bill: null };
  }
  if (hash.length > MAX_HASH_LENGTH) {
    return { bill: null, error: 'Shared table link is too large to load.' };
  }

  const encoded = hash.slice(HASH_PREFIX.length);
  if (!encoded) {
    return { bill: null, error: 'Shared table link is empty.' };
  }

  try {
    const json = decompressFromEncodedURIComponent(encoded);
    if (!json || json.length > 65_536) {
      return { bill: null, error: 'Shared table link could not be decoded.' };
    }
    const parsed: unknown = JSON.parse(json);
    const sanitized = validateAndSanitizeBill(parsed);
    if (!sanitized) {
      return { bill: null, error: 'Shared table link has an invalid format.' };
    }
    return { bill: sanitized };
  } catch {
    return { bill: null, error: 'Shared table link could not be read.' };
  }
}
