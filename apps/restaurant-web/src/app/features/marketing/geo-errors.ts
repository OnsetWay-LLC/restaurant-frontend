import {
  toApiError,
} from "@onsetway/api-client";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  toast,
} from "@onsetway/ui";

import {
  readFieldIssues,
} from "./geo-logic";

/*
 * ==========================================
 * GEO MARKETING — SERVER ERRORS (N2 §6 + G1)
 * ==========================================
 *
 * Their message comes from errors → server.<CODE>.
 * Config errors carry the server's own words per
 * field (errors[], message_ar / message_en):
 * shown as the toast's lines.
 */
export const GEO_ERROR_CODES = new Set([
  "GEO_DISABLED",
  "GEO_LOCATION_CONSENT_REQUIRED",
  "GEO_TOKEN_INVALID",
  "GEO_RATE_LIMITED",
  "GEO_BRANCH_NOT_FOUND",
  "GEO_BRANCH_REQUIRED",
  "GEO_NO_CONSENT",
  "GEO_CONSENT_INVALID",
  "GEO_CONSENT_TEXT_CHANGED",
  "GEO_PHONE_REQUIRED",
  "GEO_EMAIL_REQUIRED",
  "GEO_PHONE_NOT_VERIFIED",
  "GEO_DATA_CONSENT_REQUIRED",
  "GEO_CUSTOMER_BLOCKED",
  "GEO_CODE_INVALID",
  "GEO_CODE_LOCKED",
  "GEO_CODE_SEND_FAILED",
  "GEO_LINK_EXPIRED",
  "GEO_WALLET_CONSENT_REQUIRED",
  "GEO_WALLET_NOT_CONFIGURED",
  "GEO_WALLET_CONFIG_INCOMPLETE",
  "GEO_WALLET_CONFIG_INVALID",
  "GEO_WALLET_KIND_INVALID",
  "GEO_OFFER_NOT_FOUND",
  "GEO_OFFER_CODE_EXISTS",
  "GEO_OFFER_DATES_INVALID",
  "GEO_OFFER_TIME_WINDOW_INVALID",
  "GEO_OFFER_EXPIRED",
  "GEO_OFFER_IN_USE",
  "GEO_OFFER_INACTIVE",
  "GEO_COORDINATES_INCOMPLETE",
  "GEO_BRANCH_NO_COORDINATES",
  "GEO_SUBSCRIBER_NOT_FOUND",
  "GEO_PURPOSE_INVALID",
  "GEO_PROVIDER_AUTH",
  "GEO_PROVIDER_UNKNOWN",
  "GEO_PROVIDER_NOT_CONFIGURED",
  "GEO_PUBLIC_URL_MISSING",
  "GEO_RAW_BODY_UNAVAILABLE",
  "GEO_VERIFY_FAILED",
  "GEO_ASSET_KIND_INVALID",
  "GEO_ASSET_REQUIRED",
  "GEO_ASSET_NOT_PNG",
  "GEO_ASSET_SIZE_INVALID",
  "GEO_ASSET_NOT_FOUND",
  "IMAGE_TOO_LARGE",
  "GEO_PASS_NOT_FOUND",
  "GEO_PASS_CANNOT_REACTIVATE",
  "GEO_VOID_FILTER_REQUIRED",
  "GEO_MESSAGING_INVALID",
  "GEO_MESSAGING_INCOMPLETE",
  "MKT_SECRET_KEY_MISSING",
  "INVALID_SIGNATURE",
]);

export function geoErrorCode(error: unknown): string | null {
  const code = toApiError(error).code;

  return code && GEO_ERROR_CODES.has(code) ? code : null;
}

/*
 * Lines under the toast: errors[] (server words)
 * or missing[] (field names → our labels).
 */
export function geoErrorLines(error: unknown, language: string, label: (field: string) => string): string[] {
  const data = toApiError(error).data;
  const issues = readFieldIssues(data, language).map((issue) => (issue.field ? `${label(issue.field)}: ${issue.message}` : issue.message)).filter(Boolean);

  if (issues.length) return issues;

  const missing = data && typeof data === "object" && Array.isArray((data as Record<string, unknown>).missing) ? ((data as Record<string, unknown>).missing as unknown[]).map(String) : [];

  return missing.map(label);
}

export function useGeoErrorToast() {
  const { t } = useTranslation("errors");
  const { t: tMkt } = useTranslation("restaurant/marketing");
  const fallback = useErrorToast();

  return (error: unknown) => {
    const code = geoErrorCode(error);

    if (!code) {
      fallback(error);

      return;
    }

    const lines = geoErrorLines(error, i18n.resolvedLanguage ?? "en", (field) => tMkt(`geo.fields.${field}`, { defaultValue: field.replace(/_/g, " ") }));

    toast.error(t(`server.${code}`), lines.length ? { description: lines.join(" · ") } : undefined);
  };
}
