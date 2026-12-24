import { useMemo, useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import { SplitBar } from './SplitBar';
import type {
  CurrencyCode,
  FxRates,
  PaymentRail,
  PayoutRecord,
  PrcStatus,
  SplitRules,
  TaxRegime,
} from '../types';
import {
  calculateSplit,
  formatForeign,
  formatPkr,
  getFiscalYearFromDate,
  getFxRateToPkr,
} from '../utils/finance';

interface LogPayoutModalProps {
  open: boolean;
  onClose: () => void;
  fxRates: FxRates;
  rules: SplitRules;
  taxRegime: TaxRegime;
  manualTaxRatePct: number;
  onSubmit: (payout: PayoutRecord) => void;
}

const RAIL_OPTIONS: PaymentRail[] = ['Meezan ESFCA', 'Payoneer', 'Wise', 'Direct SWIFT'];

export function LogPayoutModal({
  open,
  onClose,
  fxRates,
  rules,
  taxRegime,
  manualTaxRatePct,
  onSubmit,
}: LogPayoutModalProps) {
  const [client, setClient] = useState('');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [amountInput, setAmountInput] = useState('4500');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [rail, setRail] = useState<PaymentRail>('Payoneer');
  const [date, setDate] = useState('2026-12-24');
  const [prcStatus, setPrcStatus] = useState<PrcStatus>('verified');
  const [prcReference, setPrcReference] = useState('');
  const [error, setError] = useState('');

  const parsedAmount = Number(amountInput);
  const preview = useMemo(
    () =>
      calculateSplit(
        Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0,
        currency,
        fxRates,
        rules,
        taxRegime,
        manualTaxRatePct
      ),
    [parsedAmount, currency, fxRates, rules, taxRegime, manualTaxRatePct]
  );

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (client.trim().length < 2) {
      setError('Enter the client or platform name.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a payout amount greater than zero.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Select a valid payout date.');
      return;
    }

    const nextId = `pay-${Date.now()}`;
    const resolvedInvoice =
      invoiceRef.trim() || `INV-2026-${String(Math.floor(Math.random() * 900) + 100)}`;

    const record: PayoutRecord = {
      id: nextId,
      date,
      fiscalYear: getFiscalYearFromDate(date),
      client: client.trim(),
      invoiceRef: resolvedInvoice,
      rail,
      currency,
      grossForeign: parsedAmount,
      fxRateToPkr: getFxRateToPkr(currency, fxRates),
      prcStatus,
      prcReference: prcStatus === 'verified' ? prcReference.trim() || `PRC-${nextId.slice(-5)}` : undefined,
      splitSnapshot: { ...rules },
      taxRegimeSnapshot: taxRegime,
      manualTaxRatePct: taxRegime === 'manual' ? manualTaxRatePct : undefined,
    };

    onSubmit(record);
    setClient('');
    setInvoiceRef('');
    setPrcReference('');
    setAmountInput('4500');
    setError('');
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log incoming payout"
      subtitle="Records a simulated international payout and applies your active payday split rules immediately."
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && (
          <div className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="payout-client" className="block text-xs font-medium text-ink-secondary mb-1.5">
              Client or source
            </label>
            <input
              id="payout-client"
              type="text"
              value={client}
              onChange={(e) => {
                setClient(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Stripe Billing — Retainer"
              className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-pine focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="payout-invoice" className="block text-xs font-medium text-ink-secondary mb-1.5">
              Invoice reference (optional)
            </label>
            <input
              id="payout-invoice"
              type="text"
              value={invoiceRef}
              onChange={(e) => setInvoiceRef(e.target.value)}
              placeholder="INV-2026-042"
              className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm font-mono text-ink placeholder:text-ink-muted/70 focus:border-pine focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="payout-amount" className="block text-xs font-medium text-ink-secondary mb-1.5">
              Gross amount
            </label>
            <input
              id="payout-amount"
              type="number"
              min="1"
              step="0.01"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (error) setError('');
              }}
              className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm font-mono tabular text-ink focus:border-pine focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="payout-currency" className="block text-xs font-medium text-ink-secondary mb-1.5">
              Currency
            </label>
            <select
              id="payout-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-pine focus:outline-none"
            >
              <option value="USD">USD (Rs {fxRates.usdToPkr.toFixed(2)})</option>
              <option value="EUR">EUR (Rs {fxRates.eurToPkr.toFixed(2)})</option>
            </select>
          </div>

          <div>
            <label htmlFor="payout-rail" className="block text-xs font-medium text-ink-secondary mb-1.5">
              Receiving rail
            </label>
            <select
              id="payout-rail"
              value={rail}
              onChange={(e) => setRail(e.target.value as PaymentRail)}
              className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-pine focus:outline-none"
            >
              {RAIL_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="payout-date" className="block text-xs font-medium text-ink-secondary mb-1.5">
              Payout date
            </label>
            <input
              id="payout-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm font-mono tabular text-ink focus:border-pine focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="payout-prc-status" className="block text-xs font-medium text-ink-secondary mb-1.5">
              Bank e-PRC status
            </label>
            <select
              id="payout-prc-status"
              value={prcStatus}
              onChange={(e) => setPrcStatus(e.target.value as PrcStatus)}
              className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-pine focus:outline-none"
            >
              <option value="verified">e-PRC verified</option>
              <option value="pending">Pending from bank</option>
            </select>
          </div>

          <div>
            <label htmlFor="payout-prc-ref" className="block text-xs font-medium text-ink-secondary mb-1.5">
              PRC reference
            </label>
            <input
              id="payout-prc-ref"
              type="text"
              disabled={prcStatus === 'pending'}
              value={prcReference}
              onChange={(e) => setPrcReference(e.target.value)}
              placeholder={prcStatus === 'pending' ? 'Pending issuance' : 'MEZN-PRC-2612-9012'}
              className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm font-mono text-ink placeholder:text-ink-muted/70 disabled:bg-surface-subtle disabled:text-ink-muted focus:border-pine focus:outline-none"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-line">
          <div className="flex items-baseline justify-between gap-4 mb-3">
            <span className="text-xs font-medium text-ink-secondary">
              Instant split preview ({getFiscalYearFromDate(date)})
            </span>
            <span className="text-xs font-mono tabular text-ink">
              {formatForeign(preview.grossForeign, currency)} → {formatPkr(preview.grossPkr)}
            </span>
          </div>

          <SplitBar rules={rules} compact />

          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="text-ink-muted">Tax reserve ({rules.taxReservePct}%)</div>
              <div className="mt-0.5 font-mono tabular font-medium text-ink">
                {formatPkr(preview.taxReservePkr)}
              </div>
            </div>
            <div>
              <div className="text-ink-muted">Family ({rules.familySupportPct}%)</div>
              <div className="mt-0.5 font-mono tabular font-medium text-ink">
                {formatPkr(preview.familySupportPkr)}
              </div>
            </div>
            <div>
              <div className="text-ink-muted">Personal PKR ({rules.personalPkrPct}%)</div>
              <div className="mt-0.5 font-mono tabular font-medium text-ink">
                {formatPkr(preview.personalPkr)}
              </div>
            </div>
            <div>
              <div className="text-ink-muted">Held {currency} ({rules.usdHoldPct}%)</div>
              <div className="mt-0.5 font-mono tabular font-medium text-esfca">
                {formatForeign(preview.usdHoldForeign, currency)}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-line-strong bg-surface px-4 py-2 text-[13px] font-medium text-ink-secondary hover:bg-surface-subtle transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-pine px-4 py-2 text-[13px] font-medium text-white hover:bg-pine-hover transition-colors cursor-pointer whitespace-nowrap"
          >
            Record payout & split
          </button>
        </div>
      </form>
    </Modal>
  );
}
