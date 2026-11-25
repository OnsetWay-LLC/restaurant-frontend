import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  downloadFile,
} from "../../lib/file-download";

import {
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../lib/idempotency";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

import {
  listOf,
  pageOf,
} from "../pos/pos-logic";

import type {
  ChequeAction,
  StatementFormat,
  VoucherDirection,
} from "./sales-logic";

/*
 * ==========================================
 * CORPORATE CREDIT SALES — SHARED (SAL v1.0)
 * ==========================================
 *
 * Everything lives under /sales. Queries are
 * keyed ["sales", …]; every write refreshes
 * them. Writes the contract marks (§0) carry
 * an Idempotency-Key: the caller keeps one key
 * per attempt so a retry can't apply twice.
 */
export const SAL = {
  customerView: "sal.customer.view",
  customerCreate: "sal.customer.create",
  customerUpdate: "sal.customer.update",
  creditLimitManage: "sal.credit_limit.manage",
  creditHoldOverride: "sal.credit_hold.override",
  invoiceView: "sal.invoice.view",
  invoiceCreate: "sal.invoice.create",
  invoiceApprove: "sal.invoice.approve",
  invoicePost: "sal.invoice.post",
  invoiceCancel: "sal.invoice.cancel",
  invoiceVoid: "sal.invoice.void",
  invoiceVoidApprove: "sal.invoice.void_approve",
  invoiceWriteOff: "sal.invoice.write_off",
  collectionManage: "sal.collection.manage",
  receiptView: "sal.receipt_voucher.view",
  receiptCreate: "sal.receipt_voucher.create",
  receiptPost: "sal.receipt_voucher.post",
  receiptVoid: "sal.receipt_voucher.void",
  receiptVoidApprove: "sal.receipt_voucher.void_approve",
  chequeManage: "sal.cheque.manage",
  paymentView: "sal.payment_voucher.view",
  paymentCreate: "sal.payment_voucher.create",
  paymentApprove: "sal.payment_voucher.approve",
  paymentPost: "sal.payment_voucher.post",
  paymentVoid: "sal.payment_voucher.void",
  paymentVoidApprove: "sal.payment_voucher.void_approve",
  voucherTypeView: "sal.voucher_type.view",
  voucherTypeConfigure: "sal.voucher_type.configure",
  contractView: "sal.contract.view",
  contractCreate: "sal.contract.create",
  creditNoteView: "sal.credit_note.view",
  creditNoteCreate: "sal.credit_note.create",
  creditNoteApprove: "sal.credit_note.approve",
  statementView: "sal.statement.view",
  statementExport: "sal.statement.export",
  agingView: "sal.aging.view",
  allocationView: "sal.payment_allocation.view",
  allocationManage: "sal.payment_allocation.manage",
  priceView: "sal.price_agreement.view",
  priceManage: "sal.price_agreement.manage",
  priceApprove: "sal.price_agreement.approve",
  reportView: "sal.report.view",
  documentView: "sal.document.view",
  documentManage: "sal.document.manage",
  settingsView: "sal.settings.view",
  settingsConfigure: "sal.settings.configure",
  alertView: "sal.alert.view",
  /*
   * Accounting: whoever voids must also be
   * allowed to void journal entries (§0).
   */
  journalVoid: "acc.journal-entry.void",
} as const;

// ---------- shapes (read defensively: the contract lists fields, not full replies) ----------
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface Address {
  line1?: string | null;
  city?: string | null;
  country?: string | null;
  [key: string]: unknown;
}

export interface Contact {
  id: string;
  full_name: string;
  role: string | null;
  phone: string | null;
  email: string | null;
  is_primary: boolean;
}

export interface SalCustomer {
  id: string;
  customer_no?: string | null;
  customer_type: "individual" | "company";
  legal_name_ar: string;
  legal_name_en: string | null;
  tax_registration_no: string | null;
  billing_address: Address | null;
  shipping_address: Address | null;
  payment_terms_days: number | null;
  default_currency_code: string | null;
  credit_limit: string | null;
  credit_warning_threshold_pct: number | null;
  sales_rep_user_id: string | null;
  collector_user_id: string | null;
  linked_crm_customer_id: string | null;
  linked_crm_customer_name?: string | null;
  house_account_enabled: boolean;
  tax_exemption_id: string | null;
  status: "active" | "inactive" | "on_hold" | "blacklisted";
  blacklist_reason: string | null;
  outstanding?: string | null;
  contacts?: Contact[];
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface CreditStatus {
  credit_limit: string | null;
  outstanding: string | null;
  exposure: string | null;
  available: string | null;
  credit_warning_threshold_pct?: number | null;
  currency_code?: string | null;
  pending_invoices?: string | null;
  pos_on_account?: string | null;
}

export interface CreditHold {
  id: string;
  reason: string;
  max_amount: string | null;
  valid_until?: string | null;
  expires_at?: string | null;
  created_by?: string | null;
  created_by_name?: string | null;
  created_at?: string;
}

export interface DocLine {
  id: string;
  item_id: string | null;
  item_name?: string | null;
  description: string | null;
  qty: string;
  unit_price: string | null;
  discount_amount: string | null;
  tax_amount?: string | null;
  line_total?: string | null;
  credited_qty?: string | null;
  credited_amount?: string | null;
  delivered_qty?: string | null;
  invoiced_qty?: string | null;
  // X5 §2: the line's special tax (already inside tax_amount).
  line_special_tax_amount?: string | null;
  special_tax_group_code?: string | null;
  // Free qty on top of qty (invoices, Nov 2026).
  free_qty?: string | null;
}

/*
 * O1 §4: who issued the invoice — a franchise
 * branch's own tax identity, else the
 * restaurant profile; "missing" = none.
 */
export interface Seller {
  legal_name?: string | null;
  tax_number?: string | null;
  commercial_register?: string | null;
  contract_type?: string | null;
  source?: "branch_tax_identity" | "restaurant_profile" | "missing" | null;
}

export interface Invoice {
  id: string;
  invoice_no?: string | null;
  customer_id: string;
  customer_name?: string | null;
  branch_id: string;
  status: string;
  collection_status: string | null;
  currency_code: string | null;
  invoice_date: string | null;
  due_date: string | null;
  subtotal?: string | null;
  discount_total?: string | null;
  service_charge?: string | null;
  tax_total?: string | null;
  total: string | null;
  paid_amount: string | null;
  credited_amount: string | null;
  balance?: string | null;
  po_reference: string | null;
  notes: string | null;
  tax_channel?: string | null;
  revenue_key?: string | null;
  lines?: DocLine[];
  journal_entry_id?: string | null;
  source_document_id?: string | null;
  contract_id?: string | null;
  cancel_reason?: string | null;
  void_reason?: string | null;
  write_off_reason?: string | null;
  created_at?: string;
  // EIN §6: the e-invoice beside the invoice
  einvoice?: unknown;
  // O1 §4
  seller?: Seller | null;
  // X5 §2: part of tax_total (sales tax + special tax).
  special_tax_amount?: string | null;
  e_invoice_status?: string | null;
  [key: string]: unknown;
}

export interface CollectionActivity {
  id: string;
  activity_type: "call" | "visit" | "promise_to_pay";
  promised_pay_date: string | null;
  note: string | null;
  created_by?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface Voucher {
  id: string;
  voucher_no?: string | null;
  customer_id: string;
  customer_name?: string | null;
  branch_id: string;
  status: string;
  amount: string;
  allocated_amount?: string | null;
  unallocated_amount?: string | null;
  payment_method: string;
  voucher_type_code: string | null;
  voucher_type_name?: string | null;
  voucher_date: string | null;
  currency_code: string | null;
  reference: string | null;
  notes?: string | null;
  reason?: string | null;
  credit_note_id?: string | null;
  cheque_no?: string | null;
  cheque_bank?: string | null;
  cheque_drawer?: string | null;
  cheque_due_date?: string | null;
  cheque_status?: string | null;
  journal_entry_id?: string | null;
  created_by?: string | null;
  approved_by?: string | null;
  created_at?: string;
  [key: string]: unknown;
}

export interface VoucherType {
  code: string;
  name: string;
  direction: VoucherDirection;
  numbering_prefix: string;
  reset_frequency: "never" | "monthly" | "yearly";
  auto_approve_max_amount: string | number;
  counter_mapping_key: "accounts_receivable" | "customer_deposits" | "discount_promotions";
  is_active: boolean;
}

export interface Allocation {
  id: string;
  receipt_voucher_id: string;
  receipt_voucher_no?: string | null;
  invoice_id: string;
  invoice_no?: string | null;
  allocated_amount: string;
  voided_at?: string | null;
  void_reason?: string | null;
  created_at?: string;
}

export interface CreditNote {
  id: string;
  credit_note_no?: string | null;
  invoice_id: string;
  invoice_no?: string | null;
  customer_id: string;
  customer_name?: string | null;
  branch_id?: string | null;
  status: string;
  reason: string;
  credit_date: string | null;
  currency_code?: string | null;
  total: string | null;
  applied_amount?: string | null;
  refunded_amount?: string | null;
  available_credit?: string | null;
  lines?: { id?: string; invoice_line_id: string; description?: string | null; item_name?: string | null; qty: string; amount?: string | null; line_special_tax_amount?: string | null }[];
  journal_entry_id?: string | null;
  // O1 §4
  seller?: Seller | null;
  // X5 §2
  special_tax_amount?: string | null;
  // Sales return (Nov 2026)
  goods_returned?: boolean | null;
  goods_condition?: "good" | "damaged" | null;
  [key: string]: unknown;
}

export interface SalesDocument {
  id: string;
  doc_no?: string | null;
  doc_type: "quote" | "order" | "delivery_note";
  status: string;
  customer_id: string;
  customer_name?: string | null;
  branch_id: string;
  doc_date: string | null;
  valid_until?: string | null;
  delivery_date?: string | null;
  delivery_address?: Address | null;
  po_reference?: string | null;
  notes?: string | null;
  tax_channel?: string | null;
  currency_code?: string | null;
  subtotal?: string | null;
  tax_total?: string | null;
  total?: string | null;
  lines?: DocLine[];
  source_document_id?: string | null;
  source_document_no?: string | null;
  children?: { id: string; doc_no?: string | null; doc_type?: string; invoice_no?: string | null; kind?: string }[];
  [key: string]: unknown;
}

export interface PriceAgreement {
  id: string;
  customer_id: string;
  customer_name?: string | null;
  item_id: string;
  item_name?: string | null;
  agreed_price: string;
  valid_from: string;
  valid_to: string | null;
  status: string;
}

export interface Milestone {
  id?: string;
  milestone_ref: string;
  description: string;
  amount: string;
  due_date: string | null;
  status?: string | null;
  invoice_id?: string | null;
}

export interface SalesContract {
  id: string;
  contract_no?: string | null;
  customer_id: string;
  customer_name?: string | null;
  branch_id: string;
  external_operational_contract_id: string;
  billing_schedule: "one_time" | "milestone" | "monthly_recurring";
  start_date: string;
  end_date: string | null;
  status: string;
  ctr_status?: string | null;
  billing_description?: string | null;
  billing_amount?: string | null;
  billing_day?: number | null;
  payment_terms_days?: number | null;
  last_billed_period?: string | null;
  milestones?: Milestone[];
  [key: string]: unknown;
}

export interface StatementRow {
  date?: string | null;
  doc_date?: string | null;
  doc_type?: string | null;
  type?: string | null;
  doc_no?: string | null;
  reference?: string | null;
  description?: string | null;
  debit?: string | null;
  credit?: string | null;
  balance?: string | null;
}

export interface Statement {
  currency_code?: string | null;
  date_from?: string | null;
  date_to?: string | null;
  opening_balance?: string | null;
  closing_balance?: string | null;
  total_debit?: string | null;
  total_credit?: string | null;
  rows: StatementRow[];
}

export interface Alert {
  id: string;
  alert_type: string;
  customer_id?: string | null;
  customer_name?: string | null;
  invoice_id?: string | null;
  invoice_no?: string | null;
  contract_id?: string | null;
  message?: string | null;
  assigned_user_id?: string | null;
  resolved_at?: string | null;
  created_at: string;
}

export interface SalSettings {
  default_payment_terms_days: number;
  credit_warning_threshold_pct: number;
  due_soon_days: number;
  invoice_approval_required: boolean;
  default_revenue_key: string | null;
  tax_channel: string | null;
  price_discount_approval_pct: number;
  override_valid_hours: number;
  free_goods_cost_account?: "cogs" | "promotion_expense" | null;
  max_active_customers?: number | null;
  max_monthly_invoices?: number | null;
  updated_at?: string | null;
}

// ---------- plumbing ----------
const salGet = menuGet;

/*
 * DELETE with a body (allocation void, §5)
 * isn't covered by menuSend.
 */
async function salSend<T>(method: "post" | "put" | "patch" | "delete", path: string, body?: unknown, key?: string): Promise<T> {
  if (method !== "delete" || body === undefined) return menuSend<T>(method, path, body, key);

  const { data } = await getApiClient().delete<T>(path, { data: body, headers: { [IDEMPOTENCY_HEADER]: key ?? createIdempotencyKey() } });

  return data;
}

function useSalQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["sales", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function useSalMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["sales"] });
    },
  });
}

