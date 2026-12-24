# Contributing to Tarteeb

Thank you for your interest in improving Tarteeb. Please follow these guidelines when submitting issues or pull requests.

## Development Workflow

1. Fork the repository and create a branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies and start the local server:
   ```bash
   npm install
   npm run dev
   ```
3. Make focused, minimal edits following the existing module layout (`src/components/`, `src/utils/`, `src/data/`).

## Before Opening a Pull Request

Run all three verification checks locally:

```bash
# Type check
npm run lint

# Unit tests for pure financial logic
npx --yes tsx --test src/utils/finance.test.ts

# Production build
npm run build
```

## Coding & UI Standards

- **Keep financial math pure:** Add or update calculations in `src/utils/finance.ts` (never inside JSX render bodies) and cover new rules with deterministic `node:test` assertions in `src/utils/finance.test.ts`.
- **Reconcile totals:** Any new summary card, chart, or filter must reconcile cleanly against the underlying `PayoutRecord` snapshots and active `FxRates`.
- **Be honest about simulated data:** Do not introduce fake live bank feeds, fabricated balances presented as real, or unverified compliance claims.
- **Accessibility:** Use native interactive elements (`<button>`, `<input>`, `<select>`), maintain visible labels or `aria-label` attributes, preserve keyboard focus return on modals/inline editors, and honor `prefers-reduced-motion`.
- **Design tokens:** Use Tailwind v4 semantic tokens defined in `src/index.css` and avoid hardcoding duplicate palettes or introducing unnecessary pill badges.

## Pull Request Checklist

- [ ] `npm run lint` passes with zero errors
- [ ] `npx --yes tsx --test src/utils/finance.test.ts` passes
- [ ] `npm run build` succeeds
- [ ] UI changes were checked on both desktop and mobile widths
- [ ] Screenshots attached if modifying layout or visualizations
