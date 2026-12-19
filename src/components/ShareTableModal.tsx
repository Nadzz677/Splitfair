import { Check, Copy, QrCode, Share2, ShieldCheck, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import type { BillState } from '../domain/types';

interface ShareTableModalProps {
  isOpen: boolean;
  bill: BillState;
  shareUrl: string;
  onClose: () => void;
  onCopyLink: () => Promise<boolean>;
}

const MAX_QR_BYTES_M = 2200;

export function ShareTableModal({
  isOpen,
  bill,
  shareUrl,
  onClose,
  onCopyLink,
}: ShareTableModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrTooLarge, setQrTooLarge] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!isOpen || !shareUrl) return;
    let cancelled = false;
    setQrDataUrl(null);
    setQrTooLarge(false);

    const byteLen = new TextEncoder().encode(shareUrl).length;
    if (byteLen > MAX_QR_BYTES_M) {
      setQrTooLarge(true);
    } else {
      QRCode.toDataURL(shareUrl, {
        width: 280,
        margin: 2,
        color: {
          dark: '#141C17',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'M',
      })
        .then((url) => {
          if (!cancelled) setQrDataUrl(url);
        })
        .catch(() => {
          if (!cancelled) setQrTooLarge(true);
        });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, [isOpen, shareUrl, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    const ok = await onCopyLink();
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: `SplitFair — ${bill.venueName}`,
        text: `Check your share for ${bill.venueName} (Table #${bill.roomCode})`,
        url: shareUrl,
      });
    } catch {
      // User dismissed native share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/45 p-4 backdrop-blur-xs print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-table-modal-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-sage-border bg-porcelain shadow-receipt">
        <div className="flex items-start justify-between gap-3 border-b border-sage-border px-5 py-4">
          <div>
            <h2
              id="share-table-modal-title"
              className="flex items-center gap-2 text-base font-bold text-ink-primary"
            >
              <QrCode className="h-4 w-4 text-emerald-primary" aria-hidden="true" />
              <span>Share Table #{bill.roomCode}</span>
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Friends can scan this QR from across the table or open your link.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-sage-subtle hover:text-ink-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 text-center">
          <div className="mx-auto inline-flex rounded-2xl border border-sage-border bg-white p-3.5 shadow-card">
            {qrTooLarge ? (
              <div className="flex h-52 w-52 flex-col items-center justify-center rounded-lg bg-sage-subtle/70 p-4 text-center">
                <QrCode className="h-7 w-7 text-ink-muted" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold text-ink-primary">
                  Bill is too large for a QR code
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                  Use <strong>Copy Table Link</strong> below to share in WhatsApp or Telegram.
                </p>
              </div>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for ${bill.venueName} Table #${bill.roomCode}`}
                className="h-52 w-52 rounded-lg"
              />
            ) : (
              <div className="flex h-52 w-52 items-center justify-center rounded-lg bg-sage-subtle text-xs text-ink-muted">
                Generating QR...
              </div>
            )}
          </div>

          <p className="mt-3 font-display text-xl text-ink-primary">
            {bill.venueName}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
            {bill.items.length} {bill.items.length === 1 ? 'item' : 'items'} •{' '}
            {bill.diners.length}{' '}
            {bill.diners.length === 1 ? 'person' : 'people'} • {bill.currency}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full border border-emerald-active/20 bg-emerald-primary px-5 text-xs font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-emerald-hover hover:shadow-md active:translate-y-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Link Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Table Link</span>
                </>
              )}
            </button>

            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-sage-border bg-porcelain px-4 text-xs font-semibold text-ink-primary shadow-2xs transition-all hover:-translate-y-0.5 hover:border-sage-border-strong hover:bg-sage-subtle hover:shadow-xs"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Share</span>
              </button>
            )}
          </div>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-ink-muted">
            <ShieldCheck
              className="h-3.5 w-3.5 shrink-0 text-emerald-primary"
              aria-hidden="true"
            />
            <span>
              Snapshot is compressed inside the URL — zero servers, zero tracking.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
