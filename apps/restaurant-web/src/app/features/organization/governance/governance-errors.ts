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
 * ORGANISATION GOVERNANCE — SERVER ERRORS (N6)
 * ==========================================
 *
 * N6 codes the shared list may not know yet:
 * their message is errors → server.<CODE>.
 * Anything else goes through the app's toast.
 */
export const ORG_ERROR_CODES = new Set([
  "SIMILAR_ACCOUNT_EXISTS",
  "POLICY_KEY_EXISTS",
  "POLICY_NOT_FOUND",
  "POLICY_VALUE_INVALID",
  "POLICY_OVERRIDE_CONFLICT",
  "COST_CENTER_IN_USE",
  "COST_CENTER_NOT_FOUND",
  "INTERCOMPANY_POSTING_FAILED",
  "INTERCOMPANY_CURRENCY_MISMATCH",
  "CONSOLIDATION_ALREADY_POSTED",
  "MODULE_NOT_ACTIVE",
  "ACTIVATION_OVERLAP",
  "HEAD_OFFICE_CANNOT_BE_MOVED",
  "HIERARCHY_CYCLE",
  "CONTRACT_LINK_NOT_ALLOWED",
  "RESTRUCTURE_ALREADY_SCHEDULED",
  "TAX_IDENTITY_OVERLAP",
  "NO_ACTIVE_TAX_IDENTITY",
]);

export const errorCodeOf = (error: unknown): string | null => toApiError(error).code ?? null;

export const errorDataOf = (error: unknown): Record<string, unknown> => toApiError(error).data ?? {};

export function useOrgErrorToast() {
  const { t } = useTranslation("errors");
  const fallback = useErrorToast();

  return (error: unknown) => {
    const code = errorCodeOf(error);

    if (code && ORG_ERROR_CODES.has(code)) toast.error(t(`server.${code}`));
    else fallback(error);
  };
}
