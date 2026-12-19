import {
  CURRENCIES,
  type BillState,
  type BillSummary,
  type CurrencyCode,
  type DinerSettlement,
} from './types';

export function formatMinorUnits(
  amountCents: number,
  currency: CurrencyCode,
): string {
  const meta = Object.hasOwn(CURRENCIES, currency)
    ? CURRENCIES[currency]
    : CURRENCIES.MYR;
  const safeAmount = Number.isFinite(amountCents) ? Math.round(amountCents) : 0;
  const isNegative = safeAmount < 0;
  const absAmount = Math.abs(safeAmount);
  const spacer = meta.symbol.length > 1 ? ' ' : '';

  if (meta.decimals === 0) {
    const formatted = absAmount.toLocaleString('en-US');
    return `${isNegative ? '-' : ''}${meta.symbol}${spacer}${formatted}`;
  }

  const major = Math.floor(absAmount / 100);
  const minor = absAmount % 100;
  const formattedMajor = major.toLocaleString('en-US');
  const formattedMinor = String(minor).padStart(2, '0');
  return `${isNegative ? '-' : ''}${meta.symbol}${spacer}${formattedMajor}.${formattedMinor}`;
}

export function parsePriceToMinorUnits(
  input: string,
  currency: CurrencyCode,
): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.includes('-')) return null;

  // Strip leading/trailing currency symbols or letters, keep digits, dots, commas
  const cleaned = trimmed
    .replace(/^(RM|MYR|SGD|USD|GBP|EUR|IDR|JPY|THB|S\$|Rp|\$|£|€|¥|฿)\s*/i, '')
    .replace(/,/g, '')
    .trim();

  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }

  const numeric = Number(cleaned);
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 10_000_000) {
    return null;
  }

  const meta = Object.hasOwn(CURRENCIES, currency)
    ? CURRENCIES[currency]
    : CURRENCIES.MYR;
  if (meta.decimals === 0) {
    return Math.round(numeric);
  }
  return Math.round(numeric * 100);
}

const MAX_MINOR_AMOUNT = 1_000_000_000;

export function rescaleBillCurrency(
  bill: BillState,
  nextCurrency: CurrencyCode,
): BillState {
  if (bill.currency === nextCurrency) return bill;
  if (
    !Object.hasOwn(CURRENCIES, bill.currency) ||
    !Object.hasOwn(CURRENCIES, nextCurrency)
  ) {
    return bill;
  }
  const prevDecimals = CURRENCIES[bill.currency].decimals;
  const nextDecimals = CURRENCIES[nextCurrency].decimals;

  if (prevDecimals === nextDecimals) {
    return { ...bill, currency: nextCurrency };
  }

  const factor = nextDecimals === 0 ? 1 / 100 : 100;
  return {
    ...bill,
    currency: nextCurrency,
    discountValue:
      bill.discountType === 'fixed'
        ? Math.min(
            MAX_MINOR_AMOUNT,
            Math.max(0, Math.round((bill.discountValue || 0) * factor)),
          )
        : bill.discountValue,
    items: bill.items.map((item) => ({
      ...item,
      amountCents: Math.min(
        MAX_MINOR_AMOUNT,
        Math.max(
          0,
          Math.round(
            (Number.isFinite(item.amountCents) ? item.amountCents : 0) * factor,
          ),
        ),
      ),
    })),
  };
}

/**
 * Hamilton / largest-remainder integer allocation.
 * Guarantees sum(result) === totalCents whenever sum(weights) > 0.
 * Ties break deterministically by earlier index.
 */
export function distributeByWeights(
  totalCents: number,
  weights: number[],
): number[] {
  const n = weights.length;
  if (n === 0) return [];
  const safeTotal = Number.isFinite(totalCents)
    ? Math.max(0, Math.round(totalCents))
    : 0;
  const safeWeights = weights.map((w) =>
    Number.isFinite(w) && w > 0 ? w : 0,
  );
  const totalWeight = safeWeights.reduce((acc, w) => acc + w, 0);
  if (safeTotal === 0 || totalWeight <= 0) {
    return new Array<number>(n).fill(0);
  }

  const exactShares = safeWeights.map((w) => (safeTotal * w) / totalWeight);
  const floors = exactShares.map((val) => Math.floor(val));
  let remainder = safeTotal - floors.reduce((acc, v) => acc + v, 0);

  const remainders = exactShares.map((val, index) => ({
    index,
    frac: val - floors[index],
  }));

  remainders.sort((a, b) => {
    if (Math.abs(b.frac - a.frac) > 1e-12) {
      return b.frac - a.frac;
    }
    return a.index - b.index;
  });

  for (let i = 0; i < remainder && i < remainders.length; i++) {
    floors[remainders[i].index] += 1;
  }

  return floors;
}