const paged = async <T>(path: string, params: { page?: number; limit?: number } & Record<string, unknown>) => pageOf<T>(await salGet<unknown>(path, params), params.page, params.limit);

type Params = Record<string, unknown> & { page?: number; limit?: number };

// ---------- customers (§1) ----------
const cu = (id: string) => `/sales/customers/${id}`;

export const useSalCustomers = (params: Params, enabled = true) => useSalQuery(["customers", params], () => paged<SalCustomer>("/sales/customers", params), enabled);

export const useSalCustomer = (id: string | undefined) => useSalQuery(["customer", id], () => salGet<SalCustomer>(cu(id ?? "")), Boolean(id));

export const useCreateSalCustomer = () => useSalMutation((body: Record<string, unknown>) => salSend<SalCustomer>("post", "/sales/customers", body));

export const useUpdateSalCustomer = () => useSalMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => salSend<SalCustomer>("patch", cu(id), body));

export const useContacts = (id: string, enabled = true) => useSalQuery(["contacts", id], async () => listOf<Contact>(await salGet<unknown>(`${cu(id)}/contacts`)), enabled);

export const useSaveContact = () =>
  useSalMutation(({ id, contactId, body }: { id: string; contactId?: string; body: Record<string, unknown> }) =>
    contactId ? salSend<Contact>("patch", `${cu(id)}/contacts/${contactId}`, body) : salSend<Contact>("post", `${cu(id)}/contacts`, body));

