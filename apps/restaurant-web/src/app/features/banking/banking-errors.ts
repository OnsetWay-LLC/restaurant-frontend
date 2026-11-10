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
 * BANKING — SERVER ERRORS (W1 BNK + CHQ)
 * ==========================================
 *
 * Codes the shared error list doesn't know:
 * their message is errors → server.<CODE>.
 * Anything else goes through the app's toast.
 */
export const BANKING_ERROR_CODES = new Set([
  "BNK_IBAN_INVALID",
  "BNK_BANK_ACCOUNT_DUPLICATE",
  "BNK_GL_ACCOUNT_ALREADY_LINKED",
  "BNK_ACCOUNT_NOT_POSTABLE",
  "BNK_ACCOUNT_TYPE_MISMATCH",
  "BNK_ACCOUNT_OTHER_BOOK",
  "BNK_BANK_ACCOUNT_INACTIVE",
  "BNK_PENDING_ITEMS",
  "BNK_GATEWAY_ALREADY_MAPPED",
  "BNK_DEPOSIT_EXCEEDS_SESSION",
  "BNK_DEPOSIT_EXCEEDS_TREASURY",
  "BNK_SESSION_NOT_CLOSED",
  "BNK_SESSION_NOT_COUNTED",
  "BNK_RECEIPT_DUPLICATE",
  "BNK_CURRENCY_MISMATCH",
  "BNK_RECONCILED_RANGE_LOCKED",
  "BNK_VOID_SELF_APPROVAL",
  "BNK_DEPOSIT_MATCHED",
  "BNK_STATEMENT_INVALID",
  "BNK_STATEMENT_FILE_REQUIRED",
  "BNK_STATEMENT_DUPLICATE",
  "BNK_STATEMENT_IN_USE",
  "BNK_AMOUNT_MISMATCH",
  "BNK_ITEM_NOT_POSTABLE",
  "BNK_COUNTER_ACCOUNT_REQUIRED",
  "BNK_ITEM_SIGN_MISMATCH",
  "BNK_NO_STATEMENT",
  "BNK_RECON_VARIANCE",
  "BNK_PERIOD_NOT_ENDED",
  "BNK_REOPEN_LATER_FIRST",
  "CHQ_INVALID_RANGE",
  "CHQ_BOOK_RANGE_OVERLAP",
  "CHQ_BOOK_EXHAUSTED",
  "CHQ_DUE_BEFORE_ISSUE",
  "CHQ_CURRENCY_MISMATCH",
  "CHQ_EXCEEDS_PAYMENT",
  "CHQ_VOUCHER_ACCOUNT_MISMATCH",
  "CHQ_VOUCHER_VOIDED",
  "CHQ_SUPPLIER_INACTIVE",
  "CHQ_PAYABLE_ACCOUNT_REQUIRED",
  "CHQ_INVOICE_NOT_IN_PAYMENT",
  "CHQ_BOOK_CANCELLED",
  "CHQ_PAYMENT_NOT_FOUND",
  "CHQ_POST_DATED_CHANGE",
  "CHQ_ALREADY_CLEARED",
  "CHQ_INVALID_TRANSITION",
]);

/*
 * Other modules (vouchers, supplier payments)
 * may answer with a database message that only
 * starts with the code (§7).
 */
export function bankingErrorCode(error: unknown): string | null {
  const apiError = toApiError(error);
  const code = apiError.code;

  if (code && BANKING_ERROR_CODES.has(code)) return code;

  return typeof apiError.message === "string" && apiError.message.startsWith("BNK_RECONCILED_RANGE_LOCKED") ? "BNK_RECONCILED_RANGE_LOCKED" : null;
}

export function errorData(error: unknown): Record<string, unknown> {
  return toApiError(error).data ?? {};
}

export function useBankingErrorToast() {
  const { t } = useTranslation("errors");
  const fallback = useErrorToast();

  return (error: unknown) => {
    const code = bankingErrorCode(error);

    if (code) toast.error(t(`server.${code}`));
    else fallback(error);
  };
}
