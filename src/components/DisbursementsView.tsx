import { useMemo, useState, type FormEvent } from 'react';
import { Check, Copy, MessageSquare, Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import type {
  DisbursementBatch,
  DisbursementItem,
  PayoutRecord,
  Recipient,
  TransferRail,
} from '../types';
import {
  buildWhatsAppReceipt,
  calculateRecipientShares,
  formatPkr,
  roundPkr,
  validateRecipientInput,
} from '../utils/finance';

interface DisbursementsViewProps {
  payouts: PayoutRecord[];
  recipients: Recipient[];
  batches: DisbursementBatch[];
  senderName: string;
  selectedFiscalYear: string;
  onAddRecipient: (recipient: Recipient) => void;
  onUpdateRecipient: (recipient: Recipient) => void;
  onDeleteRecipient: (id: string) => void;
  onToggleRecipientActive: (id: string) => void;
  onRunBatch: (batch: DisbursementBatch, payoutId: string) => void;
}

const EMPTY_FORM = {
  name: '',
  relationship: '',
  rail: 'Raast' as TransferRail,
  handle: '',
  bankName: '',
  allocationMode: 'fixed_pkr' as 'percent' | 'fixed_pkr',
  sharePct: 10,
  fixedPkr: 35000,
  whatsappNumber: '',
  purposeLabel: 'Monthly family support',
};

export function DisbursementsView({
  payouts,
  recipients,
  batches,
  senderName,
  selectedFiscalYear,
  onAddRecipient,
  onUpdateRecipient,
  onDeleteRecipient,
  onToggleRecipientActive,
  onRunBatch,
}: DisbursementsViewProps) {
  const fyPayouts = useMemo(
    () =>
      payouts
        .filter((p) => p.fiscalYear === selectedFiscalYear)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [payouts, selectedFiscalYear]
  );

  const [sourcePayoutId, setSourcePayoutId] = useState<string>(() => {
    const undisbursed = fyPayouts.filter((p) => !p.disbursedBatchId);
    const pool = undisbursed.length > 0 ? undisbursed : fyPayouts;
    const largest = [...pool].sort(
      (a, b) => b.grossForeign * b.fxRateToPkr - a.grossForeign * a.fxRateToPkr
    )[0];
    return largest?.id ?? '';
  });

  const sourcePayout = useMemo(
    () => fyPayouts.find((p) => p.id === sourcePayoutId) ?? fyPayouts[0] ?? null,
    [fyPayouts, sourcePayoutId]
  );

  const familyBudgetPkr = sourcePayout
    ? roundPkr(
        (sourcePayout.grossForeign *
          sourcePayout.fxRateToPkr *
          sourcePayout.splitSnapshot.familySupportPct) /
          100
      )
    : 0;

  const shares = useMemo(
    () => calculateRecipientShares(familyBudgetPkr, recipients),
    [familyBudgetPkr, recipients]
  );

  // Modal state: Add / Edit Recipient
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Confirm batch modal
  const [batchConfirmOpen, setBatchConfirmOpen] = useState(false);

  // Receipt modal
  const [receiptState, setReceiptState] = useState<{
    item: DisbursementItem;
    batchRef: string;
    dateStr: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function openAddModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setModalOpen(true);
  }

  function openEditModal(recipient: Recipient) {
    setEditingId(recipient.id);
    setForm({
      name: recipient.name,
      relationship: recipient.relationship,
      rail: recipient.rail,
      handle: recipient.handle,
      bankName: recipient.bankName ?? '',
      allocationMode: recipient.allocationMode,
      sharePct: recipient.sharePct,
      fixedPkr: recipient.fixedPkr,
      whatsappNumber: recipient.whatsappNumber,
      purposeLabel: recipient.purposeLabel,
    });
    setFormErrors({});
    setModalOpen(true);
  }

  function handleSaveRecipient(e: FormEvent) {
    e.preventDefault();
    const errors = validateRecipientInput({
      name: form.name,
      rail: form.rail,
      handle: form.handle,
      allocationMode: form.allocationMode,
      sharePct: Number(form.sharePct),
      fixedPkr: Number(form.fixedPkr),
      whatsappNumber: form.whatsappNumber,
    });
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const payload: Recipient = {
      id: editingId ?? `rec-${Date.now()}`,
      name: form.name.trim(),
      relationship: form.relationship.trim() || 'Family',
      rail: form.rail,
      handle: form.handle.trim(),
      bankName: form.bankName.trim() || undefined,
      allocationMode: form.allocationMode,
      sharePct: form.allocationMode === 'percent' ? Number(form.sharePct) : 0,
      fixedPkr: form.allocationMode === 'fixed_pkr' ? roundPkr(Number(form.fixedPkr)) : 0,
      whatsappNumber: form.whatsappNumber.trim() || form.handle.trim(),
      purposeLabel: form.purposeLabel.trim() || 'Monthly family support',
      active: editingId
        ? recipients.find((r) => r.id === editingId)?.active ?? true
        : true,
    };

    if (editingId) {
      onUpdateRecipient(payload);
    } else {
      onAddRecipient(payload);
    }
    setModalOpen(false);
  }

  function executeBatch() {
    if (!sourcePayout || shares.items.length === 0) return;
    const today = '2026-12-24';
    const batchId = `batch-${Date.now()}`;
    const items: DisbursementItem[] = shares.items.map(({ recipient, amountPkr }, idx) => {
      const prefix =
        recipient.rail === 'Raast'
          ? 'RAAST'
          : recipient.rail === 'JazzCash'
            ? 'JC'
            : recipient.rail === 'Easypaisa'
              ? 'EP'
              : 'IBFT';
      return {
        recipientId: recipient.id,
        recipientName: recipient.name,
        rail: recipient.rail,
        handle: recipient.handle,
        purposeLabel: recipient.purposeLabel,
        amountPkr,
        whatsappNumber: recipient.whatsappNumber,
        referenceId: `${prefix}-2612-${String(4100 + idx * 137)}`,
      };
    });

    const batch: DisbursementBatch = {
      id: batchId,
      date: today,
      sourcePayoutRef: sourcePayout.invoiceRef,
      totalPkr: shares.distributedTotalPkr,
      status: 'settled',
      items,
    };

    onRunBatch(batch, sourcePayout.id);
    setBatchConfirmOpen(false);
    if (items[0]) {
      setReceiptState({
        item: items[0],
        batchRef: sourcePayout.invoiceRef,
        dateStr: today,
      });
    }
  }

  async function copyReceipt(text: string, id: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard API may fail in restricted sandboxes; visual text remains selectable
    }
  }

  const receiptText = receiptState
    ? buildWhatsAppReceipt(
        receiptState.item,
        senderName,
        receiptState.batchRef,
        receiptState.dateStr
      )
    : '';

  const utilizationPct =
    familyBudgetPkr > 0
      ? Math.min(100, (shares.distributedTotalPkr / familyBudgetPkr) * 100)
      : 0;

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Batch Source & Reconciliation Header Sheet */}
      <section className="card-elevated rounded-xl overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 px-6 py-5 border-b border-line">
          <div className="space-y-1">
            <h2 className="text-[15px] font-semibold tracking-tight text-ink">
              Monthly family disbursement batch
            </h2>
            <p className="text-[12.5px] text-ink-muted">
              Distributes your family pool across Raast, IBAN, JazzCash, and Easypaisa with ready-to-send WhatsApp receipts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              aria-label="Select source payout"
              value={sourcePayout?.id ?? ''}
              onChange={(e) => setSourcePayoutId(e.target.value)}
              className="rounded-md border border-line-strong bg-surface px-3 py-2 text-[12.5px] text-ink focus:border-pine focus:outline-none max-w-[260px]"
            >
              {fyPayouts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.invoiceRef} · {p.client.slice(0, 18)}
                  {p.disbursedBatchId ? ' (Sent)' : ''}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3.5 py-2 text-[12.5px] font-medium text-ink-secondary hover:bg-surface-subtle transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add recipient</span>
            </button>

            <button
              type="button"
              disabled={
                !sourcePayout ||
                shares.items.length === 0 ||
                shares.overBudgetByPkr > 0 ||
                Boolean(sourcePayout.disbursedBatchId)
              }
              onClick={() => setBatchConfirmOpen(true)}
              className="rounded-md bg-pine px-4 py-2 text-[12.5px] font-medium text-white hover:bg-pine-hover disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              {sourcePayout?.disbursedBatchId ? 'Batch already settled' : 'Run simulated batch'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line px-6 py-4">
          <div className="py-2 sm:py-0 sm:pr-6">
            <div className="text-[12px] text-ink-muted">Source family pool</div>
            <div className="mt-1 font-mono tabular text-[19px] font-semibold text-ink">
              {formatPkr(familyBudgetPkr)}
            </div>
            <div className="mt-0.5 text-[11.5px] text-ink-muted">
              {sourcePayout
                ? `${sourcePayout.splitSnapshot.familySupportPct}% of ${sourcePayout.invoiceRef}`
                : 'No payout selected'}
            </div>
          </div>

          <div className="py-2 sm:py-0 sm:px-6">
            <div className="text-[12px] text-ink-muted">Scheduled total</div>
            <div className="mt-1 font-mono tabular text-[19px] font-semibold text-pine">
              {formatPkr(shares.distributedTotalPkr)}
            </div>
            <div className="mt-0.5 text-[11.5px] text-ink-muted">
              {shares.items.length} active recipients · fixed {formatPkr(shares.fixedTotalPkr)}
            </div>
          </div>

          <div className="py-2 sm:py-0 sm:pl-6">
            <div className="text-[12px] text-ink-muted">Pool variance</div>
            <div
              className={`mt-1 font-mono tabular text-[19px] font-semibold ${
                shares.overBudgetByPkr > 0 ? 'text-danger' : 'text-ink'
              }`}
            >
              {shares.overBudgetByPkr > 0
                ? `-${formatPkr(shares.overBudgetByPkr)}`
                : formatPkr(shares.unallocatedRemainderPkr)}
            </div>
            <div className="mt-0.5 text-[11.5px] text-ink-muted">
              {shares.overBudgetByPkr > 0
                ? 'Fixed allowances exceed family pool'
                : 'Unallocated buffer stays in PKR wallet'}
            </div>
          </div>
        </div>
        <div className="px-6 pb-4">
          <div className="h-2 w-full rounded-full bg-surface-subtle overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                shares.overBudgetByPkr > 0 ? 'bg-danger' : 'bg-pine'
              }`}
              style={{ width: `${utilizationPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Recipients Table */}
      <section className="card-elevated rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-line">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">
            Saved payout schedule
          </h2>
          <span className="text-[12px] text-ink-muted font-mono tabular">
            Pct share sum: {shares.percentAllocatedTotal.toFixed(1)}%
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-surface-subtle/60 text-[12px] font-medium text-ink-muted">
                <th className="py-2.5 pl-6 pr-3 font-medium">Recipient</th>
                <th className="py-2.5 px-3 font-medium">Rail & destination</th>
                <th className="py-2.5 px-3 font-medium">Rule</th>
                <th className="py-2.5 px-3 font-medium text-right">Next transfer</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 pl-3 pr-6 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-[13px]">
              {recipients.length > 0 ? (
                recipients.map((rec) => {
                  const shareItem = shares.items.find((i) => i.recipient.id === rec.id);
                  return (
                    <tr
                      key={rec.id}
                      className={`hover:bg-surface-subtle/60 transition-colors ${
                        !rec.active ? 'opacity-60' : ''
                      }`}
                    >
                      <td className="py-3 pl-6 pr-3">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-pine-soft text-pine text-[11.5px] font-bold shrink-0">
                            {rec.name
                              .split(' ')
                              .map((w) => w[0])
                              .join('')
                              .slice(0, 2)}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-ink truncate">{rec.name}</div>
                            <div className="text-[11.5px] text-ink-muted truncate">
                              {rec.relationship} · {rec.purposeLabel}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-ink-secondary font-medium">{rec.rail}</div>
                        <div className="text-[11.5px] font-mono tabular text-ink-muted">
                          {rec.handle}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular text-ink-secondary whitespace-nowrap">
                        {rec.allocationMode === 'fixed_pkr'
                          ? `${formatPkr(rec.fixedPkr)} fixed`
                          : `${rec.sharePct}% of remainder`}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular font-medium text-ink whitespace-nowrap">
                        {rec.active && shareItem ? formatPkr(shareItem.amountPkr) : 'Paused'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleRecipientActive(rec.id)}
                          className={`text-[12px] font-medium hover:underline cursor-pointer ${
                            rec.active ? 'text-pine' : 'text-ink-muted'
                          }`}
                        >
                          {rec.active ? 'Active' : 'Paused'}
                        </button>
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Preview WhatsApp receipt for ${rec.name}`}
                            title="Preview WhatsApp receipt"
                            onClick={() =>
                              setReceiptState({
                                item: {
                                  recipientId: rec.id,
                                  recipientName: rec.name,
                                  rail: rec.rail,
                                  handle: rec.handle,
                                  purposeLabel: rec.purposeLabel,
                                  amountPkr: shareItem?.amountPkr ?? rec.fixedPkr,
                                  whatsappNumber: rec.whatsappNumber,
                                  referenceId: `PREVIEW-${rec.id.slice(-4).toUpperCase()}`,
                                },
                                batchRef: sourcePayout?.invoiceRef ?? 'NEXT-BATCH',
                                dateStr: '2026-12-24',
                              })
                            }
                            className="p-1.5 rounded-md text-ink-muted hover:text-pine hover:bg-pine-soft transition-colors cursor-pointer"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Edit ${rec.name}`}
                            onClick={() => openEditModal(rec)}
                            className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${rec.name}`}
                            onClick={() => onDeleteRecipient(rec.id)}
                            className="p-1.5 rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center">
                    <p className="text-sm text-ink-secondary">
                      No family recipients added yet.
                    </p>
                    <button
                      type="button"
                      onClick={openAddModal}
                      className="mt-3 rounded-md bg-pine px-4 py-2 text-[13px] font-medium text-white hover:bg-pine-hover cursor-pointer"
                    >
                      Add first recipient
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Settled Batch History */}
      <section className="rounded-lg bg-surface border border-line">
        <div className="px-6 py-4 border-b border-line">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">
            Disbursement history
          </h2>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            Simulated non-custodial batch records. Open any transfer to copy its WhatsApp receipt.
          </p>
        </div>

        <div className="divide-y divide-line">
          {batches.length > 0 ? (
            batches.map((batch) => (
              <div key={batch.id} className="px-6 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                  <div className="text-[13.5px] font-semibold text-ink">
                    <span className="font-mono">{batch.sourcePayoutRef}</span>
                    <span className="mx-2 text-ink-muted font-normal" aria-hidden="true">·</span>
                    <span className="font-normal text-ink-secondary font-mono tabular">
                      {batch.date}
                    </span>
                    <span className="mx-2 text-ink-muted font-normal" aria-hidden="true">·</span>
                    <span className="font-normal text-pine text-[12.5px]">Settled (simulated)</span>
                  </div>
                  <div className="font-mono tabular text-[13.5px] font-semibold text-ink">
                    {formatPkr(batch.totalPkr)}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 divide-y md:divide-y-0 divide-line text-[12.5px]">
                  {batch.items.map((item) => (
                    <div
                      key={item.referenceId}
                      className="flex items-center justify-between gap-3 py-2 border-t border-line first:border-t-0 md:first:border-t"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-ink truncate">{item.recipientName}</div>
                        <div className="text-ink-muted font-mono tabular text-[11.5px] truncate">
                          {item.rail} · {item.referenceId}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono tabular text-ink">
                          {formatPkr(item.amountPkr)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setReceiptState({
                              item,
                              batchRef: batch.sourcePayoutRef,
                              dateStr: batch.date,
                            })
                          }
                          className="text-[12px] font-medium text-pine hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Receipt
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="px-6 py-8 text-center text-sm text-ink-muted">
              No disbursement batches recorded yet.
            </div>
          )}
        </div>
      </section>

      {/* Add/Edit Recipient Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit family recipient' : 'Add family recipient'}
        subtitle="Supports Pakistani 24-character IBANs, Raast mobile IDs, JazzCash, and Easypaisa."
      >
        <form onSubmit={handleSaveRecipient} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rec-name" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Full name
              </label>
              <input
                id="rec-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Khala Zubeda"
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-pine focus:outline-none"
              />
              {formErrors.name && (
                <p className="mt-1 text-[11.5px] text-danger">{formErrors.name}</p>
              )}
            </div>

            <div>
              <label htmlFor="rec-rel" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Relationship
              </label>
              <input
                id="rec-rel"
                type="text"
                value={form.relationship}
                onChange={(e) => setForm((f) => ({ ...f, relationship: e.target.value }))}
                placeholder="e.g. Mother, Sibling"
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-pine focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="rec-rail" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Transfer rail
              </label>
              <select
                id="rec-rail"
                value={form.rail}
                onChange={(e) => setForm((f) => ({ ...f, rail: e.target.value as TransferRail }))}
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-pine focus:outline-none"
              >
                <option value="Raast">Raast</option>
                <option value="IBAN">Bank IBAN</option>
                <option value="JazzCash">JazzCash</option>
                <option value="Easypaisa">Easypaisa</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="rec-handle" className="block text-xs font-medium text-ink-secondary mb-1.5">
                {form.rail === 'JazzCash' || form.rail === 'Easypaisa'
                  ? 'Mobile wallet number (03XX-XXXXXXX)'
                  : 'Pakistani IBAN (PK...) or Raast mobile ID'}
              </label>
              <input
                id="rec-handle"
                type="text"
                value={form.handle}
                onChange={(e) => setForm((f) => ({ ...f, handle: e.target.value }))}
                placeholder={
                  form.rail === 'JazzCash' || form.rail === 'Easypaisa'
                    ? '0345-5550192'
                    : 'PK36MEZN0002190104558891'
                }
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 font-mono text-sm text-ink focus:border-pine focus:outline-none"
              />
              {formErrors.handle && (
                <p className="mt-1 text-[11.5px] text-danger">{formErrors.handle}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rec-mode" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Allocation type
              </label>
              <select
                id="rec-mode"
                value={form.allocationMode}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    allocationMode: e.target.value as 'percent' | 'fixed_pkr',
                  }))
                }
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-pine focus:outline-none"
              >
                <option value="fixed_pkr">Fixed monthly PKR</option>
                <option value="percent">% of remaining family pool</option>
              </select>
            </div>

            <div>
              <label htmlFor="rec-alloc-val" className="block text-xs font-medium text-ink-secondary mb-1.5">
                {form.allocationMode === 'fixed_pkr' ? 'Monthly PKR amount' : 'Share percentage (%)'}
              </label>
              <input
                id="rec-alloc-val"
                type="number"
                min="0"
                step={form.allocationMode === 'fixed_pkr' ? 500 : 1}
                value={form.allocationMode === 'fixed_pkr' ? form.fixedPkr : form.sharePct}
                onChange={(e) =>
                  setForm((f) =>
                    f.allocationMode === 'fixed_pkr'
                      ? { ...f, fixedPkr: Number(e.target.value) }
                      : { ...f, sharePct: Number(e.target.value) }
                  )
                }
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 font-mono tabular text-sm text-ink focus:border-pine focus:outline-none"
              />
              {formErrors.allocation && (
                <p className="mt-1 text-[11.5px] text-danger">{formErrors.allocation}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rec-wa" className="block text-xs font-medium text-ink-secondary mb-1.5">
                WhatsApp number for receipt
              </label>
              <input
                id="rec-wa"
                type="text"
                value={form.whatsappNumber}
                onChange={(e) => setForm((f) => ({ ...f, whatsappNumber: e.target.value }))}
                placeholder="+923455550192"
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 font-mono text-sm text-ink focus:border-pine focus:outline-none"
              />
              {formErrors.whatsappNumber && (
                <p className="mt-1 text-[11.5px] text-danger">{formErrors.whatsappNumber}</p>
              )}
            </div>

            <div>
              <label htmlFor="rec-purpose" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Transfer label / purpose
              </label>
              <input
                id="rec-purpose"
                type="text"
                value={form.purposeLabel}
                onChange={(e) => setForm((f) => ({ ...f, purposeLabel: e.target.value }))}
                placeholder="Household allowance"
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-pine focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-line">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-line-strong bg-surface px-4 py-2 text-[13px] font-medium text-ink-secondary hover:bg-surface-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-pine px-4 py-2 text-[13px] font-medium text-white hover:bg-pine-hover cursor-pointer"
            >
              {editingId ? 'Save recipient' : 'Add recipient'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Batch Execution Modal */}
      <Modal
        open={batchConfirmOpen}
        onClose={() => setBatchConfirmOpen(false)}
        title="Confirm simulated Raast batch"
        subtitle={
          sourcePayout
            ? `Sourced from ${sourcePayout.invoiceRef} (${sourcePayout.client}). No real funds move in this workspace.`
            : undefined
        }
      >
        <div className="space-y-4">
          <div className="divide-y divide-line border-y border-line text-[13px]">
            {shares.items.map(({ recipient, amountPkr }) => (
              <div key={recipient.id} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-medium text-ink">{recipient.name}</div>
                  <div className="text-[11.5px] font-mono text-ink-muted">
                    {recipient.rail} · {recipient.handle}
                  </div>
                </div>
                <div className="font-mono tabular font-medium text-ink">
                  {formatPkr(amountPkr)}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-[14px] font-semibold text-ink">
            <span>Total batch amount</span>
            <span className="font-mono tabular text-pine">
              {formatPkr(shares.distributedTotalPkr)}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setBatchConfirmOpen(false)}
              className="rounded-md border border-line-strong bg-surface px-4 py-2 text-[13px] font-medium text-ink-secondary hover:bg-surface-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={executeBatch}
              className="rounded-md bg-pine px-4 py-2 text-[13px] font-medium text-white hover:bg-pine-hover cursor-pointer"
            >
              Confirm & generate receipts
            </button>
          </div>
        </div>
      </Modal>

      {/* WhatsApp Receipt Preview Modal (authentic phone-bubble presentation) */}
      <Modal
        open={Boolean(receiptState)}
        onClose={() => setReceiptState(null)}
        title="WhatsApp transfer receipt"
        subtitle={
          receiptState
            ? `Prepared for ${receiptState.item.recipientName} (${receiptState.item.whatsappNumber})`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        {receiptState && (
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-line shadow-sm">
              <div className="bg-[#075e54] px-4 py-2.5 text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold">
                    {receiptState.item.recipientName
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)}
                  </span>
                  <div className="leading-tight">
                    <div className="text-[13px] font-semibold">
                      {receiptState.item.recipientName}
                    </div>
                    <div className="text-[10.5px] text-white/75 font-mono">
                      {receiptState.item.whatsappNumber}
                    </div>
                  </div>
                </div>
                <span className="text-[10.5px] text-white/75">WhatsApp preview</span>
              </div>

              <div className="bg-[#ece5dd] p-3">
                <div className="ml-auto max-w-[95%] rounded-lg rounded-tr-none bg-[#dcf8c6] px-3.5 py-2 shadow-[0_1px_1px_rgba(0,0,0,0.08)]">
                  <pre className="whitespace-pre-wrap font-sans text-[12px] leading-[1.45] text-[#111b21]">
                    {receiptText}
                  </pre>
                  <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#5c6d63] font-mono">
                    <span>{receiptState.dateStr}</span>
                    <span aria-hidden="true">✓✓</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => copyReceipt(receiptText, receiptState.item.referenceId)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-pine px-4 py-2 text-[13px] font-semibold text-white hover:bg-pine-hover cursor-pointer"
              >
                {copiedId === receiptState.item.referenceId ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy WhatsApp text</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
