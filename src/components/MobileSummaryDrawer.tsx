import { Check, ChevronUp, Copy } from 'lucide-react';
import { useState } from 'react';
import { formatMinorUnits } from '../domain/calculator';
import {
  getDinerColor,
  type BillState,
  type BillSummary,
} from '../domain/types';

interface MobileSummaryDrawerProps {
  bill: BillState;
  summary: BillSummary;
  activeDinerId: string;
  onTogglePaid: (id: string) => void;
  onCopySummary: () => Promise<boolean>;
}

export function MobileSummaryDrawer({
  bill,
  summary,
  activeDinerId,
  onTogglePaid,
  onCopySummary,
}: MobileSummaryDrawerProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeDiner =
    bill.diners.find((d) => d.id === activeDinerId) ?? bill.diners[0];
  const activeSettlement = activeDiner
    ? summary.settlements[activeDiner.id]
    : undefined;
  const activeColor = activeDiner ? getDinerColor(activeDiner.colorIndex) : null;

  const handleCopy = async () => {
    const ok = await onCopySummary();
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-sage-border bg-porcelain/95 shadow-sticky backdrop-blur-md lg:hidden">
      {expanded && (
        <div className="max-h-64 overflow-y-auto border-b border-sage-border px-4 py-3">
          <div className="space-y-2">
            {bill.diners.map((diner) => {
              const s = summary.settlements[diner.id];
              const color = getDinerColor(diner.colorIndex);
              return (
                <div
                  key={diner.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-sage-border bg-sage-subtle/40 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: color.dot }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-semibold text-ink-primary">
                      {diner.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-ink-primary tabular-nums">
                      {formatMinorUnits(s?.totalCents ?? 0, bill.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTogglePaid(diner.id)}
                      aria-pressed={diner.paid}
                      aria-label={
                        diner.paid
                          ? `Mark ${diner.name} as unpaid`
                          : `Mark ${diner.name} as paid`
                      }
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                        diner.paid
                          ? 'bg-emerald-soft text-emerald-ink'
                          : 'border border-sage-border bg-porcelain text-ink-secondary'
                      }`}
                    >
                      {diner.paid ? 'Paid' : 'Mark'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          {activeColor && (
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: activeColor.dot }}
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink-primary">
              {activeDiner?.name ?? 'Total'} •{' '}
              <span className="font-mono tabular-nums">
                {formatMinorUnits(
                  activeSettlement?.totalCents ?? summary.grandTotalCents,
                  bill.currency,
                )}
              </span>
            </p>
            <p className="text-[11px] text-ink-muted">
              {summary.unassignedItemCount === 0 && summary.totalItemCount > 0
                ? 'All items assigned'
                : `${summary.assignedItemCount}/${summary.totalItemCount} assigned`}
            </p>
          </div>
          <ChevronUp
            className={`ml-auto h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 ${
              expanded ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-primary px-3.5 text-xs font-semibold text-white shadow-xs active:scale-[0.98]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Chat</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
