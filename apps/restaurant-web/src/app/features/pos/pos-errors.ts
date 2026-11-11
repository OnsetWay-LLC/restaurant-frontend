import {
  toApiError,
} from "@onsetway/api-client";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  toast,
} from "@onsetway/ui";

/*
 * ==========================================
 * POS — SERVER ERRORS
 * ==========================================
 *
 * Codes of the POS contracts that the shared
 * error list doesn't know yet: their message
 * comes from errors → server.<CODE>. Anything
 * else goes through the app's usual toast.
 */
export const POS_ERROR_CODES = new Set([
  "INVALID_PIN",
  "PIN_INVALID_FORMAT",
  "PIN_TOO_WEAK",
  "PIN_NOT_UNIQUE_IN_BRANCH",
  "POS_TERMINAL_NOT_FOUND",
  "POS_TERMINAL_CODE_EXISTS",
  "POS_TERMINAL_REVOKED",
  "SES_SHIFT_NOT_FOUND",
  "SES_SHIFT_ALREADY_CLOSED",
  "SES_SESSION_STILL_OPEN",
  "SES_VARIANCE_UNRESOLVED",
  "SES_SESSION_NOT_FOUND",
  "SES_MOVEMENT_NOT_FOUND",
  "SES_MOVEMENT_NOT_PENDING",
  "SES_SELF_APPROVAL_FORBIDDEN",
  "SES_SESSION_CLOSED",
  "SES_INSUFFICIENT_CASH",
  "SES_VARIANCE_NOT_FOUND",
  "SES_VARIANCE_NOT_FLAGGED",
  "SES_REPORT_NOT_FOUND",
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
  "POS_INVOICE_NOT_FOUND",
  "POS_REFUND_NOT_FOUND",
  "POS_CHEQUE_REPLACEMENT_REQUIRED",
  "POS_CHEQUE_NOTE_REQUIRED",
  "POS_CHEQUE_STATUS_INVALID",
  "POS_CHEQUE_NOT_FOUND",
  "CRM_CUSTOMER_NOT_FOUND",
  // W2 POS, W3 HR/SES, POS §1.2 (my PIN)
  "INVALID_CREDENTIALS",
  "USER_NOT_FOUND",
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
  // P1 §7: link a handover to a bank deposit
  "SES_BANK_DEPOSIT_NOT_FOUND",
  "SES_BANK_DEPOSIT_VOIDED",
]);

export function posErrorCode(error: unknown): string | null {
  const code = toApiError(error).code;

  return code && POS_ERROR_CODES.has(code) ? code : null;
}

/*
 * 423 SES_PERIOD_LOCKED names the locked period
 * (W3 §7): its name goes into the message.
 */
function lockedPeriodName(error: unknown): string {
  const period = toApiError(error).data.period;
  const name = period && typeof period === "object" ? (period as Record<string, unknown>).name : null;

  return typeof name === "string" && name.trim() ? name : "—";
}

export function usePosErrorToast() {
  const { t } = useTranslation("errors");
  const fallback = useErrorToast();

  return (error: unknown) => {
    const code = posErrorCode(error);

    if (code === "SES_PERIOD_LOCKED") toast.error(t("server.SES_PERIOD_LOCKED", { name: lockedPeriodName(error) }));
    else if (code) toast.error(t(`server.${code}`));
    else fallback(error);
  };
}
