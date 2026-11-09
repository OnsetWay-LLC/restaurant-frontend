import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
} from "@onsetway/i18n";

/*
 * ==========================================
 * SERVER ERROR → WHERE TO SHOW IT
 * ==========================================
 *
 * The Backend answers with `error.code`
 * (contracts: "use error.code, not message").
 * Each form says which codes belong to which
 * field; everything else becomes one clear
 * alert at the top of the form.
 *
 * Messages are keys in the `errors` namespace:
 * server.<CODE>.
 */
/*
 * A screen whose Backend endpoint is not
 * built yet (e.g. create user, Addendum §8).
 * Shown as "not connected yet", never as a
 * generic failure.
 */
export class BackendPendingError extends Error {
  readonly endpoint: string;

  constructor(endpoint: string) {
    super(`Backend endpoint not available yet: ${endpoint}`);
    this.name = "BackendPendingError";
    this.endpoint = endpoint;
  }
}

export type FieldCodeMap<TField extends string> = Partial<
  Record<string, TField>
>;

export interface FormAlert {
  messageKey: string;

  /*
   * i18n interpolation values, e.g. { limit }.
   */
  values?: Record<string, unknown>;

  /*
   * Extra lines, e.g. missing permissions.
   */
  detailsKey?: string;

  details?: string[];
}

export interface MappedServerError<TField extends string> {
  field?: {
    name: TField;
    messageKey: string;
  };

  alert?: FormAlert;
}

/*
 * Codes that have their own message in
 * errors.server (anything else → GENERIC).
 */
