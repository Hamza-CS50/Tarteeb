import type {
  CurrencyCode,
  DisbursementItem,
  FxRates,
  LedgerFilters,
  PayoutRecord,
  PayoutSplitBreakdown,
  Recipient,
  SplitRules,
  TaxRegime,
} from '../types';

export const SBP_ESFCA_RETENTION_LIMIT_PCT = 50;

export const STATUTORY_RATES: Record<Exclude<TaxRegime, 'manual'>, number> = {
  pseb_registered: 0.25,
  non_pseb_export: 1.0,
};

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundPkr(value: number): number {
  return Math.round(value);
}

export function getFxRateToPkr(currency: CurrencyCode, fxRates: FxRates): number {
  return currency === 'EUR' ? fxRates.eurToPkr : fxRates.usdToPkr;
}

export function getEffectiveTaxRatePct(
  regime: TaxRegime,
  manualTaxRatePct = 0.25
): number {
  if (regime === 'manual') {
    return Math.max(0, Math.min(35, Number.isFinite(manualTaxRatePct) ? manualTaxRatePct : 0));
  }
  return STATUTORY_RATES[regime];
}

export function getFiscalYearFromDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return 'FY 2026-27';
  }
  const year = parts[0];
  const month = parts[1];
  // Pakistan fiscal year runs July 1 to June 30
  if (month >= 7) {
    return `FY ${year}-${String((year + 1) % 100).padStart(2, '0')}`;
  }
  return `FY ${year - 1}-${String(year % 100).padStart(2, '0')}`;
}

export interface RuleValidationResult {
  totalPct: number;
  isValid: boolean;
  deltaPct: number;
  errors: string[];
  warnings: string[];
}

export function validateSplitRules(
  rules: SplitRules,
  taxRegime: TaxRegime,
  manualTaxRatePct = 0.25
): RuleValidationResult {
  const entries: Array<[string, number]> = [
    ['Tax reserve', rules.taxReservePct],
    ['Family support', rules.familySupportPct],
    ['Personal PKR expenses', rules.personalPkrPct],
    ['Held USD reserve', rules.usdHoldPct],
  ];

  const errors: string[] = [];
  const warnings: string[] = [];

  for (const [label, val] of entries) {
    if (!Number.isFinite(val)) {
      errors.push(`${label} must be a valid number.`);
    } else if (val < 0) {
      errors.push(`${label} cannot be negative.`);
    } else if (val > 100) {
      errors.push(`${label} cannot exceed 100%.`);
    }
  }

  const totalPct = round2(
    rules.taxReservePct +
      rules.familySupportPct +
      rules.personalPkrPct +
      rules.usdHoldPct
  );
  const deltaPct = round2(100 - totalPct);

  if (Math.abs(deltaPct) > 0.01) {
    const direction = deltaPct > 0 ? 'under' : 'over';
    errors.push(
      `Split percentages total ${totalPct.toFixed(2)}% (${Math.abs(deltaPct).toFixed(2)}% ${direction} 100%).`
    );
  }

  if (rules.usdHoldPct > SBP_ESFCA_RETENTION_LIMIT_PCT) {
    warnings.push(
      `Held foreign currency (${rules.usdHoldPct.toFixed(1)}%) exceeds SBP's ${SBP_ESFCA_RETENTION_LIMIT_PCT}% ESFCA retention ceiling for IT exporters. Confirm with your bank before holding above ${SBP_ESFCA_RETENTION_LIMIT_PCT}%.`
    );
  }

  const statutory = getEffectiveTaxRatePct(taxRegime, manualTaxRatePct);
  if (rules.taxReservePct < statutory) {
    warnings.push(
      `Tax reserve (${rules.taxReservePct.toFixed(2)}%) is below your active ${statutory.toFixed(2)}% withholding rate. You will face a shortfall at filing.`
    );
  }

  return {
    totalPct,
    isValid: errors.length === 0,
    deltaPct,
    errors,
    warnings,
  };
}

