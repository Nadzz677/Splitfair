# SplitFair — Design Specification

**Date:** 2026-12-15  
**Status:** Draft (pending user approval)  
**Target Stack:** React 19 + Vite + TypeScript + Tailwind CSS v4 + Vitest + IndexedDB + Tesseract.js

---

## 1. Intent & Why

Dining out in groups creates a predictable friction point at the end of the meal: someone photographs a paper receipt, types numbers into a calculator, argues over shared starters and service/SST taxes, and pastes a messy breakdown into WhatsApp.

**SplitFair** is a privacy-first, zero-friction bill-splitting web app built around the **Sage Mist & Porcelain** editorial fintech aesthetic. There are no accounts, no servers, and no tracking. A host scans a receipt locally in the browser (or enters items manually), selects diners, taps dishes to claim or split them, and either copies a clean chat-ready summary or shares a compressed snapshot URL with the table. All local data auto-clears after 24 hours.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Zero-friction bill entry:** Pre-loaded with the *Kopi & Co. Bangsar • Table 04* sample bill on first load so visitors can explore immediately; one-click **Blank Bill** resets to an empty receipt.
- **Exact-cent financial accuracy:** Deterministic integer-cent math with largest-remainder rounding so the sum of individual diner totals always equals `GRAND TOTAL` to the exact cent when all items are assigned.
- **Tactile Sage Mist & Porcelain UI:** High-craft porcelain receipt card (`#FFFFFF`) on a sage-mist canvas (`#F3F5F2`), subtle paper grain, serrated/perforated bottom receipt edge, tabular monospace figures, color-coded left claim bars, and smooth micro-interactions.
- **Local-only OCR:** Lazy-loaded `tesseract.js` Web Worker extracts line items and prices from uploaded/captured receipt photos entirely on-device, with a review/edit step before adding to the receipt.
- **Stateless sharing & local persistence:** URL-hash snapshot compression (`#s=...`) for instant cross-device sharing without any backend, plus IndexedDB persistence with automatic 24-hour TTL expiration.
- **Mobile-first ergonomics:** Sticky diner selector bar + sticky mobile bottom summary drawer so claiming dishes on a 375px phone screen is effortless.
- **Strict accessibility & security:** WCAG AA (≥ 4.5:1) contrast on all text and colored diner pills, keyboard navigation, `prefers-reduced-motion` support, strict image validation for QR/OCR uploads, and zero XSS vectors.

### Non-Goals
- Real-time multi-device live sync (WebSockets / WebRTC rooms).
- User accounts, login, cloud history, or server-side database storage.
- Direct payment gateway integration (DuitNow/Bank QR is image upload & display only).

### Anti-Goals
- Bloating shared URLs with base64 QR images (QR stays strictly in local IndexedDB).
- Generic SaaS dark-mode / neon-purple gradients or emoji-as-icons.
- Floating-point rounding drift where diner shares sum to 1 cent more or less than the receipt total.

---

## 3. Approaches Considered

### Approach A — React 19 + Vite + TypeScript + Tailwind CSS v4 *(Selected)*
- **Summary:** Pure client-side SPA with Vite, React 19, TypeScript, and Tailwind CSS v4 (`@tailwindcss/vite`). Pure TypeScript domain modules (split math, URL-state codec, receipt OCR parser, chat formatter) built test-first with Vitest. IndexedDB wrapper with 24h TTL for local state and Host QR image. Lazy-loaded `tesseract.js` Web Worker for on-device OCR.
- **Trade-offs:** Slightly larger base JS bundle than Svelte 5, but zero SSR/hydration friction for a client-only IndexedDB + URL-hash app, and seamless ecosystem integration with Tailwind CSS v4 and Vitest.

### Approach B — SvelteKit (Static Adapter) + Svelte 5 + TypeScript + Tailwind CSS v4
- **Summary:** Svelte 5 runes compiled to static assets via `@sveltejs/adapter-static`, using the same pure TypeScript domain engine and Vitest suite.
- **Trade-offs:** Smaller runtime bundle, but adds SvelteKit static-adapter/routing boilerplate for a single-screen client-only utility.

**Decision:** User approved **Approach A** and all proposed edge-case defaults.

---

## 4. Domain Rules & Math Specification

All monetary calculations operate in **integer minor units (cents)** to eliminate IEEE-754 floating-point drift.

