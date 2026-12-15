import { RotateCcw, X } from 'lucide-react';
import type { ToastMessage } from '../hooks/useBillState';

interface ToastBarProps {
  toast: ToastMessage | null;
  onUndo: () => void;
  onDismiss: () => void;
}

export function ToastBar({ toast, onUndo, onDismiss }: ToastBarProps) {
  if (!toast) return null;

  const toneClass =
    toast.tone === 'error'
      ? 'border-amber-ink/30 bg-amber-soft text-amber-ink'
      : toast.tone === 'success'
        ? 'border-emerald-primary/25 bg-ink-primary text-white'
        : 'border-sage-border-strong bg-ink-primary text-white';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-18 z-40 flex justify-center px-4 lg:bottom-6"
    >
      <div
        className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-receipt ${toneClass}`}
      >
        <span>{toast.text}</span>
        {toast.canUndo && (
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/25"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Undo</span>
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="inline-flex h-6 w-6 items-center justify-center rounded-md opacity-75 hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