export const KNOWN_SERVER_CODES = new Set([
  // POS admin W1-W3
  "INVALID_CREDENTIALS",
  "POS_QUICK_NOTE_EXISTS",
  "POS_PLU_TAKEN",
  "TIP_WEIGHTS_NOT_100",
  "TIP_POOL_OVERLAP",
  "TIP_POOL_EMPTY",
  "TIP_NO_ELIGIBLE_EMPLOYEES",
  "PAYROLL_ALREADY_POSTED",
  "TIP_POOL_APPLIED",
  "INVALID_TIP_POOL_STATUS",
  "SES_PERIOD_LOCKED",
  "SES_PERIOD_INCOMPLETE_DAYS",
  "SES_PERIOD_NOT_ENDED",
  "SES_PERIOD_RANGE_OVERLAP",
  "SES_PERIOD_RANGE_INVALID",
  "SES_PERIOD_ALREADY_CLOSED",
  "SES_PERIOD_NOT_CLOSED",
  "SES_SETTLEMENT_NO_PAYMENTS",
  "SES_SETTLEMENT_PAYMENT_NOT_IN_BATCH",
  "SES_SETTLEMENT_ALREADY_MATCHED",
  // POS admin
  "PIN_INVALID_FORMAT",
  "PIN_TOO_WEAK",
  "PIN_NOT_UNIQUE_IN_BRANCH",
  "POS_TERMINAL_NOT_FOUND",
  "POS_TERMINAL_CODE_EXISTS",
  "POS_TERMINAL_REVOKED",
  "SES_BUSINESS_DATE_INVALID",
  "SES_BUSINESS_DAY_ALREADY_CLOSED",
  "SES_BUSINESS_DAY_NOT_FOUND",
  "SES_SHIFT_STILL_OPEN",
  "SES_LATE_CLOSE_REQUIRES_APPROVAL",
  "SES_HANDOVER_NOT_FOUND",
  "SES_HANDOVER_ALREADY_DEPOSITED",
  "SES_HANDOVER_SOURCE_INVALID",
  "SES_HANDOVER_SAME_USER",
  "SES_HANDOVER_RECEIVER_INVALID",
  "SES_SESSION_NOT_CLOSED",
  "SES_SESSION_NOT_COUNTED",
  "SES_HANDOVER_ALREADY_EXISTS",
  "SES_HANDOVER_REASON_REQUIRED",
  "KDS_STATION_EXISTS",
  "KDS_STATION_NOT_FOUND",
  "KDS_ROUTE_TARGET",
  "KDS_STATION_INVALID",
  "KDS_ROUTE_NOT_FOUND",
  "POS_WAREHOUSE_INVALID",
  "POS_REFUND_NOT_FOUND",
  "POS_CHEQUE_REPLACEMENT_REQUIRED",
  "POS_CHEQUE_NOTE_REQUIRED",
  "POS_CHEQUE_STATUS_INVALID",
  "POS_CHEQUE_NOT_FOUND",
  // POS cashier (POS v1 + gaps)
  "INVALID_ACCESS_TOKEN",
  "ACCESS_TOKEN_REQUIRED",
  "SEC_SESSION_REVOKED",
  "USER_INACTIVE",
  "AUTHORIZATION_CHANGED",
  "MFA_REQUIRED",
  "INVALID_DEVICE_TOKEN",
  "INVALID_PIN",
  "PIN_NOT_ALLOWED_FOR_ROLE",
  "ACCOUNT_LOCKED",
  "POS_APPROVAL_PERMISSION_INVALID",
  "APPROVER_NOT_AUTHORIZED",
  "SES_TERMINAL_INVALID",
  "SES_BUSINESS_DAY_CLOSED",
  "SES_SHIFT_ALREADY_OPEN",
  "SES_SHIFT_NOT_FOUND",
  "SES_SHIFT_ALREADY_CLOSED",
  "SES_SESSION_STILL_OPEN",
  "SES_VARIANCE_UNRESOLVED",
  "SES_CURRENCY_MISMATCH",
  "SES_SESSION_ALREADY_OPEN",
  "SES_SESSION_NOT_FOUND",
  "SES_REASON_INVALID",
  "SES_REASON_NOTE_REQUIRED",
  "SES_SESSION_CLOSED",
  "SES_INSUFFICIENT_CASH",
  "SES_MOVEMENT_NOT_FOUND",
  "SES_MOVEMENT_NOT_PENDING",
  "SES_SELF_APPROVAL_FORBIDDEN",
  "SES_COUNT_ALREADY_CONFIRMED",
  "SES_DENOMINATION_DUPLICATE",
  "SES_VARIANCE_NOT_FOUND",
  "SES_VARIANCE_NOT_FLAGGED",
  "SES_REPORT_NOT_FOUND",
  "TBL_TABLE_MERGED",
  "TBL_MERGE_NEEDS_TWO",
  "TBL_MERGE_NOT_EMPTY",
  "POS_ORDER_NOT_YOURS",
  "ORDER_LOCKED",
  "POS_ORDER_NOT_EDITABLE",
  "POS_ORDER_HAS_PAYMENTS",
  "POS_TERMINAL_INVALID",
  "POS_TABLE_ONLY_DINE_IN",
  "POS_NO_OPEN_SHIFT",
  "POS_NO_OPEN_CASH_SESSION",
  "POS_TABLE_INVALID",
  "POS_TABLE_NOT_AVAILABLE",
  "POS_TABLE_OCCUPIED",
  "POS_CUSTOMER_NOT_FOUND",
  "POS_ITEM_NOT_SOLD",
  "POS_ITEM_UNAVAILABLE",
  "POS_OPEN_PRICE_REQUIRED",
  "POS_OPEN_PRICE_RANGE",
  "POS_ITEM_NO_PRICE",
  "POS_PRICE_NOT_OPEN",
  "POS_MODIFIER_INVALID",
  "POS_MODIFIER_DUPLICATE",
  "POS_MODIFIER_COUNT",
  "POS_LINE_SENT",
  "POS_ORDER_EMPTY",
  "POS_ORDER_HAS_SENT_LINES",
  "POS_REASON_REQUIRED",
  "DISCOUNT_APPROVAL_REQUIRED",
  "DISCOUNT_ABOVE_APPROVER_LIMIT",
  "COMP_APPROVAL_REQUIRED",
  "COMP_DAILY_LIMIT_EXCEEDED",
  "POS_DISCOUNT_NOT_FOUND",
  "POS_NOTHING_TO_SEND",
  "POS_NO_SALES_WAREHOUSE",
  "POS_LINE_NOT_SENT",
  "VOID_APPROVAL_REQUIRED",
  "POS_VOID_QTY",
  "POS_PAYMENT_METHOD_NOT_READY",
  "POS_TIP_METHOD_INVALID",
  "POS_CHEQUE_DETAILS_REQUIRED",
  "POS_PAYMENT_REFERENCE_REQUIRED",
  "POS_TIP_USER_REQUIRED",
  "POS_ORDER_NOT_PAYABLE",
  "POS_OVERPAYMENT",
  "POS_CUSTOMER_REQUIRED",
  "POS_NO_CREDIT_LIMIT",
  "CREDIT_LIMIT_EXCEEDED",
  "POS_TOTAL_CHANGED",
  "POS_JOURNAL_UNBALANCED",
  "POS_INVOICE_NOT_FOUND",
  "POS_CHEQUE_APPROVAL_REQUIRED",
  "POS_SHARE_AMOUNT_MISMATCH",
  "POS_SHARE_NOT_FOUND",
  "POS_SHARE_NOT_OPEN",
  "POS_SHARES_ALREADY_PAID",
  "CRM_WALLET_INSUFFICIENT",
  "CRM_CUSTOMER_NOT_FOUND",
  "POS_REFUND_SCOPE_INVALID",
  "POS_ORDER_NOT_REFUNDABLE",
  "POS_REFUND_APPROVAL_REQUIRED",
  "POS_REFUND_LINE_INVALID",
  "REFUND_EXCEEDS_PAID_AMOUNT",
  "POS_INVOICE_SNAPSHOT_INVALID",
  "POS_TRANSFER_EMPTY",
  "POS_TRANSFER_SAME_TABLE",
  "POS_WAITER_INVALID",
  "POS_MOVE_SAME_ORDER",
  "POS_ORDER_OTHER_BRANCH",
  "POS_LINE_HAS_DISCOUNT",
  "POS_SPLIT_HAS_DISCOUNT",
  "POS_SPLIT_QUANTITY_EXCEEDS",
  "POS_SPLIT_SENT_LINE_WHOLE",
  "POS_REVERSE_APPROVAL_REQUIRED",
  "POS_PAYMENT_NOT_REVERSIBLE",
  "POS_CHEQUE_NOT_REVERSIBLE",
  "POS_UNDO_NOT_ALLOWED",
  // KDS (POS §5)
  "POS_LINE_NOT_FOUND",
  "POS_ORDER_NOT_FOUND",
  "POS_LINE_STATUS",
  "INVALID_BRANCH_CONTEXT",
  // Tables and QR
  "TBL_SECTION_EXISTS",
  "TBL_TABLE_EXISTS",
  "TBL_SECTION_NOT_FOUND",
  "TBL_TABLE_NOT_FOUND",
  "TBL_SECTION_OTHER_BRANCH",
  "TBL_TABLE_HAS_ORDER",
  "QR_TOKEN_NOT_FOUND",
  "QR_DIRECT_NOT_CONFIGURED",
  "QR_DIRECT_USER_INVALID",
  "QR_PAGER_DATES_INVALID",
  "QR_WAITER_INVALID",
  // Menu items
  "OPEN_PRICE_LIMITS_REQUIRED",
  "INVALID_PRICE_RANGE",
  "DUPLICATE_SKU",
  "DUPLICATE_BARCODE",
  "IMAGE_LIMIT_REACHED",
  "PRIMARY_IMAGE_REQUIRED",
  "IMAGE_NOT_FOUND",
  "BARCODE_NOT_FOUND",
  "MODIFIER_GROUP_INACTIVE",
  "MODIFIER_GROUP_EMPTY",
  "DUPLICATE_LINK",
  "LINK_NOT_FOUND",
  "CURRENCY_PRICE_REQUIRED",
  "USE_BASE_PRICE",
  "INVALID_CURRENCY",
  // Menu MNU v1.1
  "CATEGORY_NOT_FOUND",
  "PARENT_CATEGORY_INACTIVE",
  "MAX_CATEGORY_DEPTH_EXCEEDED",
  "CATEGORY_BRANCH_MISMATCH",
  "CATEGORY_IN_USE",
  "INVALID_TIME_WINDOW",
  "MODIFIER_GROUP_NOT_FOUND",
  "MODIFIER_OPTION_NOT_FOUND",
  "INVALID_SELECTION_RANGE",
  "TOO_MANY_DEFAULTS",
  "INVALID_EXPIRY",
  "PRIMARY_NAME_REQUIRED",
  "INVALID_TRANSLATION",
  "IMAGE_REQUIRED",
  "PRICE_NOT_FOUND",
  "OPEN_PRICE_ITEM",
  "ITEM_NOT_IN_BRANCH",
  "UNKNOWN_TAX_GROUP",
  "INVALID_AUTO_RESET",
  "RECORD_NOT_FOUND",
  "ITEM_ALREADY_86D",
  "ALREADY_ENDED",
  "OVERRIDE_NOT_FOUND",
  // Recipes RCP v1.4 + v1.5
  "SETTINGS_FIELD_NOT_ALLOWED",
  "INVALID_THRESHOLD_ORDER",
  "RECIPE_IN_USE",
  "RECIPE_NOT_FOUND",
  "VERSION_NOT_FOUND",
  "INGREDIENT_LINE_NOT_FOUND",
  "DUPLICATE_ACTIVE_RECIPE",
  "MENU_ITEM_REQUIRED",
  "OUTPUT_ITEM_REQUIRED",
  "OUTPUT_ITEM_NOT_FOUND",
  "INGREDIENT_NOT_FOUND",
  "YIELD_IO_INCOMPLETE",
  "PORTION_INCOMPLETE",
  "SUB_RECIPE_NOT_ACTIVE",
  "CIRCULAR_RECIPE_REFERENCE",
  "MAX_SUB_RECIPE_DEPTH_EXCEEDED",
  "VERSION_IMMUTABLE",
  "OPEN_VERSION_EXISTS",
  "NO_APPROVED_VERSION",
  "ONLY_VERSION",
  "RECIPE_ARCHIVED",
  "RECIPE_SCOPE_DENIED",
  "RECIPE_EMPTY",
  "YIELD_DATA_REQUIRED",
  "NOT_RECIPE_APPROVER",
  "VERSION_NOT_PENDING",
  "NOT_HEAD_OFFICE_RECIPE",
  "DUPLICATE_INGREDIENT_LINE",
  "SUBSTITUTE_NOT_FOUND",
  "INVALID_SUBSTITUTE_SELF_REFERENCE",
  "NOT_A_RECIPE_INGREDIENT",
  "DUPLICATE_SUBSTITUTE",
  "SUBSTITUTE_NOT_PENDING",
  "PRODUCTION_NOT_FOUND",
  "NOT_PREP_RECIPE",
  "RECIPE_NOT_ACTIVE",
  "RECIPE_BRANCH_MISMATCH",
  "OUTPUT_QTY_TOO_SMALL",
  "VERSION_SUPERSEDED",
  "NOT_MENU_RECIPE",
  "NOT_BRANCH_COPY",
  "OUTPUT_ALREADY_CONSUMED",
  "PRODUCTION_ALREADY_REVERSED",
  // Purchasing PUR v1.1
  "ALERT_ALREADY_REQUESTED",
  "BRANCH_MISMATCH",
  "BRANCH_REQUIRED",
  "BRANCH_SCOPE_REQUIRED",
  "DEBIT_NOTE_CANCELLED",
  "DUPLICATE_ALLOCATION",
  "DUPLICATE_RECEIPT_LINE",
  "DUPLICATE_RFQ_LINE",
  "DUPLICATE_SUPPLIER_INVOICE",
  "EMPTY_RECEIPT_LINE",
  "GOODS_RECEIPT_NOT_FOUND",
  "INVALID_EXPECTED_DATE",
  "INVALID_EXPENSE_ACCOUNT",
  "INVALID_INVOICE_STATUS",
  "INVALID_ORDER_STATUS",
  "INVALID_PERIOD",
  "INVALID_PRICE",
  "INVALID_QUANTITY",
  "INVALID_RECEIPT_STATUS",
  "INVALID_REFERENCE",
  "INVALID_RFQ_STATUS",
  "INVALID_STATUS",
  "INVALID_VALIDITY_PERIOD",
  "INVOICE_BLOCKED",
  "INVOICE_HAS_NO_LINES",
  "INVOICE_HAS_PAYMENTS",
  "INVOICE_HAS_RETURNS",
  "INVOICE_LINE_INCOMPLETE",
  "INVOICE_NOT_BLOCKED",
  "INVOICE_NOT_POSTED",
  "INVOICE_SUPPLIER_MISMATCH",
  "MIXED_BRANCHES",
  "NOTHING_TO_ALLOCATE",
  "NOTHING_TO_INVOICE",
  "NOTHING_TO_RETURN",
  "NOT_AN_ORDER_RECEIPT",
  "ORDER_FULLY_RECEIVED",
  "ORDER_HAS_NO_LINES",
  "ORDER_LINE_NOT_FOUND",
  "ORDER_LINE_REQUIRED",
  "ORDER_MISMATCH",
  "ORDER_NOT_FOUND",
  "ORDER_NOT_RECEIVABLE",
  "ORDER_PRICE_REQUIRED",
  "OVER_PAYMENT",
  "PO_REQUIRED",
  "PURCHASE_INVOICE_NOT_FOUND",
  "PURCHASE_ORDER_NOT_FOUND",
  "PURCHASE_REQUEST_NOT_FOUND",
  "QTY_EXCEEDS_RECEIVED",
  "QUOTE_EXPIRED",
  "QUOTE_INCOMPLETE",
  "QUOTE_NOT_FOUND",
  "RECEIPT_HAS_NO_LINES",
  "RECEIPT_LINE_INCOMPLETE",
  "RECEIPT_LINE_INVALID",
  "RECEIPT_LINE_INVOICED",
  "RECEIPT_LINE_NOT_FOUND",
  "RECEIPT_LINE_RETURNED",
  "RECEIPT_NOT_ELIGIBLE",
  "RECEIPT_NOT_FOUND",
  "REORDER_ALERT_NOT_FOUND",
  "REORDER_ALERT_RESOLVED",
  "REQUEST_HAS_NO_LINES",
  "RETURN_HAS_NO_LINES",
  "RETURN_NOT_DRAFT",
  "RETURN_NOT_FOUND",
  "RETURN_QTY_EXCEEDS_RECEIVED",
  "RFQ_HAS_NO_LINES",
  "RFQ_HAS_NO_SUPPLIERS",
  "RFQ_LINE_NOT_FOUND",
  "RFQ_NOT_FOUND",
  "SUPPLIER_CONTACT_NOT_FOUND",
  "SUPPLIER_MISMATCH",
  "SUPPLIER_NOT_ACTIVE",
  "SUPPLIER_NOT_INVITED",
  "SUPPLIER_PAYMENT_NOT_FOUND",
  "VOUCHER_NOT_ALLOCATABLE",
  "VOUCHER_REMAINDER_TOO_LOW",
  "VOUCHER_VOIDED",
  "WAREHOUSE_REQUIRED",
  // Purchasing PUR v1.0
  "BELOW_MIN_ORDER_QTY",
  "SUPPLIER_ITEM_EXISTS",
  "SUPPLIER_ITEM_NOT_FOUND",
  "CONTACT_NOT_FOUND",
  "QC_REQUIRED",
  "QC_TOTAL_CHANGED",
  "OVER_RECEIPT_APPROVAL_REQUIRED",
  "OVER_RECEIPT",
  "REJECT_REASON_REQUIRED",
  "REJECT_REASON_INVALID",
  "RECEIPT_NOT_POSTED",
  "USE_UNLINKED_ENDPOINT",
  "RETURN_STATE",
  "DEBIT_NOTE_STATE",
  "DEBIT_NOTE_OF_RETURN",
  "DEBIT_NOTE_INCOMPLETE",
  "DEBIT_NOTE_NOT_FOUND",
  "LANDED_COST_STATE",
  "LANDED_COST_NOT_FOUND",
  "LANDED_COST_NOT_POSTED",
  "AWARD_LINE_INVALID",
  "AWARD_JUSTIFICATION_REQUIRED",
  "LINE_ALREADY_DECIDED",
  "NOTHING_TO_AWARD",
  "RFQ_LINK_INVALID",
  "RFQ_LINK_EXPIRED",
  "CONVERT_QTY_EXCEEDS_OPEN",
  "NOTHING_TO_CONVERT",
  "REQUEST_LINE_INVALID",
  "ORDER_HAS_RECEIPTS",
  "ORDER_HAS_INVOICES",
  "STATEMENT_NOT_FOUND",
  "STATEMENT_LINE_NOT_FOUND",
  "STATEMENT_HAS_OPEN_LINES",
  "IDEMPOTENCY_KEY_INVALID",
  "IDEMPOTENCY_KEY_REUSED",
  "IDEMPOTENCY_IN_PROGRESS",
  // Accounting v4.0
  "YEAR_CLOSE_CHECKLIST_FAILED",
  "CLOSE_REQUEST_EXISTS",
  "FISCAL_YEAR_ALREADY_CLOSED",
  "YEAR_CLOSE_INVALID_STATE",
  "LATER_YEAR_CLOSED",
  "CLOSING_ENTRY_NOT_AUTHORIZED",
  "CLOSING_ENTRY_NOT_POSTED",
  "INVALID_FISCAL_YEAR",
  "YEAR_CLOSE_NOT_FOUND",
  "TAX_RETURN_INCOMPLETE",
  "TAX_RETURN_ALREADY_APPROVED",
  "TAX_RETURN_NOT_DRAFT",
  "TAX_RETURN_NOT_APPROVED",
  "TAX_RETURN_ALREADY_RECORDED",
  "AMENDMENT_EXISTS",
  "UNKNOWN_BOX",
  "INVALID_AMOUNT",
  "DOCUMENT_NOT_POSTED",
  "TAX_RETURN_NOT_FOUND",
  // Accounting v4.0
  "EXPORT_TOO_LARGE",
  // Accounting v4.0
  "INVALID_CASH_ACCOUNT",
  "INVALID_COUNTER_ACCOUNT",
  "PARTY_NOT_FOUND",
  "PARTY_TYPE_NOT_SUPPORTED",
  "VOUCHER_HAS_INVOICE_ALLOCATIONS",
  "CASH_VOUCHER_NOT_FOUND",
  "CASH_VOUCHER_ALREADY_VOIDED",
  "FISCAL_YEAR_CLOSED",
  // Accounting v4.0 — books, accounts, system accounts, roles
  "ACC_BOOK_ALREADY_INITIALIZED",
  "ACC_MOTHER_BOOK_REQUIRED",
  "ACC_HEAD_OFFICE_MISSING",
  "ACC_BOOK_MODE_REQUIRED",
  "ACC_COPY_NOT_ALLOWED",
  "ACC_ROOT_CODES_INVALID",
  "ACC_BOOK_NOT_INITIALIZED",
  "ACC_BOOK_LOCKED",
  "ACC_ACCOUNT_FROM_MOTHER",
  "ACC_PARENT_NOT_CATEGORY",
  "ACC_OTHER_NATURE_REQUIRED",
  "ACC_MOTHER_LINK_NOT_NEEDED",
  "ACC_MOTHER_ACCOUNT_INVALID",
  "ACCOUNT_HAS_ENTRIES",
  "ACCOUNT_IN_USE",
  "ACC_MAPPING_LOCKED",
  "MAPPING_KEY_NOT_FOR_BOOK",
  "MAPPING_ACCOUNT_TYPE_MISMATCH",
  "ACC_BOOK_MAPPING_INCOMPLETE",
  "ACC_BOOK_READ_ONLY",
  "CFO_ASSIGNED_BY_OWNER",
  "ACCOUNTANTS_MANAGED_BY_CFO",
  "ACCOUNTING_ROLE_SCOPE_INVALID",
  "JOURNAL_ENTRY_MIXED_BOOKS",
  "OPENING_ENTRY_EXISTS",
  "OPENING_BALANCE_SHEET_ONLY",
  "CURRENT_ACCOUNT_PROTECTED",
  "CLOSING_ENTRY_PROTECTED",
  // Delivery settings (DLV v1 §2–§3)
  // Platform price lists and item matching (DLV v1 §6–§7)
  "DLV_PROVIDER_BRANCH_NOT_LINKED",
  "DLV_CURRENCY_MISMATCH",
  "CURRENCY_NOT_USED",
  "DLV_MARKUP_REQUIRED",
  "DLV_DRAFT_EXISTS",
  "DLV_PRICE_LIST_NOT_DRAFT",
  "DLV_PRICE_LIST_IS_DRAFT",
  "DLV_PRICE_LIST_EMPTY",
  "DLV_PRICE_LIST_ORPHANED",
  "DLV_PRICE_BELOW_BASE",
  "DLV_NEGATIVE_PRICE",
  "DLV_PRICE_LIST_NOT_FOUND",
  "DLV_PRICE_LIST_ITEM_NOT_FOUND",
  "DLV_CATALOG_DUPLICATE_CODE",
  "DLV_INVALID_MAPPING",
  "DLV_MAPPING_DUPLICATE",
  "DLV_MAPPING_ALREADY_VOID",
  "DLV_MAPPING_NOT_FOUND",
  // Delivery companies (DLV v1 §4–§5)
  "DLV_PROVIDER_CODE_DUPLICATE",
  "DLV_INVALID_ACCOUNT",
  "DLV_TERMS_BACKDATED",
  "DLV_TERMS_DATE_CONFLICT",
  "DLV_TERMS_STARTED",
  "DLV_TERMS_NOT_FOUND",
  "DUPLICATE_BRANCH",
  "DLV_SECRETS_KEY_MISSING",
  "DLV_PROVIDER_ARCHIVED",
  "DLV_PROVIDER_NOT_ARCHIVED",
  "DLV_PROVIDER_NOT_FOUND",
  "DLV_INVALID_SCOPE",
  "DLV_INVALID_COMMISSION",
  "DLV_COMMISSION_RULE_CONFLICT",
  "DLV_SHARE_REQUIRED",
  "DLV_FEE_POLICY_CONFLICT",
  "DLV_COMMISSION_RULE_NOT_FOUND",
  "DLV_FEE_POLICY_NOT_FOUND",
  "DLV_DRIVER_PHONE_DUPLICATE",
  "DLV_DRIVER_EMPLOYEE_DUPLICATE",
  "DLV_DRIVER_NAME_REQUIRED",
  "DLV_DRIVER_NOT_ON_SHIFT",
  "DLV_DRIVER_ON_SHIFT",
  "DLV_REASON_REQUIRED",
  "DLV_DRIVER_SUSPENDED",
  "DLV_DRIVER_BRANCH_NOT_ALLOWED",
  "DLV_SHIFT_ALREADY_OPEN",
  "DLV_SHIFT_NOT_OPEN",
  "DLV_SHIFT_NOT_FOUND",
  "DLV_DRIVER_ARCHIVED",
  "DLV_DRIVER_NOT_ARCHIVED",
  "DLV_DRIVER_NOT_FOUND",
  "DLV_BRANCH_LOCATION_REQUIRED",
  "DLV_RADIUS_REQUIRED",
  "DLV_AREAS_REQUIRED",
  "DLV_INVALID_GEOMETRY",
  "DLV_INVALID_FEE_TIERS",
  "DLV_ZONE_OVERLAP",
  "DLV_ADDRESS_REQUIRED",
  "DLV_ADDRESS_OUT_OF_ZONE",
  "DLV_ZONE_ARCHIVED",
  "DLV_ZONE_NOT_FOUND",
  // Currencies in accounting (ACC-FX v1.0)
  "FX_PAIR_NOT_BASE",
  "FX_RATE_FUTURE_DATE",
  "FX_RATE_IN_USE",
  "FX_RATE_NOT_FOUND",
  "NO_RATE_AVAILABLE",
  "FX_FETCH_FAILED",
  "FX_FETCH_RUNNING",
  "ACC_FX_RATE_MISSING",
  "ACC_FX_RATE_STALE",
  "BASE_CURRENCY_LOCKED",
  "BRANCH_CURRENCY_LOCKED",
  // Tax (TAX v2.1)
  "PRICE_MODE_CONFIRMATION_REQUIRED",
  "SERVICE_CHARGE_TAXABLE_UNDEFINED",
  "SERVICE_CHARGE_INCOMPLETE",
  "TAX_PERIOD_INCOMPLETE",
  "MENU_ITEM_NOT_FOUND",
  "TAX_GROUP_CODE_EXISTS",
  "TAX_GROUP_NOT_FOUND",
  "TAX_RATE_PERIOD_OVERLAP",
  "EFFECTIVE_DATE_IN_PAST",
  "RATES_NOT_ALLOWED_FOR_TREATMENT",
  "TAX_GROUP_INACTIVE",
  "TAX_RATE_ALREADY_EFFECTIVE",
  "TAX_RATE_ALREADY_CANCELLED",
  "TAX_RATE_NOT_FOUND",
  "HEAD_OFFICE_MISSING",
  "UNKNOWN_CHANNEL",
  "INVALID_CHANNEL",
  "HEAD_OFFICE_USES_BASE_RATES",
  "BRANCH_RATE_NOT_FOUND",
  "BRANCH_RATE_ALREADY_ENDED",
  "BRANCH_RATE_ALREADY_CANCELLED",
  "BRANCH_COUNTRY_UNDEFINED",
  "TAX_CONFIG_MISSING",
  "CHANNEL_NOT_ENABLED",
  "DUPLICATE_LINE_NO",
  "LINE_ITEM_AND_COMBO",
  "COMBO_NOT_FOUND",
  "LINE_TAX_GROUP_MISSING",
  "UNKNOWN_TAX_CATEGORY",
  "DISCOUNT_EXCEEDS_LINE",
  "EXEMPTION_NOT_FOUND",
  "EXEMPTION_BRANCH_MISMATCH",
  "EXEMPTION_NOT_APPROVED",
  "EXEMPTION_ALREADY_USED",
  "EXEMPTION_ATTACHMENT_REQUIRED",
  "EXEMPTION_AMOUNT_EXCEEDED",
  "CALCULATION_LOG_NOT_FOUND",
  "EXEMPTION_REASON_CODE_EXISTS",
  "EXEMPTION_REASON_NOT_FOUND",
  "EXEMPTION_CERTIFICATE_REQUIRED",
  "CANNOT_APPROVE_OWN_EXEMPTION",
  "INVALID_EXEMPTION_STATUS",
  "TAX_GROUP_REQUIRED",
  // Configurable approvals (APR v1.0)
  "SELF_APPROVAL_FORBIDDEN",
  "ALREADY_SIGNED",
  "NOT_AN_APPROVER",
  "APPROVAL_REQUIRED",
  "APPROVAL_NOT_REQUIRED",
  "APPROVAL_LEVELS_REQUIRED",
  "APPROVAL_LEVEL_EMPTY",
  "UNKNOWN_ROLE",
  "UNKNOWN_USER",
  "VOUCHER_TYPE_ONLY_FOR_VOUCHERS",
  "UNKNOWN_DOCUMENT_TYPE",
  "INVALID_COUNT_STATUS",
  // Weekly edits v2 (2026-10-28) — branch registration + position, warehouse relocation
  "TAX_REGISTRATION_ALREADY_USED",
  "COMMERCIAL_REGISTRATION_ALREADY_USED",
  "BRANCH_COORDINATES_PAIR",
  "RELOCATION_WAREHOUSE_NOT_FOUND",
  "RELOCATION_WAREHOUSE_ARCHIVED",
  "RELOCATION_WAREHOUSE_IS_SELF",
  // HR v1.2 §2 — employee advances
  "ADVANCE_ALREADY_OPEN",
  "NOT_ALLOWED_FOR_OTHERS",
  "INVALID_FIRST_DUE_MONTH",
  "INVALID_PAYMENT_ACCOUNT",
  "AMOUNT_EXCEEDS_BALANCE",
  "INVALID_ADVANCE_STATUS",
  "ADVANCE_NOT_FOUND",
  "CANNOT_CANCEL",
  // HR v1.1 §8 — penalties & incentives (+ v1.2 §0)
  "CANNOT_ACT_ON_SELF",
  "REASON_REQUIRED",
  "DISCIPLINARY_ACTION_NOT_FOUND",
  "AMOUNT_NOT_ALLOWED",
  "AMOUNT_OR_DAYS_REQUIRED",
  "RECURRING_ONLY_FOR_BONUS",
  // HR v1.1 §9 — monthly sheet
  "PENDING_ITEMS_PRESENT",
  "INCOMPLETE_DAYS_PRESENT",
  "INVALID_SHEET_STATUS",
  "MONTHLY_SHEET_NOT_FOUND",
  // HR v1.1 §2–§7 — leave, short leave, absence, lateness
  "LEAVE_TYPE_CODE_DUPLICATE",
  "MULTIPLE_CONVERSION_TARGETS_NOT_ALLOWED",
  "LEAVE_TYPE_NOT_FOUND",
  "ENTITLEMENT_ALREADY_ALLOCATED",
  "BELOW_USED_DAYS",
  "ENTITLEMENT_NOT_FOUND",
  "LEAVE_CROSSES_YEAR",
  "NO_WORKING_DAYS",
  "LEAVE_DATE_OVERLAP",
  "EXCEEDS_MAX_CONSECUTIVE_DAYS",
  "EXCESS_NOT_ALLOWED",
  "LEAVE_TYPE_INACTIVE",
  "LEAVE_ALREADY_STARTED",
  "INVALID_REQUEST_STATUS",
  "LEAVE_REQUEST_NOT_FOUND",
  "EXCESS_CONFIRMATION_REQUIRED",
  "EXCESS_APPROVAL_REQUIRES_ADDITIONAL_PERMISSION",
  "INVALID_TIME_RANGE",
  "EXCEEDS_SHIFT_DURATION",
  "SHORT_LEAVE_OVERLAP",
  "PERIOD_ALREADY_PROCESSED",
  "NO_CONVERSION_TARGET",
  "PAST_DATE_NOT_ALLOWED",
  "ABSENCE_NOT_FOUND",
  "ABSENCE_ALREADY_VOIDED",
  "DEDUCTION_ALREADY_APPLIED",
  "DUPLICATE_TIER",
  "PERIOD_IN_FUTURE",
  "PENALTY_DAYS_REQUIRED",
  "PERMISSION_DENIED",
  "SEC_PRIVILEGE_ESCALATION_DENIED",
  "ENTITLEMENT_EXCEEDED",
  "RESTAURANT_UPDATE_EMPTY",
  "RESTAURANT_PROFILE_NOT_FOUND",
  "BRANCH_UPDATE_EMPTY",
  "INSTANCE_LIMITS_NOT_CONFIGURED",
  "SCOPE_OUT_OF_BOUNDS",
  "WAREHOUSE_NOT_FOUND",
  "INVALID_WAREHOUSE_BRANCH_ASSIGNMENT",
  "WAREHOUSE_ALREADY_FROZEN",
  "WAREHOUSE_NOT_FROZEN",
  "WAREHOUSE_SUPPLY_LINK_ALREADY_EXISTS",
  "WAREHOUSE_SUPPLY_SELF_LINK_NOT_ALLOWED",
  "INVALID_WAREHOUSE_SUPPLY_DIRECTION",
  "WAREHOUSE_SUPPLY_LINK_NOT_FOUND",
  "INSUFFICIENT_STOCK",
  "WAREHOUSE_FROZEN",
  "MOVEMENT_ALREADY_REVERSED",
  "MOVEMENT_NOT_FOUND",
  "DUPLICATE_SOURCE_REFERENCE",
  "ZERO_QUANTITY_MOVEMENT",
  "ITEM_NOT_FOUND_OR_INACTIVE",
  "ITEM_NOT_FOUND",
  "INCOMPATIBLE_UOM",
  "INVALID_CONVERSION_FACTOR",
  "BASE_UNIT_REQUIRED",
  "BRANCH_CODE_ALREADY_EXISTS",
  "HEAD_OFFICE_ALREADY_EXISTS",
  "INVALID_PARENT_BRANCH",
  "INVALID_HEAD_OFFICE_PARENT",
  "ROLE_CODE_ALREADY_EXISTS",
  "ROLE_NOT_FOUND",
  "ROLE_INACTIVE",
  "PARENT_ROLE_NOT_FOUND",
  "PARENT_ROLE_INACTIVE",
  "ROLE_INHERITANCE_CYCLE",
  "INVALID_PERMISSION",
  "DUPLICATE_ROLE_PERMISSION",
  "USER_NOT_FOUND",
  "SEC_SCOPE_BRANCH_REQUIRED",
  "SEC_SCOPE_BRANCH_INVALID",
  "TENANT_SCOPE_ID_NOT_ALLOWED",
  "USER_ROLE_ASSIGNMENT_NOT_FOUND",
  "USER_ROLE_REVOKE_CONFLICT",
  "WAREHOUSE_CODE_ALREADY_EXISTS",
  "SEC_USER_EMAIL_EXISTS",
  "SEC_USERNAME_EXISTS",
  "SEC_USER_PHONE_EXISTS",
  "SEC_SELF_STATUS_CHANGE_DENIED",
  "BRANCH_NOT_FOUND",
  "EMAIL_ALREADY_VERIFIED",
  "USER_EMAIL_MISSING",
  "EMAIL_DELIVERY_FAILED",
  /*
   * Inventory — Items.md
   */
  "ITEM_SKU_DUPLICATE",
  "UOM_INACTIVE",
  "NOTHING_TO_UPDATE",
  "ITEM_HAS_STOCK",
  /*
   * UOM-contract.md §18
   */
  "UNIT_NOT_FOUND",
  "UNIT_LINK_NOT_FOUND",
  "DENSITY_NOT_DEFINED",
  "SYSTEM_UNIT_READONLY",
  "UNIT_INACTIVE",
  "INVALID_FACTOR",
  "CATEGORY_MISMATCH",
  "UNIT_NOT_LINKED_TO_ITEM",
  "PARENT_UNIT_NOT_FOUND",
  "MAX_UNIT_LEVELS_EXCEEDED",
  "CIRCULAR_UNIT_HIERARCHY",
  "CONVERSION_PATH_NOT_FOUND",
  "DENSITY_NOT_APPLICABLE",
  "INVALID_DENSITY_VALUE",
  "DUAL_DISPLAY_UNIT_REQUIRED",
  "QTY_FRACTION_ON_INDIVISIBLE_UNIT",
  "ALTERNATE_UNIT_ALREADY_LINKED",
  "CONCURRENT_REVISION_CONFLICT",
  "BASE_UNIT_LOCKED_HAS_MOVEMENTS",
  "UOM_CATEGORY_NOT_FOUND",
  "INVALID_DIMENSION",
  "UOM_CATEGORY_CODE_DUPLICATE",
  "CATEGORY_NAME_DUPLICATE",
  "SYSTEM_CATEGORY_READONLY",
  "UOM_CATEGORY_UPDATE_EMPTY",
  "CATEGORY_INACTIVE",
  "UNIT_CODE_DUPLICATE",
  "UOM_UNIT_UPDATE_EMPTY",
  /*
   * Inventory — Batches, Expiry & FEFO.md §3, §5
   */
  "BATCH_INFO_REQUIRED",
  "INVALID_EXPIRY_DATE",
  "BATCH_NOT_FOUND",
  "BATCH_BLOCKED",
  "BATCH_EXPIRED",
  "INSUFFICIENT_BATCH_STOCK",
  "NO_AVAILABLE_BATCH",
  "FEFO_OVERRIDE_NOT_ALLOWED",
  "OVERRIDE_REASON_REQUIRED",
  "BATCH_ALREADY_BLOCKED",
  "BATCH_NOT_BLOCKED",
  /*
   * Inventory — Costing & Valuation.md §1
   */
  "UNIT_COST_REQUIRED",
  "INVALID_UNIT_COST",
  /*
   * # HR — Employees.md §3, §6
   */
  "DUPLICATE_NATIONAL_ID",
  "EMPLOYEE_NOT_FOUND",
  "POSITION_NOT_FOUND",
  "TERMINATION_DATE_REQUIRED",
  "INVALID_TERMINATION_DATE",
  "TERMINATION_DATE_NOT_ALLOWED",
  /*
   * Accounting — Core.md §3–§7, Reports.md
   */
  "CHART_ALREADY_INITIALIZED",
  "ACCOUNT_NOT_FOUND",
  "PARENT_ACCOUNT_NOT_FOUND",
  "PARENT_ACCOUNT_INACTIVE",
  "PARENT_ACCOUNT_HAS_ENTRIES",
  "MAX_ACCOUNT_LEVEL_EXCEEDED",
  "ACCOUNT_TYPE_MISMATCH",
  "ACCOUNT_CODE_OUT_OF_RANGE",
  "ACCOUNT_CODE_DUPLICATE",
  "ACCOUNT_CODE_RANGE_EXHAUSTED",
  "SYSTEM_ACCOUNT_LOCKED",
  "ACCOUNT_IS_MAPPED",
  "ACCOUNT_HAS_ACTIVE_CHILDREN",
  "MAPPING_KEY_NOT_FOUND",
  "ACCOUNT_NOT_POSTABLE",
  "MAPPING_NOT_FOUND",
  "FISCAL_YEAR_START_LOCKED",
  "FISCAL_YEAR_NOT_CONFIGURED",
  "PERIOD_NOT_ENDED",
  "PERIOD_HAS_PENDING_ENTRIES",
  "PERIOD_ALREADY_CLOSED",
  "PERIOD_NOT_FOUND",
  "PERIOD_LOCKED",
  "PERIOD_NOT_CLOSED",
  "PERIOD_CLOSED",
  "JOURNAL_ENTRY_REQUIRES_MIN_TWO_LINES",
  "INVALID_JOURNAL_LINE",
  "JOURNAL_ENTRY_UNBALANCED",
  "INVALID_ENTRY_DATE",
  "INVALID_ENTRY_STATUS",
  "SELF_APPROVAL_NOT_ALLOWED",
  "ENTRY_ALREADY_REVERSED",
  "REVERSAL_ENTRY_CANNOT_BE_REVERSED",
  "JOURNAL_ENTRY_NOT_FOUND",
  "INVALID_DATE_RANGE",
  "INVALID_DATE",
  /*
   * Inventory Completion v1.5 §1 (shelves,
   * system warehouses)
   */
  "SYSTEM_WAREHOUSE_LOCKED",
  "WAREHOUSE_HAS_OPEN_COUNT",
  "LOCATION_CODE_DUPLICATE",
  "LOCATION_HAS_STOCK",
  "LOCATION_NOT_FOUND",
  "LOCATION_REQUIRED",
  "WAREHOUSE_HAS_NO_LOCATIONS",
  "LOCATION_NOT_IN_WAREHOUSE",
  "LOCATION_INACTIVE",
  "TRANSFER_REVERSAL_NOT_ALLOWED",
  "SAME_LOCATION",
  /*
   * Inventory Postings & Suppliers v1.2
   */
  "SUPPLIER_NOT_FOUND",
  "SUPPLIER_TAX_NO_DUPLICATE",
  "BLACKLIST_REASON_REQUIRED",
  "SUPPLIER_BLACKLISTED",
  "SUPPLIER_INACTIVE",
  "ACCOUNT_MAPPING_MISSING",
  "SOURCE_ENTRY_CANNOT_BE_REVERSED",
  "INVALID_PAYABLE_ACCOUNT",
  /*
   * Inventory Completion v1.5 §5 (vouchers)
   */
  "VOUCHER_NOT_FOUND",
  "VOUCHER_TYPE_NOT_FOUND",
  "VOUCHER_TYPE_INACTIVE",
  "INVALID_BASE_EFFECT",
  "VOUCHER_TYPE_CODE_DUPLICATE",
  "SYSTEM_VOUCHER_TYPE_LOCKED",
  "VOUCHER_TYPE_IN_USE",
  "INVALID_VOUCHER_STATUS",
  "VOUCHER_DIRECTION_MISMATCH",
  "SUPPLIER_REQUIRED",
  "SUPPLIER_NOT_ALLOWED",
  "INVALID_QTY",
  "LINE_FIELD_NOT_ALLOWED",
  /*
   * Inventory Completion v1.5 §2 (counts) and
   * §3 (reorder)
   */
  "COUNT_ALREADY_OPEN",
  "INVALID_COUNT_SCOPE",
  "INVALID_COUNTED_QTY",
  "COUNT_LINES_NOT_COUNTED",
  "COUNT_NOT_OPEN",
  "COUNT_LINE_DUPLICATE",
  "COUNT_LINE_NOT_FOUND",
  "COUNT_NOT_FOUND",
  "INVALID_REORDER_LEVEL",
  "INVALID_REORDER_QTY",
  /*
   * v1.5 §4.11 (transfers)
   */
  "TRANSFER_NOT_FOUND",
  "TRANSFER_LINE_NOT_FOUND",
  "INVALID_TRANSFER_STATUS",
  "SAME_WAREHOUSE",
  "TRANSFER_HAS_NO_LINES",
  "CANNOT_APPROVE_OWN_TRANSFER",
  "ISSUE_QTY_EXCEEDS_APPROVED",
  "SHORT_REASON_REQUIRED",
  "NOTHING_TO_ISSUE",
  "RECEIPT_QTY_EXCEEDS_IN_TRANSIT",
  "REJECTION_REASON_REQUIRED",
  "NOTHING_TO_RECEIVE",
  "QTY_EXCEEDS_IN_TRANSIT",
  "DUPLICATE_LINE",
  "SHIPMENT_ALREADY_RECEIVED",
  "TEMPLATE_NOT_FOUND",
  /*
   * HR & Attendance v1.0 §2–§4
   */
  "DEPARTMENT_NAME_DUPLICATE",
  "PARENT_BRANCH_MISMATCH",
  "CHILD_BRANCH_MISMATCH",
  "CIRCULAR_HIERARCHY",
  "PARENT_DEPARTMENT_NOT_FOUND",
  "MANAGER_NOT_FOUND",
  "DEPARTMENT_NOT_FOUND",
  "PARENT_POSITION_NOT_FOUND",
  "POSITION_IN_USE",
  "USER_ALREADY_LINKED",
  "EMPLOYEE_TERMINATED",
  /*
   * v1.0 §5 documents · §6 contracts
   */
  "FILE_TYPE_NOT_ALLOWED",
  "FILE_TOO_LARGE",
  "FILE_REQUIRED",
  "FILE_NOT_FOUND",
  "INVALID_DOCUMENT_DATES",
  "DOCUMENT_ARCHIVED",
  "DOCUMENT_NOT_FOUND",
  "ACTIVE_CONTRACT_EXISTS",
  "END_DATE_REQUIRED",
  "END_DATE_NOT_ALLOWED",
  "INVALID_CONTRACT_DATES",
  "START_BEFORE_HIRE_DATE",
  "INVALID_ALLOWANCES",
  "INVALID_RENEWAL_START",
  "CONTRACT_ALREADY_RENEWED",
  "CONTRACT_TERMINATED",
  "INVALID_CONTRACT_STATUS",
  "CONTRACT_NOT_FOUND",
  /*
   * v1.0 §7–§11 attendance
   */
  "ALLOWED_IPS_REQUIRED",
  "GEOFENCE_CENTER_REQUIRED",
  "GEOFENCE_CENTER_INCOMPLETE",
  "INVALID_IP_ENTRY",
  "SHIFT_OVERLAP",
  "TEMPLATE_BRANCH_MISMATCH",
  "SHIFT_TEMPLATE_INACTIVE",
  "INVALID_SHIFT_TIMES",
  "INVALID_STANDARD_MINUTES",
  "ASSIGNMENT_HAS_ATTENDANCE",
  "DATE_RANGE_TOO_LONG",
  "NOT_LINKED_TO_EMPLOYEE",
  "EMPLOYEE_NOT_ACTIVE",
  /*
   * Same meaning, HR Self-Service §2.
   */
  "EMPLOYEE_NOT_LINKED",
  "EMPLOYEE_INACTIVE",
  "ATTENDANCE_NOT_CONFIGURED",
  "OUTSIDE_BRANCH_NETWORK",
  "OUTSIDE_GEOFENCE",
  "INVALID_PUNCH_SEQUENCE",
  "CLIENT_ID_IN_USE",
  "CORRECTION_WINDOW_EXPIRED",
  "INVALID_WORK_DATE",
  "INVALID_REQUESTED_TIME",
  "CHECK_IN_NOT_FOUND",
  "CORRECTION_ALREADY_PENDING",
  "CANNOT_APPROVE_OWN_REQUEST",
  "ALREADY_DECIDED",
  "CORRECTION_NOT_FOUND",
  "OVERTIME_NOT_FOUND",
  /*
   * HR v1.2 §4 shift swaps
   */
  "NOT_YOUR_SHIFT",
  "SHIFT_ASSIGNMENT_NOT_FOUND",
  "TARGET_IS_REQUESTER",
  "TARGET_NOT_ACTIVE",
  "TARGET_OTHER_BRANCH",
  "TARGET_SHIFT_MISMATCH",
  "SAME_SHIFT_TIME",
  "SHIFT_ALREADY_STARTED",
  "SHIFT_HAS_PUNCHES",
  "SHIFT_CONFLICT",
  "PERIOD_LOCKED",
  "SWAP_ALREADY_REQUESTED",
  "SHIFT_CHANGED",
  "NOT_THE_TARGET",
  "NOT_YOUR_REQUEST",
  "NOT_CURRENT_APPROVER",
  "INVALID_SWAP_STATUS",
  /*
   * HR v1.1 §10 payroll + v1.2 §3 end of service
   */
  "PAYROLL_RUN_EXISTS",
  "HEAD_OFFICE_NOT_FOUND",
  "STATUTORY_CONFIG_MISSING",
  "ATTENDANCE_NOT_APPROVED",
  "PAYROLL_NOT_CALCULATED",
  "NEGATIVE_NET_PAY",
  "INVALID_PAYROLL_STATUS",
  "CANNOT_APPROVE_OWN_SUBMISSION",
  "PAYROLL_NOT_APPROVED",
  "PAYROLL_RUN_NOT_FOUND",
  "EFFECTIVE_DATE_EXISTS",
  "INVALID_END_DATE",
  "EMPLOYEE_PROFILE_NOT_FOUND",
  /*
   * HR v1.2 §5 performance reviews
   */
  "MISSING_SCORES",
  "INVALID_CRITERION",
  "DUPLICATE_CRITERION",
  "CANNOT_REVIEW_SELF",
  "NOT_THE_REVIEWER",
  "INVALID_REVIEW_STATUS",
  "REVIEW_NOT_FOUND",
  "CRITERION_NOT_FOUND",
  /*
   * Notifications (contract N-1)
   */
  "NOTIFICATION_NOT_FOUND",
  "NOTIFICATION_TYPE_LOCKED",
  "UNKNOWN_NOTIFICATION_TYPE",
  "INVALID_CATEGORY",
  "INVALID_CURSOR",
  /*
   * Notifications N-5: settings and
   * announcements
   */
  "INVALID_RETENTION",
  "NOTIFICATION_JOB_NOT_FOUND",
  "ANNOUNCEMENT_AUDIENCE_REQUIRED",
  "ANNOUNCEMENT_NO_RECIPIENTS",
  "ANNOUNCEMENT_NOT_FOUND",
  "ANNOUNCEMENT_ALREADY_WITHDRAWN",

  /*
   * After-test changes (delete · roles ·
   * phone · supply links).
   */
  "SYSTEM_ROLE_READONLY",
  "ROLE_IN_USE",
  "ROLE_NAME_ALREADY_EXISTS",
  "LAST_OWNER",
  "SEC_SELF_DELETE_DENIED",
  "INVALID_PHONE",
  "USER_ARCHIVED",
  "HEAD_OFFICE_CANNOT_BE_DELETED",
  "BRANCH_IN_USE",
  "DEPARTMENT_IN_USE",
  "WAREHOUSE_HAS_STOCK",
  "WAREHOUSE_HAS_OPEN_TRANSFERS",
  "SUPPLIER_ARCHIVED",
  "WAREHOUSE_ARCHIVED",
  "LOCATION_ARCHIVED",
  "SUPPLY_LINK_REQUIRED",
  "SUPPLIER_LINK_HAS_NO_SOURCE_WAREHOUSE",
  "WAREHOUSE_NOT_ARCHIVED",
  "BRANCH_ARCHIVED",
  "POSITION_NOT_ARCHIVED",
  "PARENT_POSITION_ARCHIVED",
  // Menu branding (front proposal, mock) + Menu v2.0 images / names
  "INVALID_COLOR",
  "INVALID_TEMPLATE",
  "INVALID_FONT",
  "BRANDING_NO_DRAFT",
  "IMAGE_TOO_LARGE",
  "IMAGE_TYPE_NOT_ALLOWED",
  "LANGUAGE_NOT_ENABLED",
  "TEXT_TOO_LONG",
  "INVALID_URL",
  "INVALID_EMAIL",
]);