export const useDeleteContact = () => useSalMutation(({ id, contactId }: { id: string; contactId: string }) => salSend<void>("delete", `${cu(id)}/contacts/${contactId}`));

export const useCreditStatus = (id: string, enabled = true) => useSalQuery(["credit-status", id], () => salGet<CreditStatus>(`${cu(id)}/credit-status`), enabled && Boolean(id));

export const useSetCreditLimit = () => useSalMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => salSend<unknown>("patch", `${cu(id)}/credit-limit`, body));

export const useCreditHolds = (id: string, enabled = true) => useSalQuery(["credit-holds", id], async () => listOf<CreditHold>(await salGet<unknown>(`${cu(id)}/credit-holds`)), enabled);

export const useOverrideHold = () =>
  useSalMutation(({ id, body, key }: { id: string; body: Record<string, unknown>; key: string }) => salSend<CreditHold>("post", `${cu(id)}/credit-holds/override`, body, key));

// ---------- invoices (§2) ----------
const inv = (id: string) => `/sales/invoices/${id}`;

export const useInvoices = (params: Params, enabled = true) => useSalQuery(["invoices", params], () => paged<Invoice>("/sales/invoices", params), enabled);

export const useOverdueInvoices = (params: Params, enabled = true) => useSalQuery(["overdue", params], async () => listOf<Invoice>(await salGet<unknown>("/sales/invoices/overdue", params)), enabled);

