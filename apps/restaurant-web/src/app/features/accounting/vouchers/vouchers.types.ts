/*
 * ==========================================
 * RECEIPT & PAYMENT VOUCHERS (Accounting
 * v4.0 §8)
 * ==========================================
 *
 * receipt: Dr cash / bank, Cr the party.
 * payment: Dr the party, Cr cash / bank.
 * The amount is the full amount, tax
 * included. Customers come with the CRM.
 */
export const VOUCHER_KINDS = ["receipt", "payment"] as const;

export type VoucherKind = (typeof VOUCHER_KINDS)[number];

export const PARTY_TYPES = ["supplier", "delivery_provider", "employee", "account"] as const;

export type VoucherPartyType = (typeof PARTY_TYPES)[number] | "customer";

export const PAYMENT_METHODS = ["cash", "bank_transfer", "cheque", "card", "wallet"] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type EmployeePurpose = "advance" | "salary";

export type VoucherStatus = "posted" | "voided";

interface AccountRefDto {
  id: string;
  code: string;
  name: string;
}

export interface CashVoucherDto {
  id: string;
  voucher_number: string;
  kind: VoucherKind;
  voucher_date: string;
  book_branch_id: string;
  book_branch_name?: string | null;
  cash_account: AccountRefDto | null;
  counter_account: AccountRefDto | null;
  party_type: VoucherPartyType;
  party_id: string | null;
  party_name: string | null;
  employee_purpose?: EmployeePurpose | null;
  amount: string;
  payment_method: PaymentMethod;
  reference: string | null;
  description: string | null;
  journal_entry_id: string | null;
  journal_entry_number: string | null;
  status: VoucherStatus;
  void_reason: string | null;
  voided_at: string | null;
  created_by: string | null;
  created_at: string;
  // Contract 2026-11 §D.3: a supplier cash refund names its return / debit note.
  source_return_id?: string | null;
  debit_note_id?: string | null;
}

export interface CashVoucher {
  id: string;
  number: string;
  kind: VoucherKind;
  date: string;
  bookId: string;
  bookName: string | null;
  cashAccount: AccountRefDto | null;
  counterAccount: AccountRefDto | null;
  partyType: VoucherPartyType;
  partyId: string | null;
  partyName: string | null;
  employeePurpose: EmployeePurpose | null;
  amount: string;
  method: PaymentMethod;
  reference: string | null;
  description: string | null;
  entryId: string | null;
  entryNumber: string | null;
  status: VoucherStatus;
  voidReason: string | null;
  voidedAt: string | null;
  createdAt: string;
  sourceReturnId: string | null;
  debitNoteId: string | null;
}

export interface VoucherListParams {
  bookId?: string;
  kind?: VoucherKind;
  partyType?: VoucherPartyType;
  status?: VoucherStatus;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  limit: number;
}

export interface CreateVoucherRequestDto {
  kind: VoucherKind;
  book_branch_id: string;
  voucher_date: string;
  cash_account_id: string;
  party_type: VoucherPartyType;
  party_id?: string;
  employee_purpose?: EmployeePurpose;
  counter_account_id?: string;
  amount: string;
  payment_method: PaymentMethod;
  reference?: string;
  description?: string;
}