/*
 * The permission a 403 asks for: the body's
 * `required_permission`, or the code quoted in
 * its message ("Permission 'x.y.z' is
 * required."). null when it doesn't say.
 */
export function missingPermissionOf(error: unknown): string | null {
  const apiError = toApiError(error);

  if (apiError.status !== 403) return null;

  const direct = apiError.data.required_permission ?? apiError.data.permission;

  if (typeof direct === "string" && direct) return direct;

  const message = typeof apiError.message === "string" ? apiError.message : typeof apiError.data.message === "string" ? apiError.data.message : "";
  const match = /permission\s+'([a-z0-9_.-]+)'/i.exec(message);

  return match ? match[1] : null;
}

/*
 * "trf.transfer_request.update" → "طلبات
 * التحويل ← تعديل", from the names the role
 * screen shows (restaurant/permissions).
 */
export function describePermission(code: string): string {
  const cut = code.lastIndexOf(".");
  const resource = cut > 0 ? code.slice(0, cut) : code;
  const action = cut > 0 ? code.slice(cut + 1) : "";
  const ns = "restaurant/permissions";
  const resourceLabel = i18n.t(`resources.${resource}`, { ns, defaultValue: resource });
  const actionLabel = action ? i18n.t(`actions.${action}`, { ns, defaultValue: action }) : "";

  const arrow = i18n.dir() === "rtl" ? "←" : "→";

  return actionLabel ? `${resourceLabel} ${arrow} ${actionLabel}` : resourceLabel;
}