export const useInvoice = (id: string | undefined) => useSalQuery(["invoice", id], () => salGet<Invoice>(inv(id ?? "")), Boolean(id));

export const useCreateInvoice = () => useSalMutation((body: Record<string, unknown>) => salSend<Invoice>("post", "/sales/invoices", body));

export const useUpdateInvoice = () => useSalMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => salSend<Invoice>("patch", inv(id), body));

export type InvoiceServerAction = "submit" | "approve" | "post" | "cancel" | "void" | "write-off";

export const useInvoiceAction = () =>
  useSalMutation(({ id, action, body, key }: { id: string; action: InvoiceServerAction; body?: Record<string, unknown>; key?: string }) =>
    salSend<Invoice>("post", `${inv(id)}/actions/${action}`, body ?? {}, action === "post" ? (key ?? createIdempotencyKey()) : key));

export const useCollectionActivities = (id: string, enabled = true) =>
  useSalQuery(["activities", id], async () => listOf<CollectionActivity>(await salGet<unknown>(`${inv(id)}/collection-activities`)), enabled);

export const useAddActivity = () =>
  useSalMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => salSend<CollectionActivity>("post", `${inv(id)}/collection-activities`, body));

// ---------- receipt vouchers (§3) ----------
const rv = (id: string) => `/sales/receipt-vouchers/${id}`;