### 4.1 Currency Support & Minor-Unit Semantics
- Supported currencies: `MYR` (`RM`, 2 decimals — default), `SGD` (`S$`, 2 decimals), `USD` (`$`, 2 decimals), `GBP` (`£`, 2 decimals), `EUR` (`€`, 2 decimals), `IDR` (`Rp`, 0 decimals), `JPY` (`¥`, 0 decimals), `THB` (`฿`, 2 decimals).
- All amounts are stored as integer minor units of the active currency (`amountCents`: `1` = `RM 0.01` in 2-decimal currencies; `1` = `¥1` / `Rp 1` in 0-decimal currencies).
- *(Builder call)* Switching currency mid-bill between a 2-decimal and 0-decimal currency preserves the major-unit numeric value (`Math.round(amount / 100)` for 2→0, `amount * 100` for 0→2) so `RM 32.00` converts to `¥32` rather than `¥3,200`.
- All amounts formatted with `tabular-nums` and currency symbol prefix (e.g., `RM 32.00`, `¥1,200`).

### 4.2 Item Claims & Shared Splits
- Each receipt line item has `id`, `name`, `amountCents` (non-negative integer), and `claimedBy: string[]` (ordered diner IDs).
- Clicking a dish row toggles the currently selected diner's claim on that dish.
- When `k` diners claim an item of `amountCents`:
  - Base share = `Math.floor(amountCents / k)`
  - Remainder `r = amountCents % k` (between `0` and `k - 1` cents)
  - The extra `1` cent each is distributed deterministically using the **largest-remainder / stable diner order** rule (first `r` diners in canonical diner-list order receive `+1` cent) so item shares always sum to `amountCents`.
  - Receipt UI displays `Split k ways • RM X.XX each` (with `~` or exact note if 1¢ remainder applies).
- Unassigned items (`claimedBy.length === 0`) are excluded from diner totals until claimed and clearly indicated in the Settlement header (`X of Y items assigned` vs `All Y items assigned`).

### 4.3 Service Charge & SST (Tax) Calculation
Matching the reference screenshot (`Subtotal 111.00`, `10% Service Charge = 11.10`, `6% SST = 6.66`, `Grand Total = 128.76`):
- `subtotalCents = sum(item.amountCents)`
- `serviceChargeCents = Math.round(subtotalCents * serviceChargeRate / 100)` (non-compounded on subtotal)
- `sstCents = Math.round(subtotalCents * sstRate / 100)` (non-compounded on subtotal)
- `totalTaxSvcCents = serviceChargeCents + sstCents`
- `grandTotalCents = subtotalCents + totalTaxSvcCents`
- Rates are editable numeric inputs bounded to `0`–`50%` (supporting 1 decimal place, e.g., `6`, `8`, `10`).

### 4.4 Tax & Service Distribution (`Split tax proportionally` toggle)
Let `activeDiners` be diners who have claimed at least one item (`baseCents > 0`).
- **Proportional mode (default ON):** Each active diner's exact tax/service weight is `dinerBaseCents / assignedSubtotalCents`. We allocate `assignedTaxSvcCents` (when all items are assigned, `totalTaxSvcCents`; when partially assigned, `Math.round(totalTaxSvcCents * (assignedSubtotalCents / subtotalCents))` so unassigned items' tax isn't prematurely dumped onto one diner) using the **Hamilton / largest-remainder method** across active diners. When all items are assigned, `sum(diner.totalCents) === grandTotalCents` is guaranteed.
- **Even mode (toggle OFF):** *(Builder call)* `assignedTaxSvcCents` (or `totalTaxSvcCents` when all items are assigned) is split equally across **active diners (`baseCents > 0`) only** using the largest-remainder method, so a diner who hasn't claimed any dish yet isn't charged tax on `0.00` of food. If no items are assigned yet, every diner's tax is `0`.

---

## 5. Architecture & Data Flow

### 5.1 State Model (`BillState`)
```ts
interface Diner {
  id: string;
  name: string;
  colorIndex: number; // maps to WCAG AA accessible diner palette token
  paid: boolean;
}

interface LineItem {
  id: string;
  name: string;
  amountCents: number;
  claimedBy: string[]; // diner IDs
}

interface BillState {
  version: 1;
  roomCode: string;       // e.g. "842"
  venueName: string;      // e.g. "Kopi & Co. Bangsar • Table 04"
  createdAt: number;      // Unix ms timestamp (used for 24h auto-clear)
  currency: CurrencyCode; // default "MYR"
  serviceChargeRate: number; // default 10
  sstRate: number;        // default 6
  splitTaxProportionally: boolean; // default true
  diners: Diner[];
  items: LineItem[];
}
```

