export type CurrencyCode =
  | 'MYR'
  | 'SGD'
  | 'USD'
  | 'GBP'
  | 'EUR'
  | 'IDR'
  | 'JPY'
  | 'THB';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  decimals: 0 | 2;
  label: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  MYR: { code: 'MYR', symbol: 'RM', decimals: 2, label: 'MYR (RM)' },
  SGD: { code: 'SGD', symbol: 'S$', decimals: 2, label: 'SGD (S$)' },
  USD: { code: 'USD', symbol: '$', decimals: 2, label: 'USD ($)' },
  GBP: { code: 'GBP', symbol: '£', decimals: 2, label: 'GBP (£)' },
  EUR: { code: 'EUR', symbol: '€', decimals: 2, label: 'EUR (€)' },
  IDR: { code: 'IDR', symbol: 'Rp', decimals: 0, label: 'IDR (Rp)' },
  JPY: { code: 'JPY', symbol: '¥', decimals: 0, label: 'JPY (¥)' },
  THB: { code: 'THB', symbol: '฿', decimals: 2, label: 'THB (฿)' },
};

export interface DinerColorToken {
  name: string;
  bar: string;
  dot: string;
  pillBg: string;
  pillText: string;
  activeBorder: string;
}

// All 8 tokens verified for WCAG AA (>= 4.5:1) contrast of pillText on pillBg and on #FFFFFF
export const DINER_PALETTE: readonly DinerColorToken[] = [
  {
    name: 'Cobalt',
    bar: '#2563EB',
    dot: '#2563EB',
    pillBg: '#EFF6FF',
    pillText: '#1D4ED8',
    activeBorder: '#2563EB',
  },
  {
    name: 'Rose',
    bar: '#DB2777',
    dot: '#DB2777',
    pillBg: '#FDF2F8',
    pillText: '#BE185D',
    activeBorder: '#DB2777',
  },
  {
    name: 'Amber',
    bar: '#D97706',
    dot: '#D97706',
    pillBg: '#FFFBEB',
    pillText: '#92400E',
    activeBorder: '#D97706',
  },
  {
    name: 'Teal',
    bar: '#0D9488',
    dot: '#0D9488',
    pillBg: '#F0FDFA',
    pillText: '#0F766E',
    activeBorder: '#0D9488',
  },
  {
    name: 'Indigo',
    bar: '#4F46E5',
    dot: '#4F46E5',
    pillBg: '#EEF2FF',
    pillText: '#3730A3',
    activeBorder: '#4F46E5',
  },
  {
    name: 'Terracotta',
    bar: '#EA580C',
    dot: '#EA580C',
    pillBg: '#FFF7ED',
    pillText: '#9A3412',
    activeBorder: '#EA580C',
  },
  {
    name: 'Plum',
    bar: '#9333EA',
    dot: '#9333EA',
    pillBg: '#FAF5FF',
    pillText: '#6B21A8',
    activeBorder: '#9333EA',
  },
  {
    name: 'Slate',
    bar: '#475569',
    dot: '#475569',
    pillBg: '#F1F5F9',
    pillText: '#334155',
    activeBorder: '#475569',
  },
] as const;

export function getDinerColor(colorIndex: number): DinerColorToken {
  const numeric = Number.isFinite(colorIndex) ? Math.floor(colorIndex) : 0;
  const safeIndex =
    ((numeric % DINER_PALETTE.length) + DINER_PALETTE.length) %
    DINER_PALETTE.length;
  return DINER_PALETTE[safeIndex];
}

export interface Diner {
  id: string;
  name: string;
  colorIndex: number;
  paid: boolean;
}

export interface LineItem {
  id: string;
  name: string;
  amountCents: number;
  claimedBy: string[];
  claimWeights?: Record<string, number>;
}

export type ReceiptTheme = 'classic' | 'thermal' | 'bistro' | 'midnight';

export interface ReceiptThemeMeta {
  id: ReceiptTheme;
  label: string;
  swatch: string;
  swatchBorder: string;
}

export const RECEIPT_THEMES: readonly ReceiptThemeMeta[] = [
  {
    id: 'classic',
    label: 'Porcelain Classic',
    swatch: '#FFFFFF',
    swatchBorder: '#CFD7CE',
  },
  {
    id: 'thermal',
    label: 'Thermal Diner',
    swatch: '#FAF7F0',
    swatchBorder: '#D6CFC2',
  },
  {
    id: 'bistro',
    label: 'Bistro Menu',
    swatch: '#F4EFE6',
    swatchBorder: '#C7BCAA',
  },
  {
    id: 'midnight',
    label: 'Midnight Bar',
    swatch: '#141A17',
    swatchBorder: '#2E3D35',
  },
] as const;

export type DiscountType = 'percent' | 'fixed';

export interface BillState {
  version: 1;
  roomCode: string;
  venueName: string;
  createdAt: number;
  currency: CurrencyCode;
  receiptTheme: ReceiptTheme;
  serviceChargeEnabled: boolean;
  sstEnabled: boolean;
  serviceChargeRate: number;
  sstRate: number;
  discountEnabled: boolean;
  discountType: DiscountType;
  discountValue: number;
  paidByDinerId: string | null;
  paymentNote: string;
  remarks: string;
  splitTaxProportionally: boolean;
  diners: Diner[];
  items: LineItem[];
}

export interface DinerSettlement {
  dinerId: string;
  baseCents: number;
  discountCents: number;
  taxSvcCents: number;
  totalCents: number;
  sharePercent: number;
  itemCount: number;
}

export interface BillSummary {
  subtotalCents: number;
  assignedSubtotalCents: number;
  unassignedSubtotalCents: number;
  discountCents: number;
  serviceChargeCents: number;
  sstCents: number;
  totalTaxSvcCents: number;
  grandTotalCents: number;
  assignedItemCount: number;
  unassignedItemCount: number;
  totalItemCount: number;
  settlements: Record<string, DinerSettlement>;
}