/*
 * Why a screen couldn't load, for its error
 * state: no permission (and which), or
 * something else (retry may help).
 */
export function loadErrorOf(error: unknown): { forbidden: boolean; permission: string | null } {
  const apiError = toApiError(error);

  if (apiError.status !== 403) return { forbidden: false, permission: null };

  const permission = missingPermissionOf(error);

  return { forbidden: true, permission: permission ? describePermission(permission) : null };
}

function formatAmount(value: unknown): string {
  const number = Number(value);

  return Number.isFinite(number)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(number)
    : "—";
}

function stringList(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
    ? value
    : undefined;
}

/*
 * ==========================================
 * WHY A SCREEN COULDN'T LOAD
 * ==========================================
 *
 * A page that fails to load says what
 * happened, never just "something went
 * wrong":
 *   forbidden   403 — and which permission
 *   session     401 — sign in again
 *   network     no answer from the server
 *   missing     the server doesn't have this
 *               endpoint yet ("Cannot GET …")
 *   known       a business code with its own
 *               message (e.g. fiscal year not
 *               set, book not open)
 *   invalid     400 — the request was refused
 *   server      5xx
 *   generic     anything else
 * `detail` is the server's own sentence, for
 * support (shown folded, never the code).
 */
export type LoadErrorKind = "forbidden" | "session" | "network" | "missing" | "known" | "invalid" | "server" | "generic";

