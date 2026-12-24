import { useState, type FormEvent } from 'react';
import { Check, Download, RotateCcw } from 'lucide-react';
import type { AppProfile, ConnectedRail, FxRates, WorkspaceState } from '../types';

interface RailsCustodyViewProps {
  rails: ConnectedRail[];
  fxRates: FxRates;
  profile: AppProfile;
  workspaceState: WorkspaceState;
  onUpdateFxRates: (nextRates: FxRates) => void;
  onUpdatePlan: (plan: AppProfile['monthlyPlan']) => void;
  onResetDemo: () => void;
}

export function RailsCustodyView({
  rails,
  fxRates,
  profile,
  workspaceState,
  onUpdateFxRates,
  onUpdatePlan,
  onResetDemo,
}: RailsCustodyViewProps) {
  const [usdInput, setUsdInput] = useState(String(fxRates.usdToPkr));
  const [eurInput, setEurInput] = useState(String(fxRates.eurToPkr));
  const [rateSaved, setRateSaved] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);

  function handleSaveRates(e: FormEvent) {
    e.preventDefault();
    const nextUsd = parseFloat(usdInput);
    const nextEur = parseFloat(eurInput);
    if (!Number.isFinite(nextUsd) || nextUsd < 50 || !Number.isFinite(nextEur) || nextEur < 50) {
      return;
    }
    onUpdateFxRates({
      usdToPkr: Math.round(nextUsd * 100) / 100,
      eurToPkr: Math.round(nextEur * 100) / 100,
      eurToUsd: Math.round((nextEur / nextUsd) * 10000) / 10000,
      updatedLabel: 'Manual reference override · local session',
    });
    setRateSaved(true);
    window.setTimeout(() => setRateSaved(false), 2000);
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(workspaceState, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tarteeb-workspace-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Non-custodial Flow Architecture */}
      <section className="treasury-surface rounded-xl text-white relative overflow-hidden p-6">
        <div className="obsidian-grid pointer-events-none absolute inset-0 opacity-45" aria-hidden="true" />
        <div className="relative z-10">
          <h2 className="text-[16.5px] font-semibold tracking-tight text-white">
            Non-custodial workflow architecture
          </h2>
          <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-[#b4d1c7]">
            Tarteeb never holds user funds directly. It sits as a rule engine and sub-ledger above your existing international receiving accounts, SBP-regulated Freelancer ESFCA bank account, and a licensed Pakistani EMI partner for Raast family disbursements.
          </p>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="rounded-lg border border-white/12 bg-white/[0.06] p-4">
              <div className="text-[11.5px] font-medium text-[#6ee7b7]">Stage 1 · Inbound</div>
              <div className="mt-1 text-[14px] font-semibold text-white">
                Payoneer · Wise · SWIFT
              </div>
              <p className="mt-1 text-[12px] text-[#b4d1c7]">
                Funds settle directly into your own accounts. Tarteeb tracks invoice references and e-PRC reminders.
              </p>
            </div>
            <div className="rounded-lg border border-white/12 bg-white/[0.06] p-4">
              <div className="text-[11.5px] font-medium text-[#7dd3fc]">Stage 2 · Custody & FX</div>
              <div className="mt-1 text-[14px] font-semibold text-white">
                Freelancer ESFCA Bank
              </div>
              <p className="mt-1 text-[12px] text-[#b4d1c7]">
                Retained USD/EUR stays with your SBP-regulated bank (up to 50%). Tax reserve is tracked in a dedicated sub-ledger.
              </p>
            </div>
            <div className="rounded-lg border border-white/12 bg-white/[0.06] p-4">
              <div className="text-[11.5px] font-medium text-[#fcd34d]">Stage 3 · Local Payout</div>
              <div className="mt-1 text-[14px] font-semibold text-white">
                Partner EMI · Raast
              </div>
              <p className="mt-1 text-[12px] text-[#b4d1c7]">
                Upon your approval, a licensed EMI dispatches labeled Raast, JazzCash, and Easypaisa transfers with WhatsApp receipts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Connected Rails Grid */}
      <section className="card-elevated rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-line">
          <h2 className="text-[15.5px] font-semibold tracking-tight text-ink">
            Linked payment rails (sample simulation)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-line">
          {rails.map((rail) => {
            const initials = rail.name
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0])
              .join('');
            return (
              <div key={rail.id} className="bg-surface p-5 sm:p-6 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-pine-soft text-pine text-[12px] font-bold shrink-0">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-ink">{rail.name}</div>
                      <div className="text-[12px] text-ink-muted">
                        {rail.category} · <span className="font-mono">{rail.currency}</span>
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11.5px] font-medium text-pine whitespace-nowrap">
                    Simulated link
                  </span>
                </div>
                <p className="text-[12.5px] text-ink-secondary leading-relaxed">{rail.custodyNote}</p>
                <div className="pt-2.5 border-t border-line flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-ink-muted">
                  <span className="font-mono">{rail.accountMask}</span>
                  <span>{rail.feeNote}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Reference FX Rates + Plan / Workspace Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="card-elevated rounded-xl p-6">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">
            Sample FX reference rates
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            Adjust reference rates used for new payout simulations and valuation curves.
          </p>

          <form onSubmit={handleSaveRates} className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="ref-usd" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  USD to PKR
                </label>
                <input
                  id="ref-usd"
                  type="number"
                  step="0.05"
                  min="50"
                  value={usdInput}
                  onChange={(e) => setUsdInput(e.target.value)}
                  className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 font-mono tabular text-sm text-ink focus:border-pine focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="ref-eur" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  EUR to PKR
                </label>
                <input
                  id="ref-eur"
                  type="number"
                  step="0.05"
                  min="50"
                  value={eurInput}
                  onChange={(e) => setEurInput(e.target.value)}
                  className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 font-mono tabular text-sm text-ink focus:border-pine focus:outline-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-pine font-medium flex items-center gap-1">
                {rateSaved && (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Reference rates updated</span>
                  </>
                )}
              </span>
              <button
                type="submit"
                className="rounded-md bg-pine px-4 py-2 text-[13px] font-medium text-white hover:bg-pine-hover cursor-pointer"
              >
                Update rates
              </button>
            </div>
          </form>
        </section>

        <section className="card-elevated rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-ink">
              Subscription model & data control
            </h2>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">
              Flat SaaS monetization with zero FX spread competition.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="SaaS plan">
            {[
              {
                id: 'Standard ($12/mo)' as const,
                detail: 'Rules, Raast scheduling, WhatsApp receipts & tax vault',
              },
              {
                id: 'Solo Filing ($15/mo)' as const,
                detail: 'Includes annual partner CA firm FBR return handoff',
              },
            ].map((plan) => {
              const selected = profile.monthlyPlan === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onUpdatePlan(plan.id)}
                  className={`rounded-md border p-3 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-pine bg-pine-soft text-pine'
                      : 'border-line-strong bg-surface text-ink-secondary hover:bg-surface-subtle'
                  }`}
                >
                  <div className="text-[13px] font-semibold">{plan.id}</div>
                  <div className="mt-1 text-[11.5px] opacity-85">{plan.detail}</div>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-line flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3.5 py-2 text-[12.5px] font-medium text-ink-secondary hover:bg-surface-subtle cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON backup</span>
            </button>

            {resetConfirm ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetDemo();
                    setResetConfirm(false);
                  }}
                  className="rounded-md bg-danger px-3.5 py-2 text-[12.5px] font-medium text-white hover:opacity-90 cursor-pointer"
                >
                  Confirm reset
                </button>
                <button
                  type="button"
                  onClick={() => setResetConfirm(false)}
                  className="text-[12.5px] font-medium text-ink-secondary hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setResetConfirm(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3.5 py-2 text-[12.5px] font-medium text-danger hover:bg-danger-soft cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset sample data</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
