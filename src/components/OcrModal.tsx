import { Camera, Check, Loader2, ShieldCheck, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { parsePriceToMinorUnits } from '../domain/calculator';
import type { ParsedReceiptItem } from '../domain/ocrParser';
import { CURRENCIES, type CurrencyCode } from '../domain/types';
import { runReceiptOcr } from '../services/ocrWorker';

interface OcrModalProps {
  isOpen: boolean;
  currency: CurrencyCode;
  onClose: () => void;
  onImportItems: (items: ParsedReceiptItem[], mode: 'append' | 'replace') => void;
}

interface EditableOcrRow {
  id: string;
  selected: boolean;
  name: string;
  priceText: string;
}

export function OcrModal({
  isOpen,
  currency,
  onClose,
  onImportItems,
}: OcrModalProps) {
  const [status, setStatus] = useState<'idle' | 'scanning' | 'review' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [rows, setRows] = useState<EditableOcrRow[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanSessionRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const decimals = Object.hasOwn(CURRENCIES, currency)
    ? CURRENCIES[currency].decimals
    : 2;

  const resetAndClose = () => {
    scanSessionRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStatus('idle');
    setRows([]);
    setErrorMsg('');
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        scanSessionRef.current += 1;
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        setStatus('idle');
        setRows([]);
        setErrorMsg('');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const sessionId = ++scanSessionRef.current;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setStatus('scanning');
    setProgress(5);
    setStatusText('Initializing local OCR...');
    setErrorMsg('');

    try {
      const parsed = await runReceiptOcr(
        file,
        currency,
        (pct, msg) => {
          if (scanSessionRef.current !== sessionId) return;
          setProgress(pct);
          setStatusText(msg);
        },
        controller.signal,
      );
      if (scanSessionRef.current !== sessionId) return;

      if (parsed.length === 0) {
        setStatus('error');
        setErrorMsg(
          'No priced line items were detected. Try a brighter, flat photo of the receipt or enter items manually.',
        );
        return;
      }

      setRows(
        parsed.map((item, idx) => ({
          id: `ocr-${idx}`,
          selected: true,
          name: item.name,
          priceText:
            decimals === 0
              ? String(item.amountCents)
              : (item.amountCents / 100).toFixed(2),
        })),
      );
      setStatus('review');
    } catch (err) {
      if (scanSessionRef.current !== sessionId) return;
      setStatus('error');
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to scan this receipt image.',
      );
    }
  };

  const handleConfirm = (mode: 'append' | 'replace') => {
    const validItems: ParsedReceiptItem[] = [];
    for (const row of rows) {
      if (!row.selected) continue;
      const minor = parsePriceToMinorUnits(row.priceText, currency);
      if (row.name.trim() && minor !== null && minor > 0) {
        validItems.push({
          name: row.name.trim().slice(0, 80),
          amountCents: minor,
          confidence: 'high',
        });
      }
    }
    if (validItems.length === 0) return;
    onImportItems(validItems, mode);
    resetAndClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ocr-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-sage-border bg-porcelain p-6 shadow-receipt">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="ocr-modal-title"
              className="text-base font-bold text-ink-primary"
            >
              Scan Receipt (Local OCR)
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-primary" aria-hidden="true" />
              Processed 100% in your browser — your photo never leaves this device.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close scanner"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-sage-subtle hover:text-ink-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {(status === 'idle' || status === 'error') && (
          <div className="mt-5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleFile(e.dataTransfer.files?.[0]);
              }}
              className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                isDragging
                  ? 'border-emerald-primary bg-emerald-soft/60'
                  : 'border-sage-border-strong bg-sage-subtle/50 hover:border-emerald-primary/50 hover:bg-sage-subtle'
              }`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-porcelain text-emerald-primary shadow-xs">
                <Camera className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-semibold text-ink-primary">
                {isDragging
                  ? 'Drop receipt photo to scan'
                  : 'Drag & drop, upload, or capture a receipt photo'}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                PNG, JPEG, or WebP up to 10 MB
              </p>
            </button>

            {status === 'error' && (
              <p
                role="alert"
                className="mt-3 rounded-lg bg-amber-soft px-3 py-2 text-xs font-medium text-amber-ink"
              >
                {errorMsg}
              </p>
            )}
          </div>
        )}

        {status === 'scanning' && (
          <div className="mt-6 rounded-xl border border-sage-border bg-sage-subtle/40 p-6 text-center">
            <Loader2
              className="mx-auto h-7 w-7 animate-spin text-emerald-primary"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-semibold text-ink-primary">
              {statusText}
            </p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-sage-border">
              <div
                className="h-full rounded-full bg-emerald-primary transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-2 font-mono text-xs text-ink-muted tabular-nums">
              {progress}%
            </p>
          </div>
        )}

        {status === 'review' && (
          <div className="mt-5">
            <p className="text-xs font-medium text-ink-secondary">
              Review extracted dishes before adding them to your receipt:
            </p>
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
              {rows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center gap-2 rounded-lg border border-sage-border bg-sage-subtle/40 p-2"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={row.selected}
                    aria-label={`Include ${row.name}`}
                    onClick={() =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, selected: !r.selected } : r,
                        ),
                      )
                    }
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      row.selected
                        ? 'border-emerald-primary bg-emerald-primary text-white'
                        : 'border-sage-border-strong bg-porcelain'
                    }`}
                  >
                    {row.selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </button>
                  <input
                    type="text"
                    value={row.name}
                    maxLength={80}
                    aria-label={`Scanned item name ${row.name}`}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, name: e.target.value } : r,
                        ),
                      )
                    }
                    className="h-8 min-w-0 flex-1 rounded-md border border-sage-border bg-porcelain px-2 text-xs font-medium text-ink-primary"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={row.priceText}
                    aria-label={`Scanned item price for ${row.name}`}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id
                            ? { ...r, priceText: e.target.value }
                            : r,
                        ),
                      )
                    }
                    className="h-8 w-20 rounded-md border border-sage-border bg-porcelain px-2 text-right font-mono text-xs font-medium text-ink-primary tabular-nums"
                  />
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-sage-border px-3 text-xs font-medium text-ink-secondary hover:bg-sage-subtle"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Rescan</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleConfirm('replace')}
                  className="h-9 rounded-lg border border-sage-border-strong bg-porcelain px-3 text-xs font-semibold text-ink-primary hover:bg-sage-subtle"
                >
                  Replace Items
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirm('append')}
                  className="h-9 rounded-lg bg-emerald-primary px-3.5 text-xs font-semibold text-white hover:bg-emerald-hover"
                >
                  Append to Receipt
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
