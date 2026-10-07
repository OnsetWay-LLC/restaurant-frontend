/*
 * ==========================================
 * SUPPLIERS
 * ==========================================
 *
 * # Accounting — Inventory Postings &
 * Suppliers (v1.2) §1
 *
 * Every supplier gets its own payables
 * account under "Accounts payable" (210101,
 * 210102…) — that account's ledger is the
 * supplier's statement.
 */
export const SUPPLIER_STATUSES = [
  "active",
  "inactive",
  "blacklisted",
] as const;

export type SupplierStatus = (typeof SUPPLIER_STATUSES)[number];

export interface SupplierDto {
  id: string;

  /*
   * SUP-0001, made by the server.
   */
  code: string;
  name: string;
  tax_registration_no: string | null;
  phone: string | null;
  email: string | null;
  payment_terms_days: number;
  category: string | null;
  status: SupplierStatus;
  blacklist_reason: string | null;

  /*
   * null while accounting isn't set up yet:
   * made with the first receipt after that.
   */
  payable_account_id: string | null;
  payable_account_code: string | null;
  payable_account_name: string | null;
  created_at: string;
  created_by: string | null;
  updated_at: string | null;
  updated_by: string | null;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  taxNo: string | null;
  phone: string | null;
  email: string | null;
  paymentTermsDays: number;
  category: string | null;
  status: SupplierStatus;
  blacklistReason: string | null;
  payableAccountId: string | null;
  payableAccountCode: string | null;
  payableAccountName: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface SupplierPageDto {
  items: SupplierDto[];
  total: number;
  page: number;
  limit: number;
}

export interface SupplierListParams {
  page: number;
  limit: number;
  search?: string;
  status?: SupplierStatus;
}

export interface CreateSupplierRequestDto {
  name: string;
  tax_registration_no?: string;
  phone?: string;
  email?: string;
  payment_terms_days?: number;
  category?: string;
}

/*
 * PATCH: every field optional; null clears
 * the optional text fields.
 */
export interface UpdateSupplierRequestDto {
  name?: string;
  tax_registration_no?: string | null;
  phone?: string | null;
  email?: string | null;
  payment_terms_days?: number;
  category?: string | null;
  status?: SupplierStatus;
  blacklist_reason?: string;
}
