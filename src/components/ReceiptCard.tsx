import { Camera, Check, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatMinorUnits, parsePriceToMinorUnits } from '../domain/calculator';
import {
  CURRENCIES,
  getDinerColor,
  type BillState,
  type BillSummary,
  type Diner,
} from '../domain/types';

interface ReceiptCardProps {
  bill: BillState;
  summary: BillSummary;
  activeDinerId: string;
  isEditMode: boolean;
  onToggleEditMode: () => void;
  onOpenOcr: () => void;
  onToggleItemClaim: (itemId: string, dinerIdOverride?: string) => void;
  onAddItem: (name: string, amountCents: number) => void;
  onUpdateItem: (itemId: string, name: string, amountCents: number) => void;
  onRemoveItem: (itemId: string) => void;
  onSetVenueName: (venueName: string) => void;
  onSetServiceChargeRate: (rate: number) => void;
  onSetSstRate: (rate: number) => void;
  onToggleSplitTaxProportionally: () => void;
}

function formatReceiptDate(ts: number): string {
  const date = new Date(ts);
  const day = date.getDate();
  const month = date.toLocaleString('en-GB', { month: 'short' });
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year} • ${hours}:${mins}`;
}

export function ReceiptCard({
  bill,
  summary,
  activeDinerId,
  isEditMode,
  onToggleEditMode,
  onOpenOcr,
  onToggleItemClaim,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
  onSetVenueName,
  onSetServiceChargeRate,
  onSetSstRate,
  onToggleSplitTaxProportionally,
}: ReceiptCardProps) {
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [assigningItemId, setAssigningItemId] = useState<string | null>(null);

  const dinerMap = useMemo(() => {
    const map = new Map<string, Diner>();
    bill.diners.forEach((d) => map.set(d.id, d));
    return map;
  }, [bill.diners]);

  const activeDiner = dinerMap.get(activeDinerId);
  const currencyMeta = CURRENCIES[bill.currency];

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const cleanedName = newName.trim();
    if (!cleanedName) {
      setAddError('Enter a dish name.');
      return;
    }
    const minor = parsePriceToMinorUnits(newPrice, bill.currency);
    if (minor === null) {
      setAddError('Enter a valid price.');
      return;
    }
    onAddItem(cleanedName, minor);
    setNewName('');
    setNewPrice('');
  };

  return (
    <article
      aria-label="Digital receipt"
      className="receipt-paper receipt-serrated rounded-t-2xl border border-b-0 border-sage-border px-5 pt-5 pb-8 sm:px-7 sm:pt-6"
    >
      {/* Top Receipt Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenOcr}
          className="inline-flex min-h-9 items-center gap-2 rounded-full border border-sage-border bg-sage-subtle/75 px-3.5 py-1.5 text-xs font-semibold text-ink-secondary shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-sage-border-strong hover:bg-sage-subtle hover:text-ink-primary hover:shadow-xs active:translate-y-0 active:scale-[0.98]"
        >
          <Camera className="h-3.5 w-3.5 text-emerald-primary" aria-hidden="true" />
          <span>Scan Receipt (Local OCR)</span>
        </button>

        <button
          type="button"
          onClick={onToggleEditMode}
          aria-pressed={isEditMode}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs active:translate-y-0 active:scale-[0.98] ${
            isEditMode
              ? 'border-emerald-primary bg-emerald-soft text-emerald-ink'
              : 'border-sage-border bg-porcelain text-ink-secondary hover:border-sage-border-strong hover:bg-sage-subtle hover:text-ink-primary'
          }`}
        >
          {isEditMode ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Done Editing</span>
            </>
          ) : (
            <>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Items</span>
            </>
          )}
        </button>
      </div>

      {/* Venue Header */}
      <div className="mt-5 pb-5 text-center">
        {isEditMode ? (
          <div className="mx-auto max-w-sm">
            <label htmlFor="venue-name-input" className="sr-only">
              Venue name
            </label>
            <input
              id="venue-name-input"
              type="text"
              value={bill.venueName}
              maxLength={80}
              onChange={(e) => onSetVenueName(e.target.value)}
              className="w-full rounded-lg border border-sage-border-strong bg-porcelain px-3 py-1.5 text-center font-display text-2xl text-ink-primary"
              placeholder="Restaurant or venue name"
            />
          </div>
        ) : (
          <h1 className="font-display text-2xl tracking-tight text-ink-primary sm:text-[30px]">
            {bill.venueName || 'Untitled Table Bill'}
          </h1>
        )}
        <p className="mt-1 font-mono text-[11px] tracking-wider text-ink-muted uppercase tabular-nums">
          {formatReceiptDate(bill.createdAt)} • {bill.currency}
        </p>
      </div>

      {/* Line Items */}
      <div
        className="receipt-notch-divider divide-y divide-sage-border/75 pt-2"
        role="list"
        aria-label="Receipt items"
      >
        {bill.items.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-ink-secondary">
              No dishes on this receipt yet
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Add items below or tap <span className="font-semibold">Scan Receipt</span> to read a paper bill locally.
            </p>
          </div>
        ) : (
          bill.items.map((item, idx) => {
            const claimants = item.claimedBy
              .map((id) => dinerMap.get(id))
              .filter((d): d is Diner => Boolean(d));
            const isClaimedByActive = item.claimedBy.includes(activeDinerId);
            const splitCount = claimants.length;
            const perPersonFloor =
              splitCount > 0 ? Math.floor(item.amountCents / splitCount) : 0;
            const hasRemainder =
              splitCount > 0 && item.amountCents % splitCount !== 0;

            if (isEditMode) {
              return (
                <EditableReceiptRow
                  key={`${item.id}-${bill.currency}-${item.amountCents}-${item.name}`}
                  index={idx}
                  name={item.name}
                  amountCents={item.amountCents}
                  currency={bill.currency}
                  diners={bill.diners}
                  claimedBy={item.claimedBy}
                  onToggleClaim={(dinerId) => onToggleItemClaim(item.id, dinerId)}
                  onSave={(nextName, nextCents) =>
                    onUpdateItem(item.id, nextName, nextCents)
                  }
                  onRemove={() => onRemoveItem(item.id)}
                />
              );
            }

            const isAssigningOpen = assigningItemId === item.id;

            return (
              <div
                key={item.id}
                role="listitem"
                className="animate-receipt-enter py-2"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onToggleItemClaim(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onToggleItemClaim(item.id);
                    }
                  }}
                  aria-pressed={isClaimedByActive}
                  aria-label={`${item.name}, ${formatMinorUnits(item.amountCents, bill.currency)}. ${
                    isClaimedByActive
                      ? `Claimed by ${activeDiner?.name ?? 'selected person'}. Tap to unclaim.`
                      : `Tap to claim for ${activeDiner?.name ?? 'selected person'}.`
                  }`}
                  className={`group relative flex w-full cursor-pointer items-stretch gap-3 rounded-xl border px-2.5 py-2.5 text-left transition-all duration-150 ${
                    isClaimedByActive
                      ? 'border-sage-border bg-sage-subtle/70 shadow-2xs'
                      : 'border-transparent hover:bg-sage-subtle/40 active:scale-[0.995]'
                  }`}
                >
                  {/* Left vertical color-coded claim bar */}
                  <div
                    className="flex w-1 shrink-0 flex-col overflow-hidden rounded-full bg-sage-border/80"
                    aria-hidden="true"
                  >
                    {claimants.length > 0 &&
                      claimants.map((d) => (
                        <span
                          key={d.id}
                          className="flex-1"
                          style={{ backgroundColor: getDinerColor(d.colorIndex).bar }}
                        />
                      ))}
                  </div>

                  {/* Index + Dish details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="flex min-w-0 items-baseline gap-2.5">
                        <span className="shrink-0 font-mono text-[11px] font-medium text-ink-muted tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="truncate text-[14px] font-semibold text-ink-primary sm:text-[15px]">
                          {item.name}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[14px] font-semibold text-ink-primary tabular-nums sm:text-[15px]">
                        {formatMinorUnits(item.amountCents, bill.currency)}
                      </span>
                    </div>

                    {splitCount > 1 && (
                      <p className="mt-0.5 pl-6 font-mono text-[11px] text-ink-muted tabular-nums">
                        Split {splitCount} ways •{' '}
                        {hasRemainder ? '~' : ''}
                        {formatMinorUnits(perPersonFloor, bill.currency)} each
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-6">
                      {claimants.length === 0 ? (
                        <span className="inline-flex items-center rounded-md border border-dashed border-sage-border-strong px-2 py-0.5 text-[11px] font-medium text-ink-muted transition-colors group-hover:border-emerald-primary/50 group-hover:text-ink-secondary">
                          Tap to claim for {activeDiner?.name ?? 'person'}
                        </span>
                      ) : (
                        claimants.map((d) => {
                          const color = getDinerColor(d.colorIndex);
                          return (
                            <span
                              key={d.id}
                              style={{
                                backgroundColor: color.pillBg,
                                color: color.pillText,
                              }}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: color.dot }}
                                aria-hidden="true"
                              />
                              {d.name}
                            </span>
                          );
                        })
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAssigningItemId((prev) =>
                            prev === item.id ? null : item.id,
                          );
                        }}
                        aria-expanded={isAssigningOpen}
                        aria-label={`Assign ${item.name} manually`}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          isAssigningOpen
                            ? 'border-emerald-primary bg-emerald-soft text-emerald-ink'
                            : 'border-sage-border bg-porcelain text-ink-muted hover:border-sage-border-strong hover:text-ink-primary'
                        }`}
                      >
                        <Users className="h-3 w-3" aria-hidden="true" />
                        <span>Assign</span>
                      </button>
                    </div>

                    {isAssigningOpen && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2.5 ml-6 flex flex-wrap items-center gap-1.5 rounded-xl border border-sage-border bg-porcelain p-2 shadow-xs"
                      >
                        <span className="mr-1 text-[11px] font-medium text-ink-muted">
                          Split between:
                        </span>
                        {bill.diners.map((d) => {
                          const color = getDinerColor(d.colorIndex);
                          const checked = item.claimedBy.includes(d.id);
                          return (
                            <button
                              key={d.id}
                              type="button"
                              aria-pressed={checked}
                              onClick={() => onToggleItemClaim(item.id, d.id)}
                              style={{
                                backgroundColor: checked ? color.pillBg : undefined,
                                color: checked ? color.pillText : undefined,
                                borderColor: checked ? color.activeBorder : undefined,
                              }}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                                checked
                                  ? 'shadow-2xs'
                                  : 'border-sage-border bg-sage-subtle/50 text-ink-secondary hover:bg-sage-subtle'
                              }`}
                            >
                              {checked ? (
                                <Check className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: color.dot }}
                                  aria-hidden="true"
                                />
                              )}
                              <span>{d.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Inline Add New Line Item */}
      <form
        onSubmit={handleAddSubmit}
        className="mt-4 rounded-xl border border-sage-border bg-sage-subtle/40 p-2"
      >
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <label htmlFor="add-item-name" className="sr-only">
            New line item name
          </label>
          <input
            id="add-item-name"
            type="text"
            value={newName}
            maxLength={80}
            onChange={(e) => {
              setNewName(e.target.value);
              if (addError) setAddError(null);
            }}
            placeholder="+ Add new line item..."
            className="h-10 min-w-0 flex-1 rounded-lg border border-transparent bg-porcelain px-3 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:border-emerald-primary/40"
          />

          <label htmlFor="add-item-price" className="sr-only">
            Item price in {bill.currency}
          </label>
          <input
            id="add-item-price"
            type="text"
            inputMode="decimal"
            value={newPrice}
            onChange={(e) => {
              setNewPrice(e.target.value);
              if (addError) setAddError(null);
            }}
            placeholder={currencyMeta.decimals === 0 ? '0' : '0.00'}
            className="h-10 w-24 rounded-lg border border-transparent bg-porcelain px-2.5 text-right font-mono text-xs font-medium text-ink-primary tabular-nums placeholder:text-ink-muted focus:border-emerald-primary/40"
          />

          <button
            type="submit"
            disabled={bill.items.length >= 100}
            className="inline-flex h-10 items-center gap-1 rounded-lg border border-sage-border-strong bg-porcelain px-3.5 text-xs font-semibold text-ink-primary transition-colors hover:bg-sage-subtle active:scale-[0.98] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
        {addError && (
          <p className="mt-1.5 px-1 text-[11px] font-medium text-amber-ink" role="alert">
            {addError}
          </p>
        )}
      </form>

      {/* Receipt Totals & Tax Controls */}
      <div className="receipt-notch-divider mt-6 space-y-3 pt-5 text-sm">
        <div className="flex items-center justify-between text-ink-secondary">
          <span>Subtotal</span>
          <span className="font-mono font-medium text-ink-primary tabular-nums">
            {formatMinorUnits(summary.subtotalCents, bill.currency)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-ink-secondary">
          <div className="flex items-center gap-2">
            <label htmlFor="service-charge-input">Service Charge</label>
            <div className="inline-flex items-center rounded-md border border-sage-border bg-sage-subtle/60 px-1.5 py-0.5">
              <input
                id="service-charge-input"
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={bill.serviceChargeRate}
                onChange={(e) => onSetServiceChargeRate(Number(e.target.value))}
                className="w-10 bg-transparent text-right font-mono text-xs font-semibold text-ink-primary tabular-nums focus:outline-none"
                aria-label="Service charge percentage"
              />
              <span className="ml-0.5 font-mono text-[11px] text-ink-muted">%</span>
            </div>
          </div>
          <span className="font-mono font-medium text-ink-primary tabular-nums">
            {formatMinorUnits(summary.serviceChargeCents, bill.currency)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-ink-secondary">
          <div className="flex items-center gap-2">
            <label htmlFor="sst-input">SST</label>
            <div className="inline-flex items-center rounded-md border border-sage-border bg-sage-subtle/60 px-1.5 py-0.5">
              <input
                id="sst-input"
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={bill.sstRate}
                onChange={(e) => onSetSstRate(Number(e.target.value))}
                className="w-10 bg-transparent text-right font-mono text-xs font-semibold text-ink-primary tabular-nums focus:outline-none"
                aria-label="SST percentage"
              />
              <span className="ml-0.5 font-mono text-[11px] text-ink-muted">%</span>
            </div>
          </div>
          <span className="font-mono font-medium text-ink-primary tabular-nums">
            {formatMinorUnits(summary.sstCents, bill.currency)}
          </span>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-medium text-ink-secondary">
            Split tax proportionally
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={bill.splitTaxProportionally}
            aria-label="Split tax proportionally"
            onClick={onToggleSplitTaxProportionally}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
              bill.splitTaxProportionally
                ? 'bg-emerald-primary'
                : 'bg-sage-border-strong'
            }`}
          >
            <span
              className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                bill.splitTaxProportionally ? 'translate-x-5.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex items-baseline justify-between border-t border-dashed border-sage-border-strong pt-4">
          <span className="text-xs font-bold tracking-[0.08em] text-ink-primary uppercase">
            Grand Total
          </span>
          <span className="font-mono text-xl font-bold tracking-tight text-ink-primary tabular-nums">
            {formatMinorUnits(summary.grandTotalCents, bill.currency)}
          </span>
        </div>
      </div>
    </article>
  );
}

interface EditableReceiptRowProps {
  index: number;
  name: string;
  amountCents: number;
  currency: BillState['currency'];
  diners: Diner[];
  claimedBy: string[];
  onToggleClaim: (dinerId: string) => void;
  onSave: (name: string, amountCents: number) => void;
  onRemove: () => void;
}

function EditableReceiptRow({
  index,
  name,
  amountCents,
  currency,
  diners,
  claimedBy,
  onToggleClaim,
  onSave,
  onRemove,
}: EditableReceiptRowProps) {
  const decimals = CURRENCIES[currency].decimals;
  const [draftName, setDraftName] = useState(name);
  const [draftPrice, setDraftPrice] = useState(
    decimals === 0 ? String(amountCents) : (amountCents / 100).toFixed(2),
  );

  const commit = () => {
    const minor = parsePriceToMinorUnits(draftPrice, currency);
    if (draftName.trim() && minor !== null) {
      onSave(draftName.trim(), minor);
    }
  };

  return (
    <div role="listitem" className="space-y-2 py-2.5">
      <div className="flex items-center gap-2">
        <span className="w-5 shrink-0 font-mono text-[11px] text-ink-muted tabular-nums">
          {String(index + 1).padStart(2, '0')}
        </span>
        <input
          type="text"
          value={draftName}
          maxLength={80}
          onChange={(e) => setDraftName(e.target.value)}
          onBlur={commit}
          aria-label={`Edit item ${index + 1} name`}
          className="h-9 min-w-0 flex-1 rounded-lg border border-sage-border-strong bg-porcelain px-2.5 text-xs font-medium text-ink-primary"
        />
        <input
          type="text"
          inputMode="decimal"
          value={draftPrice}
          onChange={(e) => setDraftPrice(e.target.value)}
          onBlur={commit}
          aria-label={`Edit item ${index + 1} price`}
          className="h-9 w-24 rounded-lg border border-sage-border-strong bg-porcelain px-2 text-right font-mono text-xs font-medium text-ink-primary tabular-nums"
        />
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Delete ${name}`}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-sage-subtle hover:text-amber-ink"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pl-7">
        {diners.map((d) => {
          const color = getDinerColor(d.colorIndex);
          const checked = claimedBy.includes(d.id);
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={checked}
              onClick={() => onToggleClaim(d.id)}
              style={{
                backgroundColor: checked ? color.pillBg : undefined,
                color: checked ? color.pillText : undefined,
                borderColor: checked ? color.activeBorder : undefined,
              }}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-all ${
                checked
                  ? 'shadow-2xs'
                  : 'border-sage-border bg-sage-subtle/40 text-ink-muted hover:text-ink-primary'
              }`}
            >
              {checked && <Check className="h-3 w-3" aria-hidden="true" />}
              <span>{d.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
