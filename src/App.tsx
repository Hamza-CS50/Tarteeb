/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import { SEED_WORKSPACE } from './data/seed';
import type {
  AppProfile,
  DisbursementBatch,
  FxRates,
  NavSection,
  PayoutRecord,
  Recipient,
  SplitRules,
  TaxRegime,
  WorkspaceState,
} from './types';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { PaydayRulesView } from './components/PaydayRulesView';
import { DisbursementsView } from './components/DisbursementsView';
import { TaxVaultView } from './components/TaxVaultView';
import { FxStrategyView } from './components/FxStrategyView';
import { RailsCustodyView } from './components/RailsCustodyView';
import { LogPayoutModal } from './components/LogPayoutModal';

const SECTION_META: Record<NavSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'Incoming payout splits, ESFCA reserve, and reconciled ledger',
  },
  rules: {
    title: 'Payday Rules',
    subtitle: 'Automated percentage rules and Section 154A withholding rate',
  },
  disbursements: {
    title: 'Disbursements',
    subtitle: 'One-click Raast, IBAN, JazzCash, and Easypaisa family batches',
  },
  tax: {
    title: 'PSEB Tax Vault',
    subtitle: 'Annual export income register, e-PRC tracker, and FBR summary',
  },
  fx: {
    title: 'FX & Hold Strategy',
    subtitle: 'USD retention planning and PKR exchange-rate sensitivity',
  },
  rails: {
    title: 'Rails & Custody',
    subtitle: 'Non-custodial architecture, sample reference rates, and backups',
  },
};

