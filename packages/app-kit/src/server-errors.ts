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
