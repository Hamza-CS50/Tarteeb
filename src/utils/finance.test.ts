import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppReceipt,
  calculateFxSensitivity,
  calculateRecipientShares,
  calculateSplit,
  calculateTaxSummary,
  filterPayouts,
  formatCsvReport,
  getFiscalYearFromDate,
  rebalanceRules,
  validateRecipientInput,
  validateSplitRules,
} from './finance';
import type { FxRates, PayoutRecord, Recipient, SplitRules } from '../types';

const BASE_FX: FxRates = {
  usdToPkr: 278.5,
  eurToPkr: 302.4,
  eurToUsd: 1.0858,
  updatedLabel: 'Sample rate',
};

const BASE_RULES: SplitRules = {
  taxReservePct: 1,
  familySupportPct: 30,
  personalPkrPct: 40,
  usdHoldPct: 29,
};

test('calculateSplit reconciles bucket totals with zero rounding drift', () => {
  const result = calculateSplit(4333.33, 'USD', BASE_FX, BASE_RULES, 'pseb_registered');
  const summed =
    result.taxReservePkr +
    result.familySupportPkr +
    result.personalPkr +
    result.usdHoldPkr;
  assert.equal(summed, result.grossPkr);
  assert.equal(result.statutoryTaxPct, 0.25);
  assert.ok(result.taxBufferSurplusPkr > 0);
});

test('calculateSplit handles EUR payouts using EUR/PKR rate', () => {
  const result = calculateSplit(2000, 'EUR', BASE_FX, BASE_RULES, 'non_pseb_export');
  assert.equal(result.grossPkr, Math.round(2000 * 302.4));
  assert.equal(result.usdHoldForeign, 580);
  assert.equal(result.statutoryTaxPct, 1);
  const summed =
    result.taxReservePkr +
    result.familySupportPkr +
    result.personalPkr +
    result.usdHoldPkr;
  assert.equal(summed, result.grossPkr);
});

test('validateSplitRules flags off-100 sums and warns above 50% ESFCA cap', () => {
  const invalid = validateSplitRules(
    { taxReservePct: 1, familySupportPct: 35, personalPkrPct: 40, usdHoldPct: 29 },
    'pseb_registered'
  );
  assert.equal(invalid.isValid, false);
  assert.equal(invalid.totalPct, 105);
  assert.equal(invalid.deltaPct, -5);

  const highHold = validateSplitRules(
    { taxReservePct: 1, familySupportPct: 20, personalPkrPct: 24, usdHoldPct: 55 },
    'pseb_registered'
  );
  assert.equal(highHold.isValid, true);
  assert.ok(highHold.warnings.some((w) => w.includes('50%')));

  const rebalanced = rebalanceRules(
    { taxReservePct: 1, familySupportPct: 35, personalPkrPct: 40, usdHoldPct: 29 },
    'personalPkrPct'
  );
  assert.equal(rebalanced.personalPkrPct, 35);
  assert.equal(validateSplitRules(rebalanced, 'pseb_registered').isValid, true);
});

test('getFiscalYearFromDate follows Pakistan July-to-June fiscal year', () => {
  assert.equal(getFiscalYearFromDate('2026-07-01'), 'FY 2026-27');
  assert.equal(getFiscalYearFromDate('2026-12-24'), 'FY 2026-27');
  assert.equal(getFiscalYearFromDate('2027-06-30'), 'FY 2026-27');
  assert.equal(getFiscalYearFromDate('2026-06-15'), 'FY 2025-26');
});

test('calculateTaxSummary reconciles PSEB 0.25% vs Non-PSEB 1% accurately', () => {
  const payouts: PayoutRecord[] = [
    {
      id: 'p1',
      date: '2026-08-10',
      fiscalYear: 'FY 2026-27',
      client: 'Acme',
      invoiceRef: 'INV-1',
      rail: 'Payoneer',
      currency: 'USD',
      grossForeign: 10000,
      fxRateToPkr: 278.5,
      prcStatus: 'verified',
      prcReference: 'PRC-001',
      splitSnapshot: BASE_RULES,
      taxRegimeSnapshot: 'pseb_registered',
    },
    {
      id: 'p2',
      date: '2026-09-10',
      fiscalYear: 'FY 2026-27',
      client: 'Beta',
      invoiceRef: 'INV-2',
      rail: 'Wise',
      currency: 'USD',
      grossForeign: 5000,
      fxRateToPkr: 278.5,
      prcStatus: 'pending',
      splitSnapshot: BASE_RULES,
      taxRegimeSnapshot: 'pseb_registered',
    },
  ];
  const summary = calculateTaxSummary(payouts, BASE_FX, 'pseb_registered', 0.25, 'FY 2026-27');
  assert.equal(summary.grossExportPkr, 15000 * 278.5);
  assert.equal(summary.pendingPrcCount, 1);
  assert.equal(summary.psebTaxPkr, Math.round(summary.grossExportPkr * 0.0025));
  assert.equal(summary.nonPsebTaxPkr, Math.round(summary.grossExportPkr * 0.01));
  assert.equal(summary.psebSavingsVsNonPsebPkr, summary.nonPsebTaxPkr - summary.psebTaxPkr);
});