export interface LoadErrorInfo {
  kind: LoadErrorKind;
  code: string | null;
  messageKey: string;
  permission: string | null;
  detail: string | null;
}

export function describeLoadError(error: unknown): LoadErrorInfo {
  if (error instanceof BackendPendingError) {
    return { kind: "missing", code: null, messageKey: "server.NOT_CONNECTED", permission: null, detail: error.endpoint };
  }

  const apiError = toApiError(error);
  const raw = apiError.data.message ?? apiError.message;
  const detail = Array.isArray(raw) ? raw.join(" · ") : typeof raw === "string" && raw ? raw : null;
  const code = apiError.code ?? null;
  const base = { code, permission: null, detail };

  if (apiError.kind === "network") {
    return { ...base, kind: "network", messageKey: "server.NETWORK", detail: null };
  }

  if (apiError.status === 403) {
    const permission = missingPermissionOf(error);

    return { ...base, kind: "forbidden", messageKey: "server.PERMISSION_DENIED", permission: permission ? describePermission(permission) : null };
  }

  if (apiError.status === 401) {
    return { ...base, kind: "session", messageKey: "server.SESSION_EXPIRED" };
  }

  if (apiError.status === 404 && (!code || code === "NOT_FOUND") && /^Cannot (GET|POST|PUT|PATCH|DELETE) /.test(detail ?? "")) {
    return { ...base, kind: "missing", messageKey: "server.ENDPOINT_MISSING" };
  }

  if (code && KNOWN_SERVER_CODES.has(code)) {
    return { ...base, kind: "known", messageKey: `server.${code}` };
  }

  if (apiError.status === 400) {
    return { ...base, kind: "invalid", messageKey: "server.REQUEST_INVALID" };
  }

  if ((apiError.status ?? 0) >= 500) {
    return { ...base, kind: "server", messageKey: "server.SERVER_ERROR" };
  }

  return { ...base, kind: "generic", messageKey: "server.GENERIC" };
}