### 5.2 Persistence & URL-State Sharing
- **IndexedDB (`splitfair_db`):**
  - Store `bills`: persists current `BillState` keyed by `"current"` with `expiresAt = createdAt + 24 * 60 * 60 * 1000`. On app boot, if `Date.now() > expiresAt`, the record (and any associated QR blob) is automatically purged and a fresh table is initialized.
  - Store `assets`: persists optional `hostQr` blob (`image/png`, `image/jpeg`, `image/webp` only, max 2 MB) locally on the host's device. Never serialized into the URL hash.
- **URL Snapshot (`#s=<compressed>`):**
  - *(Builder call)* Clicking **Share Table** serializes a compact schema of `BillState` (excluding `hostQr`), compresses it with `lz-string` (`compressToEncodedURIComponent`), copies `window.location.origin + window.location.pathname + "#s=" + encoded` to the clipboard without mutating the host's address bar (preventing stale-hash re-imports on reload), and displays a tactile toast (`Table link copied`).
  - *(Builder call)* Opening a URL with `#s=...` validates & sanitizes the decoded payload (strict runtime schema checks, length caps, numeric bounds, safe plain-text strings), loads it into state and local IndexedDB, and immediately strips `#s=...` via `history.replaceState` so subsequent edits and refreshes persist cleanly. If the user already had a different local bill in IndexedDB, a toast offers a one-click **Restore previous bill** undo action. Malformed or oversized hashes safely fall back to the local/default bill with a non-blocking notice.

### 5.3 Client-Side OCR (`tesseract.js`)
- Dynamically imported (`import('tesseract.js')`) only when the user clicks **Scan Receipt (Local OCR)** so initial bundle stays small.
- Accepts image file (`image/jpeg`, `image/png`, `image/webp`, max 10 MB; supports mobile camera capture via `accept="image/*"`).
- Runs in a Web Worker with live progress indicator (status + percentage) and terminates the worker immediately after recognition (`worker.terminate()`).
- Pure TypeScript `parseReceiptText(rawText: string)` extracts candidate `(name, amountCents)` line items, filters out noise lines (`SUBTOTAL`, `TOTAL`, `SST`, `SERVICE`, `CASH`, `CHANGE`, `VISA`, `THANK YOU`, dates), and opens a clean **OCR Review Modal** where the user can check/uncheck, edit names/prices, or append/replace receipt items.

---

## 6. UI/UX & Design System ("Sage Mist & Porcelain")

### 6.1 Color Tokens (`@theme` in Tailwind CSS v4)
- **Canvas:** `--color-sage-canvas: #F3F5F2`
- **Porcelain Surface:** `--color-porcelain: #FFFFFF`
- **Subtle Surface / Muted:** `--color-sage-subtle: #EDF1EC`, `--color-sage-border: #E2E7E1`
- **Ink Hierarchy:** `--color-ink-primary: #141C17`, `--color-ink-secondary: #4B5850`, `--color-ink-muted: #65736A` (all ≥ 4.5:1 on white/sage)
- **Primary Brand CTA (Forest Emerald):** `--color-emerald-primary: #166C46`, hover `#115738`, active `#0D462C`, text `#FFFFFF` (contrast ~6.5:1)
- **Paid Badge:** Soft emerald tint `#E6F4EC` with `#145A3A` text (≥ 7:1)
- **Diner Accessible Palette (8 distinct tokens, each with pill background, WCAG AA ≥ 4.5:1 pill text, and vivid dot/bar accent):**
  1. Cobalt (`#2563EB` bar / `#EFF6FF` pill bg / `#1D4ED8` text) — e.g. Nad
  2. Rose (`#DB2777` bar / `#FDF2F8` pill bg / `#BE185D` text) — e.g. Daniel
  3. Amber-Ochre (`#D97706` bar / `#FFFBEB` pill bg / `#92400E` text) — e.g. Syahmi
  4. Teal (`#0D9488` bar / `#F0FDFA` pill bg / `#0F766E` text)
  5. Indigo (`#4F46E5` bar / `#EEF2FF` pill bg / `#3730A3` text)
  6. Terracotta (`#EA580C` bar / `#FFF7ED` pill bg / `#9A3412` text)
  7. Plum (`#9333EA` bar / `#FAF5FF` pill bg / `#6B21A8` text)
  8. Slate-Forest (`#475569` bar / `#F1F5F9` pill bg / `#334155` text)

### 6.2 Typography
- **UI Sans:** `Plus Jakarta Sans` (weights 400, 500, 600, 700)
- **Receipt / Figures Mono:** `JetBrains Mono` (weights 400, 500, 600) with `font-variant-numeric: tabular-nums` on all prices, item indices (`01`, `02`), timestamps, and tax breakdowns.

