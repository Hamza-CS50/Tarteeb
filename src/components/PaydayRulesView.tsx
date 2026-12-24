import { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { CashFlowDiagram } from './CashFlowDiagram';
import { SplitBar } from './SplitBar';
import type { CurrencyCode, FxRates, SplitRules, TaxRegime } from '../types';
import {
  calculateSplit,
  formatForeign,
  formatPkr,
  rebalanceRules,
  SBP_ESFCA_RETENTION_LIMIT_PCT,
  validateSplitRules,
} from '../utils/finance';

interface PaydayRulesViewProps {
  rules: SplitRules;
  taxRegime: TaxRegime;
  manualTaxRatePct: number;
  fxRates: FxRates;
  onSave: (nextRules: SplitRules, nextRegime: TaxRegime, nextManualRate: number) => void;
}

const PRESETS: Array<{ label: string; description: string; rules: SplitRules }> = [
  {
    label: 'Balanced (1 / 30 / 40 / 29)',
    description: 'Standard developer monthly cash-flow split',
    rules: { taxReservePct: 1, familySupportPct: 30, personalPkrPct: 40, usdHoldPct: 29 },
  },
  {
    label: 'Max ESFCA hold (1 / 20 / 29 / 50)',
    description: 'Hits SBP 50% foreign currency retention cap',
    rules: { taxReservePct: 1, familySupportPct: 20, personalPkrPct: 29, usdHoldPct: 50 },
  },
  {
    label: 'Family priority (1 / 45 / 34 / 20)',
    description: 'Higher monthly allowance allocation',
    rules: { taxReservePct: 1, familySupportPct: 45, personalPkrPct: 34, usdHoldPct: 20 },
  },
  {
    label: 'Tax buffer (2 / 28 / 40 / 30)',
    description: 'Sets aside extra margin above 1% IT export withholding',
    rules: { taxReservePct: 2, familySupportPct: 28, personalPkrPct: 40, usdHoldPct: 30 },
  },
];

const BUCKET_FIELDS: Array<{
  key: keyof SplitRules;
  label: string;
  hint: string;
  maxSlider: number;
  step: number;
}> = [
  {
    key: 'taxReservePct',
    label: 'Tax reserve',
    hint: 'Ring-fenced before spending (PSEB 0.25% or Non-PSEB 1.00% under Sec 154A)',
    maxSlider: 15,
    step: 0.25,
  },
  {
    key: 'familySupportPct',
    label: 'Family support',
    hint: 'Funds your Raast, IBAN, JazzCash & Easypaisa disbursement schedule',
    maxSlider: 80,
    step: 1,
  },
  {
    key: 'personalPkrPct',
    label: 'Personal PKR expenses',
    hint: 'Converted for rent, bills, groceries, and local savings',
    maxSlider: 90,
    step: 1,
  },
  {
    key: 'usdHoldPct',
    label: 'Held foreign currency (ESFCA)',
    hint: `Legal USD/EUR retention ceiling is typically ${SBP_ESFCA_RETENTION_LIMIT_PCT}% for IT exporters`,
    maxSlider: 70,
    step: 1,
  },
];

export function PaydayRulesView({
  rules,
  taxRegime,
  manualTaxRatePct,
  fxRates,
  onSave,
}: PaydayRulesViewProps) {
  const [draft, setDraft] = useState<SplitRules>(rules);
  const [draftRegime, setDraftRegime] = useState<TaxRegime>(taxRegime);
  const [draftManualRate, setDraftManualRate] = useState<number>(manualTaxRatePct);
  const [sampleAmount, setSampleAmount] = useState<string>('6400');
  const [sampleCurrency, setSampleCurrency] = useState<CurrencyCode>('USD');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(rules);
  }, [rules]);

  useEffect(() => {
    setDraftRegime(taxRegime);
  }, [taxRegime]);

  useEffect(() => {
    setDraftManualRate(manualTaxRatePct);
  }, [manualTaxRatePct]);

  const validation = useMemo(
    () => validateSplitRules(draft, draftRegime, draftManualRate),
    [draft, draftRegime, draftManualRate]
  );

  const preview = useMemo(() => {
    const amt = Number(sampleAmount);
    return calculateSplit(
      Number.isFinite(amt) && amt > 0 ? amt : 0,
      sampleCurrency,
      fxRates,
      draft,
      draftRegime,
      draftManualRate
    );
  }, [sampleAmount, sampleCurrency, fxRates, draft, draftRegime, draftManualRate]);

  const isDirty =
    JSON.stringify(draft) !== JSON.stringify(rules) ||
    draftRegime !== taxRegime ||
    draftManualRate !== manualTaxRatePct;

  function updateBucket(key: keyof SplitRules, value: number) {
    setSavedNotice(false);
    setDraft((prev) => ({ ...prev, [key]: Number.isFinite(value) ? value : 0 }));
  }

  function handleSave() {
    if (!validation.isValid) return;
    onSave(draft, draftRegime, draftManualRate);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  }

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Rule Configuration Sheet */}
        <section className="xl:col-span-7 card-elevated rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-line">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-ink">
                Automated payday rule percentages
              </h2>
              <p className="mt-0.5 text-[12.5px] text-ink-muted">
                Applied automatically whenever a new international payout is recorded.
              </p>
            </div>
            <div
              className={`font-mono tabular text-[13px] font-semibold ${
                validation.isValid ? 'text-pine' : 'text-danger'
              }`}
              aria-live="polite"
            >
              Total: {validation.totalPct.toFixed(2)}%
            </div>
          </div>

          <div className="p-6 space-y-6">
            <SplitBar rules={draft} />

            {/* Validation / Warning Banners (plain surface contrast, zero thick left border) */}
            {validation.errors.length > 0 && (
              <div className="rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-[13px] text-danger">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    {validation.errors.map((err) => (
                      <div key={err}>{err}</div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft((prev) => rebalanceRules(prev, 'personalPkrPct'));
                      setSavedNotice(false);
                    }}
                    className="rounded-md border border-danger/40 bg-surface px-3 py-1.5 text-[12px] font-medium text-danger hover:bg-danger-soft cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Balance to 100%
                  </button>
                </div>
              </div>
            )}

            {validation.warnings.map((warning) => (
              <div
                key={warning}
                className="rounded-md border border-amber-ink/25 bg-amber-soft/70 px-4 py-2.5 text-[12.5px] text-amber-ink"
              >
                {warning}
              </div>
            ))}

            {/* Sliders & numeric controls */}
            <div className="divide-y divide-line">
              {BUCKET_FIELDS.map((field) => (
                <div key={field.key} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <label
                        htmlFor={`rule-${field.key}`}
                        className="text-[13.5px] font-medium text-ink"
                      >
                        {field.label}
                      </label>
                      <p className="mt-0.5 text-[12px] text-ink-muted">{field.hint}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        id={`rule-${field.key}`}
                        type="number"
                        min="0"
                        max="100"
                        step={field.step}
                        value={draft[field.key]}
                        onChange={(e) => updateBucket(field.key, parseFloat(e.target.value))}
                        className="w-20 rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-right font-mono tabular text-[13.5px] text-ink focus:border-pine focus:outline-none"
                      />
                      <span className="text-[13px] text-ink-muted font-mono">%</span>
                    </div>
                  </div>
                  <div className="mt-3">
                    <input
                      type="range"
                      aria-label={`${field.label} percentage slider`}
                      className="ledger-slider"
                      min="0"
                      max={Math.max(field.maxSlider, draft[field.key])}
                      step={field.step}
                      value={draft[field.key]}
                      onChange={(e) => updateBucket(field.key, parseFloat(e.target.value))}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Active Tax Regime */}
            <div className="pt-5 border-t border-line">
              <h3 className="text-[13.5px] font-semibold text-ink">
                Withholding tax regime (Section 154A)
              </h3>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                Used to flag reserve shortfalls and generate your annual FBR export tax summary.
              </p>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Tax regime">
                {[
                  {
                    id: 'pseb_registered' as TaxRegime,
                    title: 'PSEB registered',
                    rate: '0.25% final',
                  },
                  {
                    id: 'non_pseb_export' as TaxRegime,
                    title: 'Non-PSEB export',
                    rate: '1.00% final',
                  },
                  {
                    id: 'manual' as TaxRegime,
                    title: 'Manual override',
                    rate: 'Custom %',
                  },
                ].map((opt) => {
                  const selected = draftRegime === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setDraftRegime(opt.id);
                        setSavedNotice(false);
                      }}
                      className={`rounded-md border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-pine bg-pine-soft text-pine'
                          : 'border-line-strong bg-surface text-ink-secondary hover:bg-surface-subtle'
                      }`}
                    >
                      <div className="text-[13px] font-medium">{opt.title}</div>
                      <div className="mt-0.5 font-mono tabular text-[11.5px] opacity-85">
                        {opt.rate}
                      </div>
                    </button>
                  );
                })}
              </div>

              {draftRegime === 'manual' && (
                <div className="mt-3 flex items-center gap-3">
                  <label htmlFor="manual-tax-rate" className="text-[12.5px] text-ink-secondary">
                    Custom withholding rate (%)
                  </label>
                  <input
                    id="manual-tax-rate"
                    type="number"
                    min="0"
                    max="35"
                    step="0.05"
                    value={draftManualRate}
                    onChange={(e) => {
                      setDraftManualRate(parseFloat(e.target.value) || 0);
                      setSavedNotice(false);
                    }}
                    className="w-24 rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-right font-mono tabular text-[13px] text-ink focus:border-pine focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-line">
              <div className="text-[12.5px] text-pine font-medium flex items-center gap-1.5">
                {savedNotice && (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Rules saved for future payouts</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={!isDirty}
                  onClick={() => {
                    setDraft(rules);
                    setDraftRegime(taxRegime);
                    setDraftManualRate(manualTaxRatePct);
                    setSavedNotice(false);
                  }}
                  className="rounded-md border border-line-strong bg-surface px-4 py-2 text-[13px] font-medium text-ink-secondary hover:bg-surface-subtle disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  Revert
                </button>
                <button
                  type="button"
                  disabled={!validation.isValid}
                  onClick={handleSave}
                  className="rounded-md bg-pine px-4 py-2 text-[13px] font-medium text-white hover:bg-pine-hover disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  Save rules
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Live Simulator Preview & Presets */}
        <div className="xl:col-span-5 space-y-6">
          <section className="card-elevated rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-line">
              <h2 className="text-[15.5px] font-semibold tracking-tight text-ink">
                Live payout simulation
              </h2>
              <p className="mt-0.5 text-[12.5px] text-ink-muted">
                Drag any slider on the left to reshape routing live.
              </p>
            </div>
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label htmlFor="sim-amount" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Sample payout
                  </label>
                  <input
                    id="sim-amount"
                    type="number"
                    min="0"
                    step="100"
                    value={sampleAmount}
                    onChange={(e) => setSampleAmount(e.target.value)}
                    className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 font-mono tabular text-[14px] text-ink focus:border-pine focus:outline-none"
                  />
                </div>
                <div className="w-24">
                  <label htmlFor="sim-currency" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Currency
                  </label>
                  <select
                    id="sim-currency"
                    value={sampleCurrency}
                    onChange={(e) => setSampleCurrency(e.target.value as CurrencyCode)}
                    className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-2 text-[13.5px] text-ink focus:border-pine focus:outline-none"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>
              </div>

              <CashFlowDiagram
                sourceLabel="Sample Invoice"
                sourceRail="Incoming"
                currency={sampleCurrency}
                split={preview}
                rules={draft}
                compact
              />

              <div className="divide-y divide-line text-[13px] pt-1">
                <div className="flex items-center justify-between py-2">
                  <span className="text-ink-secondary">Gross conversion ({preview.fxRateToPkr.toFixed(2)})</span>
                  <span className="font-mono tabular font-semibold text-ink">
                    {formatPkr(preview.grossPkr)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-ink-secondary">Statutory tax due ({preview.statutoryTaxPct.toFixed(2)}%)</span>
                  <span className="font-mono tabular text-ink-muted">
                    {formatPkr(preview.statutoryTaxPkr)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-ink-secondary">Tax buffer status</span>
                  <span
                    className={`font-mono tabular font-medium ${
                      preview.taxBufferSurplusPkr >= 0 ? 'text-pine' : 'text-danger'
                    }`}
                  >
                    {preview.taxBufferSurplusPkr >= 0
                      ? `+${formatPkr(preview.taxBufferSurplusPkr)}`
                      : formatPkr(preview.taxBufferSurplusPkr)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="card-elevated rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-line">
              <h2 className="text-[15px] font-semibold tracking-tight text-ink">
                Rule templates
              </h2>
            </div>
            <div className="divide-y divide-line">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setDraft(preset.rules);
                    setSavedNotice(false);
                  }}
                  className="flex w-full items-center justify-between gap-4 px-6 py-3.5 text-left hover:bg-surface-subtle/70 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-ink">{preset.label}</div>
                    <div className="mt-0.5 text-[12px] text-ink-muted">{preset.description}</div>
                  </div>
                  <span className="text-[12px] font-medium text-pine whitespace-nowrap shrink-0">
                    Apply
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