export function mapServerError<TField extends string>(
  error: unknown,
  fieldCodes: FieldCodeMap<TField> = {},
): MappedServerError<TField> {
  if (error instanceof BackendPendingError) {
    return { alert: { messageKey: "server.NOT_CONNECTED" } };
  }

  const apiError = toApiError(error);

  if (apiError.kind === "network") {
    return { alert: { messageKey: "server.NETWORK" } };
  }

  const code = apiError.code;

  /*
   * Field-level: shown under the field.
   */
  const fieldName = code ? fieldCodes[code] : undefined;

  if (code && fieldName) {
    return {
      field: {
        name: fieldName,
        messageKey: KNOWN_SERVER_CODES.has(code)
          ? `server.${code}`
          : "server.VALIDATION",
      },
    };
  }

  if (code === "SEC_PRIVILEGE_ESCALATION_DENIED") {
    return {
      alert: {
        messageKey: "server.SEC_PRIVILEGE_ESCALATION_DENIED",
        detailsKey: "server.SEC_PRIVILEGE_ESCALATION_DENIED_details",
        details: stringList(apiError.data.missing_permissions),
      },
    };
  }

  if (code === "ENTITLEMENT_EXCEEDED") {
    return {
      alert: {
        messageKey: "server.ENTITLEMENT_EXCEEDED",
        values: { limit: apiError.data.limit ?? "—" },
      },
    };
  }

  /*
   * Stock contract §4.5: how much there is,
   * in the item's base unit.
   */
  /*
   * Recipes (RCP §3–§4): name the recipes in a
   * loop, the depth limit, and who uses a prep
   * recipe.
   */
  if (code === "CIRCULAR_RECIPE_REFERENCE") {
    return { alert: { messageKey: "server.CIRCULAR_RECIPE_REFERENCE", values: { path: (stringList(apiError.data.path) ?? []).join(" › ") } } };
  }

  if (code === "MAX_SUB_RECIPE_DEPTH_EXCEEDED") {
    return { alert: { messageKey: "server.MAX_SUB_RECIPE_DEPTH_EXCEEDED", values: { max: String(apiError.data.max_levels ?? 5) } } };
  }

  if (code === "RECIPE_IN_USE") {
    const usedBy = Array.isArray(apiError.data.used_by) ? (apiError.data.used_by as { name?: unknown }[]).map((row) => String(row.name ?? "")).filter(Boolean) : [];

    return { alert: { messageKey: "server.RECIPE_IN_USE", values: { names: usedBy.join("، ") } } };
  }

  /*
   * Transfers (§4.5) send `shortages` instead
   * of one quantity: a plain message then.
   */
  if (code === "INSUFFICIENT_STOCK" && apiError.data.qty_on_hand === undefined) {
    return { alert: { messageKey: "server.INSUFFICIENT_STOCK_GENERIC" } };
  }

  if (code === "INSUFFICIENT_STOCK") {
    return {
      alert: {
        messageKey: "server.INSUFFICIENT_STOCK",
        values: {
          available: formatAmount(apiError.data.qty_on_hand),
        },
      },
    };
  }

  /*
   * Items §5: can't archive while stock is
   * left — say how much (base unit).
   */
  if (code === "ITEM_HAS_STOCK") {
    return {
      alert: {
        messageKey: "server.ITEM_HAS_STOCK",
        values: {
          qty: formatAmount(apiError.data.qty_on_hand),
        },
      },
    };
  }

  /*
   * Batches §3: stock exists, but only in
   * expired / blocked batches.
   */
  if (code === "NO_AVAILABLE_BATCH") {
    return {
      alert: {
        messageKey: "server.NO_AVAILABLE_BATCH",
        values: {
          onHand: formatAmount(apiError.data.qty_on_hand),
          available: formatAmount(apiError.data.qty_available),
        },
      },
    };
  }

  /*
   * v1.2 §2.1: why this supplier is
   * blacklisted.
   */
  if (code === "SUPPLIER_BLACKLISTED") {
    return {
      alert: {
        messageKey: "server.SUPPLIER_BLACKLISTED",
        values: {
          reason:
            typeof apiError.data.blacklist_reason === "string"
              ? apiError.data.blacklist_reason
              : "—",
        },
      },
    };
  }

  /*
   * Accounting §7.8: by how much it's off.
   */
  if (code === "JOURNAL_ENTRY_UNBALANCED") {
    return {
      alert: {
        messageKey: "server.JOURNAL_ENTRY_UNBALANCED",
        values: {
          difference: formatAmount(apiError.data.difference),
        },
      },
    };
  }

  /*
   * DLV §3: which zone of the branch it runs
   * into.
   */
  if (code === "DLV_ZONE_OVERLAP") {
    return {
      alert: {
        messageKey: "server.DLV_ZONE_OVERLAP",
        values: { zone: typeof apiError.data.zone_name === "string" ? apiError.data.zone_name : "—" },
      },
    };
  }

  /*
   * ACC-FX §3: which currency, from which day
   * (any operation that makes an entry).
   */
  if (code === "ACC_FX_RATE_MISSING" || code === "ACC_FX_RATE_STALE") {
    return {
      alert: {
        messageKey: `server.${code}`,
        values: {
          currency: typeof apiError.data.currency_code === "string" ? apiError.data.currency_code : "—",
          date: typeof (apiError.data.rate_date ?? apiError.data.date) === "string" ? (apiError.data.rate_date ?? apiError.data.date) : "—",
          days: apiError.data.max_stale_days ?? "—",
        },
      },
    };
  }

  /*
   * 403 that names the missing permission
   * ("Permission 'inv.item.configure' is
   * required"): say which one, in words.
   */
  if (apiError.status === 403 && (code === "PERMISSION_DENIED" || !code)) {
    const permission = missingPermissionOf(error);

    if (permission) {
      return {
        alert: {
          messageKey: "server.PERMISSION_DENIED_NEEDS",
          values: { permission: describePermission(permission) },
        },
      };
    }
  }

  if (code && KNOWN_SERVER_CODES.has(code)) {
    return { alert: { messageKey: `server.${code}` } };
  }

  if (apiError.status === 403) {
    return { alert: { messageKey: "server.PERMISSION_DENIED" } };
  }

  if (apiError.status === 404) {
    return { alert: { messageKey: "server.NOT_FOUND" } };
  }

  if (apiError.status === 400 || apiError.status === 422) {
    return { alert: { messageKey: "server.VALIDATION" } };
  }

  return { alert: { messageKey: "server.GENERIC" } };
}
