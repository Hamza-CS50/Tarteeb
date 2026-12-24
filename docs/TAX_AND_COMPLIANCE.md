# Tax & Compliance Assumptions

> **Disclaimer:** Tarteeb is a planning and simulation workspace, **not** tax, legal, or financial advice. Pakistan's Income Tax Ordinance, Finance Act amendments, PSEB registration requirements, and State Bank of Pakistan (SBP) foreign-exchange circulars change periodically. Always confirm withholding rates and filing classifications with a qualified Pakistani tax advisor or chartered accountant.

---

## Regimes Modeled in Tarteeb

The calculator in `src/utils/finance.ts` models three withholding configurations under **Section 154A** of the Income Tax Ordinance (final tax regime for IT/ITeS export proceeds realized through authorized banking channels):

| Regime Key | UI Label | Default Rate | Notes |
| --- | --- | --- | --- |
| `pseb_registered` | PSEB registered | `0.25%` final | Illustrative reduced rate for active PSEB-registered exporters with proper bank realization documentation (e-PRC). |
| `non_pseb_export` | Non-PSEB export | `1.00%` final | Default export withholding rate when valid PSEB registration is not supplied to the bank. |
| `manual` | Manual override | `0% – 35%` | User-specified percentage override for custom planning scenarios. |

For comparison inside **PSEB Tax Vault**, the view also displays an illustrative non-export local slab benchmark (`standardLocalBenchmarkPkr`) to contextualize export withholding versus ordinary domestic taxation.

---

## Pakistan Fiscal Year

`getFiscalYearFromDate()` follows Pakistan's statutory fiscal year calendar:

- **July 1 – December 31** of year `Y` → `FY Y-(Y+1)` (e.g., `2026-12-20` → `FY 2026-27`)
- **January 1 – June 30** of year `Y` → `FY (Y-1)-Y` (e.g., `2027-02-10` → `FY 2026-27`)

---

## e-PRC Tracking

An **electronic Proceeds Realization Certificate (e-PRC)** is issued by the authorized dealer bank for each incoming export remittance. Tarteeb lets you:

- Record each payout as `verified` (with bank e-PRC reference) or `pending`.
- Edit or attach e-PRC references inline from either **Overview** (expanded ledger row) or **PSEB Tax Vault**.
- Export the active fiscal year register to CSV (`formatCsvReport()`) or print a clean summary (`window.print()`) with `.no-print` chrome hidden automatically.

---

## SBP ESFCA Retention Limit

`SBP_ESFCA_RETENTION_LIMIT_PCT` is set to **`50%`**, reflecting the commonly cited Exporters' Special Foreign Currency Account (ESFCA) retention cap for IT/ITeS exporters. Whenever a payday rule or FX simulation pushes retained foreign currency above `50%`, Tarteeb displays an amber warning reminding you to confirm eligibility with your bank before holding beyond the cap.
