# Architecture & Design System

This document explains how Tarteeb is structured, how financial math stays decoupled from React components, and how client-side state is persisted.

## 1. Non-Custodial Product Model

Tarteeb is designed around a three-stage non-custodial workflow:

1. **Inbound Settlement:** Freelancers receive USD/EUR payouts directly into accounts they own (`Meezan ESFCA`, `Payoneer`, `Wise`, or `Direct SWIFT`). Tarteeb tracks invoice references, FX rates, and e-PRC status.
2. **Custody & FX Retention:** Retained foreign currency stays inside an SBP-regulated Freelancer ESFCA bank account (default ceiling warning at **50%**). Tax reserves are tracked as a dedicated sub-ledger allocation.
3. **Local Family Disbursements:** Approved batches are modeled for dispatch via a licensed local EMI/Raast partner to bank IBANs, JazzCash, or Easypaisa, generating copyable WhatsApp receipts.

No backend custody, banking license, or stored account credentials are required for this MVP workspace.

---

## 2. Module Boundaries

### Pure Domain Logic (`src/utils/finance.ts`)

All deterministic calculations live outside React components so they can be unit-tested quickly via `node:test`:

- `calculateSplit()` — Converts foreign gross to PKR and distributes percentages across four buckets with **zero rounding drift** (the remainder is absorbed cleanly so bucket sums always reconcile exactly to `grossPkr`).
- `validateSplitRules()` & `rebalanceRules()` — Enforces non-negative values, `100.00%` exact totals, SBP 50% ESFCA cap warnings, and tax-rate shortfall alerts.
- `getFiscalYearFromDate()` — Maps `YYYY-MM-DD` strings to Pakistan's **July 1 – June 30** fiscal year label (e.g., `2026-12-20` → `FY 2026-27`).
- `calculateTaxSummary()` — Aggregates FY export income, tax owed, tax reserved, verified vs. pending e-PRCs, and PSEB savings vs. standard 1.00% withholding.
- `calculateRecipientShares()` — Resolves mixed `fixed_pkr` and `% of remainder` allowances against a payout's family pool and flags budget overruns.
- `validateRecipientInput()` — Validates Pakistani 24-character `PK...` IBANs, `03XX` mobile wallet numbers, WhatsApp handles, and positive allocation values.
- `buildWhatsAppReceipt()` — Formats plain, copy-ready confirmation messages including sender, rail, purpose, amount, reference ID, and date.
- `calculateFxSensitivity()` — Computes mark-to-market PKR valuation and delta vs. baseline across configurable PKR/USD shocks.
- `filterPayouts()` — Filters ledger rows by query, currency, e-PRC status, and rail while reconciling `totalUsdEq` against the active USD/PKR rate.
- `formatCsvReport()` — Exports RFC-4180 CSV summaries with proper escaping.

### Persistence (`src/utils/storage.ts`)

- Key: `tarteeb_workspace_v1`
- Loads validated JSON from `window.localStorage`, merging missing nested fields (`profile`, `fxRates`, `rules`) safely against `SEED_WORKSPACE`.
- Writes are wrapped in `try/catch` to handle restricted/private browsing contexts gracefully.
- Users can export a full JSON snapshot or clear and restore sample data from **Rails & Custody**.

### State Orchestration (`src/App.tsx`)

`App.tsx` owns the single `WorkspaceState` object and passes explicit callbacks down to view components:

- Adding payouts automatically switches `selectedFiscalYear` to the payout's fiscal year and selects **Overview**.
- Updating rules applies only to future payouts; existing `PayoutRecord` items retain immutable `splitSnapshot` and `taxRegimeSnapshot` values for accurate historical reconciliation.
- Settling a simulated batch records `disbursedBatchId` on the source payout, preventing accidental duplicate settlement runs.

---

## 3. Data Visualization Patterns

- **Cash-Flow Routing (`CashFlowDiagram.tsx`):** Uses a 3-column HTML flexbox grid (`[Source Vault] — [SVG Bezier Ribbons] — [4 Destination Buttons]`) instead of SVG `<text>` boxes. This prevents label overlaps across widths and keeps destinations keyboard-focusable (`aria-pressed`, focus/hover cross-highlighting).
- **Monthly Stack (`MonthlyChart.tsx`):** Interactive Jul–Dec stacked bars rendered on the dark treasury hero surface. Clicking a bar selects its payout in the routing diagram.
- **FX Valuation Curve (`FxStrategyView.tsx`):** SVG line plot with a vertical fading linear gradient, dashed immediate-convert baseline, direct end labels (no redundant legend), and bidirectional hover cross-highlighting with the shock table.
- **e-PRC Compliance Ring (`TaxVaultView.tsx`):** SVG radial progress ring showing the share of FY gross export value covered by verified e-PRC certificates.

---

## 4. Visual & Interaction System

- **Palette (`src/index.css`):** Architectural alabaster canvas (`#f2f4f3`), elevated white surfaces (`#ffffff`) with subtle layered shadows, deep obsidian sidebar (`#0b1311`), pine-emerald treasury hero (`#071411` → `#0e3328`), institutional emerald accent (`#0b5d44`), ESFCA slate blue (`#164e73`), amber tax tone (`#a15207`), and danger red (`#a61b1b`).
- **Typography:** Self-hosted **Figtree** variable font (`src/styles/figtree.css`) paired with **IBM Plex Mono** strictly for tabular numerals (`font-variant-numeric: tabular-nums`), invoice IDs, IBANs, and e-PRC codes.
- **Accessibility & Motion:** Keyboard-escapable modals restore focus to their initiating button on close; inline e-PRC editors support `Enter` to save, `Escape` to cancel with focus return, and preserve drafts on validation errors. CSS animations respect `prefers-reduced-motion: reduce`.
