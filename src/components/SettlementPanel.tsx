import {
  Check,
  ChevronDown,
  Circle,
  Copy,
  Pencil,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { formatMinorUnits } from '../domain/calculator';
import {
  getDinerColor,
  type BillState,
  type BillSummary,
} from '../domain/types';

interface SettlementPanelProps {
  bill: BillState;
  summary: BillSummary;
  activeDinerId: string;
  qrUrl: string | null;
  qrError: string | null;
  onSelectDiner: (id: string) => void;
  onRenameDiner: (id: string, name: string) => void;
  onRemoveDiner: (id: string) => void;
  onSetPaidByDinerId: (id: string | null) => void;
  onSetPaymentNote: (note: string) => void;
  onTogglePaid: (id: string) => void;
  onCopySummary: () => Promise<boolean>;
  onUploadQr: (file: File) => Promise<boolean>;
  onRemoveQr: () => Promise<void>;
}

export function SettlementPanel({
  bill,
  summary,
  activeDinerId,
  qrUrl,
  qrError,
  onSelectDiner,
  onRenameDiner,
  onRemoveDiner,
  onSetPaidByDinerId,
  onSetPaymentNote,
  onTogglePaid,
  onCopySummary,
  onUploadQr,
  onRemoveQr,
}: SettlementPanelProps) {
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [isDraggingQr, setIsDraggingQr] = useState(false);
  const [editingDinerId, setEditingDinerId] = useState<string | null>(null);
  const [draftDinerName, setDraftDinerName] = useState('');
  const qrInputRef = useRef<HTMLInputElement | null>(null);

  const allAssigned =
    summary.totalItemCount > 0 && summary.unassignedItemCount === 0;

  const assignmentLabel =
    summary.totalItemCount === 0
      ? 'No items yet'
      : allAssigned
        ? `All ${summary.totalItemCount} ${summary.totalItemCount === 1 ? 'item' : 'items'} assigned`
        : `${summary.assignedItemCount} of ${summary.totalItemCount} items assigned`;

  const handleCopy = async () => {
    const ok = await onCopySummary();
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const hostDiner =
    bill.diners.find((d) => d.id === bill.paidByDinerId) ?? null;
  const paidCount = bill.diners.filter(
    (d) => d.paid || d.id === hostDiner?.id,
  ).length;
  const allPaid = bill.diners.length > 0 && paidCount === bill.diners.length;
  const paidPct =
    bill.diners.length > 0 ? Math.round((paidCount / bill.diners.length) * 100) : 0;

  return (
    <aside aria-label="Settlement breakdown" className="space-y-4">
      {/* Header Row + Paid By Selector + Live Settlement Progress */}
      <div className="rounded-2xl border border-sage-border bg-porcelain px-4 py-3.5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-[11px] font-bold tracking-[0.1em] text-ink-muted uppercase">
              Settlement
            </h2>
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                allPaid
                  ? 'bg-emerald-soft text-emerald-ink'
                  : 'bg-sage-subtle text-ink-secondary'
              }`}
            >
              {allPaid ? 'All Settled' : `${paidCount}/${bill.diners.length} paid`}
            </span>
          </div>
          <span
            className={`text-xs font-semibold ${
              allAssigned ? 'text-emerald-ink' : 'text-amber-ink'
            }`}
          >
            {assignmentLabel}
          </span>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <label
            htmlFor="paid-by-select"
            className="text-[11px] font-medium text-ink-muted"
          >
            Paid by
          </label>
          <select
            id="paid-by-select"
            value={bill.paidByDinerId ?? ''}
            onChange={(e) => onSetPaidByDinerId(e.target.value || null)}
            className="h-7 rounded-full border border-sage-border bg-sage-subtle/60 px-2.5 text-xs font-semibold text-ink-primary transition-colors hover:border-sage-border-strong"
          >
            <option value="">No host selected</option>
            {bill.diners.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-sage-subtle">
          <div
            className="h-full rounded-full bg-emerald-primary transition-all duration-300"
            style={{ width: `${paidPct}%` }}
          />
        </div>
      </div>

      {/* Per-Diner Settlement Cards */}
      <div className="space-y-3">
        {bill.diners.map((diner) => {
          const settlement = summary.settlements[diner.id];
          const color = getDinerColor(diner.colorIndex);
          const isActive = diner.id === activeDinerId;
          const sharePct = Math.round(settlement?.sharePercent ?? 0);

          return (
            <div
              key={diner.id}
              role="button"
              tabIndex={0}
              aria-pressed={isActive}
              onClick={() => onSelectDiner(diner.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectDiner(diner.id);
                }
              }}
              style={{
                borderLeftColor: isActive ? color.bar : undefined,
              }}
              className={`cursor-pointer rounded-2xl border bg-porcelain p-4 shadow-card transition-all duration-150 hover:-translate-y-0.5 ${
                isActive
                  ? 'border-l-4 border-sage-border-strong ring-1 ring-emerald-primary/15'
                  : 'border-sage-border'
              }`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: color.dot }}
                    aria-hidden="true"
                  />
                  {editingDinerId === diner.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={draftDinerName}
                      maxLength={40}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setDraftDinerName(e.target.value)}
                      onBlur={() => {
                        onRenameDiner(diner.id, draftDinerName);
                        setEditingDinerId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          onRenameDiner(diner.id, draftDinerName);
                          setEditingDinerId(null);
                        } else if (e.key === 'Escape') {
                          setEditingDinerId(null);
                        }
                      }}
                      aria-label={`Edit name for ${diner.name}`}
                      className="h-7 w-28 rounded-md border border-sage-border-strong bg-porcelain px-2 text-sm font-semibold text-ink-primary"
                    />
                  ) : (
                    <>
                      <span className="truncate text-[15px] font-semibold text-ink-primary">
                        {diner.name}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingDinerId(diner.id);
                          setDraftDinerName(diner.name);
                        }}
                        aria-label={`Rename ${diner.name}`}
                        title={`Rename ${diner.name}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-sage-subtle hover:text-ink-primary"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      {bill.diners.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveDiner(diner.id);
                          }}
                          aria-label={`Remove ${diner.name}`}
                          title={`Remove ${diner.name}`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-sage-subtle hover:text-amber-ink"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </>
                  )}
                  {sharePct > 0 && (
                    <span className="rounded-md bg-sage-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted tabular-nums">
                      {sharePct}%
                    </span>
                  )}
                </div>
                <span className="shrink-0 font-mono text-lg font-bold tracking-tight text-ink-primary tabular-nums">
                  {formatMinorUnits(settlement?.totalCents ?? 0, bill.currency)}
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {formatMinorUnits(settlement?.baseCents ?? 0, bill.currency)}
                    {(settlement?.discountCents ?? 0) > 0 &&
                      ` - ${formatMinorUnits(settlement?.discountCents ?? 0, bill.currency)} disc`}
                    {' + '}
                    {formatMinorUnits(settlement?.taxSvcCents ?? 0, bill.currency)}{' '}
                    tax/svc
                  </p>
                  {hostDiner &&
                    hostDiner.id !== diner.id &&
                    !diner.paid &&
                    (settlement?.totalCents ?? 0) > 0 && (
                      <p className="text-[11px] font-medium text-ink-secondary">
                        Owes {hostDiner.name}
                      </p>
                    )}
                </div>

                {hostDiner?.id === diner.id ? (
                  <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-emerald-soft px-3 py-1 text-xs font-semibold text-emerald-ink">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Host • Paid</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePaid(diner.id);
                    }}
                    aria-pressed={diner.paid}
                    className={`inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${
                      diner.paid
                        ? 'bg-emerald-soft text-emerald-ink shadow-2xs hover:bg-emerald-soft/80'
                        : 'border border-sage-border bg-porcelain text-ink-secondary shadow-2xs hover:border-sage-border-strong hover:bg-sage-subtle hover:text-ink-primary'
                    }`}
                  >
                    {diner.paid ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Paid</span>
                      </>
                    ) : (
                      <>
                        <Circle className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                        <span>Mark paid</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Primary Chat Copy CTA */}
      <button
        type="button"
        onClick={handleCopy}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-emerald-active/20 bg-emerald-primary px-5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-emerald-hover hover:shadow-md active:translate-y-0 active:scale-[0.99]"
      >
        {copied ? (
          <>
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Copied for Chat!</span>
          </>
        ) : (
          <>
            <Copy className="h-4 w-4" aria-hidden="true" />
            <span>Copy Summary for Chat</span>
          </>
        )}
      </button>

      {/* Collapsible Host DuitNow / Bank QR Drawer */}
      <div className="overflow-hidden rounded-2xl border border-sage-border bg-porcelain shadow-card">
        <button
          type="button"
          onClick={() => setQrOpen((v) => !v)}
          aria-expanded={qrOpen}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-sage-subtle/50"
        >
          <span className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
            <QrCode className="h-4 w-4 text-emerald-primary" aria-hidden="true" />
            <span>Host DuitNow / Bank QR</span>
          </span>
          <ChevronDown
            className={`h-4 w-4 text-ink-muted transition-transform duration-200 ${
              qrOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {qrOpen && (
          <div className="border-t border-sage-border px-4 pt-4 pb-4">
            <input
              ref={qrInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void onUploadQr(file);
                e.target.value = '';
              }}
            />

            {/* Optional Pay-To Bank / DuitNow Transfer Note */}
            <div className="mb-3.5">
              <label
                htmlFor="payment-note-input"
                className="block text-[11px] font-semibold text-ink-secondary"
              >
                Bank / DuitNow Account Note (optional)
              </label>
              <input
                id="payment-note-input"
                type="text"
                value={bill.paymentNote}
                maxLength={120}
                onChange={(e) => onSetPaymentNote(e.target.value)}
                placeholder="e.g. Maybank 1621-xxxx-xxxx • Nad"
                className="mt-1.5 h-9 w-full rounded-lg border border-sage-border bg-sage-subtle/40 px-3 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:border-emerald-primary/50 focus:bg-porcelain"
              />
              <p className="mt-1 text-[10px] text-ink-muted">
                Included automatically in Copy Summary for Chat &amp; shared links.
              </p>
            </div>

            {qrUrl ? (
              <div className="space-y-3">
                <div className="flex justify-center rounded-xl border border-sage-border bg-sage-subtle/40 p-4">
                  <img
                    src={qrUrl}
                    alt="Host payment QR code"
                    className="max-h-60 rounded-lg object-contain"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => qrInputRef.current?.click()}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-sage-border bg-porcelain px-3 text-xs font-semibold text-ink-primary hover:bg-sage-subtle"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Replace QR</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onRemoveQr()}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-sage-border bg-porcelain px-3 text-xs font-medium text-ink-secondary hover:bg-sage-subtle hover:text-amber-ink"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => qrInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingQr(true);
                }}
                onDragLeave={() => setIsDraggingQr(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingQr(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void onUploadQr(file);
                }}
                className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors ${
                  isDraggingQr
                    ? 'border-emerald-primary bg-emerald-soft/60'
                    : 'border-sage-border-strong bg-sage-subtle/40 hover:border-emerald-primary/50 hover:bg-sage-subtle'
                }`}
              >
                <Upload className="h-5 w-5 text-emerald-primary" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold text-ink-primary">
                  {isDraggingQr
                    ? 'Drop your QR image here'
                    : 'Drag & drop or upload your DuitNow / Bank QR'}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  PNG, JPEG, or WebP up to 2 MB
                </p>
              </button>
            )}

            {qrError && (
              <p
                role="alert"
                className="mt-2.5 rounded-lg bg-amber-soft px-3 py-2 text-[11px] font-medium text-amber-ink"
              >
                {qrError}
              </p>
            )}

            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-muted">
              <ShieldCheck
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-primary"
                aria-hidden="true"
              />
              <span>
                Saved locally in this browser for 24h so diners can scan your screen. Never embedded in shared URLs.
              </span>
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
