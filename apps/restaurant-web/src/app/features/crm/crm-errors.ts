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

import {
  eraseBlockers,
} from "./crm-logic";

/*
 * ==========================================
 * CRM — SERVER ERRORS (C2 §16)
 * ==========================================
 *
 * Codes the shared error list doesn't know yet:
 * their message comes from errors → server.<CODE>.
 * Anything else goes through the app's toast.
 */
export const CRM_ERROR_CODES = new Set([
  "CRM_CUSTOMER_ANONYMIZED",
  "CRM_CUSTOMER_INACTIVE",
  "CRM_INVALID_PHONE",
  "CRM_PHONE_DUPLICATE",
  "CRM_PHONE_CHANGE_FORBIDDEN",
  "CRM_CONSENT_REQUIRED",
  "CRM_BLACKLIST_REASON_REQUIRED",
  "CRM_ALLERGY_SEVERITY_REQUIRED",
  "CRM_PREFERENCE_VALUE_REQUIRED",
  "CRM_PREFERENCE_DUPLICATE",
  "CRM_PREFERENCE_NOT_FOUND",
  "CRM_ADDRESS_NOT_FOUND",
  "CRM_NOTE_NOT_FOUND",
  "CRM_OCCASION_NOT_FOUND",
  "CRM_SEGMENT_NOT_FOUND",
  "CRM_DSAR_NOT_FOUND",
  "CRM_VIP_TIER_NOT_FOUND",
  "CRM_VIP_POLICY_NOT_FOUND",
  "CRM_NOTE_MANAGERS_ONLY",
  "CRM_OCCASION_DATE_INVALID",
  "CRM_VIP_REASON_REQUIRED",
  "CRM_VIP_TIER_INACTIVE",
  "CRM_VIP_DISCOUNT_INVALID",
  "CRM_VIP_NO_CHANGE",
  "CRM_VIP_TIER_CODE_EXISTS",
  "CRM_VIP_TIER_PRIORITY_TAKEN",
  "CRM_VIP_TIER_OVERLAP",
  "CRM_VIP_TIER_IN_USE",
  "CRM_WALLET_AMOUNT_INVALID",
  "CRM_WALLET_TERMINAL_REQUIRED",
  "CRM_SEGMENT_NAME_EXISTS",
  "CRM_MERGE_SAME_CUSTOMER",
  "CRM_MERGE_NOT_ALLOWED",
  "CRM_DSAR_FIELDS_REQUIRED",
  "CRM_DSAR_STATE",
  "CRM_ERASE_BLOCKED",
  "CRM_HEALTH_THRESHOLDS_INVALID",
  // X1 §9–10
  "CRM_WALLET_AMOUNT_PRECISION",
  "CRM_SEVERITY_ONLY_ALLERGY",
]);

export function crmErrorCode(error: unknown): string | null {
  const code = toApiError(error).code;

  return code && CRM_ERROR_CODES.has(code) ? code : null;
}

export function useCrmErrorToast() {
  const { t } = useTranslation("errors");
  const { t: tCrm } = useTranslation("restaurant/crm");
  const fallback = useErrorToast();

  return (error: unknown) => {
    const code = crmErrorCode(error);

    if (code === "CRM_ERASE_BLOCKED") {
      const reasons = eraseBlockers(toApiError(error).data);

      toast.error(t("server.CRM_ERASE_BLOCKED"), reasons.length ? { description: reasons.map((reason) => tCrm(`dsar.blockers.${reason}`)).join(" · ") } : undefined);
    } else if (code) toast.error(t(`server.${code}`));
    else fallback(error);
  };
}
