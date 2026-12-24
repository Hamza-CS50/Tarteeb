export type CurrencyCode = 'USD' | 'EUR';

export type PaymentRail = 'Payoneer' | 'Wise' | 'Meezan ESFCA' | 'Direct SWIFT';

export type TransferRail = 'Raast' | 'IBAN' | 'JazzCash' | 'Easypaisa';

export type TaxRegime = 'pseb_registered' | 'non_pseb_export' | 'manual';

export type PrcStatus = 'verified' | 'pending';

export type NavSection =
  | 'overview'
  | 'rules'
  | 'disbursements'
  | 'tax'
  | 'fx'
  | 'rails';

export interface SplitRules {
  taxReservePct: number;
  familySupportPct: number;
  personalPkrPct: number;
  usdHoldPct: number;
}

export interface FxRates {
  usdToPkr: number;
  eurToPkr: number;
  eurToUsd: number;
  updatedLabel: string;
}

export interface PayoutSplitBreakdown {
  grossForeign: number;
  currency: CurrencyCode;
  fxRateToPkr: number;
  grossPkr: number;
  taxReservePct: number;
  taxReservePkr: number;
  taxReserveUsdEq: number;
  familySupportPct: number;
  familySupportPkr: number;
  familySupportUsdEq: number;
  personalPkrPct: number;
  personalPkr: number;
  personalUsdEq: number;
  usdHoldPct: number;
  usdHoldPkr: number;
  usdHoldForeign: number;
  usdHoldUsdEq: number;
  statutoryTaxPct: number;
  statutoryTaxPkr: number;
  taxBufferSurplusPkr: number;
}

export interface PayoutRecord {
  id: string;
  date: string; // YYYY-MM-DD
  fiscalYear: string; // e.g., FY 2026-27
  client: string;
  invoiceRef: string;
  rail: PaymentRail;
  currency: CurrencyCode;
  grossForeign: number;
  fxRateToPkr: number;
  prcStatus: PrcStatus;
  prcReference?: string;
  notes?: string;
  splitSnapshot: SplitRules;
  taxRegimeSnapshot: TaxRegime;
  manualTaxRatePct?: number;
  disbursedBatchId?: string;
}

export interface Recipient {
  id: string;
  name: string;
  relationship: string;
  rail: TransferRail;
  handle: string; // IBAN or mobile wallet number
  bankName?: string;
  allocationMode: 'percent' | 'fixed_pkr';
  sharePct: number; // used when allocationMode === 'percent'
  fixedPkr: number; // used when allocationMode === 'fixed_pkr'
  whatsappNumber: string;
  purposeLabel: string;
  active: boolean;
}

export interface DisbursementItem {
  recipientId: string;
  recipientName: string;
  rail: TransferRail;
  handle: string;
  purposeLabel: string;
  amountPkr: number;
  whatsappNumber: string;
  referenceId: string;
}

export interface DisbursementBatch {
  id: string;
  date: string;
  sourcePayoutRef: string;
  totalPkr: number;
  items: DisbursementItem[];
  status: 'settled' | 'scheduled';
}

export interface ConnectedRail {
  id: string;
  name: string;
  category: 'Inbound Payout' | 'Foreign Currency Retention' | 'Local Settlement';
  accountMask: string;
  currency: 'USD' | 'EUR' | 'PKR' | 'USD / EUR';
  custodyNote: string;
  connected: boolean;
  feeNote: string;
}

export interface AppProfile {
  fullName: string;
  city: string;
  ntnNumber: string;
  psebRegNumber: string;
  esfcaBank: string;
  monthlyPlan: 'Standard ($12/mo)' | 'Solo Filing ($15/mo)';
}

export interface LedgerFilters {
  query: string;
  currency: 'ALL' | CurrencyCode;
  prcStatus: 'ALL' | PrcStatus;
  rail: 'ALL' | PaymentRail;
}

export interface WorkspaceState {
  profile: AppProfile;
  fxRates: FxRates;
  rules: SplitRules;
  taxRegime: TaxRegime;
  manualTaxRatePct: number;
  payouts: PayoutRecord[];
  recipients: Recipient[];
  batches: DisbursementBatch[];
  rails: ConnectedRail[];
  selectedFiscalYear: string;
}