export const useReceipts = (params: Params, enabled = true) => useSalQuery(["receipts", params], () => paged<Voucher>("/sales/receipt-vouchers", params), enabled);

export const useReceipt = (id: string | undefined) => useSalQuery(["receipt", id], () => salGet<Voucher>(rv(id ?? "")), Boolean(id));

export const useCreateReceipt = () => useSalMutation((body: Record<string, unknown>) => salSend<Voucher>("post", "/sales/receipt-vouchers", body));

export const useUpdateReceipt = () => useSalMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => salSend<Voucher>("patch", rv(id), body));

export const useReceiptAction = () =>
  useSalMutation(({ id, action, body, key }: { id: string; action: "cancel" | "post" | "void"; body?: Record<string, unknown>; key?: string }) =>
    salSend<Voucher>("post", `${rv(id)}/${action}`, body ?? {}, action === "post" ? (key ?? createIdempotencyKey()) : key));

export const useChequeAction = () =>
  useSalMutation(({ id, action, body }: { id: string; action: ChequeAction; body: Record<string, unknown> }) => salSend<Voucher>("post", `${rv(id)}/cheque/${action}`, body));

// ---------- payment vouchers (§4) ----------
const pv = (id: string) => `/sales/payment-vouchers/${id}`;

export const usePaymentVouchers = (params: Params, enabled = true) => useSalQuery(["payment-vouchers", params], () => paged<Voucher>("/sales/payment-vouchers", params), enabled);

export const usePaymentVoucher = (id: string | undefined) => useSalQuery(["payment-voucher", id], () => salGet<Voucher>(pv(id ?? "")), Boolean(id));

export const useCreatePaymentVoucher = () => useSalMutation((body: Record<string, unknown>) => salSend<Voucher>("post", "/sales/payment-vouchers", body));

export const usePaymentVoucherAction = () =>
  useSalMutation(({ id, action, body, key }: { id: string; action: "cancel" | "approve" | "post" | "void"; body?: Record<string, unknown>; key?: string }) =>
    salSend<Voucher>("post", `${pv(id)}/${action}`, body ?? {}, action === "post" ? (key ?? createIdempotencyKey()) : key));