test('calculateRecipientShares handles mixed fixed PKR and percentage allocations', () => {
  const recipients: Recipient[] = [
    {
      id: 'r1',
      name: 'Abba Ji',
      relationship: 'Father',
      rail: 'Raast',
      handle: 'PK36MEZN0002190104558891',
      allocationMode: 'fixed_pkr',
      sharePct: 0,
      fixedPkr: 100000,
      whatsappNumber: '03001234567',
      purposeLabel: 'Household',
      active: true,
    },
    {
      id: 'r2',
      name: 'Ammi',
      relationship: 'Mother',
      rail: 'JazzCash',
      handle: '03011234567',
      allocationMode: 'percent',
      sharePct: 60,
      fixedPkr: 0,
      whatsappNumber: '03011234567',
      purposeLabel: 'Groceries',
      active: true,
    },
    {
      id: 'r3',
      name: 'Bilal',
      relationship: 'Brother',
      rail: 'Easypaisa',
      handle: '03451234567',
      allocationMode: 'percent',
      sharePct: 40,
      fixedPkr: 0,
      whatsappNumber: '03451234567',
      purposeLabel: 'University',
      active: true,
    },
  ];
  const shares = calculateRecipientShares(300000, recipients);
  assert.equal(shares.distributedTotalPkr, 300000);
  assert.equal(shares.overBudgetByPkr, 0);
  assert.equal(shares.items.find((i) => i.recipient.id === 'r2')?.amountPkr, 120000);
  assert.equal(shares.items.find((i) => i.recipient.id === 'r3')?.amountPkr, 80000);
});

test('validateRecipientInput accepts valid Pakistani IBAN & mobile wallets and rejects invalid', () => {
  assert.deepEqual(
    validateRecipientInput({
      name: 'Fatima',
      rail: 'Easypaisa',
      handle: '0345-5550192',
      allocationMode: 'fixed_pkr',
      sharePct: 0,
      fixedPkr: 25000,
      whatsappNumber: '03455550192',
    }),
    {}
  );

  const badIban = validateRecipientInput({
    name: 'Zain',
    rail: 'IBAN',
    handle: 'PK12BAD',
    allocationMode: 'percent',
    sharePct: 20,
    fixedPkr: 0,
    whatsappNumber: '12345',
  });
  assert.ok(badIban.handle);
  assert.ok(badIban.whatsappNumber);
});

test('FX sensitivity, WhatsApp receipt, filterPayouts, and CSV export behave deterministically', () => {
  const shocks = calculateFxSensitivity(1000, 278.5, [-10, 0, 10]);
  assert.equal(shocks[1].diffVsBasePkr, 0);
  assert.equal(shocks[2].diffVsBasePkr, 10000);

  const receipt = buildWhatsAppReceipt(
    {
      recipientId: 'r1',
      recipientName: 'Ammi',
      rail: 'JazzCash',
      handle: '0301-1234567',
      purposeLabel: 'Monthly household',
      amountPkr: 85000,
      whatsappNumber: '03011234567',
      referenceId: 'RAAST-9021',
    },
    'Tariq Mahmood',
    'INV-2026-12',
    '2026-12-24'
  );
  assert.ok(receipt.includes('PKR 85,000'));
  assert.ok(receipt.includes('RAAST-9021'));

  const samplePayouts: PayoutRecord[] = [
    {
      id: 'x1',
      date: '2026-12-01',
      fiscalYear: 'FY 2026-27',
      client: 'Northwind, Inc.',
      invoiceRef: 'INV-88',
      rail: 'Wise',
      currency: 'EUR',
      grossForeign: 3000,
      fxRateToPkr: 302.4,
      prcStatus: 'verified',
      prcReference: 'PRC-88',
      splitSnapshot: BASE_RULES,
      taxRegimeSnapshot: 'pseb_registered',
    },
  ];
  const filtered = filterPayouts(
    samplePayouts,
    {
      query: 'northwind',
      currency: 'EUR',
      prcStatus: 'verified',
      rail: 'Wise',
    },
    278.5
  );
  assert.equal(filtered.rows.length, 1);
  assert.equal(filtered.totalUsdEq, Math.round(((3000 * 302.4) / 278.5) * 100) / 100);

  const csv = formatCsvReport(samplePayouts, 'pseb_registered', 0.25);
  assert.ok(csv.includes('"Northwind, Inc."'));
  assert.ok(csv.includes('PRC-88'));
});