export function rebalanceRules(
  rules: SplitRules,
  targetKey: keyof SplitRules = 'personalPkrPct'
): SplitRules {
  const keys: Array<keyof SplitRules> = [
    'taxReservePct',
    'familySupportPct',
    'personalPkrPct',
    'usdHoldPct',
  ];
  const otherSum = keys
    .filter((k) => k !== targetKey)
    .reduce((sum, k) => sum + Math.max(0, rules[k]), 0);

  const nextVal = round2(Math.max(0, 100 - otherSum));
  return {
    ...rules,
    [targetKey]: nextVal,
  };
}

/**
 * Exact reconciliation split calculator.
 * All PKR buckets are rounded to whole rupees, with any 1–2 PKR rounding drift
 * absorbed strictly by personalPkr so bucket sum === grossPkr identically.
 */
export function calculateSplit(
  grossForeign: number,
  currency: CurrencyCode,
  fxRates: FxRates,
  rules: SplitRules,
  taxRegime: TaxRegime,
  manualTaxRatePct = 0.25
): PayoutSplitBreakdown {
  const safeGross = Math.max(0, Number.isFinite(grossForeign) ? grossForeign : 0);
  const fxRateToPkr = getFxRateToPkr(currency, fxRates);
  const grossPkr = roundPkr(safeGross * fxRateToPkr);

  const taxReservePkr = roundPkr((grossPkr * rules.taxReservePct) / 100);
  const familySupportPkr = roundPkr((grossPkr * rules.familySupportPct) / 100);
  const usdHoldPkr = roundPkr((grossPkr * rules.usdHoldPct) / 100);
  const personalPkr = grossPkr - taxReservePkr - familySupportPkr - usdHoldPkr;

  const usdRate = fxRates.usdToPkr || 1;
  const usdHoldForeign = round2((safeGross * rules.usdHoldPct) / 100);
  const statutoryTaxPct = getEffectiveTaxRatePct(taxRegime, manualTaxRatePct);
  const statutoryTaxPkr = roundPkr((grossPkr * statutoryTaxPct) / 100);

  return {
    grossForeign: round2(safeGross),
    currency,
    fxRateToPkr,
    grossPkr,
    taxReservePct: rules.taxReservePct,
    taxReservePkr,
    taxReserveUsdEq: round2(taxReservePkr / usdRate),
    familySupportPct: rules.familySupportPct,
    familySupportPkr,
    familySupportUsdEq: round2(familySupportPkr / usdRate),
    personalPkrPct: rules.personalPkrPct,
    personalPkr,
    personalUsdEq: round2(personalPkr / usdRate),
    usdHoldPct: rules.usdHoldPct,
    usdHoldPkr,
    usdHoldForeign,
    usdHoldUsdEq: round2(usdHoldPkr / usdRate),
    statutoryTaxPct,
    statutoryTaxPkr,
    taxBufferSurplusPkr: taxReservePkr - statutoryTaxPkr,
  };
}

export interface TaxVaultSummary {
  fiscalYear: string;
  payoutCount: number;
  grossExportPkr: number;
  grossExportUsdEq: number;
  verifiedPrcPkr: number;
  pendingPrcPkr: number;
  pendingPrcCount: number;
  activeRegimeRatePct: number;
  taxOwedPkr: number;
  taxReservedPkr: number;
  taxSurplusOrShortfallPkr: number;
  psebTaxPkr: number;
  nonPsebTaxPkr: number;
  standardLocalBenchmarkPkr: number;
  psebSavingsVsNonPsebPkr: number;
  effectiveSavingsVsLocalPkr: number;
}

/**
 * Estimates Pakistan FY salaried/AOP benchmark tax strictly for side-by-side
 * educational comparison against Section 154A final IT export tax rates.
 */
export function estimateStandardLocalTaxBenchmarkPkr(annualPkr: number): number {
  if (annualPkr <= 600_000) return 0;
  if (annualPkr <= 1_200_000) return roundPkr((annualPkr - 600_000) * 0.05);
  if (annualPkr <= 2_200_000) return roundPkr(30_000 + (annualPkr - 1_200_000) * 0.15);
  if (annualPkr <= 3_200_000) return roundPkr(180_000 + (annualPkr - 2_200_000) * 0.25);
  if (annualPkr <= 4_100_000) return roundPkr(430_000 + (annualPkr - 3_200_000) * 0.3);
  return roundPkr(700_000 + (annualPkr - 4_100_000) * 0.35);
}