export const useVoucherTypes = (params: { direction?: VoucherDirection; active_only?: boolean }, enabled = true) =>
  useSalQuery(["voucher-types", params], async () => listOf<VoucherType>(await salGet<unknown>("/sales/voucher-types", params)), enabled);

export const useSaveVoucherType = () => useSalMutation((body: Record<string, unknown>) => salSend<VoucherType>("put", "/sales/voucher-types", body));

// ---------- allocations (§5) ----------
export const useAllocations = (params: Params, enabled = true) => useSalQuery(["allocations", params], () => paged<Allocation>("/sales/payment-allocations", params), enabled);

export const useAllocate = () =>
  useSalMutation(({ body, key }: { body: Record<string, unknown>; key: string }) => salSend<Allocation>("post", "/sales/payment-allocations", body, key));

export const useAutoMatch = () =>
  useSalMutation(({ body, key }: { body: Record<string, unknown>; key: string }) => salSend<unknown>("post", "/sales/payment-allocations/auto-match", body, key));

export const useVoidAllocation = () => useSalMutation(({ id, reason }: { id: string; reason: string }) => salSend<void>("delete", `/sales/payment-allocations/${id}`, { reason }));

// ---------- credit notes (§6) ----------
const cn = (id: string) => `/sales/credit-notes/${id}`;

export const useCreditNotes = (params: Params, enabled = true) => useSalQuery(["credit-notes", params], () => paged<CreditNote>("/sales/credit-notes", params), enabled);

export const useCreditNote = (id: string | undefined) => useSalQuery(["credit-note", id], () => salGet<CreditNote>(cn(id ?? "")), Boolean(id));

export const useCreateCreditNote = () => useSalMutation((body: Record<string, unknown>) => salSend<CreditNote>("post", "/sales/credit-notes", body));

export const useCreditNoteAction = () =>
  useSalMutation(({ id, action, body, key }: { id: string; action: "cancel" | "post" | "apply"; body?: Record<string, unknown>; key?: string }) =>
    salSend<CreditNote>("post", `${cn(id)}/${action}`, body ?? {}, action === "cancel" ? key : (key ?? createIdempotencyKey())));

// ---------- documents (§7) ----------
const doc = (id: string) => `/sales/documents/${id}`;

export const useDocuments = (params: Params, enabled = true) => useSalQuery(["documents", params], () => paged<SalesDocument>("/sales/documents", params), enabled);

export const useDocument = (id: string | undefined) => useSalQuery(["document", id], () => salGet<SalesDocument>(doc(id ?? "")), Boolean(id));

export const useCreateDocument = () => useSalMutation((body: Record<string, unknown>) => salSend<SalesDocument>("post", "/sales/documents", body));

export const useUpdateDocument = () => useSalMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => salSend<SalesDocument>("patch", doc(id), body));

export type DocServerAction = "send" | "accept" | "reject" | "confirm" | "cancel" | "convert-to-order" | "create-delivery-note" | "create-invoice";

export const useDocumentAction = () =>
  useSalMutation(({ id, action, body, key }: { id: string; action: DocServerAction; body?: Record<string, unknown>; key?: string }) =>
    salSend<{ id?: string; [key: string]: unknown }>("post", `${doc(id)}/${action}`, body ?? {}, action === "create-invoice" ? (key ?? createIdempotencyKey()) : key));

// ---------- price agreements (§8) ----------
export const usePriceAgreements = (params: Params, enabled = true) => useSalQuery(["price-agreements", params], () => paged<PriceAgreement>("/sales/price-agreements", params), enabled);

export const useCustomerPriceAgreements = (id: string, enabled = true) =>
  useSalQuery(["customer-prices", id], async () => listOf<PriceAgreement>(await salGet<unknown>(`${cu(id)}/price-agreements`)), enabled);

