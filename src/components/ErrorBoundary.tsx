import { Component, type ErrorInfo, type ReactNode } from 'react';
import { clearHostQr, clearStoredBill } from '../storage/indexedDb';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error is safely contained and surfaced via recovery UI
  }

  handleReset = async () => {
    await clearStoredBill();
    await clearHostQr();
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search,
    );
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="sage-studio-bg flex min-h-screen items-center justify-center p-6 text-ink-primary">
          <div className="w-full max-w-md rounded-2xl border border-sage-border bg-porcelain p-7 text-center shadow-receipt">
            <h1 className="font-display text-3xl text-ink-primary">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              SplitFair hit an unexpected snag while rendering this table. Your data stays strictly on your device — reset below to recover cleanly.
            </p>
            <button
              type="button"
              onClick={() => void this.handleReset()}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-emerald-primary px-5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-hover"
            >
              Reset Local Table &amp; Reload
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
