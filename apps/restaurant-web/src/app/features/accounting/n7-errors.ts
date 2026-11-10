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
 * N7_ACC — SERVER ERRORS
 * ==========================================
 *
 * Codes the shared error list doesn't know:
 * their message is errors → server.<CODE>.
 * Anything else goes through the app's toast.
 */
export const N7_ERROR_CODES = new Set([
  "FA_SALVAGE_TOO_HIGH",
  "FA_CATEGORY_BOOK_MISMATCH",
  "FA_ACCOUNT_WRONG_TYPE",
  "FA_PERIOD_NOT_ENDED",
  "FA_UNPOSTED_DEPRECIATION",
  "FA_GAIN_LOSS_ACCOUNT_MISSING",
  "FA_PROCEEDS_ACCOUNT_REQUIRED",
  "FA_NO_REMAINING_LIFE",
  "FA_EDIT_LOCKED_AFTER_DEPRECIATION",
  "FA_NOT_EDITABLE",
  "FA_NOT_DISPOSABLE",
  "FA_DISPOSAL_NOT_PENDING",
  "FA_CATEGORY_CODE_DUPLICATE",
  "POSTING_RULE_UNBALANCED",
  "COST_CENTER_CODE_DUPLICATE",
  "COST_CENTER_INACTIVE",
  "COST_CENTER_BRANCH_MISMATCH",
  "ENTRY_REVERSED",
  "LINE_NOT_FOUND",
]);

export function n7ErrorCode(error: unknown): string | null {
  const code = toApiError(error).code;

  return code && N7_ERROR_CODES.has(code) ? code : null;
}

export function useN7ErrorToast() {
  const { t } = useTranslation("errors");
  const fallback = useErrorToast();

  return (error: unknown) => {
    const code = n7ErrorCode(error);

    if (!code) {
      fallback(error);

      return;
    }

    /*
     * FA_UNPOSTED_DEPRECIATION names the
     * months still waiting.
     */
    const months = toApiError(error).data?.months;

    toast.error(t(`server.${code}`, { months: Array.isArray(months) ? months.join("، ") : "" }));
  };
}
