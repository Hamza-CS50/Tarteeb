import { Fragment, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Landmark,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { CashFlowDiagram } from './CashFlowDiagram';
import { MonthlyChart } from './MonthlyChart';
import { SplitBar } from './SplitBar';
import type {
  CurrencyCode,
  FxRates,
  LedgerFilters,
  NavSection,
  PaymentRail,
  PayoutRecord,
  PrcStatus,
  Recipient,
  SplitRules,
  TaxRegime,
} from '../types';
import {
  calculateSplit,
  calculateTaxSummary,
  filterPayouts,
  formatForeign,
  formatPkr,
  formatUsdShort,
  roundPkr,
  SBP_ESFCA_RETENTION_LIMIT_PCT,
} from '../utils/finance';

interface OverviewViewProps {
  payouts: PayoutRecord[];
  recipients: Recipient[];
  fxRates: FxRates;
  rules: SplitRules;
  taxRegime: TaxRegime;
  manualTaxRatePct: number;
  selectedFiscalYear: string;
  onNavigate: (section: NavSection) => void;
  onOpenLogPayout: () => void;
  onTogglePrc: (payoutId: string) => void;
  onUpdatePrcReference: (payoutId: string, prcRef: string) => void;
}

const RAIL_MARK: Record<PaymentRail, { code: string; bg: string; fg: string }> = {
  'Meezan ESFCA': { code: 'MZ', bg: 'bg-[#e6f2ed]', fg: 'text-[#0b5d44]' },
  Wise: { code: 'WS', bg: 'bg-[#e6f0f7]', fg: 'text-[#164e73]' },
  Payoneer: { code: 'PY', bg: 'bg-[#fef3dc]', fg: 'text-[#a15207]' },
  'Direct SWIFT': { code: 'SW', bg: 'bg-[#eef1f0]', fg: 'text-[#3f4b47]' },
};

export function OverviewView({
  payouts,
  recipients,
  fxRates,
  rules,
  taxRegime,
  manualTaxRatePct,
  selectedFiscalYear,
  onNavigate,
  onOpenLogPayout,
  onTogglePrc,
  onUpdatePrcReference,
}: OverviewViewProps) {
  const fyPayouts = useMemo(
    () =>
      payouts
        .filter((p) => p.fiscalYear === selectedFiscalYear)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [payouts, selectedFiscalYear]
  );

  const [selectedPayoutId, setSelectedPayoutId] = useState<string | null>(null);
  const [expandedPayoutId, setExpandedPayoutId] = useState<string | null>(null);
  const [inlinePrcDraft, setInlinePrcDraft] = useState('');
  const [inlinePrcError, setInlinePrcError] = useState('');
  const [splitViewMode, setSplitViewMode] = useState<'flow' | 'table'>('flow');

  const activePayout = useMemo(() => {
    if (selectedPayoutId) {
      const found = fyPayouts.find((p) => p.id === selectedPayoutId);
      if (found) return found;
    }
    return fyPayouts[0] ?? null;
  }, [fyPayouts, selectedPayoutId]);

  const [filters, setFilters] = useState<LedgerFilters>({
    query: '',
    currency: 'ALL',
    prcStatus: 'ALL',
    rail: 'ALL',
  });

  const taxSummary = useMemo(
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

  const totalHeldUsdEq = useMemo(() => {
    return fyPayouts.reduce((sum, p) => {
      const heldPkr = (p.grossForeign * p.fxRateToPkr * p.splitSnapshot.usdHoldPct) / 100;
      return sum + heldPkr / fxRates.usdToPkr;
    }, 0);
  }, [fyPayouts, fxRates.usdToPkr]);

  const pendingDisbursementPayouts = useMemo(
    () => fyPayouts.filter((p) => !p.disbursedBatchId),
    [fyPayouts]
  );

  const latestSplit = useMemo(() => {
    if (!activePayout) return null;
    const rateObj: FxRates =
      activePayout.currency === 'EUR'
        ? { ...fxRates, eurToPkr: activePayout.fxRateToPkr }
        : { ...fxRates, usdToPkr: activePayout.fxRateToPkr };
    return calculateSplit(
      activePayout.grossForeign,
      activePayout.currency,
      rateObj,
      activePayout.splitSnapshot,
      activePayout.taxRegimeSnapshot,
      activePayout.manualTaxRatePct ?? manualTaxRatePct
    );
  }, [activePayout, fxRates, manualTaxRatePct]);

  const filtered = useMemo(
    () => filterPayouts(fyPayouts, filters, fxRates.usdToPkr),
    [fyPayouts, filters, fxRates.usdToPkr]
  );

  const hasActiveFilter =
    filters.query.trim() !== '' ||
    filters.currency !== 'ALL' ||
    filters.prcStatus !== 'ALL' ||
    filters.rail !== 'ALL';

  const activeRecipients = recipients.filter((r) => r.active);
  const esfcaUtilizationPct = Math.min(100, (rules.usdHoldPct / SBP_ESFCA_RETENTION_LIMIT_PCT) * 100);
  const latestFamilyPoolPkr = latestSplit ? latestSplit.familySupportPkr : 0;

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Asymmetric Executive Bento Grid */}
      <section aria-label="Treasury command overview" className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Hero Deep Pine-Obsidian Treasury Vault (7 cols) */}
        <div className="xl:col-span-7 treasury-surface rounded-xl text-white relative overflow-hidden flex flex-col justify-between p-6 sm:p-7">
          <div className="obsidian-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <div className="text-[12.5px] font-medium text-[#9ec4b8]">
                FY export income · {selectedFiscalYear}
              </div>
              <div className="mt-2 font-mono tabular text-[32px] sm:text-[38px] leading-[1.08] font-semibold tracking-[-0.03em] text-white">
                {formatPkr(taxSummary.grossExportPkr)}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#b4d1c7]">
                <span className="font-mono tabular text-white/95 font-medium">
                  {formatUsdShort(taxSummary.grossExportUsdEq)} eq
                </span>
                <span aria-hidden="true">·</span>
                <span>{taxSummary.payoutCount} settled inflows</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#6ee7b7]">
                  {taxSummary.pendingPrcCount === 0
                    ? 'All e-PRCs verified'
                    : `${taxSummary.pendingPrcCount} awaiting e-PRC`}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('rules')}
              className="self-start inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.08] hover:bg-white/[0.14] px-3 py-1.5 text-[12px] font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Rule {rules.taxReservePct}/{rules.familySupportPct}/{rules.personalPkrPct}/{rules.usdHoldPct}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#6ee7b7]" />
            </button>
          </div>

          <div className="relative z-10 mt-6 pt-5 border-t border-white/12">
            <MonthlyChart
              payouts={fyPayouts}
              darkSurface
              onSelectPayout={(id) => setSelectedPayoutId(id)}
            />
          </div>
        </div>

        {/* Right 5-col Live Treasury Stack */}
        <div className="xl:col-span-5 flex flex-col gap-3.5">
          {/* Card 1: Retained USD ESFCA Reserve */}
          <button
            type="button"
            onClick={() => onNavigate('fx')}
            className="card-elevated card-elevated-interactive rounded-xl p-5 text-left flex-1 flex flex-col justify-between cursor-pointer"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-esfca-soft text-esfca shrink-0">
                  <Landmark className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </span>
                <div>
                  <div className="text-[12.5px] font-medium text-ink-muted">
                    Retained foreign reserve (ESFCA)
                  </div>
                  <div className="mt-0.5 font-mono tabular text-[21px] font-semibold tracking-tight text-ink">
                    {formatUsdShort(totalHeldUsdEq)}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-ink-muted shrink-0 mt-1" />
            </div>
            <div className="mt-3.5">
              <div className="flex items-center justify-between text-[11.5px] mb-1.5">
                <span className="font-mono tabular text-ink-secondary">
                  {formatPkr(roundPkr(totalHeldUsdEq * fxRates.usdToPkr))}
                </span>
                <span className="text-esfca font-mono tabular font-medium">
                  {rules.usdHoldPct}% / {SBP_ESFCA_RETENTION_LIMIT_PCT}% cap
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                <div
                  className="h-full rounded-full bg-esfca transition-all duration-300"
                  style={{ width: `${esfcaUtilizationPct}%` }}
                />
              </div>
            </div>
          </button>

          {/* Card 2: Active Family Remittance Pool */}
          <button
            type="button"
            onClick={() => onNavigate('disbursements')}
            className="card-elevated card-elevated-interactive rounded-xl p-5 text-left flex-1 flex flex-col justify-between cursor-pointer"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-pine-soft text-pine shrink-0">
                  <Send className="h-[17px] w-[17px]" strokeWidth={1.8} />
                </span>
                <div>
                  <div className="text-[12.5px] font-medium text-ink-muted">
                    Family remittance pool
                  </div>
                  <div className="mt-0.5 font-mono tabular text-[21px] font-semibold tracking-tight text-pine">
                    {formatPkr(latestFamilyPoolPkr)}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-ink-muted shrink-0 mt-1" />
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {activeRecipients.slice(0, 4).map((r) => (
                  <span
                    key={r.id}
                    title={`${r.name} · ${r.rail}`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface-subtle border border-line text-[9.5px] font-semibold text-ink-secondary shrink-0"
                  >
                    {r.name
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)}
                  </span>
                ))}
                <span className="pl-1.5 text-[11.5px] text-ink-muted">
                  {activeRecipients.length} saved · {pendingDisbursementPayouts.length} pending
                </span>
              </div>
            </div>
          </button>

          {/* Card 3: PSEB Tax Vault */}
          <button
            type="button"
            onClick={() => onNavigate('tax')}
            className="card-elevated card-elevated-interactive rounded-xl p-5 text-left flex-1 flex flex-col justify-between cursor-pointer"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-soft text-amber-ink shrink-0">
                  <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </span>
                <div>
                  <div className="text-[12.5px] font-medium text-ink-muted">
                    PSEB tax vault ({taxSummary.activeRegimeRatePct.toFixed(2)}% final)
                  </div>
                  <div className="mt-0.5 font-mono tabular text-[21px] font-semibold tracking-tight text-ink">
                    {formatPkr(taxSummary.taxReservedPkr)}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-ink-muted shrink-0 mt-1" />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11.5px]">
              <span className="text-ink-muted">
                Owed <span className="font-mono tabular text-ink-secondary">{formatPkr(taxSummary.taxOwedPkr)}</span>
              </span>
              <span
                className={`font-mono tabular font-medium ${
                  taxSummary.taxSurplusOrShortfallPkr >= 0 ? 'text-pine' : 'text-danger'
                }`}
              >
                {taxSummary.taxSurplusOrShortfallPkr >= 0
                  ? `+${formatPkr(taxSummary.taxSurplusOrShortfallPkr)} surplus`
                  : `${formatPkr(taxSummary.taxSurplusOrShortfallPkr)} shortfall`}
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* Signature Interactive Cash-Flow Routing Card */}
      <section className="card-elevated rounded-xl overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-4 border-b border-line">
          <div className="min-w-0">
            <h2 className="text-[15.5px] font-semibold tracking-tight text-ink">
              {activePayout
                ? `Split routing · ${activePayout.client}`
                : 'Split routing'}
            </h2>
            {activePayout && (
              <p className="mt-0.5 text-[12.5px] text-ink-muted">
                <span className="font-mono">{activePayout.invoiceRef}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{activePayout.rail}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="font-mono tabular">{activePayout.date}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span
                  className={`whitespace-nowrap font-medium ${
                    activePayout.prcStatus === 'verified' ? 'text-pine' : 'text-amber-ink'
                  }`}
                >
                  {activePayout.prcStatus === 'verified' ? 'e-PRC verified' : 'e-PRC pending'}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="flex items-center rounded-lg bg-surface-subtle p-0.5 border border-line"
              role="group"
              aria-label="Split display mode"
            >
              <button
                type="button"
                onClick={() => setSplitViewMode('flow')}
                className={`rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                  splitViewMode === 'flow'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Flow diagram
              </button>
              <button
                type="button"
                onClick={() => setSplitViewMode('table')}
                className={`rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                  splitViewMode === 'table'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Ledger table
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('disbursements')}
              className="inline-flex items-center gap-1 rounded-lg border border-pine/35 bg-pine-soft/70 px-3 py-1.5 text-[12.5px] font-medium text-pine hover:bg-pine-soft transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Prepare family batch</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {latestSplit && activePayout ? (
          <div className="p-5 sm:p-6">
            {splitViewMode === 'flow' ? (
              <CashFlowDiagram
                sourceLabel={activePayout.client}
                sourceRail={activePayout.rail}
                currency={activePayout.currency}
                split={latestSplit}
                rules={activePayout.splitSnapshot}
              />
            ) : (
              <div>
                <SplitBar rules={activePayout.splitSnapshot} />
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[600px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-line text-[12px] font-medium text-ink-muted">
                        <th className="pb-2.5 pr-4 font-medium">Allocation bucket</th>
                        <th className="pb-2.5 px-4 font-medium">Destination rail</th>
                        <th className="pb-2.5 px-4 font-medium text-right">Share</th>
                        <th className="pb-2.5 px-4 font-medium text-right">
                          {activePayout.currency} equivalent
                        </th>
                        <th className="pb-2.5 pl-4 font-medium text-right">Reconciled PKR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-[13.5px]">
                      <tr>
                        <td className="py-3 pr-4 font-medium text-ink">
                          Tax reserve
                          <span className="ml-2 text-[12px] font-normal text-ink-muted">
                            Statutory {latestSplit.statutoryTaxPct.toFixed(2)}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-ink-secondary">Dedicated tax sub-ledger</td>
                        <td className="py-3 px-4 text-right font-mono tabular text-ink-secondary">
                          {latestSplit.taxReservePct.toFixed(1)}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular text-ink-secondary">
                          {formatForeign(
                            (activePayout.grossForeign * latestSplit.taxReservePct) / 100,
                            activePayout.currency
                          )}
                        </td>
                        <td className="py-3 pl-4 text-right font-mono tabular font-medium text-ink">
                          {formatPkr(latestSplit.taxReservePkr)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-medium text-ink">
                          Family support
                          <span className="ml-2 text-[12px] font-normal text-ink-muted">
                            {activePayout.disbursedBatchId ? 'Batch settled' : 'Ready to send'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-ink-secondary">Raast · JazzCash · Easypaisa</td>
                        <td className="py-3 px-4 text-right font-mono tabular text-ink-secondary">
                          {latestSplit.familySupportPct.toFixed(1)}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular text-ink-secondary">
                          {formatForeign(
                            (activePayout.grossForeign * latestSplit.familySupportPct) / 100,
                            activePayout.currency
                          )}
                        </td>
                        <td className="py-3 pl-4 text-right font-mono tabular font-medium text-pine">
                          {formatPkr(latestSplit.familySupportPkr)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-medium text-ink">Personal PKR expenses</td>
                        <td className="py-3 px-4 text-ink-secondary">Local PKR checking account</td>
                        <td className="py-3 px-4 text-right font-mono tabular text-ink-secondary">
                          {latestSplit.personalPkrPct.toFixed(1)}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular text-ink-secondary">
                          {formatForeign(
                            (activePayout.grossForeign * latestSplit.personalPkrPct) / 100,
                            activePayout.currency
                          )}
                        </td>
                        <td className="py-3 pl-4 text-right font-mono tabular font-medium text-ink">
                          {formatPkr(latestSplit.personalPkr)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-medium text-ink">
                          Retained {activePayout.currency} reserve
                        </td>
                        <td className="py-3 px-4 text-ink-secondary">Freelancer ESFCA (legal hold)</td>
                        <td className="py-3 px-4 text-right font-mono tabular text-ink-secondary">
                          {latestSplit.usdHoldPct.toFixed(1)}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular text-esfca font-medium">
                          {formatForeign(latestSplit.usdHoldForeign, activePayout.currency)}
                        </td>
                        <td className="py-3 pl-4 text-right font-mono tabular font-medium text-ink">
                          {formatPkr(latestSplit.usdHoldPkr)}
                        </td>
                      </tr>
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-line-strong text-[13.5px] font-semibold text-ink">
                        <td className="pt-3 pr-4">Reconciled total</td>
                        <td className="pt-3 px-4 text-[12px] font-normal text-ink-muted">
                          FX {activePayout.fxRateToPkr.toFixed(2)} PKR / {activePayout.currency}
                        </td>
                        <td className="pt-3 px-4 text-right font-mono tabular">100.0%</td>
                        <td className="pt-3 px-4 text-right font-mono tabular">
                          {formatForeign(activePayout.grossForeign, activePayout.currency)}
                        </td>
                        <td className="pt-3 pl-4 text-right font-mono tabular">
                          {formatPkr(latestSplit.grossPkr)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            <div className="mt-4 pt-3.5 border-t border-line flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-muted">
              <span>
                Select any monthly bar or ledger row below to inspect its exact routing snapshot.
              </span>
              <span className="font-mono tabular text-ink font-medium">
                Reconciled: {formatPkr(latestSplit.grossPkr)} (FX {activePayout.fxRateToPkr.toFixed(2)})
              </span>
            </div>
          </div>
        ) : (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-ink-secondary">
              No payouts recorded for {selectedFiscalYear}.
            </p>
            <button
              type="button"
              onClick={onOpenLogPayout}
              className="mt-3 rounded-lg bg-pine px-4 py-2 text-[13px] font-medium text-white hover:bg-pine-hover cursor-pointer"
            >
              Log first payout
            </button>
          </div>
        )}
      </section>

      {/* Filterable Payout Ledger */}
      <section className="card-elevated rounded-xl overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 px-6 py-4 border-b border-line">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-[15.5px] font-semibold tracking-tight text-ink">
              Payout ledger
            </h2>
            <span className="text-[12.5px] font-mono tabular text-ink-muted">
              {filtered.rows.length} of {fyPayouts.length} shown · {formatPkr(filtered.totalPkr)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none sm:w-52">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-muted" />
              <input
                type="search"
                aria-label="Search payouts"
                value={filters.query}
                onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                placeholder="Search client or ref"
                className="w-full rounded-lg border border-line-strong bg-surface pl-8 pr-3 py-1.5 text-[12.5px] text-ink placeholder:text-ink-muted/70 focus:border-pine focus:outline-none"
              />
            </div>

            <div
              className="flex items-center rounded-lg bg-surface-subtle p-0.5 border border-line"
              role="group"
              aria-label="Filter by currency"
            >
              {(['ALL', 'USD', 'EUR'] as Array<'ALL' | CurrencyCode>).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, currency: code }))}
                  className={`rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    filters.currency === code
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {code === 'ALL' ? 'All' : code}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by e-PRC status"
              value={filters.prcStatus}
              onChange={(e) =>
                setFilters((f) => ({ ...f, prcStatus: e.target.value as 'ALL' | PrcStatus }))
              }
              className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-[12.5px] text-ink-secondary focus:border-pine focus:outline-none"
            >
              <option value="ALL">All e-PRC</option>
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
            </select>

            <select
              aria-label="Filter by receiving rail"
              value={filters.rail}
              onChange={(e) =>
                setFilters((f) => ({ ...f, rail: e.target.value as 'ALL' | PaymentRail }))
              }
              className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-[12.5px] text-ink-secondary focus:border-pine focus:outline-none"
            >
              <option value="ALL">All rails</option>
              <option value="Meezan ESFCA">Meezan ESFCA</option>
              <option value="Payoneer">Payoneer</option>
              <option value="Wise">Wise</option>
              <option value="Direct SWIFT">Direct SWIFT</option>
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={() =>
                  setFilters({ query: '', currency: 'ALL', prcStatus: 'ALL', rail: 'ALL' })
                }
                className="text-[12px] font-medium text-pine hover:underline px-1.5 py-1 cursor-pointer whitespace-nowrap"
              >
                Restore all ({fyPayouts.length})
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-surface-subtle/70 text-[12px] font-medium text-ink-muted">
                <th className="py-2.5 pl-6 pr-3 font-medium">Date</th>
                <th className="py-2.5 px-3 font-medium">Client & invoice</th>
                <th className="py-2.5 px-3 font-medium">Rail</th>
                <th className="py-2.5 px-3 font-medium w-[124px]">Split mix</th>
                <th className="py-2.5 px-3 font-medium">e-PRC status</th>
                <th className="py-2.5 px-3 font-medium text-right">Foreign gross</th>
                <th className="py-2.5 px-3 font-medium text-right">Gross PKR</th>
                <th className="py-2.5 pl-3 pr-6 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-[13px]">
              {filtered.rows.length > 0 ? (
                filtered.rows.map((p) => {
                  const grossPkr = roundPkr(p.grossForeign * p.fxRateToPkr);
                  const isSelected = activePayout?.id === p.id;
                  const isExpanded = expandedPayoutId === p.id;
                  const mark = RAIL_MARK[p.rail];
                  const rowRateObj: FxRates =
                    p.currency === 'EUR'
                      ? { ...fxRates, eurToPkr: p.fxRateToPkr }
                      : { ...fxRates, usdToPkr: p.fxRateToPkr };
                  const rowSplit = isExpanded
                    ? calculateSplit(
                        p.grossForeign,
                        p.currency,
                        rowRateObj,
                        p.splitSnapshot,
                        p.taxRegimeSnapshot,
                        p.manualTaxRatePct ?? manualTaxRatePct
                      )
                    : null;

                  function toggleExpand() {
                    setSelectedPayoutId(p.id);
                    if (isExpanded) {
                      setExpandedPayoutId(null);
                      setInlinePrcError('');
                    } else {
                      setExpandedPayoutId(p.id);
                      setInlinePrcDraft(p.prcReference ?? '');
                      setInlinePrcError('');
                    }
                  }

                  return (
                    <Fragment key={p.id}>
                      <tr
                        onClick={toggleExpand}
                        className={`transition-colors cursor-pointer ${
                          isExpanded
                            ? 'bg-pine-soft/65'
                            : isSelected
                              ? 'bg-pine-soft/45'
                              : 'hover:bg-surface-subtle/70'
                        }`}
                      >
                        <td className="py-3 pl-6 pr-3 font-mono tabular text-ink-secondary whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              id={`expand-row-${p.id}`}
                              type="button"
                              aria-expanded={isExpanded}
                              aria-label={`${isExpanded ? 'Collapse' : 'Inspect'} ${p.client} ${p.invoiceRef}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleExpand();
                              }}
                              className="p-0.5 rounded text-ink-muted hover:text-ink cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <span>{p.date}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-ink">{p.client}</div>
                          <div className="text-[11.5px] font-mono text-ink-muted">
                            {p.invoiceRef}
                            {p.prcReference ? ` · ${p.prcReference}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <span
                              className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-bold tracking-tight ${mark.bg} ${mark.fg}`}
                            >
                              {mark.code}
                            </span>
                            <span className="text-ink-secondary text-[12.5px]">{p.rail}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="w-[100px]">
                            <SplitBar rules={p.splitSnapshot} compact />
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-[12.5px] font-medium ${
                              p.prcStatus === 'verified' ? 'text-pine' : 'text-amber-ink'
                            }`}
                          >
                            {p.prcStatus === 'verified' ? 'Verified' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular text-ink whitespace-nowrap">
                          {formatForeign(p.grossForeign, p.currency)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular font-semibold text-ink whitespace-nowrap">
                          {formatPkr(grossPkr)}
                        </td>
                        <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onTogglePrc(p.id);
                            }}
                            className="text-[12px] font-medium text-ink-secondary hover:text-pine hover:underline cursor-pointer"
                          >
                            {p.prcStatus === 'verified' ? 'Mark pending' : 'Verify PRC'}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && rowSplit && (
                        <tr className="bg-surface-subtle/60">
                          <td colSpan={8} className="px-6 py-4">
                            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
                              {/* Reconciled 4-bucket inline breakdown */}
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 flex-1 text-[12.5px]">
                                <div>
                                  <div className="text-ink-muted">Tax reserve ({p.splitSnapshot.taxReservePct}%)</div>
                                  <div className="mt-0.5 font-mono tabular font-semibold text-amber-ink">
                                    {formatPkr(rowSplit.taxReservePkr)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-ink-muted">Family pool ({p.splitSnapshot.familySupportPct}%)</div>
                                  <div className="mt-0.5 font-mono tabular font-semibold text-pine">
                                    {formatPkr(rowSplit.familySupportPkr)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-ink-muted">Personal PKR ({p.splitSnapshot.personalPkrPct}%)</div>
                                  <div className="mt-0.5 font-mono tabular font-semibold text-ink">
                                    {formatPkr(rowSplit.personalPkr)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-ink-muted">Retained {p.currency} ({p.splitSnapshot.usdHoldPct}%)</div>
                                  <div className="mt-0.5 font-mono tabular font-semibold text-esfca">
                                    {formatForeign(rowSplit.usdHoldForeign, p.currency)}
                                  </div>
                                </div>
                              </div>

                              {/* Shallow inline e-PRC reference editor (Taste Skill inline pattern) */}
                              <div className="shrink-0 lg:w-[340px] flex flex-col gap-1.5">
                                <label
                                  htmlFor={`inline-prc-${p.id}`}
                                  className="text-[11.5px] font-medium text-ink-secondary"
                                >
                                  Bank e-PRC reference
                                </label>
                                <div className="flex items-center gap-2">
                                  <input
                                    id={`inline-prc-${p.id}`}
                                    type="text"
                                    value={inlinePrcDraft}
                                    onChange={(e) => {
                                      setInlinePrcDraft(e.target.value);
                                      if (inlinePrcError) setInlinePrcError('');
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        if (!inlinePrcDraft.trim()) {
                                          setInlinePrcError('Enter a valid bank e-PRC reference.');
                                          return;
                                        }
                                        onUpdatePrcReference(p.id, inlinePrcDraft.trim());
                                        setExpandedPayoutId(null);
                                        setInlinePrcError('');
                                        document.getElementById(`expand-row-${p.id}`)?.focus();
                                      } else if (e.key === 'Escape') {
                                        e.preventDefault();
                                        setExpandedPayoutId(null);
                                        setInlinePrcError('');
                                        document.getElementById(`expand-row-${p.id}`)?.focus();
                                      }
                                    }}
                                    placeholder="MEZN-PRC-2612-0001"
                                    className={`flex-1 min-w-0 rounded-md border bg-surface px-2.5 py-1.5 font-mono text-[12px] text-ink focus:outline-none ${
                                      inlinePrcError ? 'border-danger' : 'border-line-strong focus:border-pine'
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!inlinePrcDraft.trim()) {
                                        setInlinePrcError('Enter a valid bank e-PRC reference.');
                                        return;
                                      }
                                      onUpdatePrcReference(p.id, inlinePrcDraft.trim());
                                      setExpandedPayoutId(null);
                                      setInlinePrcError('');
                                      document.getElementById(`expand-row-${p.id}`)?.focus();
                                    }}
                                    className="rounded-md bg-pine px-3 py-1.5 text-[12px] font-medium text-white hover:bg-pine-hover cursor-pointer whitespace-nowrap"
                                  >
                                    Save PRC
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExpandedPayoutId(null);
                                      setInlinePrcError('');
                                      document.getElementById(`expand-row-${p.id}`)?.focus();
                                    }}
                                    className="text-[12px] font-medium text-ink-muted hover:text-ink cursor-pointer whitespace-nowrap"
                                  >
                                    Close
                                  </button>
                                </div>
                                {inlinePrcError && (
                                  <div role="alert" className="text-[11px] text-danger">
                                    {inlinePrcError}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center">
                    <p className="text-sm text-ink-secondary">
                      No payouts match the current filters.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setFilters({
                          query: '',
                          currency: 'ALL',
                          prcStatus: 'ALL',
                          rail: 'ALL',
                        })
                      }
                      className="mt-2 text-[13px] font-medium text-pine hover:underline cursor-pointer"
                    >
                      Clear filters
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
            {filtered.rows.length > 0 && (
              <tfoot>
                <tr className="border-t border-line-strong bg-surface-subtle/50 text-[13px] font-semibold text-ink">
                  <td colSpan={5} className="py-3 pl-6 pr-3">
                    Filtered total ({filtered.rows.length} payouts)
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular">
                    {formatUsdShort(filtered.totalUsdEq)} eq
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular">
                    {formatPkr(filtered.totalPkr)}
                  </td>
                  <td className="py-3 pl-3 pr-6" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}