export function calculateTaxSummary(
  payouts: PayoutRecord[],
  fxRates: FxRates,
  taxRegime: TaxRegime,
  manualTaxRatePct: number,
  fiscalYear: string
): TaxVaultSummary {
  const scoped = payouts.filter((p) => p.fiscalYear === fiscalYear);
  const activeRegimeRatePct = getEffectiveTaxRatePct(taxRegime, manualTaxRatePct);

  let grossExportPkr = 0;
  let verifiedPrcPkr = 0;
  let pendingPrcPkr = 0;
  let pendingPrcCount = 0;
  let taxReservedPkr = 0;

  for (const p of scoped) {
    const pkr = roundPkr(p.grossForeign * p.fxRateToPkr);
    grossExportPkr += pkr;
    if (p.prcStatus === 'verified') {
      verifiedPrcPkr += pkr;
    } else {
      pendingPrcPkr += pkr;
      pendingPrcCount += 1;
    }
    taxReservedPkr += roundPkr((pkr * p.splitSnapshot.taxReservePct) / 100);
  }

  const taxOwedPkr = roundPkr((grossExportPkr * activeRegimeRatePct) / 100);
  const psebTaxPkr = roundPkr((grossExportPkr * STATUTORY_RATES.pseb_registered) / 100);
  const nonPsebTaxPkr = roundPkr((grossExportPkr * STATUTORY_RATES.non_pseb_export) / 100);
  const standardLocalBenchmarkPkr = estimateStandardLocalTaxBenchmarkPkr(grossExportPkr);

  return {
    fiscalYear,
    payoutCount: scoped.length,
    grossExportPkr,
    grossExportUsdEq: round2(grossExportPkr / (fxRates.usdToPkr || 1)),
    verifiedPrcPkr,
    pendingPrcPkr,
    pendingPrcCount,
    activeRegimeRatePct,
    taxOwedPkr,
    taxReservedPkr,
    taxSurplusOrShortfallPkr: taxReservedPkr - taxOwedPkr,
    psebTaxPkr,
    nonPsebTaxPkr,
    standardLocalBenchmarkPkr,
    psebSavingsVsNonPsebPkr: nonPsebTaxPkr - psebTaxPkr,
    effectiveSavingsVsLocalPkr: standardLocalBenchmarkPkr - taxOwedPkr,
  };
}

export interface RecipientShareResult {
  items: Array<{
    recipient: Recipient;
    amountPkr: number;
    effectivePctOfFamilyPool: number;
  }>;
  fixedTotalPkr: number;
  percentAllocatedTotal: number;
  distributedTotalPkr: number;
  unallocatedRemainderPkr: number;
  overBudgetByPkr: number;
}

