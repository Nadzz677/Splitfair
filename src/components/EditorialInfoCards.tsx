import {
  Calculator,
  Camera,
  Download,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface EditorialInfoCardsProps {
  onLoadSampleBill: () => void;
}

export function EditorialInfoCards({
  onLoadSampleBill,
}: EditorialInfoCardsProps) {
  return (
    <section aria-label="About SplitFair" className="mt-12 space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-sage-border bg-porcelain p-6 shadow-card sm:p-7 lg:col-span-5">
          <p className="text-[11px] font-bold tracking-[0.1em] text-ink-muted uppercase">
            How It Works
          </p>
          <h2 className="mt-2 font-display text-2xl tracking-tight text-ink-primary sm:text-[28px]">
            Snap, tap, and settle in one link
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            Scan a paper receipt locally or enter dishes in seconds, apply discounts or taxes, and share the exact table breakdown with zero sign-ups.
          </p>

          <ol className="mt-5 space-y-3 border-t border-sage-border pt-4">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 font-mono text-xs font-semibold text-emerald-ink tabular-nums">
                01
              </span>
              <p className="text-xs leading-relaxed text-ink-secondary">
                <strong className="font-semibold text-ink-primary">Scan or enter</strong>{' '}
                dishes, then toggle Discount, Service Charge, and SST on or off as needed.
              </p>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 font-mono text-xs font-semibold text-emerald-ink tabular-nums">
                02
              </span>
              <p className="text-xs leading-relaxed text-ink-secondary">
                <strong className="font-semibold text-ink-primary">Claim or split</strong>{' '}
                dishes per person, tap <em>Split All</em> for sharing feasts, and pick who paid the bill.
              </p>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 font-mono text-xs font-semibold text-emerald-ink tabular-nums">
                03
              </span>
              <p className="text-xs leading-relaxed text-ink-secondary">
                <strong className="font-semibold text-ink-primary">Export &amp; settle</strong>{' '}
                via WhatsApp summary, 3x Retina PNG receipt, compressed room link, or Host DuitNow QR.
              </p>
            </li>
          </ol>
        </div>

        <div className="rounded-2xl border border-sage-border bg-porcelain p-6 shadow-card sm:p-7 lg:col-span-7">
          <p className="text-[11px] font-bold tracking-[0.1em] text-ink-muted uppercase">
            Built For Real Tables
          </p>
          <h2 className="mt-2 font-display text-2xl tracking-tight text-ink-primary sm:text-[28px]">
            Privacy-first craft with exact-cent fairness
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-xl border border-sage-border/80 bg-sage-subtle/35 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
                <Camera className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-ink-primary">
                  On-device OCR &amp; 24h auto-clear
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  Receipt photos run locally via WebAssembly and never touch a server. Local tables expire automatically after 24h.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-sage-border/80 bg-sage-subtle/35 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
                <Calculator className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-ink-primary">
                  Exact-cent math, discounts &amp; taxes
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  Proportional vouchers, toggleable Service Charge &amp; SST, and largest-remainder rounding keep totals exact to the cent.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-sage-border/80 bg-sage-subtle/35 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
                <Download className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-ink-primary">
                  4 shareable styles &amp; 3x PNG export
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  Switch between Porcelain, Thermal, Bistro, and Midnight receipt themes — shared in links and downloadable at 3x Retina quality.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-sage-border/80 bg-sage-subtle/35 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-ink-primary">
                  Host settlement, Pay-To &amp; DuitNow QR
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  Pick who fronted the bill, attach your bank/DuitNow note or local QR, and paste a clean breakdown straight into chat.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Privacy & Colophon Footer Strip */}
      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sage-border bg-porcelain/85 px-5 py-3.5 text-xs text-ink-muted shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-primary" aria-hidden="true" />
          <span className="font-medium text-ink-secondary">
            100% Client-Side
          </span>
          <span aria-hidden="true">•</span>
          <span>Zero Servers</span>
          <span aria-hidden="true">•</span>
          <span>Zero Tracking</span>
          <span aria-hidden="true">•</span>
          <span>Auto-Clears in 24h</span>
        </div>

        <button
          type="button"
          onClick={onLoadSampleBill}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-sage-border bg-porcelain px-3.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-sage-border-strong hover:bg-sage-subtle hover:text-ink-primary"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span>Load Sample Bill</span>
        </button>
      </footer>
    </section>
  );
}