export function calculateBillSummary(bill: BillState): BillSummary {
  const dinerIndexMap = new Map<string, number>();
  bill.diners.forEach((diner, idx) => dinerIndexMap.set(diner.id, idx));

  const baseCentsByDiner = new Map<string, number>();
  const itemCountByDiner = new Map<string, number>();
  for (const diner of bill.diners) {
    baseCentsByDiner.set(diner.id, 0);
    itemCountByDiner.set(diner.id, 0);
  }

  let subtotalCents = 0;
  let assignedSubtotalCents = 0;
  let assignedItemCount = 0;

  for (const item of bill.items) {
    const amount = Number.isFinite(item.amountCents)
      ? Math.min(MAX_MINOR_AMOUNT, Math.max(0, Math.round(item.amountCents)))
      : 0;
    subtotalCents += amount;

    // Only keep valid existing diner IDs, ordered stably by canonical diner list order
    const validClaimants = Array.from(
      new Set(item.claimedBy.filter((id) => dinerIndexMap.has(id))),
    ).sort((a, b) => (dinerIndexMap.get(a) ?? 0) - (dinerIndexMap.get(b) ?? 0));

    if (validClaimants.length === 0) {
      continue;
    }

    assignedItemCount += 1;
    assignedSubtotalCents += amount;

    const itemWeights = validClaimants.map((dinerId) => {
      const rawW =
        item.claimWeights && Object.hasOwn(item.claimWeights, dinerId)
          ? item.claimWeights[dinerId]
          : undefined;
      return typeof rawW === 'number' && Number.isFinite(rawW) && rawW >= 1
        ? Math.min(20, Math.round(rawW))
        : 1;
    });

    const splitShares = distributeByWeights(amount, itemWeights);

    validClaimants.forEach((dinerId, idx) => {
      baseCentsByDiner.set(
        dinerId,
        (baseCentsByDiner.get(dinerId) ?? 0) + splitShares[idx],
      );
      itemCountByDiner.set(dinerId, (itemCountByDiner.get(dinerId) ?? 0) + 1);
    });
  }

  const unassignedSubtotalCents = subtotalCents - assignedSubtotalCents;
  const unassignedItemCount = bill.items.length - assignedItemCount;

  const clampedSvcRate = bill.serviceChargeEnabled
    ? Math.min(50, Math.max(0, bill.serviceChargeRate || 0))
    : 0;
  const clampedSstRate = bill.sstEnabled
    ? Math.min(50, Math.max(0, bill.sstRate || 0))
    : 0;

  let discountCents = 0;
  if (bill.discountEnabled && subtotalCents > 0) {
    if (bill.discountType === 'percent') {
      const pct = Math.min(100, Math.max(0, bill.discountValue || 0));
      discountCents = Math.min(subtotalCents, Math.round((subtotalCents * pct) / 100));
    } else {
      discountCents = Math.min(
        subtotalCents,
        Math.max(0, Math.round(bill.discountValue || 0)),
      );
    }
  }

  const serviceChargeCents = Math.round((subtotalCents * clampedSvcRate) / 100);
  const sstCents = Math.round((subtotalCents * clampedSstRate) / 100);
  const totalTaxSvcCents = serviceChargeCents + sstCents;
  const grandTotalCents = Math.max(0, subtotalCents - discountCents + totalTaxSvcCents);

  // Allocate discount & tax/svc proportional to assigned fraction of subtotal
  const allocatableDiscountCents =
    subtotalCents === 0
      ? 0
      : assignedSubtotalCents === subtotalCents
        ? discountCents
        : Math.round((discountCents * assignedSubtotalCents) / subtotalCents);

  const allocatableTaxSvcCents =
    subtotalCents === 0
      ? 0
      : assignedSubtotalCents === subtotalCents
        ? totalTaxSvcCents
        : Math.round((totalTaxSvcCents * assignedSubtotalCents) / subtotalCents);

  const proportionalWeights = bill.diners.map((diner) =>
    Math.max(0, baseCentsByDiner.get(diner.id) ?? 0),
  );
  const taxWeights = bill.diners.map((diner) => {
    const base = baseCentsByDiner.get(diner.id) ?? 0;
    if (base <= 0) return 0;
    return bill.splitTaxProportionally ? base : 1;
  });

  const discountShares = distributeByWeights(
    allocatableDiscountCents,
    proportionalWeights,
  );
  const taxShares = distributeByWeights(allocatableTaxSvcCents, taxWeights);

  const settlements: Record<string, DinerSettlement> = Object.create(null);
  bill.diners.forEach((diner, idx) => {
    const baseCents = baseCentsByDiner.get(diner.id) ?? 0;
    const dinerDiscountCents = Math.min(baseCents, discountShares[idx] ?? 0);
    const taxSvcCents = taxShares[idx] ?? 0;
    const totalCents = Math.max(0, baseCents - dinerDiscountCents + taxSvcCents);
    const sharePercent =
      assignedSubtotalCents > 0
        ? (baseCents / assignedSubtotalCents) * 100
        : 0;

    settlements[diner.id] = {
      dinerId: diner.id,
      baseCents,
      discountCents: dinerDiscountCents,
      taxSvcCents,
      totalCents,
      sharePercent,
      itemCount: itemCountByDiner.get(diner.id) ?? 0,
    };
  });

  return {
    subtotalCents,
    assignedSubtotalCents,
    unassignedSubtotalCents,
    discountCents,
    serviceChargeCents,
    sstCents,
    totalTaxSvcCents,
    grandTotalCents,
    assignedItemCount,
    unassignedItemCount,
    totalItemCount: bill.items.length,
    settlements,
  };
}
