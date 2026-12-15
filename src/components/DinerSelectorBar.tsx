import { Plus, Users, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  getDinerColor,
  type BillSummary,
  type Diner,
} from '../domain/types';

interface DinerSelectorBarProps {
  roomCode: string;
  remainingHours: number;
  diners: Diner[];
  activeDinerId: string;
  summary: BillSummary;
  isEditMode: boolean;
  onSelectDiner: (id: string) => void;
  onAddDiner: (name: string) => void;
  onRenameDiner: (id: string, name: string) => void;
  onRemoveDiner: (id: string) => void;
  onSplitAllEvenly: () => void;
  hasItems: boolean;
}

export function DinerSelectorBar({
  roomCode,
  remainingHours,
  diners,
  activeDinerId,
  summary,
  isEditMode,
  onSelectDiner,
  onAddDiner,
  onRenameDiner,
  onRemoveDiner,
  onSplitAllEvenly,
  hasItems,
}: DinerSelectorBarProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isAdding) {
      inputRef.current?.focus();
    }
  }, [isAdding]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned) {
      setIsAdding(false);
      return;
    }
    onAddDiner(cleaned);
    setNewName('');
    setIsAdding(false);
  };

  return (
    <section
      aria-label="Active diner selector"
      className="sticky top-3 z-20 rounded-2xl border border-sage-border bg-porcelain/95 px-4 pt-3.5 pb-3 shadow-sticky backdrop-blur-sm sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-sage-border bg-sage-subtle/80 px-3 py-1">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-primary"
              aria-hidden="true"
            />
            <p className="font-mono text-[11px] font-medium text-ink-secondary tabular-nums">
              Table #{roomCode} <span aria-hidden="true">•</span> Auto-clears in{' '}
              {remainingHours}h
            </p>
          </div>
          <p className="text-[13px] font-medium text-ink-secondary">
            Select a person, then tap dishes to claim or split
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-2"
          role="radiogroup"
          aria-label="Diners at this table"
        >
          {diners.map((diner) => {
            const color = getDinerColor(diner.colorIndex);
            const isActive = diner.id === activeDinerId;
            return (
              <div key={diner.id} className="inline-flex items-center">
                {isEditMode ? (
                  <div
                    style={{
                      backgroundColor: color.pillBg,
                      borderColor: color.activeBorder,
                    }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: color.dot }}
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      defaultValue={diner.name}
                      key={`${diner.id}-${diner.name}`}
                      maxLength={40}
                      aria-label={`Edit name for ${diner.name}`}
                      onBlur={(e) => onRenameDiner(diner.id, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.currentTarget.blur();
                        }
                      }}
                      style={{ color: color.pillText }}
                      className="w-20 bg-transparent text-xs font-semibold focus:outline-none"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => onSelectDiner(diner.id)}
                    style={{
                      backgroundColor: color.pillBg,
                      color: color.pillText,
                      borderColor: isActive ? color.activeBorder : 'transparent',
                    }}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${
                      isActive
                        ? 'shadow-xs ring-2 ring-offset-1 ring-emerald-primary/20'
                        : 'hover:shadow-xs'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: color.dot }}
                      aria-hidden="true"
                    />
                    <span>{diner.name}</span>
                  </button>
                )}
                {isEditMode && diners.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveDiner(diner.id)}
                    aria-label={`Remove ${diner.name}`}
                    className="ml-0.5 inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-sage-subtle hover:text-ink-primary"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}

          {isAdding ? (
            <form onSubmit={handleSubmit} className="inline-flex items-center gap-1.5">
              <label htmlFor="new-diner-input" className="sr-only">
                Person name
              </label>
              <input
                ref={inputRef}
                id="new-diner-input"
                type="text"
                value={newName}
                maxLength={40}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setNewName('');
                    setIsAdding(false);
                  }
                }}
                placeholder="Name..."
                className="h-9 w-28 rounded-lg border border-sage-border-strong bg-porcelain px-2.5 text-xs text-ink-primary placeholder:text-ink-muted"
              />
              <button
                type="submit"
                className="h-9 rounded-lg bg-emerald-primary px-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-hover"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewName('');
                  setIsAdding(false);
                }}
                aria-label="Cancel adding person"
                className="inline-flex h-9 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-sage-subtle hover:text-ink-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              disabled={diners.length >= 20}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-dashed border-sage-border-strong bg-porcelain px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-ink-muted hover:bg-sage-subtle hover:text-ink-primary disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Person</span>
            </button>
          )}

          {hasItems && diners.length > 1 && (
            <button
              type="button"
              onClick={onSplitAllEvenly}
              title="Assign every dish evenly to all diners"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sage-border bg-sage-subtle/75 px-3 py-1.5 text-xs font-semibold text-ink-secondary shadow-2xs transition-all hover:-translate-y-0.5 hover:border-sage-border-strong hover:bg-sage-subtle hover:text-ink-primary hover:shadow-xs active:translate-y-0"
            >
              <Users className="h-3.5 w-3.5 text-emerald-primary" aria-hidden="true" />
              <span>Split All</span>
            </button>
          )}
        </div>
      </div>

      {/* Live segmented proportional share bar */}
      <div
        className="mt-3.5 flex h-2 w-full overflow-hidden rounded-full bg-sage-subtle"
        role="img"
        aria-label={
          summary.assignedSubtotalCents > 0
            ? `Bill share distribution: ${diners
                .map((d) => {
                  const pct = Math.round(summary.settlements[d.id]?.sharePercent ?? 0);
                  return `${d.name} ${pct}%`;
                })
                .join(', ')}`
            : 'No dishes claimed yet'
        }
      >
        {diners.map((diner) => {
          const settlement = summary.settlements[diner.id];
          const pct = settlement?.sharePercent ?? 0;
          if (pct <= 0) return null;
          const color = getDinerColor(diner.colorIndex);
          return (
            <div
              key={diner.id}
              style={{
                width: `${pct}%`,
                backgroundColor: color.bar,
              }}
              className="h-full transition-all duration-300 ease-out first:rounded-l-full last:rounded-r-full"
              title={`${diner.name}: ${Math.round(pct)}%`}
            />
          );
        })}
      </div>
    </section>
  );
}
