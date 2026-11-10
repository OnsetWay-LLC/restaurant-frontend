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
 * MARKETING — SERVER ERRORS (MKT v1.0)
 * ==========================================
 *
 * Their message comes from errors → server.<CODE>.
 * Anything else goes through the app's toast.
 */
export const MKT_ERROR_CODES = new Set([
  "MKT_WINDOW_INVALID",
  "MKT_NO_ACTIVE_PROVIDER",
  "MKT_PROVIDER_NOT_IMPLEMENTED",
  "MKT_SECRET_KEY_MISSING",
  "MKT_TEMPLATE_UNKNOWN_VARIABLE",
  "MKT_TEMPLATE_CHANNEL_MISMATCH",
  "MKT_TEMPLATE_INACTIVE",
  "MISSING_OPT_OUT",
  "CONSENT_SOURCE_REQUIRED",
  "MKT_SUPPRESSION_EXISTS",
  "MKT_SUPPRESSION_INVALID",
  "MKT_CAMPAIGN_NOT_EDITABLE",
  "MKT_AUDIENCE_UNAVAILABLE",
  "MKT_AUDIENCE_INVALID",
  "AUDIENCE_EMPTY",
  "MKT_CAMPAIGN_NOT_LAUNCHABLE",
  "MKT_CAMPAIGN_NOT_RUNNING",
  "MKT_CAMPAIGN_NOT_PAUSED",
  "MKT_CAMPAIGN_NOT_CANCELLABLE",
  "MKT_CAMPAIGN_NOT_STARTED",
  "BUDGET_EXCEEDED",
  "INSUFFICIENT_SMS_CREDIT",
  "INSUFFICIENT_WHATSAPP_CREDIT",
  "INSUFFICIENT_EMAIL_CREDIT",
  "INSUFFICIENT_PUSH_CREDIT",
  "OUTSIDE_SEND_WINDOW",
  "MKT_BUDGET_EXISTS",
  "CUSTOMER_UNAVAILABLE",
  "IDEMPOTENCY_KEY_INVALID",
  "IDEMPOTENCY_KEY_REUSED",
]);

export function mktErrorCode(error: unknown): string | null {
  const code = toApiError(error).code;

  return code && MKT_ERROR_CODES.has(code) ? code : null;
}

export function useMktErrorToast() {
  const { t } = useTranslation("errors");
  const fallback = useErrorToast();

  return (error: unknown) => {
    const code = mktErrorCode(error);

    if (code) toast.error(t(`server.${code}`));
    else fallback(error);
  };
}
