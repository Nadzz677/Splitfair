import { Check, FilePlus2, Share2 } from 'lucide-react';
import { useState } from 'react';
import { CURRENCIES, type CurrencyCode } from '../domain/types';

interface TopUtilityBarProps {
  currency: CurrencyCode;
  onCurrencyChange: (currency: CurrencyCode) => void;
  onBlankBill: () => void;
  onShareTable: () => Promise<boolean>;
}

const CURRENCY_LIST = Object.values(CURRENCIES);

export function TopUtilityBar({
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
    <header className="w-full border-b border-sage-border/80 bg-porcelain/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-10">
        <div className="flex items-center gap-3">
          <span
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-emerald-primary text-white shadow-sm ring-4 ring-emerald-soft/70"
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
          <span className="font-display text-[28px] leading-none tracking-tight text-ink-primary sm:text-[32px]">
            Split<span className="italic text-emerald-primary">Fair</span>
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <label className="sr-only" htmlFor="currency-select">
            Currency
          </label>
          <select
            id="currency-select"
            value={currency}
            onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
            className="h-10 rounded-full border border-sage-border bg-porcelain px-3.5 font-mono text-xs font-semibold text-ink-primary shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-sage-border-strong hover:shadow-xs"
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
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-sage-border bg-porcelain px-4 text-xs font-semibold text-ink-secondary shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-sage-border-strong hover:bg-sage-subtle/60 hover:text-ink-primary hover:shadow-xs active:translate-y-0 active:scale-[0.98]"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Blank Bill</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-emerald-active/20 bg-emerald-primary px-5 text-xs font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-emerald-hover hover:shadow-md active:translate-y-0 active:scale-[0.98]"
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
