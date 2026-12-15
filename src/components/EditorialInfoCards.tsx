import { Calculator, Camera, Link2, ShieldCheck } from 'lucide-react';

export function EditorialInfoCards() {
  return (
    <section
      aria-label="About SplitFair"
      className="mt-12 grid gap-6 lg:grid-cols-12"
    >
      <div className="rounded-2xl border border-sage-border bg-porcelain p-6 shadow-card sm:p-7 lg:col-span-5">
        <p className="text-[11px] font-bold tracking-[0.1em] text-ink-muted uppercase">
          How It Works
        </p>
        <h2 className="mt-2 font-display text-2xl tracking-tight text-ink-primary sm:text-[28px]">
          Snap, tap, and settle in one link
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Scan a paper receipt in your browser or enter line items manually, then share the room link so everyone can verify their share.
        </p>

        <ol className="mt-5 space-y-3 border-t border-sage-border pt-4">
          <li className="flex items-start gap-3">
            <span className="mt-0.5 font-mono text-xs font-semibold text-emerald-ink tabular-nums">
              01
            </span>
            <p className="text-xs leading-relaxed text-ink-secondary">
              <strong className="font-semibold text-ink-primary">Scan or type</strong>{' '}
              your dishes, service charge, and SST.
            </p>
          </li>
          <li className="flex items-start gap-3">
            <span className="mt-0.5 font-mono text-xs font-semibold text-emerald-ink tabular-nums">
              02
            </span>
            <p className="text-xs leading-relaxed text-ink-secondary">
              <strong className="font-semibold text-ink-primary">Tap to claim</strong>{' '}
              individual dishes or split shared plates evenly.
            </p>
          </li>
          <li className="flex items-start gap-3">
            <span className="mt-0.5 font-mono text-xs font-semibold text-emerald-ink tabular-nums">
              03
            </span>
            <p className="text-xs leading-relaxed text-ink-secondary">
              <strong className="font-semibold text-ink-primary">Copy or scan QR</strong>{' '}
              to settle instantly in WhatsApp or Telegram.
            </p>
          </li>
        </ol>
      </div>

      <div className="rounded-2xl border border-sage-border bg-porcelain p-6 shadow-card sm:p-7 lg:col-span-7">
        <p className="text-[11px] font-bold tracking-[0.1em] text-ink-muted uppercase">
          Why Use SplitFair?
        </p>
        <h2 className="mt-2 font-display text-2xl tracking-tight text-ink-primary sm:text-[28px]">
          Built for privacy, speed, and exact-cent fairness
        </h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-xl border border-sage-border/80 bg-sage-subtle/35 p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-ink-primary">
                Zero accounts, auto-clears in 24h
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                No sign-ups, no cloud storage, and no tracking. Local table data expires automatically after 24 hours.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-sage-border/80 bg-sage-subtle/35 p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
              <Camera className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-ink-primary">
                On-device receipt OCR
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Receipt photos are read directly inside your browser via WebAssembly — images never touch a server.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-sage-border/80 bg-sage-subtle/35 p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
              <Calculator className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-ink-primary">
                Exact-cent reconciliation
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Service charge, SST, and odd 3-way splits use largest-remainder integer math so totals match to the cent.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-sage-border/80 bg-sage-subtle/35 p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
              <Link2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-ink-primary">
                One-tap chat summary &amp; QR
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Paste a clean breakdown into WhatsApp or Telegram, or show your local DuitNow / Bank QR right at the table.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
