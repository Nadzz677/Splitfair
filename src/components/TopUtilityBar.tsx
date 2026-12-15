import { Check, FilePlus2, Share2 } from 'lucide-react';
import { useState } from 'react';
import { CURRENCIES, type CurrencyCode } from '../domain/types';

interface TopUtilityBarProps {
  roomCode: string;
  remainingHours: number;
  currency: CurrencyCode;
  onCurrencyChange: (currency: CurrencyCode) => void;
  onBlankBill: () => void;
  onShareTable: () => Promise<boolean>;
}

const CURRENCY_LIST = Object.values(CURRENCIES);

export function TopUtilityBar({
  roomCode,
  remainingHours,
  currency,
  onCurrencyChange,
  onBlankBill,
  onShareTable,
}: TopUtilityBarProps) {
  const [sharedRecently, setSharedRecently] = useState(false);

  const handleShare = async () => {
    const ok = await onShareTable();
    if (ok) {
      setSharedRecently(true);
      window.setTimeout(() => setSharedRecently(false), 2000);
    }
  };

  return (
    <header className="w-full border-b border-sage-border bg-porcelain/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-primary text-xs font-bold text-white shadow-xs"
              aria-hidden="true"
            >
              S
            </span>
            <span className="text-[17px] font-bold tracking-tight text-ink-primary">
              SplitFair
            </span>
          </div>
          <span
            className="hidden h-4 w-px bg-sage-border sm:inline-block"
            aria-hidden="true"
          />
          <p className="font-mono text-xs text-ink-muted tabular-nums">
            Table #{roomCode} <span aria-hidden="true">•</span> Auto-clears in{' '}
            {remainingHours}h
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="currency-select">
            Currency
          </label>
          <select
            id="currency-select"
            value={currency}
            onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
            className="h-9 rounded-lg border border-sage-border bg-porcelain px-2.5 font-mono text-xs font-semibold text-ink-primary transition-colors hover:border-sage-border-strong"
            aria-label="Select currency"
          >
            {CURRENCY_LIST.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onBlankBill}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-transparent px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-sage-border hover:bg-sage-subtle hover:text-ink-primary active:scale-[0.98]"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Blank Bill</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-primary px-3.5 text-xs font-semibold text-white shadow-xs transition-all duration-150 hover:bg-emerald-hover active:scale-[0.98]"
          >
            {sharedRecently ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Share Table</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