export const useResolvePrice = (params: { customer_id: string; item_id: string; date?: string }, enabled = true) =>
  useSalQuery(["resolve-price", params], () => salGet<{ price?: string | null; agreed_price?: string | null; source?: string | null; agreement_id?: string | null } | null>("/sales/price-agreements/resolve", params), enabled && Boolean(params.customer_id && params.item_id));

export const useCreatePriceAgreement = () => useSalMutation((body: Record<string, unknown>) => salSend<PriceAgreement>("post", "/sales/price-agreements", body));

export const usePriceAgreementAction = () =>
  useSalMutation(({ id, action }: { id: string; action: "approve" | "cancel" }) => salSend<PriceAgreement>("post", `/sales/price-agreements/${id}/actions/${action}`, {}));

// ---------- contracts (§9) ----------
const sc = (id: string) => `/sales/contracts/${id}`;

export const useContracts = (params: Params, enabled = true) => useSalQuery(["contracts", params], () => paged<SalesContract>("/sales/contracts", params), enabled);

export const useContract = (id: string | undefined) => useSalQuery(["contract", id], () => salGet<SalesContract>(sc(id ?? "")), Boolean(id));

export const useCreateContract = () => useSalMutation((body: Record<string, unknown>) => salSend<SalesContract>("post", "/sales/contracts", body));

export const useContractAction = () =>
  useSalMutation(({ id, action, body, key }: { id: string; action: "complete" | "cancel" | "actions/generate-invoice" | "milestone-events"; body?: Record<string, unknown>; key?: string }) =>
    salSend<{ id?: string; [key: string]: unknown }>("post", `${sc(id)}/${action}`, body ?? {}, action === "actions/generate-invoice" ? (key ?? createIdempotencyKey()) : key));

// ---------- statement and reports (§10, W6 §5.1) ----------
export interface StatementParams {
  date_from: string;
  date_to: string;
  currency_code?: string;
}

export const useStatement = (id: string, params: StatementParams, enabled = true) =>
  useSalQuery(["statement", id, params], async () => {
    const data = await salGet<Record<string, unknown>>(`${cu(id)}/statement`, { ...params });

    return { ...(data ?? {}), rows: listOf<StatementRow>(data, ["rows", "lines", "entries", "items", "transactions"]) } as Statement;
  }, enabled);

export function exportStatement(id: string, params: StatementParams & { format: StatementFormat }, fallbackName: string) {
  return downloadFile(`${cu(id)}/statement/export`, { ...params }, fallbackName);
}

export const useSendStatement = () =>
  useSalMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => salSend<{ status?: "sent" | "failed"; email?: string; provider?: string }>("post", `${cu(id)}/statement/send`, body));

export const useAging = (params: Params, enabled = true) =>
  useSalQuery(["aging", params], async () => {
    const data = await salGet<Record<string, unknown>>("/sales/reports/aging", params);

    return { ...pageOf<Record<string, unknown>>(data, params.page, params.limit), totals: (data?.totals ?? null) as Record<string, unknown> | null };
  }, enabled);

export const useAnalytics = (params: Record<string, unknown>, enabled = true) => useSalQuery(["analytics", params], () => salGet<Record<string, unknown>>("/sales/reports/customer-analytics", params), enabled);

// ---------- alerts and settings (§11) ----------
export const useAlerts = (params: Params, enabled = true) => useSalQuery(["alerts", params], () => paged<Alert>("/sales/alerts", params), enabled);

export const useResolveAlert = () => useSalMutation((id: string) => salSend<Alert>("post", `/sales/alerts/${id}/resolve`, {}));

export const useSalSettings = (enabled = true) => useSalQuery(["settings"], () => salGet<SalSettings>("/sales/settings"), enabled);

export const useSaveSalSettings = () => useSalMutation((body: Record<string, unknown>) => salSend<SalSettings>("patch", "/sales/settings", body));

export const useRunDailyJobs = () => useSalMutation(() => salSend<Record<string, unknown>>("post", "/sales/settings/run-daily-jobs", {}));
