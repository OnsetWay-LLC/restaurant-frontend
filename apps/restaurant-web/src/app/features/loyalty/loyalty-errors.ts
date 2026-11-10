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
 * LOYALTY — SERVER ERRORS (LOY v1.0 §7)
 * ==========================================
 *
 * Codes with their own message in
 * errors → server.<CODE>. Anything else goes
 * through the app's toast.
 */
export const LOY_ERROR_CODES = new Set([
  // program
  "LOY_NOT_ENROLLED",
  "LOY_CONSENT_REQUIRED",
  "LOY_BRANCH_DISABLED",
  "LOY_ACCOUNTS_NOT_MAPPED",
  "LOY_SETTING_LOCKED",
  "LOY_SETTINGS_CHANGE_PENDING",
  "LOY_SETTINGS_CONFLICT",
  "LOY_SETTINGS_NOT_UPCOMING",
  "LOY_EFFECTIVE_DATE_PAST",
  "LOY_EFFECTIVE_DATE_INVALID",
  "LOY_EARN_RATE_OUT_OF_RANGE",
  "LOY_MAX_PCT_OUT_OF_RANGE",
  "LOY_MULTIPLIER_OUT_OF_RANGE",
  "LOY_NOTHING_TO_CHANGE",
  "LOY_NEGATIVE_BALANCE",
  "LOY_INSUFFICIENT_POINTS",
  "LOY_POINTS_INVALID",
  "REDEEM_BELOW_MINIMUM",
  "REDEEM_NOT_MULTIPLE",
  "REDEEM_ABOVE_LIMIT",
  "LOY_OFFER_NOT_STACKABLE",
  "LOY_IDENTITY_REQUIRED",
  "LOY_IDENTITY_FAILED",
  "LOY_ORDER_BLOCKED",
  "LOY_PIN_CURRENT_REQUIRED",
  "LOY_CUSTOMER_BLOCKED",
  "LOY_SELF_APPROVAL",
  "LOY_ADJUSTMENT_NOT_FOUND",
  "LOY_ADJUSTMENT_DECIDED",
  "LOY_LOT_NOT_FOUND",
  "LOY_LOT_NOT_EXTENDABLE",
  "LOY_LOT_CHANGED",
  "LOY_EXPIRY_NOT_LATER",
  "LOY_GRANT_EXPIRY_INVALID",
  "LOY_TIER_GRANT_NOT_FOUND",
  "LOY_BONUS_RULE_EXISTS",
  "LOY_BONUS_RULE_NOT_FOUND",
  "LOY_CATEGORY_RATE_EXISTS",
  "LOY_CATEGORY_RATE_NOT_FOUND",
  "LOY_RESTORE_REFERENCE_REQUIRED",
  // rewards
  "LOY_REWARD_NOT_FOUND",
  "LOY_REWARD_ITEM_REQUIRED",
  "LOY_REWARD_VALUE_REQUIRED",
  "LOY_REWARD_PERCENT_INVALID",
  "LOY_REWARD_NOT_IN_BRANCH",
  "LOY_REWARD_NOT_VALID_NOW",
  "LOY_REWARD_TIER_TOO_LOW",
  "LOY_REDEMPTION_NOT_FOUND",
  "LOY_REDEMPTION_CANCELLED",
  // gift cards
  "GIFTCARD_NOT_FOUND",
  "GIFTCARD_NUMBER_INVALID",
  "GIFTCARD_NOT_ACTIVATED",
  "GIFTCARD_ALREADY_ACTIVATED",
  "GIFTCARD_BLOCKED",
  "GIFTCARD_ALREADY_BLOCKED",
  "GIFTCARD_NOT_BLOCKED",
  "GIFTCARD_EXPIRED",
  "GIFTCARD_INVALID_PIN",
  "GIFTCARD_LOCKED",
  "GIFTCARD_AMOUNT_INVALID",
  "INVALID_FACE_VALUE",
  "INSUFFICIENT_BALANCE",
  "GIFTCARD_RELOAD_NOT_ALLOWED",
  "GIFTCARD_NOT_RELOADABLE_STATE",
  "GIFTCARD_VOID_NOT_ALLOWED",
  "GIFTCARD_REPLACE_NOT_ALLOWED",
  "CASH_REFUND_THRESHOLD_NOT_MET",
  "GIFTCARD_TERMINAL_REQUIRED",
  "GIFTCARD_PROMO_NOT_ALLOWED",
  "GIFTCARD_PROMO_REASON_REQUIRED",
  "GIFTCARD_EXPIRY_INVALID",
  "GIFTCARD_EXPIRY_NOT_LATER",
  "GIFTCARD_TYPE_NOT_FOUND",
  "GIFTCARD_TYPE_EXISTS",
  "GIFTCARD_TYPE_INACTIVE",
  "GIFTCARD_BATCH_NOT_FOUND",
  "GIFTCARD_RANGE_INVALID",
  "GIFTCARD_NUMBER_COLLISION",
  "FEATURE_PROHIBITED_IN_COUNTRY",
  "COUNTRY_RULE_VIOLATION",
  "MNU_CATEGORY_NOT_FOUND",
]);

export function loyErrorCode(error: unknown): string | null {
  const code = toApiError(error).code;

  return code && LOY_ERROR_CODES.has(code) ? code : null;
}

/*
 * `missing[]` of LOY_ACCOUNTS_NOT_MAPPED: the
 * account roles still to link.
 */
export function missingAccounts(data: unknown): string[] {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const inner = (box.details && typeof box.details === "object" ? box.details : box) as Record<string, unknown>;
  const list = Array.isArray(inner.missing) ? inner.missing : [];

  return list.filter((value): value is string => typeof value === "string");
}

export function useLoyErrorToast() {
  const { t } = useTranslation("errors");
  const { t: tLoy } = useTranslation("restaurant/loyalty");
  const fallback = useErrorToast();

  return (error: unknown) => {
    const code = loyErrorCode(error);

    if (code === "LOY_ACCOUNTS_NOT_MAPPED") {
      const missing = missingAccounts(toApiError(error).data);

      toast.error(t("server.LOY_ACCOUNTS_NOT_MAPPED"), missing.length ? { description: missing.map((role) => tLoy(`accountRoles.${role}`, { defaultValue: tLoy("accountRoles.other") })).join(" · ") } : undefined);
    } else if (code) toast.error(t(`server.${code}`));
    else fallback(error);
  };
}