export default function App() {
  const [state, setState] = useState<WorkspaceState>(() => loadWorkspaceState());
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveWorkspaceState(state);
  }, [state]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }

  const pendingPrcCount = useMemo(
    () =>
      state.payouts.filter(
        (p) => p.fiscalYear === state.selectedFiscalYear && p.prcStatus === 'pending'
      ).length,
    [state.payouts, state.selectedFiscalYear]
  );

  function handleAddPayout(payout: PayoutRecord) {
    setState((prev) => ({
      ...prev,
      selectedFiscalYear: payout.fiscalYear,
      payouts: [payout, ...prev.payouts],
    }));
    setActiveSection('overview');
    showToast(`Recorded ${payout.currency} ${payout.grossForeign.toLocaleString()} from ${payout.client}`);
  }

  function handleTogglePrc(payoutId: string) {
    setState((prev) => ({
      ...prev,
      payouts: prev.payouts.map((p) => {
        if (p.id !== payoutId) return p;
        const nextStatus = p.prcStatus === 'verified' ? 'pending' : 'verified';
        return {
          ...p,
          prcStatus: nextStatus,
          prcReference:
            nextStatus === 'verified'
              ? p.prcReference || `PRC-${p.invoiceRef.slice(-3)}-${String(p.date.replace(/-/g, '').slice(-4))}`
              : undefined,
        };
      }),
    }));
  }

  function handleUpdatePrcReference(payoutId: string, prcRef: string) {
    setState((prev) => ({
      ...prev,
      payouts: prev.payouts.map((p) =>
        p.id === payoutId
          ? { ...p, prcStatus: 'verified', prcReference: prcRef }
          : p
      ),
    }));
    showToast(`Updated e-PRC reference ${prcRef}`);
  }

  function handleSaveRules(
    nextRules: SplitRules,
    nextRegime: TaxRegime,
    nextManualRate: number
  ) {
    setState((prev) => ({
      ...prev,
      rules: nextRules,
      taxRegime: nextRegime,
      manualTaxRatePct: nextManualRate,
    }));
    showToast('Payday split rules saved');
  }

  function handleAddRecipient(recipient: Recipient) {
    setState((prev) => ({
      ...prev,
      recipients: [...prev.recipients, recipient],
    }));
    showToast(`Added recipient ${recipient.name}`);
  }

  function handleUpdateRecipient(recipient: Recipient) {
    setState((prev) => ({
      ...prev,
      recipients: prev.recipients.map((r) => (r.id === recipient.id ? recipient : r)),
    }));
    showToast(`Updated recipient ${recipient.name}`);
  }

  function handleDeleteRecipient(id: string) {
    setState((prev) => ({
      ...prev,
      recipients: prev.recipients.filter((r) => r.id !== id),
    }));
    showToast('Recipient removed');
  }

  function handleToggleRecipientActive(id: string) {
    setState((prev) => ({
      ...prev,
      recipients: prev.recipients.map((r) =>
        r.id === id ? { ...r, active: !r.active } : r
      ),
    }));
  }

  function handleRunBatch(batch: DisbursementBatch, payoutId: string) {
    setState((prev) => ({
      ...prev,
      batches: [batch, ...prev.batches],
      payouts: prev.payouts.map((p) =>
        p.id === payoutId ? { ...p, disbursedBatchId: batch.id } : p
      ),
    }));
    showToast(`Batch settled for ${batch.sourcePayoutRef}`);
  }

  function handleUpdateFxRates(nextRates: FxRates) {
    setState((prev) => ({ ...prev, fxRates: nextRates }));
    showToast(`Updated reference FX: USD ${nextRates.usdToPkr.toFixed(2)}`);
  }

  function handleUpdatePlan(monthlyPlan: AppProfile['monthlyPlan']) {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, monthlyPlan },
    }));
  }

  function handleResetDemo() {
    clearWorkspaceState();
    setState(SEED_WORKSPACE);
    showToast('Sample workspace restored');
  }

  const meta = SECTION_META[activeSection];

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      <Sidebar
        activeSection={activeSection}
        onSelect={(section) => {
          setActiveSection(section);
          window.scrollTo({ top: 0 });
        }}
        profile={state.profile}
        fxRates={state.fxRates}
        pendingPrcCount={pendingPrcCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact sticky top header (60px desktop / 56px mobile) */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 bg-surface/92 backdrop-blur-md border-b border-line px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1.5 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-baseline gap-3 min-w-0">
              <h1 className="text-[17px] sm:text-[18px] font-bold tracking-[-0.02em] text-ink whitespace-nowrap">
                {meta.title}
              </h1>
              <span className="hidden md:inline text-[12.5px] text-ink-muted truncate">
                {state.selectedFiscalYear} · Sample workspace
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLogModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-pine px-4 py-2 text-[13px] font-semibold text-white hover:bg-pine-hover shadow-[0_1px_2px_rgba(11,93,68,0.28)] transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              <span>Log payout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1360px] w-full">
          <p className="mb-5 text-[13px] text-ink-muted no-print">{meta.subtitle}</p>

          {activeSection === 'overview' && (
            <OverviewView
              payouts={state.payouts}
              recipients={state.recipients}
              fxRates={state.fxRates}
              rules={state.rules}
              taxRegime={state.taxRegime}
              manualTaxRatePct={state.manualTaxRatePct}
              selectedFiscalYear={state.selectedFiscalYear}
              onNavigate={setActiveSection}
              onOpenLogPayout={() => setLogModalOpen(true)}
              onTogglePrc={handleTogglePrc}
              onUpdatePrcReference={handleUpdatePrcReference}
            />
          )}

          {activeSection === 'rules' && (
            <PaydayRulesView
              rules={state.rules}
              taxRegime={state.taxRegime}
              manualTaxRatePct={state.manualTaxRatePct}
              fxRates={state.fxRates}
              onSave={handleSaveRules}
            />
          )}

          {activeSection === 'disbursements' && (
            <DisbursementsView
              payouts={state.payouts}
              recipients={state.recipients}
              batches={state.batches}
              senderName={state.profile.fullName}
              selectedFiscalYear={state.selectedFiscalYear}
              onAddRecipient={handleAddRecipient}
              onUpdateRecipient={handleUpdateRecipient}
              onDeleteRecipient={handleDeleteRecipient}
              onToggleRecipientActive={handleToggleRecipientActive}
              onRunBatch={handleRunBatch}
            />
          )}

          {activeSection === 'tax' && (
            <TaxVaultView
              payouts={state.payouts}
              fxRates={state.fxRates}
              taxRegime={state.taxRegime}
              manualTaxRatePct={state.manualTaxRatePct}
              selectedFiscalYear={state.selectedFiscalYear}
              onChangeFiscalYear={(fy) =>
                setState((prev) => ({ ...prev, selectedFiscalYear: fy }))
              }
              onChangeRegime={(regime) =>
                setState((prev) => ({ ...prev, taxRegime: regime }))
              }
              onUpdatePrcReference={handleUpdatePrcReference}
              psebRegNumber={state.profile.psebRegNumber}
              ntnNumber={state.profile.ntnNumber}
            />
          )}

          {activeSection === 'fx' && (
            <FxStrategyView
              payouts={state.payouts}
              fxRates={state.fxRates}
              rules={state.rules}
              selectedFiscalYear={state.selectedFiscalYear}
            />
          )}

          {activeSection === 'rails' && (
            <RailsCustodyView
              rails={state.rails}
              fxRates={state.fxRates}
              profile={state.profile}
              workspaceState={state}
              onUpdateFxRates={handleUpdateFxRates}
              onUpdatePlan={handleUpdatePlan}
              onResetDemo={handleResetDemo}
            />
          )}

          <footer className="mt-8 pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[12px] text-ink-muted no-print">
            <span>
              Tarteeb · Non-custodial cash-flow & tax workspace (simulated data stored locally in browser)
            </span>
            <span>Verify withholding rates and FBR filings with a qualified tax advisor.</span>
          </footer>
        </main>
      </div>

      <LogPayoutModal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        fxRates={state.fxRates}
        rules={state.rules}
        taxRegime={state.taxRegime}
        manualTaxRatePct={state.manualTaxRatePct}
        onSubmit={handleAddPayout}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-md bg-ink px-4 py-2.5 text-[13px] font-medium text-white no-print"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