export function calculateRecipientShares(
  familyBudgetPkr: number,
  recipients: Recipient[]
): RecipientShareResult {
  const safeBudget = Math.max(0, roundPkr(familyBudgetPkr));
  const active = recipients.filter((r) => r.active);

  const fixedRecipients = active.filter((r) => r.allocationMode === 'fixed_pkr');
  const pctRecipients = active.filter((r) => r.allocationMode === 'percent');

  const fixedTotalPkr = fixedRecipients.reduce((s, r) => s + roundPkr(r.fixedPkr), 0);
  const remainingForPct = Math.max(0, safeBudget - fixedTotalPkr);
  const percentAllocatedTotal = round2(pctRecipients.reduce((s, r) => s + r.sharePct, 0));

  const pctDenominator = percentAllocatedTotal > 100 ? percentAllocatedTotal : 100;

  let pctAssignedSum = 0;
  const pctItems = pctRecipients.map((recipient, idx) => {
    let amountPkr = roundPkr((remainingForPct * recipient.sharePct) / pctDenominator);
    // If percentages sum exactly to 100%, assign rounding drift to the last recipient
    if (
      idx === pctRecipients.length - 1 &&
      Math.abs(percentAllocatedTotal - 100) < 0.01
    ) {
      amountPkr = Math.max(0, remainingForPct - pctAssignedSum);
    }
    pctAssignedSum += amountPkr;
    return {
      recipient,
      amountPkr,
      effectivePctOfFamilyPool:
        safeBudget > 0 ? round2((amountPkr / safeBudget) * 100) : 0,
    };
  });

  const fixedItems = fixedRecipients.map((recipient) => ({
    recipient,
    amountPkr: roundPkr(recipient.fixedPkr),
    effectivePctOfFamilyPool:
      safeBudget > 0 ? round2((roundPkr(recipient.fixedPkr) / safeBudget) * 100) : 0,
  }));

  const items = [...fixedItems, ...pctItems].sort((a, b) => b.amountPkr - a.amountPkr);
  const distributedTotalPkr = items.reduce((s, i) => s + i.amountPkr, 0);
  const overBudgetByPkr = Math.max(0, distributedTotalPkr - safeBudget);
  const unallocatedRemainderPkr = Math.max(0, safeBudget - distributedTotalPkr);

  return {
    items,
    fixedTotalPkr,
    percentAllocatedTotal,
    distributedTotalPkr,
    unallocatedRemainderPkr,
    overBudgetByPkr,
  };
}

