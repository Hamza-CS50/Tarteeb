# Tarteeb

**Non-custodial USD/EUR cash-flow splitting, family remittance scheduling, and PSEB Section 154A tax tracking for freelance software developers in Pakistan.**

Tarteeb models the workflow layer that sits on top of existing payout rails (Payoneer, Wise, Freelancer ESFCA accounts, and Direct SWIFT) so remote engineers can ring-fence withholding taxes, plan Raast/wallet family disbursements, monitor retained foreign currency exposure, and prepare annual FBR export summaries—without moving custody away from regulated banks.

> **Simulation Notice:** This repository runs 100% locally in the browser using deterministic sample data stored in `localStorage` (`tarteeb_workspace_v1`). No real bank connections, live FX feeds, or money transfers occur. Tax figures and withholding rates are illustrative—always verify filings with a qualified Pakistani tax advisor or chartered accountant.

---

## Core Views

| View | Purpose |
| --- | --- |
| **Overview** | Asymmetric treasury hero showing FY export income and stacked monthly inflow bars, live ESFCA/family/tax summary cards, interactive 3-column cash-flow routing diagram (or reconciled ledger table), and a filterable payout ledger with inline row expansion and e-PRC editing. |
| **Payday Rules** | Four percentage sliders (`Tax reserve`, `Family support`, `Personal PKR`, `Held ESFCA`) with live compact flow preview, strict 100% sum validation + one-click rebalance, Section 154A regime selector, SBP 50% retention cap warning, and 4 preset templates. |
| **Disbursements** | Family payout scheduler supporting Pakistani 24-character IBANs, Raast mobile IDs, JazzCash, and Easypaisa (`fixed PKR` or `% of remainder`), batch confirmation with duplicate-settlement guards, history log, and an authentic WhatsApp receipt preview with one-click copy. |
| **PSEB Tax Vault** | Pakistan July–June fiscal year selector, radial e-PRC compliance ring, Section 154A burden comparison (`0.25%` PSEB vs `1.00%` non-PSEB vs illustrative local slab), inline e-PRC reference editor with keyboard navigation (`Enter`/`Escape`), RFC-4180 CSV export, and print-friendly FBR summary. |
| **FX & Hold Strategy** | Cumulative FY retained USD position, interactive convert-now vs. hold-USD scenario sliders, SVG valuation curve with a fading vertical gradient and direct baseline/endpoint labels, and a synchronized FX shock sensitivity table (`-10` to `+20 PKR/USD`). |
| **Rails & Custody** | Non-custodial 3-stage workflow diagram, simulated rail cards, editable sample FX reference rates, flat SaaS plan selection, full JSON workspace backup export, and sample-data reset. |

---

## Quick Start

### Prerequisites

- **Node.js** 20+ (Node 22+ recommended)
- **npm** (or Bun)

### Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Start the development server on http://localhost:3000
npm run dev
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port `3000` (`0.0.0.0`). |
| `npm run build` | Build the production bundle into `dist/`. |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`). |
| `npm run clean` | Remove `dist/` and temporary build output. |
| `npx --yes tsx --test src/utils/finance.test.ts` | Run the deterministic financial calculation unit tests (`node:test`). |

---

## Environment Variables

See `.env.example` for placeholder names (`GEMINI_API_KEY`, `APP_URL`). The current frontend application runs completely offline in the browser with no required runtime secrets or API keys.

---

## Project Structure

```text
.
├── docs/
│   ├── ARCHITECTURE.md         # Non-custodial model, state schema, UI system
│   └── TAX_AND_COMPLIANCE.md   # Section 154A, e-PRC, and SBP ESFCA notes
├── src/
│   ├── assets/images/          # Generated local profile portrait asset
│   ├── components/
│   │   ├── CashFlowDiagram.tsx # Zero-overlap 3-column HTML + SVG bezier flow
│   │   ├── DisbursementsView.tsx
│   │   ├── FxStrategyView.tsx
│   │   ├── LogPayoutModal.tsx
│   │   ├── Modal.tsx           # Focus-restoring accessible dialog wrapper
│   │   ├── MonthlyChart.tsx    # Interactive Jul–Dec stacked bar chart
│   │   ├── OverviewView.tsx
│   │   ├── PaydayRulesView.tsx
│   │   ├── RailsCustodyView.tsx
│   │   ├── Sidebar.tsx         # Responsive obsidian navigation rail
│   │   ├── SplitBar.tsx
│   │   └── TaxVaultView.tsx
│   ├── data/
│   │   └── seed.ts             # Deterministic FY 2025-26 & FY 2026-27 sample data
│   ├── styles/
│   │   ├── figtree.css         # Self-hosted Figtree variable font
│   │   └── OFL.txt             # SIL Open Font License for Figtree
│   ├── utils/
│   │   ├── finance.ts          # Pure splitting, tax, FX, validation & CSV logic
│   │   ├── finance.test.ts     # node:test unit suite (8 test groups)
│   │   └── storage.ts          # Safe localStorage persistence wrapper
│   ├── App.tsx                 # Root state wiring and navigation shell
│   ├── index.css               # Tailwind v4 design tokens & utility styles
│   ├── main.tsx                # Application entry point
│   └── types.ts                # Shared TypeScript interfaces
├── CONTRIBUTING.md
├── SECURITY.md
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 8**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Lucide React** icons
- **Typography**: Self-hosted **Figtree** (`src/styles/figtree.css`, OFL) paired with **IBM Plex Mono** for tabular numerals and reference codes
- **Testing**: Built-in `node:test` + `node:assert/strict` executed via `tsx`

---

## Documentation

- [Architecture & Design System](docs/ARCHITECTURE.md)
- [Tax & Compliance Assumptions](docs/TAX_AND_COMPLIANCE.md)
- [Contributing Guide](CONTRIBUTING.md)
- [Security & Privacy](SECURITY.md)

---

## License

Add your preferred license file (e.g., `MIT` or `Apache-2.0`) before making the repository public. Source file headers currently reference `Apache-2.0`, and the bundled `Figtree` font retains its SIL Open Font License in [`src/styles/OFL.txt`](src/styles/OFL.txt).
