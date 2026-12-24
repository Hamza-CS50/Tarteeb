import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { FxRates, PayoutRecord, TaxRegime } from '../types';
import {
  calculateTaxSummary,
  formatCsvReport,
  formatForeign,
  formatPkr,
  formatUsdShort,
  roundPkr,
} from '../utils/finance';

interface TaxVaultViewProps {
  payouts: PayoutRecord[];
  fxRates: FxRates;
  taxRegime: TaxRegime;
  manualTaxRatePct: number;
  selectedFiscalYear: string;
  onChangeFiscalYear: (fy: string) => void;
  onChangeRegime: (regime: TaxRegime) => void;
  onUpdatePrcReference: (payoutId: string, prcRef: string) => void;
  psebRegNumber: string;
  ntnNumber: string;
}

export function TaxVaultView({
  payouts,
  fxRates,
  taxRegime,
  manualTaxRatePct,
  selectedFiscalYear,
  onChangeFiscalYear,
  onChangeRegime,
  onUpdatePrcReference,
  psebRegNumber,
  ntnNumber,
}: TaxVaultViewProps) {
  const fiscalYears = useMemo(() => {
    const set = new Set<string>(['FY 2026-27', 'FY 2025-26']);
    payouts.forEach((p) => set.add(p.fiscalYear));
    return Array.from(set).sort().reverse();
  }, [payouts]);

  const fyPayouts = useMemo(
    () =>
      payouts
        .filter((p) => p.fiscalYear === selectedFiscalYear)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [payouts, selectedFiscalYear]
  );

  const summary = useMemo(
    () =>
      calculateTaxSummary(
        payouts,
        fxRates,
        taxRegime,
        manualTaxRatePct,
        selectedFiscalYear
      ),
    [payouts, fxRates, taxRegime, manualTaxRatePct, selectedFiscalYear]
  );

  const [editingPrcId, setEditingPrcId] = useState<string | null>(null);
  const [prcDraft, setPrcDraft] = useState('');
  const [prcError, setPrcError] = useState('');

  const maxComparison = Math.max(summary.standardLocalBenchmarkPkr, summary.nonPsebTaxPkr, 1);

  function handleExportCsv() {
    const csv = formatCsvReport(fyPayouts, taxRegime, manualTaxRatePct);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tarteeb-fbr-export-${selectedFiscalYear.replace(/\s+/g, '-').toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const prcCompliancePct =
    summary.grossExportPkr > 0
      ? Math.round((summary.verifiedPrcPkr / summary.grossExportPkr) * 100)
      : 0;
  const ringRadius = 30;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (prcCompliancePct / 100) * ringCircumference;

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Dark Treasury Summary Header */}
      <section className="treasury-surface rounded-xl text-white relative overflow-hidden p-6">
        <div className="obsidian-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex flex-wrap items-center gap-5">
            <div className="relative h-20 w-20 shrink-0" aria-label={`e-PRC compliance ${prcCompliancePct}%`}>
              <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
                <circle
                  cx="38"
                  cy="38"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="6"
                />
                <circle
                  cx="38"
                  cy="38"
                  r={ringRadius}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center font-mono tabular text-[14px] font-semibold text-white">
                {prcCompliancePct}%
              </div>
            </div>
            <div>
              <div className="text-[12.5px] font-medium text-[#9ec4b8]">
                FY {selectedFiscalYear.replace('FY ', '')} · e-PRC filing readiness
              </div>
              <div className="mt-1 font-mono tabular text-[28px] sm:text-[32px] leading-tight font-semibold tracking-[-0.02em] text-white">
                {formatPkr(summary.grossExportPkr)}
              </div>
              <div className="mt-1 text-[12.5px] text-[#b4d1c7]">
                Tax owed <span className="font-mono text-white font-semibold">{formatPkr(summary.taxOwedPkr)}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                PSEB saves <span className="font-mono text-[#6ee7b7] font-semibold">{formatPkr(summary.psebSavingsVsNonPsebPkr)}</span> vs 1.00%
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <select
              aria-label="Select Pakistan fiscal year"
              value={selectedFiscalYear}
              onChange={(e) => onChangeFiscalYear(e.target.value)}
              className="rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-[12.5px] font-medium text-white focus:border-[#34d399] focus:outline-none [&>option]:text-ink"
            >
              {fiscalYears.map((fy) => (
                <option key={fy} value={fy}>
                  {fy} (Jul–Jun)
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-[12.5px] font-medium text-white hover:bg-white/18 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#34d399] px-3.5 py-2 text-[12.5px] font-semibold text-[#062119] hover:bg-[#4ee3ad] cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print FBR summary</span>
            </button>
          </div>
        </div>
      </section>

      {/* Header Controls Sheet */}
      <section className="card-elevated rounded-xl overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 px-6 py-4 border-b border-line">
          <div>
            <h2 className="text-[15.5px] font-semibold tracking-tight text-ink">
              Section 154A withholding breakdown
            </h2>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">
              NTN <span className="font-mono">{ntnNumber}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-mono">{psebRegNumber}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              Verify rates with a licensed tax advisor before FBR filing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <div className="flex items-center rounded-lg bg-surface-subtle p-0.5 border border-line" role="group" aria-label="Compare tax regime">
              <button
                type="button"
                onClick={() => onChangeRegime('pseb_registered')}
                className={`rounded-[6px] px-3 py-1 text-[12px] font-medium cursor-pointer whitespace-nowrap ${
                  taxRegime === 'pseb_registered'
                    ? 'bg-surface text-pine shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                PSEB 0.25%
              </button>
              <button
                type="button"
                onClick={() => onChangeRegime('non_pseb_export')}
                className={`rounded-[6px] px-3 py-1 text-[12px] font-medium cursor-pointer whitespace-nowrap ${
                  taxRegime === 'non_pseb_export'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Standard 1.00%
              </button>
            </div>
          </div>
        </div>

        {/* 4-column Tax Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-px bg-line border-t border-line rounded-b-lg overflow-hidden">
          <div className="bg-surface p-5">
            <div className="text-[12px] text-ink-muted">Annual IT export gross</div>
            <div className="mt-1 font-mono tabular text-[21px] font-semibold text-ink">
              {formatPkr(summary.grossExportPkr)}
            </div>
            <div className="mt-1 text-[12px] font-mono tabular text-ink-muted">
              {formatUsdShort(summary.grossExportUsdEq)} eq · {summary.payoutCount} receipts
            </div>
          </div>

          <div className="bg-surface p-5">
            <div className="text-[12px] text-ink-muted">
              Estimated tax owed ({summary.activeRegimeRatePct.toFixed(2)}%)
            </div>
            <div className="mt-1 font-mono tabular text-[21px] font-semibold text-ink">
              {formatPkr(summary.taxOwedPkr)}
            </div>
            <div className="mt-1 text-[12px] text-ink-muted">
              Reserved: <span className="font-mono tabular text-ink-secondary">{formatPkr(summary.taxReservedPkr)}</span>
            </div>
          </div>

          <div className="bg-surface p-5">
            <div className="text-[12px] text-ink-muted">e-PRC verified proceeds</div>
            <div className="mt-1 font-mono tabular text-[21px] font-semibold text-pine">
              {formatPkr(summary.verifiedPrcPkr)}
            </div>
            <div className="mt-1 text-[12px] text-amber-ink">
              {summary.pendingPrcCount > 0
                ? `${summary.pendingPrcCount} pending (${formatPkr(summary.pendingPrcPkr)})`
                : 'All payouts documented'}
            </div>
          </div>

          <div className="bg-surface p-5">
            <div className="text-[12px] text-ink-muted">PSEB savings vs 1.00%</div>
            <div className="mt-1 font-mono tabular text-[21px] font-semibold text-pine">
              {formatPkr(summary.psebSavingsVsNonPsebPkr)}
            </div>
            <div className="mt-1 text-[12px] text-ink-muted">
              Annual cash retained via registration
            </div>
          </div>
        </div>
      </section>

      {/* Regime Comparison Bars */}
      <section className="card-elevated rounded-xl p-6">
        <h3 className="text-[15px] font-semibold tracking-tight text-ink">
          Tax burden comparison ({selectedFiscalYear})
        </h3>
        <p className="mt-0.5 text-[12.5px] text-ink-muted">
          Side-by-side comparison of final export withholding regimes under Section 154A versus an illustrative standard local slab estimate.
        </p>

        <div className="mt-5 space-y-4">
          {[
            {
              label: 'PSEB-registered IT export (0.25% final)',
              value: summary.psebTaxPkr,
              barClass: 'bg-pine',
              note: 'Requires active PSEB registration & bank e-PRC (code 9186)',
            },
            {
              label: 'Non-PSEB IT export (1.00% final)',
              value: summary.nonPsebTaxPkr,
              barClass: 'bg-esfca',
              note: 'Default withholding when remittance arrives without valid PSEB certificate',
            },
            {
              label: 'Illustrative local slab benchmark (unregistered)',
              value: summary.standardLocalBenchmarkPkr,
              barClass: 'bg-[#6b7280]',
              note: 'Non-export reference benchmark only; not applicable when Section 154A criteria are met',
            },
          ].map((row) => {
            const widthPct = Math.max(1.2, (row.value / maxComparison) * 100);
            return (
              <div key={row.label}>
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
                  <span className="font-medium text-ink">{row.label}</span>
                  <span className="font-mono tabular font-semibold text-ink">
                    {formatPkr(row.value)}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full rounded-sm bg-surface-subtle overflow-hidden">
                  <div
                    className={`h-full ${row.barClass} rounded-sm transition-all duration-200`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <p className="mt-1 text-[11.5px] text-ink-muted">{row.note}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* PRC Certificate Tracker Table */}
      <section className="card-elevated rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-line">
          <h3 className="text-[15px] font-semibold tracking-tight text-ink">
            Proceeds Realization Certificate (e-PRC) register
          </h3>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            Attach bank e-PRC reference numbers to substantiate every foreign remittance for FBR audit readiness.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-surface-subtle/60 text-[12px] font-medium text-ink-muted">
                <th className="py-2.5 pl-6 pr-3 font-medium">Date</th>
                <th className="py-2.5 px-3 font-medium">Client & rail</th>
                <th className="py-2.5 px-3 font-medium">e-PRC reference</th>
                <th className="py-2.5 px-3 font-medium text-right">Foreign</th>
                <th className="py-2.5 px-3 font-medium text-right">Gross PKR</th>
                <th className="py-2.5 px-3 font-medium text-right">
                  Tax ({summary.activeRegimeRatePct.toFixed(2)}%)
                </th>
                <th className="py-2.5 pl-3 pr-6 font-medium text-right no-print">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-[13px]">
              {fyPayouts.map((p) => {
                const grossPkr = roundPkr(p.grossForeign * p.fxRateToPkr);
                const estTax = roundPkr((grossPkr * summary.activeRegimeRatePct) / 100);
                const isEditing = editingPrcId === p.id;
                return (
                  <tr key={p.id} className="hover:bg-surface-subtle/60">
                    <td className="py-2.5 pl-6 pr-3 font-mono tabular text-ink-secondary whitespace-nowrap">
                      {p.date}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-ink">{p.client}</div>
                      <div className="text-[11.5px] text-ink-muted">
                        {p.rail} · <span className="font-mono">{p.invoiceRef}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      {isEditing ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              autoFocus
                              aria-label="Enter e-PRC reference"
                              value={prcDraft}
                              onChange={(e) => {
                                setPrcDraft(e.target.value);
                                if (prcError) setPrcError('');
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  if (!prcDraft.trim()) {
                                    setPrcError('Enter a bank e-PRC reference before saving.');
                                    return;
                                  }
                                  onUpdatePrcReference(p.id, prcDraft.trim());
                                  setEditingPrcId(null);
                                  setPrcError('');
                                  document.getElementById(`prc-btn-${p.id}`)?.focus();
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  setEditingPrcId(null);
                                  setPrcError('');
                                  document.getElementById(`prc-btn-${p.id}`)?.focus();
                                }
                              }}
                              placeholder="MEZN-PRC-2612-0001"
                              className={`w-44 rounded-md border bg-surface px-2 py-1 font-mono text-[12px] text-ink focus:outline-none ${
                                prcError ? 'border-danger' : 'border-pine'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!prcDraft.trim()) {
                                  setPrcError('Enter a bank e-PRC reference before saving.');
                                  return;
                                }
                                onUpdatePrcReference(p.id, prcDraft.trim());
                                setEditingPrcId(null);
                                setPrcError('');
                                document.getElementById(`prc-btn-${p.id}`)?.focus();
                              }}
                              className="text-[12px] font-medium text-pine hover:underline cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPrcId(null);
                                setPrcError('');
                                document.getElementById(`prc-btn-${p.id}`)?.focus();
                              }}
                              className="text-[12px] font-medium text-ink-muted hover:text-ink cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                          {prcError && (
                            <div role="alert" className="text-[11px] text-danger">
                              {prcError}
                            </div>
                          )}
                        </div>
                      ) : p.prcStatus === 'verified' ? (
                        <span className="font-mono text-[12px] text-pine">
                          {p.prcReference}
                        </span>
                      ) : (
                        <span className="text-[12px] font-medium text-amber-ink">
                          Pending from bank
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular text-ink whitespace-nowrap">
                      {formatForeign(p.grossForeign, p.currency)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular text-ink whitespace-nowrap">
                      {formatPkr(grossPkr)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular font-medium text-ink whitespace-nowrap">
                      {formatPkr(estTax)}
                    </td>
                    <td className="py-2.5 pl-3 pr-6 text-right no-print whitespace-nowrap">
                      <button
                        id={`prc-btn-${p.id}`}
                        type="button"
                        onClick={() => {
                          setEditingPrcId(p.id);
                          setPrcDraft(p.prcReference ?? '');
                          setPrcError('');
                        }}
                        className="text-[12px] font-medium text-ink-secondary hover:text-pine hover:underline cursor-pointer"
                      >
                        {p.prcReference ? 'Edit PRC' : 'Add PRC'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-line-strong bg-surface-subtle/40 text-[13px] font-semibold text-ink">
                <td colSpan={4} className="py-3 pl-6 pr-3">
                  Fiscal year filing total ({selectedFiscalYear})
                </td>
                <td className="py-3 px-3 text-right font-mono tabular">
                  {formatPkr(summary.grossExportPkr)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular">
                  {formatPkr(summary.taxOwedPkr)}
                </td>
                <td className="py-3 pl-3 pr-6 no-print" />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
