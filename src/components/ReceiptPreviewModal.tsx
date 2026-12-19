import { Download, Loader2, Printer, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BillState, BillSummary } from '../domain/types';
import { renderReceiptToPngDataUrl } from '../services/receiptExporter';

interface ReceiptPreviewModalProps {
  isOpen: boolean;
  bill: BillState;
  summary: BillSummary;
  onClose: () => void;
}

export function ReceiptPreviewModal({
  isOpen,
  bill,
  summary,
  onClose,
}: ReceiptPreviewModalProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setDataUrl(null);
    setError(null);

    renderReceiptToPngDataUrl(bill, summary)
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to render receipt image.',
          );
        }
      });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, bill, summary, onClose]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const safeCode =
      bill.roomCode.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'table';
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `SplitFair-Table-${safeCode}.png`;
    link.click();
  };

  const handlePrint = () => {
    onClose();
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/45 p-4 backdrop-blur-xs print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-preview-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-sage-border bg-porcelain shadow-receipt">
        <div className="flex items-center justify-between border-b border-sage-border px-5 py-4">
          <div>
            <h2
              id="receipt-preview-title"
              className="text-base font-bold text-ink-primary"
            >
              Receipt Preview &amp; Export
            </h2>
            <p className="text-xs text-ink-muted">
              3x Retina PNG with full breakdown &amp; settlement summary
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt preview"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-sage-subtle hover:text-ink-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-sage-canvas p-5">
          {error ? (
            <p
              role="alert"
              className="rounded-xl bg-amber-soft px-4 py-3 text-xs font-medium text-amber-ink"
            >
              {error}
            </p>
          ) : !dataUrl ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Loader2
                className="h-7 w-7 animate-spin text-emerald-primary"
                aria-hidden="true"
              />
              <p className="mt-3 text-xs font-medium text-ink-secondary">
                Rendering high-resolution receipt...
              </p>
            </div>
          ) : (
            <img
              src={dataUrl}
              alt={`Rendered receipt for ${bill.venueName}`}
              className="mx-auto w-full max-w-md rounded-xl"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-sage-border bg-porcelain px-5 py-3.5">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-sage-border bg-porcelain px-4 text-xs font-semibold text-ink-primary shadow-2xs transition-all hover:-translate-y-0.5 hover:border-sage-border-strong hover:bg-sage-subtle hover:shadow-xs"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print Receipt</span>
          </button>

          <button
            type="button"
            disabled={!dataUrl}
            onClick={handleDownload}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-emerald-active/20 bg-emerald-primary px-5 text-xs font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-emerald-hover hover:shadow-md disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
