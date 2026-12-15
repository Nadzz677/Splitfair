# SplitFair Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build SplitFair, a privacy-first, zero-friction bill-splitting web app in the Sage Mist & Porcelain editorial fintech aesthetic with exact-cent math, local Tesseract.js OCR, 24h IndexedDB persistence, and stateless compressed URL sharing.

**Architecture:** Pure client-side SPA using React 19, Vite, TypeScript, and Tailwind CSS v4. All financial logic, URL-state compression/sanitization, chat summary formatting, and OCR text parsing live in pure, side-effect-free TypeScript modules under `src/domain/` verified via TDD with Vitest. Persistence uses a typed IndexedDB wrapper (`src/storage/`) with 24h TTL and local-only Host QR storage; OCR dynamically imports `tesseract.js` in a Web Worker on demand.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Vitest, `lz-string`, `lucide-react`, `tesseract.js`.

**Spec:** [2026-12-15-splitfair-design.md](file:///d:/PROJECT/Splitfair/docs/superpowers/specs/2026-12-15-splitfair-design.md)

## Global Constraints

- **Palette:** Sage-mist canvas `#F3F5F2`, porcelain surface `#FFFFFF`, subtle sage `#EDF1EC`, border `#E2E7E1`, forest-emerald primary CTA `#166C46` (hover `#115738`), WCAG AA (≥ 4.5:1) contrast on all text and all 8 colored diner pills.
- **Typography:** `Plus Jakarta Sans` for UI copy; `JetBrains Mono` with `tabular-nums` for receipt indices, timestamps, prices, and tax breakdowns.
- **Icons & Motion:** Lucide SVG icons only (no emojis as UI icons); `cursor-pointer` on clickable controls; visible focus rings; `prefers-reduced-motion: reduce` respected; 44×44px minimum touch targets on mobile.
- **Monetary Math:** Integer minor units (`amountCents`) everywhere; non-compounded `Service Charge %` and `SST %` on subtotal (`0`–`50%`); Hamilton largest-remainder cent distribution so `sum(diner.totalCents) === grandTotalCents` when all items are assigned.
- **Security & Privacy:** Zero `dangerouslySetInnerHTML`; strict schema validation & length caps on `#s=...` URL imports (max 80 chars for names, max 100 items, max 20 diners); Host QR & OCR uploads restricted to `image/png`, `image/jpeg`, `image/webp` validated by MIME + magic bytes (max 2 MB QR / 10 MB OCR); Host QR stays strictly in local IndexedDB (never in URL hash).

## Review Focus

1. **Corrupt or malicious `#s=...` URL hash** (oversized string, invalid base64, HTML `<script>` in item names, negative prices, or diner IDs referencing non-existent diners) — must sanitize/clamp or safely fall back to local/default bill with a non-blocking toast without crashing.
2. **Even-split tax when a diner has 0 claimed items or all items are unassigned** — must never divide by zero or assign tax to a 0-item diner; totals must remain exact integers summing to allocated tax.
3. **Mid-bill switch between 2-decimal (`MYR`) and 0-decimal (`JPY`/`IDR`) currencies** — must rescale `amountCents` cleanly (`÷100` / `×100`) and preserve exact-cent reconciliation after switching.
4. **Disguised or oversized file uploaded to Host QR / OCR** (e.g., `.svg` with embedded `<script>` renamed to `.png`, or >2 MB QR image) — must reject via magic-byte signature and size check before creating an object URL or storing in IndexedDB.
5. **Rapid toggling / deleting a diner who has claimed items** — removing a diner must cleanly strip their ID from every `item.claimedBy` array and reassign the active selected diner without leaving orphaned color bars or NaN totals.

---

## File Structure

- `index.html` — Google Fonts (`Plus Jakarta Sans`, `JetBrains Mono`), page metadata, root mount.
- `vite.config.ts` — Vite + React + `@tailwindcss/vite` + Vitest configuration.
- `src/index.css` — Tailwind CSS v4 `@theme` tokens, paper grain, serrated receipt edge, reduced-motion rules.
- `src/domain/types.ts` — Core TypeScript interfaces, `CURRENCIES`, and WCAG AA `DINER_PALETTE`.
- `src/domain/sampleBill.ts` — Default *Kopi & Co. Bangsar • Table 04* bill, `createBlankBill()`, `generateRoomCode()`.
- `src/domain/calculator.ts` — Integer-cent split math, largest-remainder allocation, currency formatting/parsing/rescaling.
- `src/domain/urlCodec.ts` — Compact `#s=...` `lz-string` encoder/decoder + strict runtime sanitizer.
- `src/domain/chatSummary.ts` — WhatsApp/Telegram plain-text breakdown formatter.
- `src/domain/ocrParser.ts` — Pure receipt OCR line-item extractor & noise filter.
- `src/services/ocrWorker.ts` — Lazy-loaded `tesseract.js` Web Worker runner with progress & guaranteed termination.
- `src/storage/indexedDb.ts` — Typed IndexedDB wrapper (`splitfair_db`) with 24h TTL expiry, local Host QR blob store, and image magic-byte validation.
- `src/hooks/useBillState.ts` — State reducer, URL-hash import-once (`history.replaceState`), IndexedDB sync, undo snapshot support.
- `src/components/TopUtilityBar.tsx` — Brand mark, live room/TTL pill, currency selector, `Blank Bill`, `Share Table`.
- `src/components/DinerSelectorBar.tsx` — Sticky diner selector pills, `+ Add Person`, animated segmented share bar.
- `src/components/ReceiptCard.tsx` — Porcelain receipt card, OCR/Edit triggers, dish rows with color bars, inline add item, tax inputs/toggle, `GRAND TOTAL`.
- `src/components/OcrModal.tsx` — Local OCR upload/camera flow, progress bar, review & edit extracted items.
- `src/components/SettlementPanel.tsx` — Assignment counter, diner settlement cards with `Paid`/`Mark paid`, `Copy Summary for Chat`, collapsible `Host DuitNow / Bank QR` drawer.
- `src/components/EditorialInfoCards.tsx` — `HOW IT WORKS` and `WHY USE SPLITFAIR?` editorial cards.
- `src/components/MobileSummaryDrawer.tsx` — Sticky mobile bottom summary bar & expandable sheet (`< lg`).
- `src/components/ToastBar.tsx` — Accessible status/undo toast notifications.
- `src/App.tsx` — Responsive layout orchestrating all components.

---

### Task 1: Project Scaffolding, Design Tokens & Core Types

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/index.css`, `src/domain/types.ts`, `src/domain/sampleBill.ts`

**Interfaces:**
- Produces:
  - `CurrencyCode = 'MYR' | 'SGD' | 'USD' | 'GBP' | 'EUR' | 'IDR' | 'JPY' | 'THB'`
  - `CurrencyMeta { code: CurrencyCode; symbol: string; decimals: 0 | 2; label: string }`
  - `CURRENCIES: Record<CurrencyCode, CurrencyMeta>`
  - `DINER_PALETTE: ReadonlyArray<{ name: string; bar: string; pillBg: string; pillText: string; dot: string; ring: string }>`
  - `Diner`, `LineItem`, `BillState`, `DinerSettlement`, `BillSummary`
  - `createSampleBill(now?: number): BillState`
  - `createBlankBill(currency?: CurrencyCode, now?: number): BillState`
  - `generateRoomCode(): string`

- [ ] **Step 1: Scaffold Vite + React 19 + TypeScript project & install dependencies**
  Initialize `package.json` with `react@^19`, `react-dom@^19`, `lucide-react`, `lz-string`, `tesseract.js` and devDependencies `vite`, `@vitejs/plugin-react`, `tailwindcss@^4`, `@tailwindcss/vite`, `typescript`, `@types/react`, `@types/react-dom`, `vitest`, `@vitest/ui`, `jsdom`. Run `npm install`.

- [ ] **Step 2: Configure `vite.config.ts`, `tsconfig.json`, `index.html`, and `src/index.css`**
  - Register `react()` and `tailwindcss()` in `vite.config.ts` plus `test: { environment: 'jsdom', globals: true }`.
  - Load `Plus Jakarta Sans` (400..700) and `JetBrains Mono` (400..600) in `index.html`.
  - Define Sage Mist & Porcelain `@theme` tokens, subtle paper grain background class (`.receipt-paper`), CSS serrated bottom edge (`.receipt-serrated`), `tabular-nums`, and `@media (prefers-reduced-motion: reduce)` overrides in `src/index.css`.

- [ ] **Step 3: Create `src/domain/types.ts` and `src/domain/sampleBill.ts`**
  - Define exact types from spec Section 5.1, all 8 WCAG AA diner color tokens from Section 6.1, and `createSampleBill()` matching the reference screenshot (`Kopi & Co. Bangsar • Table 04`, `Table #842`, `Nad`, `Daniel`, `Syahmi`, 5 dishes summing to `RM 111.00`, `10%` Service Charge, `6%` SST, `Nad` marked paid).

- [ ] **Step 4: Verify TypeScript & Vitest setup**
  Run: `npx tsc --noEmit`
  Expected: Exit code 0 with zero errors.

- [ ] **Step 5: Commit**
  `git add package.json package-lock.json tsconfig*.json vite.config.ts index.html src/ && git commit -m "chore: scaffold Vite React 19 Tailwind v4 project with Sage Mist design tokens and core types"`

---

### Task 2: Split-Calculation Engine & Currency Utilities (TDD)

**Files:**
- Create: `src/domain/calculator.ts`
- Test: `src/domain/__tests__/calculator.test.ts`

**Interfaces:**
- Consumes: `BillState`, `CurrencyCode`, `CURRENCIES`, `DinerSettlement`, `BillSummary` from `src/domain/types.ts`
- Produces:
  - `formatMinorUnits(amountCents: number, currency: CurrencyCode): string`
  - `parsePriceToMinorUnits(input: string, currency: CurrencyCode): number | null`
  - `rescaleBillCurrency(bill: BillState, nextCurrency: CurrencyCode): BillState`
  - `distributeByWeights(totalCents: number, weights: number[]): number[]`
  - `calculateBillSummary(bill: BillState): BillSummary`

- [ ] **Step 1: Write failing tests in `src/domain/__tests__/calculator.test.ts`**
  - Reference bill test: verifies `subtotalCents === 11100`, `serviceChargeCents === 1110`, `sstCents === 666`, `grandTotalCents === 12876`, Nad `4800 + 768 = 5568`, Daniel `4000 + 640 = 4640`, Syahmi `2300 + 368 = 2668`.
  - 1-cent remainder split test: 3 diners sharing `1000` cents (`RM 10.00`) produces `[334, 333, 333]` summing to `1000`; proportional tax on odd amounts sums to exact `grandTotalCents`.
  - Even-split tax test (`splitTaxProportionally: false`) with a 0-item diner: active diners split tax evenly, 0-item diner gets `0` base and `0` tax.
  - Partially assigned receipt test: unassigned item is excluded from diner totals; `assignedItemCount` & `unassignedItemCount` accurate; unassigned tax not dumped on assigned diners.
  - All items unassigned / empty receipt test: zero division avoided, all diner totals `0`.
  - Currency switch test: `MYR` (`3200`) -> `JPY` (`32`) -> `MYR` (`3200`), and `formatMinorUnits(12876, 'MYR') === 'RM 128.76'`, `formatMinorUnits(1200, 'JPY') === '¥1,200'`.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/domain/__tests__/calculator.test.ts`
  Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/domain/calculator.ts`**
  Implement Hamilton largest-remainder `distributeByWeights`, deterministic shared-dish splitting, non-compounded Service Charge + SST math, proportional/even active-diner tax allocation, and currency formatting/parsing/rescaling.

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/domain/__tests__/calculator.test.ts`
  Expected: All tests PASS.

- [ ] **Step 5: Commit**
  `git add src/domain/calculator.ts src/domain/__tests__/calculator.test.ts && git commit -m "feat(domain): implement exact-cent bill split calculator and currency utilities"`

---

### Task 3: URL-State Snapshot Codec, Sanitizer & Chat Summary Formatter (TDD)

**Files:**
- Create: `src/domain/urlCodec.ts`, `src/domain/chatSummary.ts`
- Test: `src/domain/__tests__/urlCodec.test.ts`, `src/domain/__tests__/chatSummary.test.ts`

**Interfaces:**
- Consumes: `BillState`, `BillSummary`, `CURRENCIES` from `src/domain/types.ts`; `formatMinorUnits` from `src/domain/calculator.ts`
- Produces:
  - `encodeBillToHash(bill: BillState): string` (returns `#s=...`)
  - `decodeBillFromHash(hash: string): { bill: BillState | null; error?: string }`
  - `validateAndSanitizeBill(raw: unknown): BillState | null`
  - `formatChatSummary(bill: BillState, summary: BillSummary): string`

- [ ] **Step 1: Write failing tests for `urlCodec` and `chatSummary`**
  - `urlCodec.test.ts`: round-trip encode/decode preserves bill; corrupt/truncated hash returns `{ bill: null, error }`; oversized hash (>16 KB) rejected; strings trimmed & capped at 80 chars with control characters stripped; rates clamped `0..50`; invalid currency defaults or fails cleanly; `claimedBy` filters out non-existent diner IDs; caps at max 20 diners and 100 items.
  - `chatSummary.test.ts`: outputs clean WhatsApp/Telegram summary with venue name, room code, currency totals, per-diner base + tax/svc, paid status indicator (`[Paid]` / `[Pending]`), and unassigned items note when incomplete.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/domain/__tests__/urlCodec.test.ts src/domain/__tests__/chatSummary.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `src/domain/urlCodec.ts` and `src/domain/chatSummary.ts`**
  Use `lz-string` (`compressToEncodedURIComponent` / `decompressFromEncodedURIComponent`) over a compact wire schema; enforce strict runtime validation and plain-text sanitization.

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/domain/__tests__/urlCodec.test.ts src/domain/__tests__/chatSummary.test.ts`
  Expected: All tests PASS.

- [ ] **Step 5: Commit**
  `git add src/domain/urlCodec.ts src/domain/chatSummary.ts src/domain/__tests__/ && git commit -m "feat(domain): add compressed URL-state codec, schema sanitizer, and chat summary formatter"`

---

### Task 4: Local OCR Receipt Parser & Tesseract Worker Service (TDD)

**Files:**
- Create: `src/domain/ocrParser.ts`, `src/services/ocrWorker.ts`
- Test: `src/domain/__tests__/ocrParser.test.ts`

**Interfaces:**
- Consumes: `CurrencyCode`, `CURRENCIES` from `src/domain/types.ts`
- Produces:
  - `ParsedReceiptItem { name: string; amountCents: number; confidence: 'high' | 'medium' }`
  - `parseReceiptText(rawText: string, currency: CurrencyCode): ParsedReceiptItem[]`
  - `runReceiptOcr(file: File, currency: CurrencyCode, onProgress?: (pct: number, status: string) => void): Promise<ParsedReceiptItem[]>`

- [ ] **Step 1: Write failing tests in `src/domain/__tests__/ocrParser.test.ts`**
  - Extracts dish names + prices from typical Malaysian receipt lines (`1x Truffle Mushroom Carbonara  RM 32.00`, `Nasi Lemak Ayam Berempah 24.00`, `Burnt Cheesecake   21.00`).
  - Filters out receipt metadata/totals (`SUBTOTAL`, `SERVICE CHARGE`, `SST`, `GRAND TOTAL`, `TOTAL`, `CASH`, `CHANGE`, `VISA`, `THANK YOU`, dates/times).
  - Handles 0-decimal currencies (`Ramen 1,200` -> `1200`).
  - Strips control chars and caps item names at 80 chars.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/domain/__tests__/ocrParser.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `src/domain/ocrParser.ts` and `src/services/ocrWorker.ts`**
  - Pure regex/heuristic parser in `ocrParser.ts`.
  - Lazy dynamic `import('tesseract.js')` in `ocrWorker.ts` using `createWorker('eng', 1, { logger })` with `try { ... } finally { await worker.terminate(); }` and file validation (max 10 MB, PNG/JPEG/WebP).

- [ ] **Step 4: Run test to verify pass**
  Run: `npx vitest run src/domain/__tests__/ocrParser.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git add src/domain/ocrParser.ts src/services/ocrWorker.ts src/domain/__tests__/ocrParser.test.ts && git commit -m "feat(ocr): implement receipt line-item parser and lazy Tesseract.js worker"`

---

### Task 5: IndexedDB 24h TTL Storage, Image Validation & Bill State Hook (TDD)

**Files:**
- Create: `src/storage/indexedDb.ts`, `src/hooks/useBillState.ts`
- Test: `src/storage/__tests__/indexedDb.test.ts`

**Interfaces:**
- Consumes: `BillState`, `CurrencyCode` from `src/domain/types.ts`; `createSampleBill`, `createBlankBill` from `src/domain/sampleBill.ts`; `rescaleBillCurrency` from `src/domain/calculator.ts`; `decodeBillFromHash`, `encodeBillToHash` from `src/domain/urlCodec.ts`
- Produces:
  - `validateImageFile(file: File, maxBytes: number): Promise<{ valid: true } | { valid: false; reason: string }>`
  - `loadStoredBill(now?: number): Promise<{ bill: BillState; expired: boolean } | null>`
  - `saveStoredBill(bill: BillState): Promise<void>`
  - `clearStoredBill(): Promise<void>`
  - `loadHostQr(): Promise<Blob | null>`, `saveHostQr(blob: Blob): Promise<void>`, `clearHostQr(): Promise<void>`
  - `useBillState()` hook returning bill, summary, activeDinerId, qrUrl, toast state, and all typed mutation handlers (toggleClaim, addItem, updateItem, removeItem, addDiner, removeDiner, togglePaid, setCurrency, setRates, toggleProportionalTax, setVenueName, blankBill, restoreUndoBill, shareTable, uploadQr, removeQr, importOcrItems).

- [ ] **Step 1: Write failing tests in `src/storage/__tests__/indexedDb.test.ts`**
  - `validateImageFile`: accepts valid PNG (`89 50 4E 47`), JPEG (`FF D8 FF`), WebP (`52 49 46 46 ... 57 45 42 50`) within size limit; rejects SVG disguised as `.png`, rejects empty/corrupt header bytes, rejects file exceeding `maxBytes`.
  - TTL helper `isBillExpired(createdAt, now)` returns `false` at 23h59m and `true` at 24h01m.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/storage/__tests__/indexedDb.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `src/storage/indexedDb.ts` and `src/hooks/useBillState.ts`**
  - IndexedDB `splitfair_db` (stores `bills` and `assets`) with graceful fallback if IndexedDB is unavailable (e.g., strict private browsing).
  - `useBillState`: boot imports `#s=...` if present -> strips hash via `history.replaceState` -> saves previous bill for one-click **Restore previous bill** undo toast; persists changes to IndexedDB; removing a diner strips their ID from all `item.claimedBy` arrays and selects the next available diner.

- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run`
  Expected: All unit tests PASS.

- [ ] **Step 5: Commit**
  `git add src/storage/ src/hooks/ && git commit -m "feat(storage): add 24h TTL IndexedDB persistence, image magic-byte validation, and bill state hook"`

---

### Task 6: Top Utility Bar & Sticky Diner Selector Bar

**Files:**
- Create: `src/components/TopUtilityBar.tsx`, `src/components/DinerSelectorBar.tsx`

**Interfaces:**
- Consumes: `BillState`, `BillSummary`, `CurrencyCode`, `CURRENCIES`, `DINER_PALETTE`
- Produces:
  - `TopUtilityBar` component
  - `DinerSelectorBar` component

- [ ] **Step 1: Build `TopUtilityBar.tsx`**
  - Left: `SplitFair` crisp brand wordmark + live room pill (`Table #842 • Auto-clears in 24h` dynamically showing remaining hours).
  - Right: Currency `<select>` (`MYR`, `SGD`, `USD`, `GBP`, `EUR`, `IDR`, `JPY`, `THB`), `Blank Bill` button, and forest-emerald `Share Table` CTA (`#166C46`) with Lucide Share icon.
  - Responsive layout that stacks/wraps cleanly at 390px without horizontal overflow.

- [ ] **Step 2: Build `DinerSelectorBar.tsx`**
  - Sticky bar below top utility bar (`sticky top-0 z-20`) with subtle porcelain card surface & soft border.
  - Left prompt: `Select a person, then tap dishes to claim or split`.
  - Right pills: Each diner pill uses its WCAG AA palette token (`pillBg`, `pillText`, colored dot, active ring + subtle scale/press feedback), optional remove button when editing, and `+ Add Person` button toggling an inline name input (`Enter` to add, `Escape` to close).
  - Bottom edge: Live segmented proportional progress bar (`transition-all duration-300`) showing each diner's share of the assigned subtotal in their accent color, with accessible `aria-label` summary.

- [ ] **Step 3: Type-check**
  Run: `npx tsc --noEmit`
  Expected: Exit code 0.

- [ ] **Step 4: Commit**
  `git add src/components/TopUtilityBar.tsx src/components/DinerSelectorBar.tsx && git commit -m "feat(ui): build TopUtilityBar and sticky DinerSelectorBar with proportional progress bar"`

---

### Task 7: Tactile Digital Receipt Card & Local OCR Review Modal

**Files:**
- Create: `src/components/ReceiptCard.tsx`, `src/components/OcrModal.tsx`

**Interfaces:**
- Consumes: `BillState`, `BillSummary`, `DINER_PALETTE`, `formatMinorUnits`, `parsePriceToMinorUnits`, `runReceiptOcr`, `ParsedReceiptItem`
- Produces:
  - `ReceiptCard` component
  - `OcrModal` component

- [ ] **Step 1: Build `ReceiptCard.tsx`**
  - Porcelain paper container (`.receipt-paper` + `.receipt-serrated` bottom edge, subtle realistic elevation).
  - Top bar: `Scan Receipt (Local OCR)` button + `Edit Items` toggle button.
  - Venue header (`Kopi & Co. Bangsar • Table 04` — inline editable when `Edit Items` is active) + monospace date/time/currency subtitle.
  - Line items list:
    - Monospace zero-padded index (`01`, `02`, ...), vertical left color-coded accent bar (single solid color or clean vertical multi-color stack when shared), dish name, tabular monospace price, split subtitle (`Split 2 ways • RM 9.00 each`), and claimant pills.
    - Clicking a row toggles the active diner's claim with tactile hover/press states and keyboard (`Enter`/`Space`) accessibility.
    - In `Edit Items` mode: inline edit dish name, price, and delete item button.
  - Inline `+ Add new line item...` form (name input, tabular numeric price input, `Add` button).
  - Totals section: `Subtotal`, editable `Service Charge %` input (`0`–`50`), editable `SST %` input (`0`–`50`), accessible `role="switch"` toggle for `Split tax proportionally`, and bold `GRAND TOTAL`.

- [ ] **Step 2: Build `OcrModal.tsx`**
  - Accessible modal (`role="dialog"`, `aria-modal="true"`, Escape to close) for uploading/capturing a receipt photo (`image/png`, `image/jpeg`, `image/webp`).
  - Live progress bar while Tesseract.js Web Worker runs locally, with privacy badge (`Processed 100% locally in your browser`).
  - Editable checklist of parsed items (name + price) with `Append to Receipt` and `Replace Receipt Items` actions, plus clear error messaging if no lines were detected or file validation failed.

- [ ] **Step 3: Type-check**
  Run: `npx tsc --noEmit`
  Expected: Exit code 0.

- [ ] **Step 4: Commit**
  `git add src/components/ReceiptCard.tsx src/components/OcrModal.tsx && git commit -m "feat(ui): build tactile ReceiptCard and local OCR review modal"`

---

### Task 8: Settlement Panel, Host QR Drawer, Editorial Cards, Mobile Drawer & App Assembly

**Files:**
- Create: `src/components/SettlementPanel.tsx`, `src/components/EditorialInfoCards.tsx`, `src/components/MobileSummaryDrawer.tsx`, `src/components/ToastBar.tsx`
- Modify: `src/App.tsx`, `src/main.tsx`

**Interfaces:**
- Consumes: `useBillState`, all components from Tasks 6–7, `formatMinorUnits`, `formatChatSummary`
- Produces: Complete working SplitFair application in `src/App.tsx`.

- [ ] **Step 1: Build `SettlementPanel.tsx`**
  - Header: `SETTLEMENT` + live assignment badge (`All 5 items assigned` in emerald or `3 of 5 items assigned` in amber-ink).
  - Diner cards: colored dot, diner name, bold tabular total, monospace breakdown (`RM 48.00 + RM 7.68 tax/svc`), and interactive `Paid` (emerald pill with checkmark) / `Mark paid` toggle.
  - Full-width forest-emerald `Copy Summary for Chat` CTA with instant copied confirmation state.
  - Collapsible `Host DuitNow / Bank QR` accordion drawer: upload/dropzone for PNG/JPEG/WebP (≤ 2 MB), preview image with Replace & Remove controls, and clear privacy note explaining QR stays on-device and is not embedded in shared URLs.

- [ ] **Step 2: Build `EditorialInfoCards.tsx`, `MobileSummaryDrawer.tsx`, and `ToastBar.tsx`**
  - `EditorialInfoCards.tsx`: Clean below-fold `HOW IT WORKS` (`Snap, tap, and settle in one link`) and `WHY USE SPLITFAIR?` editorial cards with Sage Mist & Porcelain card hierarchy.
  - `MobileSummaryDrawer.tsx`: Fixed bottom bar on `< lg` screens showing active diner's running total, assignment status, quick Copy Summary button, and expand/collapse sheet for all diners' settlements.
  - `ToastBar.tsx`: Subtle bottom/top `aria-live="polite"` toast with optional `Undo` button (for Blank Bill reset & Shared Link overwrite).

- [ ] **Step 3: Wire `src/App.tsx` and `src/main.tsx`**
  - Equal-edge centered container (`max-w-5xl mx-auto`), two-column desktop grid (`lg:grid-cols-[1.28fr_0.92fr]`), generous bottom padding on mobile so sticky drawer never obscures content.

- [ ] **Step 4: Run full test suite & production build**
  Run: `npx vitest run; npx tsc --noEmit; npm run build`
  Expected: All tests PASS, zero TS errors, clean `dist/` bundle.

- [ ] **Step 5: Commit**
  `git add src/components/ src/App.tsx src/main.tsx && git commit -m "feat(ui): assemble SettlementPanel, Host QR drawer, editorial cards, and mobile summary drawer"`

---

### Task 9: Security Audit, Code Quality Review & Browser Verification

**Files:**
- Modify: Any files flagged by security/quality/browser verification.

- [ ] **Step 1: Run Phase 4 security & quality audit**
  Consult `code-security`, `security-and-hardening`, and `code-review-and-quality` skills and audit `src/` for:
  - Zero `dangerouslySetInnerHTML`, zero `eval`/`new Function`, zero unvalidated URL-hash fields.
  - Proper `URL.revokeObjectURL` cleanup for QR blobs.
  - Strict MIME + magic-byte validation on QR/OCR uploads.
  - WCAG AA contrast, keyboard accessibility, `aria-label`s, and `prefers-reduced-motion`.

- [ ] **Step 2: Visual & interactive verification in real browser**
  Start Vite dev server (`npm run dev`), delegate to the `browser` subagent to inspect desktop (`1440×900`) and mobile (`390×844`) viewports:
  - Verify zero console errors and zero horizontal overflow.
  - Verify visual fidelity to Sage Mist & Porcelain reference (porcelain receipt, serrated bottom edge, tabular numbers, color bars, proportional bar, settlement cards, editorial cards).
  - Test interactive flows: select diner, tap dish to split/unclaim, add new item, toggle proportional tax, toggle Paid, open Host QR drawer, copy chat summary, share table link, and test mobile bottom drawer.

- [ ] **Step 3: Final verification & commit**
  Run: `npx vitest run; npx tsc --noEmit; npm run build`
  Expected: 100% passing tests, zero TS errors, clean production build. Commit any final polish fixes.
