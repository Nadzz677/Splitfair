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
    <header className="w-full border-b border-sage-border bg-porcelain/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-primary text-white shadow-xs"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4.5 w-4.5"
              >
                <path d="M4 3v18l3-2 3 2 2-1.5" />
                <path d="M20 3v18l-3-2-3 2-2-1.5" />
                <path d="M12 3v18" strokeDasharray="2 2.5" />
              </svg>
            </span>
            <span className="text-[18px] font-bold tracking-tight text-ink-primary">
              SplitFair
            </span>
          </div>
          <span
            className="hidden h-4 w-px bg-sage-border sm:inline-block"
            aria-hidden="true"
          />
          <div className="inline-flex items-center gap-2 rounded-full border border-sage-border bg-sage-subtle/70 px-3 py-1">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-primary"
              aria-hidden="true"
            />
            <p className="font-mono text-[11px] font-medium text-ink-secondary tabular-nums">
              Table #{roomCode} <span aria-hidden="true">•</span> Auto-clears in{' '}
              {remainingHours}h
            </p>
          </div>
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
