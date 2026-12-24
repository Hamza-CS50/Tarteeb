# Security & Privacy

## Non-Custodial Scope

Tarteeb is a **client-side simulation and workflow prototype**:

- It does **not** connect to real bank accounts, payment rails (Payoneer, Wise, Raast, JazzCash, Easypaisa), or tax portals (FBR/PSEB).
- It does **not** store API keys, bank passwords, PINs, CNIC numbers, or real personal financial records on any remote server.
- All workspace records are saved solely in your browser's `localStorage` under the key `tarteeb_workspace_v1`. Clearing browser site data or clicking **Reset sample data** in **Rails & Custody** permanently removes them.

## Production Hardening Considerations

If you extend this codebase for real multi-user production use:

1. **Partner Custody:** Integrate only with SBP-regulated banks or licensed Electronic Money Institutions (EMIs) using server-side OAuth/API credentials stored outside client bundles.
2. **Server-Side Validation:** Re-validate all split percentages, recipient IBAN/wallet formats, authorization checks, and idempotency keys on the backend before initiating transfers.
3. **Secrets Management:** Never commit `.env` files or real credentials; keep `.env.example` restricted to placeholder names only.
4. **Input Hygiene:** Continue using React's safe JSX rendering and RFC-4180 CSV escaping (`formatCsvReport`) to avoid XSS and formula-injection hazards.

## Reporting a Vulnerability

Please report security issues privately through GitHub's **Security Advisories** feature (or directly to the repository maintainer) rather than opening a public issue with exploit details. Include reproduction steps and the affected component/file path.
