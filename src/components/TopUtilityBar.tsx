import { Clock, FilePlus2, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  CURRENCIES,
  type BillState,
  type CurrencyCode,
} from '../domain/types';

interface TopUtilityBarProps {
  currentRoomCode: string;
  currentCreatedAt: number;
  recentBills: BillState[];
  currency: CurrencyCode;
  onCurrencyChange: (currency: CurrencyCode) => void;
  onBlankBill: () => void;
  onSelectRecentBill: (bill: BillState) => void;
  onOpenShareModal: () => void;
}

const CURRENCY_LIST = Object.values(CURRENCIES);

export function TopUtilityBar({
  currentRoomCode,
  currentCreatedAt,
  recentBills,
  currency,
  onCurrencyChange,
  onBlankBill,
  onSelectRecentBill,
  onOpenShareModal,
}: TopUtilityBarProps) {
  const [recentOpen, setRecentOpen] = useState(false);
  const recentMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!recentOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        recentMenuRef.current &&
        !recentMenuRef.current.contains(e.target as Node)
      ) {
        setRecentOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRecentOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [recentOpen]);

  const otherRecentCount = recentBills.filter(
    (b) => !(b.roomCode === currentRoomCode && b.createdAt === currentCreatedAt),
  ).length;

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

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="currency-select">
            Currency
          </label>
          <select
            id="currency-select"
            value={currency}
            onChange={(e) => {
              const val = e.target.value;
              if (Object.hasOwn(CURRENCIES, val)) {
                onCurrencyChange(val as CurrencyCode);
              }
            }}
            className="h-10 rounded-full border border-sage-border bg-porcelain px-3.5 font-mono text-xs font-semibold text-ink-primary shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-sage-border-strong hover:shadow-xs"
            aria-label="Select currency"
          >
            {CURRENCY_LIST.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>

          {otherRecentCount > 0 && (
            <div ref={recentMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setRecentOpen((v) => !v)}
                aria-expanded={recentOpen}
                aria-haspopup="menu"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-sage-border bg-porcelain px-3.5 text-xs font-semibold text-ink-secondary shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-sage-border-strong hover:bg-sage-subtle/60 hover:text-ink-primary hover:shadow-xs active:translate-y-0"
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Recent ({recentBills.length})</span>
              </button>

              {recentOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-2xl border border-sage-border bg-porcelain p-1.5 shadow-receipt"
                >
                  <p className="px-3 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                    Recent Local Tables (24h)
                  </p>
                  <div className="space-y-0.5">
                    {recentBills.map((entry) => {
                      const isCurrent =
                        entry.roomCode === currentRoomCode &&
                        entry.createdAt === currentCreatedAt;
                      return (
                        <button
                          key={`${entry.roomCode}-${entry.createdAt}`}
                          type="button"
                          role="menuitem"
                          disabled={isCurrent}
                          onClick={() => {
                            onSelectRecentBill(entry);
                            setRecentOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors ${
                            isCurrent
                              ? 'bg-emerald-soft/60 text-emerald-ink'
                              : 'hover:bg-sage-subtle/70'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-ink-primary">
                              {entry.venueName}
                            </p>
                            <p className="font-mono text-[10px] text-ink-muted">
                              Table #{entry.roomCode} • {entry.items.length} items •{' '}
                              {entry.currency}
                            </p>
                          </div>
                          {isCurrent && (
                            <span className="shrink-0 rounded-full bg-emerald-soft px-2 py-0.5 text-[10px] font-semibold text-emerald-ink">
                              Active
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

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
            onClick={onOpenShareModal}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-emerald-active/20 bg-emerald-primary px-5 text-xs font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-emerald-hover hover:shadow-md active:translate-y-0 active:scale-[0.98]"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Share Table</span>
          </button>
        </div>
      </div>
    </header>
  );
}