export function validateRecipientInput(input: {
  name: string;
  rail: string;
  handle: string;
  allocationMode: 'percent' | 'fixed_pkr';
  sharePct: number;
  fixedPkr: number;
  whatsappNumber: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  const trimmedName = input.name.trim();
  if (trimmedName.length < 2) {
    errors.name = 'Enter a recipient name (at least 2 characters).';
  }

  const compactHandle = input.handle.replace(/[\s-]/g, '').toUpperCase();
  if (input.rail === 'JazzCash' || input.rail === 'Easypaisa') {
    if (!/^03\d{9}$/.test(compactHandle)) {
      errors.handle = 'Enter an 11-digit mobile wallet number starting with 03.';
    }
  } else {
    // Pakistani IBAN: PK + 2 check digits + 4 bank code + 16 account digits = 24 chars, or 11-digit Raast ID phone
    const isValidIban = /^PK\d{2}[A-Z]{4}\d{16}$/.test(compactHandle);
    const isValidRaastMobile = input.rail === 'Raast' && /^03\d{9}$/.test(compactHandle);
    if (!isValidIban && !isValidRaastMobile) {
      errors.handle =
        input.rail === 'Raast'
          ? 'Enter a valid 24-character Pakistani IBAN (PK...) or 11-digit Raast mobile ID.'
          : 'Enter a valid 24-character Pakistani IBAN (e.g., PK36MEZN0002190104558891).';
    }
  }

  const compactWa = input.whatsappNumber.replace(/[\s-]/g, '');
  if (compactWa && !/^(\+?92|0)3\d{9}$/.test(compactWa)) {
    errors.whatsappNumber = 'Enter a valid Pakistani WhatsApp number (03XX or +923XX).';
  }

  if (input.allocationMode === 'percent') {
    if (!Number.isFinite(input.sharePct) || input.sharePct <= 0 || input.sharePct > 100) {
      errors.allocation = 'Enter a percentage between 0.1% and 100%.';
    }
  } else {
    if (!Number.isFinite(input.fixedPkr) || input.fixedPkr < 100) {
      errors.allocation = 'Enter a fixed monthly amount of at least PKR 100.';
    }
  }

  return errors;
}

export function buildWhatsAppReceipt(
  item: DisbursementItem,
  senderName: string,
  payoutRef: string,
  dateStr: string
): string {
  const formattedAmt = formatPkr(item.amountPkr);
  return [
    `Assalam-o-Alaikum ${item.recipientName},`,
    ``,
    `A monthly transfer has been recorded for you via ${item.rail}.`,
    ``,
    `Amount: ${formattedAmt}`,
    `Purpose: ${item.purposeLabel}`,
    `Destination: ${item.handle}`,
    `Reference: ${item.referenceId}`,
    `Source Batch: ${payoutRef}`,
    `Date: ${dateStr}`,
    `Sender: ${senderName}`,
    ``,
    `Prepared in Tarteeb (simulated non-custodial receipt).`,
  ].join('\n');
}

export interface FxShockRow {
  deltaPkrPerUsd: number;
  rate: number;
  heldValuePkr: number;
  diffVsBasePkr: number;
  diffPct: number;
}

export function calculateFxSensitivity(
  heldUsd: number,
  baseRate: number,
  deltas: number[] = [-10, -5, 0, 5, 10, 20]
): FxShockRow[] {
  const safeHeld = Math.max(0, heldUsd);
  const baseValue = safeHeld * baseRate;
  return deltas.map((delta) => {
    const rate = round2(Math.max(1, baseRate + delta));
    const heldValuePkr = roundPkr(safeHeld * rate);
    const diffVsBasePkr = heldValuePkr - roundPkr(baseValue);
    const diffPct = baseRate > 0 ? round2((delta / baseRate) * 100) : 0;
    return {
      deltaPkrPerUsd: delta,
      rate,
      heldValuePkr,
      diffVsBasePkr,
      diffPct,
    };
  });
}

export function filterPayouts(
  payouts: PayoutRecord[],
  filters: LedgerFilters,
  usdToPkr = 278.5
): { rows: PayoutRecord[]; totalPkr: number; totalUsdEq: number } {
  const q = filters.query.trim().toLowerCase();
  const rows = payouts.filter((p) => {
    if (filters.currency !== 'ALL' && p.currency !== filters.currency) return false;
    if (filters.prcStatus !== 'ALL' && p.prcStatus !== filters.prcStatus) return false;
    if (filters.rail !== 'ALL' && p.rail !== filters.rail) return false;
    if (q) {
      const hay = `${p.client} ${p.invoiceRef} ${p.rail} ${p.prcReference ?? ''} ${p.date}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalPkr = rows.reduce((sum, p) => sum + roundPkr(p.grossForeign * p.fxRateToPkr), 0);
  const safeRate = usdToPkr > 0 ? usdToPkr : 278.5;
  const totalUsdEq = totalPkr / safeRate;

  return { rows, totalPkr, totalUsdEq: round2(totalUsdEq) };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatCsvReport(
  payouts: PayoutRecord[],
  taxRegime: TaxRegime,
  manualTaxRatePct: number
): string {
  const activeRate = getEffectiveTaxRatePct(taxRegime, manualTaxRatePct);
  const header = [
    'Date',
    'Fiscal Year',
    'Client',
    'Invoice Ref',
    'Rail',
    'Currency',
    'Gross Foreign',
    'FX Rate (PKR)',
    'Gross PKR',
    'Tax Rate (%)',
    'Estimated Tax (PKR)',
    'Tax Reserved (PKR)',
    'PRC Status',
    'PRC Reference',
  ];

  const lines = payouts.map((p) => {
    const grossPkr = roundPkr(p.grossForeign * p.fxRateToPkr);
    const estTax = roundPkr((grossPkr * activeRate) / 100);
    const reserved = roundPkr((grossPkr * p.splitSnapshot.taxReservePct) / 100);
    return [
      p.date,
      p.fiscalYear,
      p.client,
      p.invoiceRef,
      p.rail,
      p.currency,
      p.grossForeign.toFixed(2),
      p.fxRateToPkr.toFixed(2),
      grossPkr,
      activeRate.toFixed(2),
      estTax,
      reserved,
      p.prcStatus,
      p.prcReference ?? 'PENDING',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [header.map(escapeCsvCell).join(','), ...lines].join('\n');
}

export function formatPkr(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = new Intl.NumberFormat('en-PK').format(abs);
  return amount < 0 ? `-PKR ${formatted}` : `PKR ${formatted}`;
}

export function formatForeign(amount: number, currency: CurrencyCode): string {
  const symbol = currency === 'EUR' ? '€' : '$';
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return amount < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}

export function formatUsdShort(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}