### 6.3 Layout & Interactive Components
1. **Top Utility Bar:** Brand mark (`SplitFair`), live room pill (`Table #842 • Auto-clears in 24h` with dynamic remaining hours), Currency selector (`MYR` dropdown), `Blank Bill` button (with undo toast so accidental resets are reversible), and forest-emerald `Share Table` CTA.
2. **Sticky Diner Selector Bar:** Instruction prompt (`Select a person, then tap dishes to claim or split`), interactive diner pills (active ring + tactile press transition + remove option in edit mode), `+ Add Person` inline input popover, and a live segmented proportional progress bar underneath showing real-time share distribution with smooth width transitions.
3. **Left Column — Tactile Digital Receipt Card:**
   - Porcelain paper surface with ultra-subtle paper grain overlay, soft realistic elevation, and a crisp CSS serrated/perforated bottom edge.
   - Header actions: `Scan Receipt (Local OCR)` and `Edit Items` toggle (switches item rows to inline edit/delete + editable venue name).
   - Venue header (`Kopi & Co. Bangsar • Table 04`) + monospace timestamp/currency (`15 Dec 2026 • 09:15 • MYR`).
   - Line item rows: `01` monospace index, left vertical color-coded bar(s) representing claimants (stacked gradient/segments when shared), dish name, tabular price, split subtitle (`Split 2 ways • RM 9.00 each`), and claimant pills.
   - Inline `+ Add new line item...` input + price input + `Add` button.
   - Totals footer: `Subtotal`, editable `Service Charge %`, editable `SST %`, accessible `Split tax proportionally` switch, and bold `GRAND TOTAL`.
4. **Right Column — Settlement & Payout Panel:**
   - Header: `SETTLEMENT` + live status (`All 5 items assigned` in emerald or `X of Y items assigned` in amber-ink).
   - Diner settlement cards: colored dot, diner name, bold total (`RM 55.68`), monospace breakdown (`RM 48.00 + RM 7.68 tax/svc`), and interactive `Paid` / `Mark paid` toggle button.
   - Full-width forest-emerald `Copy Summary for Chat` CTA (copies clean WhatsApp/Telegram-formatted plain text breakdown with paid checkmarks and shows `Copied for Chat!` confirmation).
   - Collapsible `Host DuitNow / Bank QR` drawer: drag-and-drop / click to upload QR image (stored locally in IndexedDB), preview with clear/replace controls, and a friendly privacy note explaining that QR images stay on the host's device and aren't embedded in shared links.
5. **Below-Fold Editorial Cards:** Compact `HOW IT WORKS` (`Snap, tap, and settle in one link`) and `WHY USE SPLITFAIR?` (privacy-first, zero sign-up, local OCR, exact-cent math) cards with generous editorial spacing.
6. **Mobile Bottom Sticky Summary Drawer (`< lg`):** Compact fixed bar showing active diner's current total, unassigned item count, and quick expand/copy actions so mobile users never have to scroll up and down between receipt and settlement.

---

## 7. Security, Privacy & Quality Requirements

- **Zero XSS:** All user-provided strings (venue name, item names, diner names) rendered strictly via React JSX text nodes; never `dangerouslySetInnerHTML`. URL-hash payloads validated with strict runtime type guards, field length limits (e.g., max 80 chars for names, max 100 items, max 20 diners), and finite numeric bounds.
- **Safe Image Handling:** QR and OCR uploads restricted to `image/png`, `image/jpeg`, `image/webp` (validated by MIME type + file signature magic bytes where applicable, max 2 MB for QR / 10 MB for OCR). Object URLs properly revoked on unmount/replace to prevent memory leaks.
- **Privacy:** Zero external analytics, zero network calls for bill data (only Google Fonts stylesheet + Tesseract.js worker/traineddata on demand when OCR is triggered).
- **Testing & Verification:** Vitest unit tests written test-first for calculation engine, largest-remainder rounding, URL codec/validator, OCR receipt parser, and chat summary formatter; production `npm run build` + `tsc --noEmit` + security/quality audit + responsive browser verification at desktop and mobile viewports.

---

## 8. Left to the Builder

- Exact Lucide icon selections for each button/badge.
- Internal folder layout under `src/` (`src/domain/`, `src/storage/`, `src/components/`, `src/hooks/`).
- Specific CSS keyframes and transition curves (respecting `prefers-reduced-motion: reduce`).
