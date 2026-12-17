import { Camera, Check, Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatMinorUnits, parsePriceToMinorUnits } from '../domain/calculator';
import {
  CURRENCIES,
  RECEIPT_THEMES,
  getDinerColor,
  type BillState,
  type BillSummary,
  type Diner,
  type DiscountType,
  type ReceiptTheme,
} from '../domain/types';

interface ReceiptCardProps {
  bill: BillState;
  summary: BillSummary;
  activeDinerId: string;
  isEditMode: boolean;
  onToggleEditMode: () => void;
  onOpenOcr: () => void;
  onOpenExport: () => void;
  onToggleItemClaim: (itemId: string, dinerIdOverride?: string) => void;
  onSetItemClaimWeight: (itemId: string, dinerId: string, weight: number) => void;
  onAddItem: (name: string, amountCents: number) => void;
  onUpdateItem: (itemId: string, name: string, amountCents: number) => void;
  onRemoveItem: (itemId: string) => void;
  onSetVenueName: (venueName: string) => void;
  onSetRemarks: (remarks: string) => void;
  onSetServiceChargeRate: (rate: number) => void;
  onSetSstRate: (rate: number) => void;
  onToggleServiceCharge: () => void;
  onToggleSst: () => void;
  onToggleDiscount: () => void;
  onSetDiscountType: (type: DiscountType) => void;
  onSetDiscountValue: (value: number) => void;
  onToggleSplitTaxProportionally: () => void;
  onSetReceiptTheme: (theme: ReceiptTheme) => void;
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
  onOpenExport,
  onToggleItemClaim,
  onSetItemClaimWeight,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
  onSetVenueName,
  onSetRemarks,
  onSetServiceChargeRate,
  onSetSstRate,
  onToggleServiceCharge,
  onToggleSst,
  onToggleDiscount,
  onSetDiscountType,
  onSetDiscountValue,
  onToggleSplitTaxProportionally,
  onSetReceiptTheme,
}: ReceiptCardProps) {
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const theme = bill.receiptTheme ?? 'classic';
  const isMidnight = theme === 'midnight';
  const isThermal = theme === 'thermal';
  const isBistro = theme === 'bistro';

  const articleSurfaceClass = isMidnight
    ? 'receipt-paper-midnight receipt-serrated-midnight rounded-t-2xl border border-b-0 border-[#26332C] text-[#F3F5F2]'
    : isThermal
      ? 'receipt-paper-thermal receipt-serrated-thermal rounded-t-xl border border-b-0 border-[#E5DEC9] text-ink-primary'
      : isBistro
        ? 'receipt-paper-bistro receipt-serrated-bistro rounded-t-2xl border border-b-0 border-[#DDD5C7] text-ink-primary'
        : 'receipt-paper receipt-serrated rounded-t-2xl border border-b-0 border-sage-border text-ink-primary';

  const notchDividerClass = isMidnight
    ? 'receipt-notch-divider-midnight'
    : 'receipt-notch-divider';
  const primaryTextClass = isMidnight ? 'text-[#F3F5F2]' : 'text-ink-primary';
  const secondaryTextClass = isMidnight ? 'text-[#C2CFC8]' : 'text-ink-secondary';
  const mutedTextClass = isMidnight ? 'text-[#95A69D]' : 'text-ink-muted';
  const dividerClass = isMidnight
    ? 'divide-[#26332C]'
    : isThermal
      ? 'divide-[#E6DFCE]'
      : 'divide-sage-border/75';

  const dinerMap = useMemo(() => {
    const map = new Map<string, Diner>();
    bill.diners.forEach((d) => map.set(d.id, d));
    return map;
  }, [bill.diners]);

  const activeDiner = dinerMap.get(activeDinerId);
  const currencyMeta = CURRENCIES[bill.currency];

  const allSettled =
    bill.diners.length > 0 &&
    summary.assignedItemCount > 0 &&
    bill.diners.every((d) => d.paid || d.id === bill.paidByDinerId);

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

  const discountDisplayValue =
    bill.discountType === 'percent' || currencyMeta.decimals === 0
      ? bill.discountValue
      : Number((bill.discountValue / 100).toFixed(2));

  return (
    <article
      aria-label="Digital receipt"
      className={`${articleSurfaceClass} px-5 pt-5 pb-8 transition-colors duration-200 sm:px-7 sm:pt-6`}
    >
      {/* Top Receipt Actions & Shareable Style Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        <button
          type="button"
          onClick={onOpenOcr}
          className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs active:translate-y-0 active:scale-[0.98] ${
            isMidnight
              ? 'border-[#2D3D35] bg-[#1C2520] text-[#E6EDE9] hover:border-[#3D5247] hover:bg-[#232F28]'
              : 'border-sage-border bg-sage-subtle/75 text-ink-secondary hover:border-sage-border-strong hover:bg-sage-subtle hover:text-ink-primary'
          }`}
        >
          <Camera
            className={`h-3.5 w-3.5 ${isMidnight ? 'text-[#4ADE80]' : 'text-emerald-primary'}`}
            aria-hidden="true"
          />
          <span>Scan Receipt</span>
        </button>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Receipt paper style"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 ${
              isMidnight
                ? 'border-[#2D3D35] bg-[#1C2520]'
                : 'border-sage-border bg-sage-subtle/60'
            }`}
          >
            {RECEIPT_THEMES.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSetReceiptTheme(t.id)}
                  aria-label={`Receipt style: ${t.label}`}
                  aria-pressed={active}
                  title={t.label}
                  style={{
                    backgroundColor: t.swatch,
                    borderColor: active ? '#166C46' : t.swatchBorder,
                  }}
                  className={`h-5 w-5 rounded-full border-2 transition-transform duration-150 ${
                    active ? 'scale-110 ring-2 ring-emerald-primary/35' : 'hover:scale-105'
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={onToggleEditMode}
            aria-pressed={isEditMode}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs active:translate-y-0 active:scale-[0.98] ${
              isEditMode
                ? 'border-emerald-primary bg-emerald-soft text-emerald-ink'
                : isMidnight
                  ? 'border-[#2D3D35] bg-[#1C2520] text-[#E6EDE9] hover:border-[#3D5247] hover:bg-[#232F28]'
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
      </div>

      {/* Venue Header + Optional ALL SETTLED Ink Stamp */}
      <div className="relative mt-5 pb-5 text-center">
        {allSettled && !isEditMode && (
          <div
            aria-label="All diners settled"
            className={`pointer-events-none mb-2 inline-flex rotate-[-2deg] items-center gap-1 rounded-md border-2 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.14em] uppercase sm:absolute sm:top-0 sm:right-0 sm:mb-0 sm:rotate-[5deg] ${
              isMidnight
                ? 'border-[#4ADE80]/80 bg-[#4ADE80]/10 text-[#4ADE80]'
                : 'border-emerald-primary/80 bg-emerald-soft/70 text-emerald-ink'
            }`}
          >
            <Check className="h-3 w-3" aria-hidden="true" />
            <span>All Settled</span>
          </div>
        )}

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
              className={`w-full rounded-lg border px-3 py-1.5 text-center text-2xl ${
                isThermal ? 'font-mono text-lg uppercase' : 'font-display'
              } ${
                isMidnight
                  ? 'border-[#32443A] bg-[#1B241F] text-[#F3F5F2]'
                  : 'border-sage-border-strong bg-porcelain text-ink-primary'
              }`}
              placeholder="Restaurant or venue name"
            />
          </div>
        ) : (
          <h1
            className={`tracking-tight ${primaryTextClass} ${
              isThermal
                ? 'font-mono text-xl font-bold uppercase tracking-wider sm:text-2xl'
                : isBistro
                  ? 'font-display text-3xl italic sm:text-[34px]'
                  : 'font-display text-2xl sm:text-[30px]'
            }`}
          >
            {bill.venueName || 'Untitled Table Bill'}
          </h1>
        )}
        <p className={`mt-1 font-mono text-[11px] tracking-wider uppercase tabular-nums ${mutedTextClass}`}>
          {formatReceiptDate(bill.createdAt)} • {bill.currency}
        </p>
      </div>

      {/* Line Items */}
      <div
        className={`${notchDividerClass} divide-y pt-2 ${dividerClass}`}
        role="list"
        aria-label="Receipt items"
      >
        {bill.items.length === 0 ? (
          <div className="py-10 text-center">
            <p className={`text-sm font-medium ${secondaryTextClass}`}>
              No dishes on this receipt yet
            </p>
            <p className={`mt-1 text-xs ${mutedTextClass}`}>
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
            const totalShares = claimants.reduce(
              (acc, d) => acc + Math.max(1, item.claimWeights?.[d.id] ?? 1),
              0,
            );
            const hasWeightedShares = claimants.some(
              (d) => (item.claimWeights?.[d.id] ?? 1) > 1,
            );
            const perShareFloor =
              totalShares > 0 ? Math.floor(item.amountCents / totalShares) : 0;
            const hasRemainder =
              totalShares > 0 && item.amountCents % totalShares !== 0;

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
                  claimWeights={item.claimWeights}
                  isMidnight={isMidnight}
                  onToggleClaim={(dinerId) => onToggleItemClaim(item.id, dinerId)}
                  onSetWeight={(dinerId, weight) =>
                    onSetItemClaimWeight(item.id, dinerId, weight)
                  }
                  onSave={(nextName, nextCents) =>
                    onUpdateItem(item.id, nextName, nextCents)
                  }
                  onRemove={() => onRemoveItem(item.id)}
                />
              );
            }

            return (
              <div
                key={item.id}
                role="listitem"
                className="animate-receipt-enter py-2"
              >
                <button
                  type="button"
                  onClick={() => onToggleItemClaim(item.id)}
                  aria-pressed={isClaimedByActive}
                  aria-label={`${item.name}, ${formatMinorUnits(item.amountCents, bill.currency)}. ${
                    isClaimedByActive
                      ? `Claimed by ${activeDiner?.name ?? 'selected person'}. Tap to unclaim.`
                      : `Tap to claim for ${activeDiner?.name ?? 'selected person'}.`
                  }`}
                  className={`group relative flex w-full items-stretch gap-3 rounded-xl border px-2.5 py-2.5 text-left transition-all duration-150 ${
                    isClaimedByActive
                      ? isMidnight
                        ? 'border-[#2E3D35] bg-[#1C2520] shadow-2xs'
                        : 'border-sage-border bg-sage-subtle/70 shadow-2xs'
                      : isMidnight
                        ? 'border-transparent hover:bg-[#1B241F] active:scale-[0.995]'
                        : 'border-transparent hover:bg-sage-subtle/40 active:scale-[0.995]'
                  }`}
                >
                  {/* Left vertical color-coded claim bar */}
                  <div
                    className={`flex w-1 shrink-0 flex-col overflow-hidden rounded-full ${
                      isMidnight ? 'bg-[#26332C]' : 'bg-sage-border/80'
                    }`}
                    aria-hidden="true"
                  >
                    {claimants.length > 0 &&
                      claimants.map((d) => (
                        <span
                          key={d.id}
                          style={{
                            flexGrow: Math.max(1, item.claimWeights?.[d.id] ?? 1),
                            backgroundColor: getDinerColor(d.colorIndex).bar,
                          }}
                        />
                      ))}
                  </div>

                  {/* Index + Dish details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="flex min-w-0 items-baseline gap-2.5">
                        <span className={`shrink-0 font-mono text-[11px] font-medium tabular-nums ${mutedTextClass}`}>
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className={`truncate text-[14px] font-semibold sm:text-[15px] ${primaryTextClass}`}>
                          {item.name}
                        </span>
                      </div>
                      <span className={`shrink-0 font-mono text-[14px] font-semibold tabular-nums sm:text-[15px] ${primaryTextClass}`}>
                        {formatMinorUnits(item.amountCents, bill.currency)}
                      </span>
                    </div>

                    {(splitCount > 1 || hasWeightedShares) && (
                      <p className={`mt-0.5 pl-6 font-mono text-[11px] tabular-nums ${mutedTextClass}`}>
                        {hasWeightedShares
                          ? `Split ${totalShares} portions • ${hasRemainder ? '~' : ''}${formatMinorUnits(perShareFloor, bill.currency)}/portion`
                          : `Split ${splitCount} ways • ${hasRemainder ? '~' : ''}${formatMinorUnits(perShareFloor, bill.currency)} each`}
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-6">
                      {claimants.length === 0 ? (
                        <span
                          className={`inline-flex items-center rounded-md border border-dashed px-2 py-0.5 text-[11px] font-medium transition-colors ${
                            isMidnight
                              ? 'border-[#32443A] text-[#95A69D] group-hover:border-[#4ADE80]/50 group-hover:text-[#E6EDE9]'
                              : 'border-sage-border-strong text-ink-muted group-hover:border-emerald-primary/50 group-hover:text-ink-secondary'
                          }`}
                        >
                          Tap to claim for {activeDiner?.name ?? 'person'}
                        </span>
                      ) : (
                        claimants.map((d) => {
                          const color = getDinerColor(d.colorIndex);
                          const weight = item.claimWeights?.[d.id] ?? 1;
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
                              {weight > 1 && (
                                <span className="font-mono text-[10px] opacity-85">
                                  ×{weight}
                                </span>
                              )}
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Inline Add New Line Item */}
      <form
        onSubmit={handleAddSubmit}
        className={`mt-4 rounded-xl border p-2 print:hidden ${
          isMidnight
            ? 'border-[#26332C] bg-[#1B241F]'
            : 'border-sage-border bg-sage-subtle/40'
        }`}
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
            className={`h-10 min-w-0 flex-1 rounded-lg border border-transparent px-3 text-xs font-medium focus:border-emerald-primary/40 ${
              isMidnight
                ? 'bg-[#141A17] text-[#F3F5F2] placeholder:text-[#7E9087]'
                : 'bg-porcelain text-ink-primary placeholder:text-ink-muted'
            }`}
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
            className={`h-10 w-24 rounded-lg border border-transparent px-2.5 text-right font-mono text-xs font-medium tabular-nums focus:border-emerald-primary/40 ${
              isMidnight
                ? 'bg-[#141A17] text-[#F3F5F2] placeholder:text-[#7E9087]'
                : 'bg-porcelain text-ink-primary placeholder:text-ink-muted'
            }`}
          />

          <button
            type="submit"
            disabled={bill.items.length >= 100}
            className={`inline-flex h-10 items-center gap-1 rounded-lg border px-3.5 text-xs font-semibold transition-colors active:scale-[0.98] disabled:opacity-40 ${
              isMidnight
                ? 'border-[#32443A] bg-[#232F28] text-[#F3F5F2] hover:bg-[#2C3B32]'
                : 'border-sage-border-strong bg-porcelain text-ink-primary hover:bg-sage-subtle'
            }`}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
        {addError && (
          <p
            className={`mt-1.5 px-1 text-[11px] font-medium ${
              isMidnight ? 'text-amber-300' : 'text-amber-ink'
            }`}
            role="alert"
          >
            {addError}
          </p>
        )}
      </form>

      {/* Receipt Totals & Tax Controls */}
      <div className={`${notchDividerClass} mt-6 space-y-3 pt-5 text-sm`}>
        <div className={`flex items-center justify-between ${secondaryTextClass}`}>
          <span>Subtotal</span>
          <span className={`font-mono font-medium tabular-nums ${primaryTextClass}`}>
            {formatMinorUnits(summary.subtotalCents, bill.currency)}
          </span>
        </div>

        {/* Toggleable Discount / Voucher Row */}
        <div className={`flex items-center justify-between gap-2 ${secondaryTextClass}`}>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={bill.discountEnabled}
              aria-label="Enable Discount or Voucher"
              onClick={onToggleDiscount}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 print:hidden ${
                bill.discountEnabled
                  ? 'bg-emerald-primary'
                  : isMidnight
                    ? 'bg-[#2E3D35]'
                    : 'bg-sage-border-strong'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                  bill.discountEnabled ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
            <label
              htmlFor="discount-input"
              className={bill.discountEnabled ? '' : 'opacity-60'}
            >
              Discount
            </label>
            <div
              className={`inline-flex items-center overflow-hidden rounded-md border font-mono text-[11px] transition-opacity ${
                bill.discountEnabled ? '' : 'opacity-45'
              } ${
                isMidnight
                  ? 'border-[#2E3D35] bg-[#1B241F]'
                  : 'border-sage-border bg-sage-subtle/60'
              }`}
            >
              <button
                type="button"
                disabled={!bill.discountEnabled}
                onClick={() =>
                  onSetDiscountType(
                    bill.discountType === 'percent' ? 'fixed' : 'percent',
                  )
                }
                aria-label={`Switch discount mode (currently ${bill.discountType === 'percent' ? 'percentage' : currencyMeta.symbol})`}
                className={`border-r px-1.5 py-0.5 font-semibold transition-colors ${
                  isMidnight
                    ? 'border-[#2E3D35] text-[#4ADE80] hover:bg-[#232F28]'
                    : 'border-sage-border text-emerald-ink hover:bg-sage-subtle'
                }`}
              >
                {bill.discountType === 'percent' ? '%' : currencyMeta.symbol}
              </button>
              <BufferedNumberInput
                id="discount-input"
                value={discountDisplayValue}
                disabled={!bill.discountEnabled}
                ariaLabel="Discount amount"
                className={`w-14 bg-transparent px-1.5 py-0.5 text-right font-mono text-xs font-semibold tabular-nums focus:outline-none ${primaryTextClass}`}
                onCommit={(raw) => {
                  if (bill.discountType === 'percent' || currencyMeta.decimals === 0) {
                    onSetDiscountValue(raw);
                  } else {
                    onSetDiscountValue(Math.round(raw * 100));
                  }
                }}
              />
            </div>
          </div>
          <span
            className={`font-mono font-medium tabular-nums ${
              bill.discountEnabled && summary.discountCents > 0
                ? isMidnight
                  ? 'text-[#4ADE80]'
                  : 'text-emerald-ink'
                : mutedTextClass
            }`}
          >
            {bill.discountEnabled && summary.discountCents > 0
              ? `-${formatMinorUnits(summary.discountCents, bill.currency)}`
              : formatMinorUnits(0, bill.currency)}
          </span>
        </div>

        {/* Service Charge */}
        <div className={`flex items-center justify-between gap-2 ${secondaryTextClass}`}>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              role="switch"
              aria-checked={bill.serviceChargeEnabled}
              aria-label="Enable Service Charge"
              onClick={onToggleServiceCharge}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 print:hidden ${
                bill.serviceChargeEnabled
                  ? 'bg-emerald-primary'
                  : isMidnight
                    ? 'bg-[#2E3D35]'
                    : 'bg-sage-border-strong'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                  bill.serviceChargeEnabled ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
            <label
              htmlFor="service-charge-input"
              className={bill.serviceChargeEnabled ? '' : 'opacity-60 line-through'}
            >
              Service Charge
            </label>
            <div
              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 transition-opacity ${
                bill.serviceChargeEnabled ? '' : 'opacity-45'
              } ${
                isMidnight
                  ? 'border-[#2E3D35] bg-[#1B241F]'
                  : 'border-sage-border bg-sage-subtle/60'
              }`}
            >
              <BufferedNumberInput
                id="service-charge-input"
                value={bill.serviceChargeRate}
                disabled={!bill.serviceChargeEnabled}
                ariaLabel="Service charge percentage"
                className={`w-10 bg-transparent text-right font-mono text-xs font-semibold tabular-nums focus:outline-none ${primaryTextClass}`}
                onCommit={onSetServiceChargeRate}
              />
              <span className={`ml-0.5 font-mono text-[11px] ${mutedTextClass}`}>%</span>
            </div>
          </div>
          <span
            className={`font-mono font-medium tabular-nums ${
              bill.serviceChargeEnabled ? primaryTextClass : `${mutedTextClass} line-through`
            }`}
          >
            {formatMinorUnits(summary.serviceChargeCents, bill.currency)}
          </span>
        </div>

        {/* SST */}
        <div className={`flex items-center justify-between gap-2 ${secondaryTextClass}`}>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              role="switch"
              aria-checked={bill.sstEnabled}
              aria-label="Enable SST"
              onClick={onToggleSst}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 print:hidden ${
                bill.sstEnabled
                  ? 'bg-emerald-primary'
                  : isMidnight
                    ? 'bg-[#2E3D35]'
                    : 'bg-sage-border-strong'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                  bill.sstEnabled ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
            <label
              htmlFor="sst-input"
              className={bill.sstEnabled ? '' : 'opacity-60 line-through'}
            >
              SST
            </label>
            <div
              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 transition-opacity ${
                bill.sstEnabled ? '' : 'opacity-45'
              } ${
                isMidnight
                  ? 'border-[#2E3D35] bg-[#1B241F]'
                  : 'border-sage-border bg-sage-subtle/60'
              }`}
            >
              <BufferedNumberInput
                id="sst-input"
                value={bill.sstRate}
                disabled={!bill.sstEnabled}
                ariaLabel="SST percentage"
                className={`w-10 bg-transparent text-right font-mono text-xs font-semibold tabular-nums focus:outline-none ${primaryTextClass}`}
                onCommit={onSetSstRate}
              />
              <span className={`ml-0.5 font-mono text-[11px] ${mutedTextClass}`}>%</span>
            </div>
          </div>
          <span
            className={`font-mono font-medium tabular-nums ${
              bill.sstEnabled ? primaryTextClass : `${mutedTextClass} line-through`
            }`}
          >
            {formatMinorUnits(summary.sstCents, bill.currency)}
          </span>
        </div>

        <div className="flex items-center justify-between pt-1 print:hidden">
          <span className={`text-xs font-medium ${secondaryTextClass}`}>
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
                : isMidnight
                  ? 'bg-[#2E3D35]'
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

        <div
          className={`flex items-baseline justify-between border-t border-dashed pt-4 ${
            isMidnight ? 'border-[#32443A]' : 'border-sage-border-strong'
          }`}
        >
          <span className={`text-xs font-bold tracking-[0.08em] uppercase ${primaryTextClass}`}>
            Grand Total
          </span>
          <span className={`font-mono text-xl font-bold tracking-tight tabular-nums ${primaryTextClass}`}>
            {formatMinorUnits(summary.grandTotalCents, bill.currency)}
          </span>
        </div>

        {/* Host Remarks / Table Note */}
        <div className={`pt-3 ${bill.remarks.trim() ? '' : 'print:hidden'}`}>
          <label
            htmlFor="receipt-remarks-input"
            className={`block font-mono text-[10px] font-semibold tracking-wider uppercase ${mutedTextClass}`}
          >
            Host Remarks
          </label>
          <textarea
            id="receipt-remarks-input"
            rows={2}
            maxLength={200}
            value={bill.remarks}
            onChange={(e) => onSetRemarks(e.target.value)}
            placeholder="Write a quick note for the table (e.g. parking split, transfer deadline)..."
            className={`mt-1.5 w-full resize-none rounded-xl border px-3 py-2 text-xs leading-relaxed transition-colors focus:outline-none ${
              isMidnight
                ? 'border-[#26332C] bg-[#1B241F] text-[#E6EDE9] placeholder:text-[#7E9087] focus:border-[#3D5247]'
                : isThermal
                  ? 'border-[#E5DEC9] bg-[#F5F1E6]/70 text-ink-primary placeholder:text-ink-muted focus:border-[#C7BCAA]'
                  : isBistro
                    ? 'border-[#DDD5C7] bg-[#FAF6EE]/80 text-ink-primary placeholder:text-ink-muted focus:border-[#B8A99A]'
                    : 'border-sage-border bg-sage-subtle/45 text-ink-primary placeholder:text-ink-muted focus:border-emerald-primary/40 focus:bg-porcelain'
            }`}
          />
        </div>

        {/* Bottom Export / Print Footer Action */}
        <div className="flex justify-end pt-2 print:hidden">
          <button
            type="button"
            onClick={onOpenExport}
            className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-xs font-semibold shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs active:translate-y-0 active:scale-[0.98] ${
              isMidnight
                ? 'border-[#2D3D35] bg-[#1C2520] text-[#E6EDE9] hover:border-[#3D5247] hover:bg-[#232F28]'
                : 'border-sage-border bg-porcelain text-ink-secondary hover:border-sage-border-strong hover:bg-sage-subtle hover:text-ink-primary'
            }`}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Preview / Download PNG / Print</span>
          </button>
        </div>
      </div>
    </article>
  );
}

interface BufferedNumberInputProps {
  id: string;
  value: number;
  disabled?: boolean;
  ariaLabel: string;
  className: string;
  onCommit: (next: number) => void;
}

function BufferedNumberInput({
  id,
  value,
  disabled,
  ariaLabel,
  className,
  onCommit,
}: BufferedNumberInputProps) {
  const [text, setText] = useState(String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setText(String(value));
    }
  }, [value, isFocused]);

  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      disabled={disabled}
      value={text}
      aria-label={ariaLabel}
      onFocus={() => setIsFocused(true)}
      onChange={(e) => {
        const nextStr = e.target.value;
        setText(nextStr);
        if (nextStr.trim() === '') return;
        const parsed = Number(nextStr);
        if (Number.isFinite(parsed) && parsed >= 0) {
          onCommit(parsed);
        }
      }}
      onBlur={() => {
        setIsFocused(false);
        const parsed = Number(text);
        if (!text.trim() || !Number.isFinite(parsed) || parsed < 0) {
          onCommit(0);
          setText('0');
        } else {
          onCommit(parsed);
          setText(String(parsed));
        }
      }}
      className={className}
    />
  );
}

interface EditableReceiptRowProps {
  index: number;
  name: string;
  amountCents: number;
  currency: BillState['currency'];
  diners: Diner[];
  claimedBy: string[];
  claimWeights?: Record<string, number>;
  isMidnight: boolean;
  onToggleClaim: (dinerId: string) => void;
  onSetWeight: (dinerId: string, weight: number) => void;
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
  claimWeights,
  isMidnight,
  onToggleClaim,
  onSetWeight,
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

  const inputSurface = isMidnight
    ? 'border-[#32443A] bg-[#1B241F] text-[#F3F5F2]'
    : 'border-sage-border-strong bg-porcelain text-ink-primary';

  return (
    <div role="listitem" className="space-y-2 py-2.5">
      <div className="flex items-center gap-2">
        <span
          className={`w-5 shrink-0 font-mono text-[11px] tabular-nums ${
            isMidnight ? 'text-[#95A69D]' : 'text-ink-muted'
          }`}
        >
          {String(index + 1).padStart(2, '0')}
        </span>
        <input
          type="text"
          value={draftName}
          maxLength={80}
          onChange={(e) => setDraftName(e.target.value)}
          onBlur={commit}
          aria-label={`Edit item ${index + 1} name`}
          className={`h-9 min-w-0 flex-1 rounded-lg border px-2.5 text-xs font-medium ${inputSurface}`}
        />
        <input
          type="text"
          inputMode="decimal"
          value={draftPrice}
          onChange={(e) => setDraftPrice(e.target.value)}
          onBlur={commit}
          aria-label={`Edit item ${index + 1} price`}
          className={`h-9 w-24 rounded-lg border px-2 text-right font-mono text-xs font-medium tabular-nums ${inputSurface}`}
        />
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Delete ${name}`}
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
            isMidnight
              ? 'text-[#95A69D] hover:bg-[#232F28] hover:text-amber-300'
              : 'text-ink-muted hover:bg-sage-subtle hover:text-amber-ink'
          }`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pl-7">
        {diners.map((d) => {
          const color = getDinerColor(d.colorIndex);
          const checked = claimedBy.includes(d.id);
          const weight = claimWeights?.[d.id] ?? 1;
          return (
            <div key={d.id} className="inline-flex items-center gap-0.5">
              <button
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
                    : isMidnight
                      ? 'border-[#2E3D35] bg-[#1B241F] text-[#95A69D] hover:text-[#F3F5F2]'
                      : 'border-sage-border bg-sage-subtle/40 text-ink-muted hover:text-ink-primary'
                }`}
              >
                {checked && <Check className="h-3 w-3" aria-hidden="true" />}
                <span>{d.name}</span>
                {checked && weight > 1 && (
                  <span className="font-mono text-[10px]">×{weight}</span>
                )}
              </button>
              {checked && (
                <button
                  type="button"
                  onClick={() => onSetWeight(d.id, weight >= 5 ? 1 : weight + 1)}
                  aria-label={`Increase ${d.name}'s portions on ${name} (currently ${weight})`}
                  title="Tap to cycle portions (×1 to ×5)"
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full border px-1 font-mono text-[10px] font-bold transition-colors ${
                    isMidnight
                      ? 'border-[#32443A] bg-[#232F28] text-[#C2CFC8] hover:text-white'
                      : 'border-sage-border bg-porcelain text-ink-secondary hover:bg-sage-subtle'
                  }`}
                >
                  +
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
