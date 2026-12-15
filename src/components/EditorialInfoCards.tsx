import { Calculator, Camera, Link2, ShieldCheck } from 'lucide-react';

export function EditorialInfoCards() {
  return (
    <section
      aria-label="About SplitFair"
      className="mx-auto mt-14 max-w-2xl space-y-5"
    >
      <div className="rounded-2xl border border-sage-border bg-porcelain p-6 shadow-card sm:p-7">
        <p className="text-[11px] font-bold tracking-[0.1em] text-ink-muted uppercase">
          How It Works
        </p>
        <h2 className="mt-2 text-lg font-bold tracking-tight text-ink-primary">
          Snap, tap, and settle in one link
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Scan a paper receipt in your browser or enter line items manually. Share the table link with your friends so everyone can review their own dishes, while shared plates split evenly between the people who claimed them.
        </p>
      </div>

      <div className="rounded-2xl border border-sage-border bg-porcelain p-6 shadow-card sm:p-7">
        <p className="text-[11px] font-bold tracking-[0.1em] text-ink-muted uppercase">
          Why Use SplitFair?
        </p>
        <h2 className="mt-2 text-lg font-bold tracking-tight text-ink-primary">
          Built for privacy, speed, and exact-cent fairness
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-ink-primary">
                Zero accounts, auto-clears in 24h
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                No sign-ups, no cloud storage, and no tracking. Local table data expires automatically after 24 hours.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
              <Camera className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-ink-primary">
                On-device receipt OCR
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                Receipt photos are read directly inside your browser via WebAssembly — images never touch a server.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
              <Calculator className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-ink-primary">
                Exact-cent reconciliation
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                Service charge, SST, and odd 3-way splits use largest-remainder integer math so totals match to the cent.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-emerald-ink">
              <Link2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-ink-primary">
                One-tap chat summary &amp; QR
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                Paste a clean breakdown into WhatsApp or Telegram, or show your local DuitNow / Bank QR right at the table.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
