import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
} from "@onsetway/i18n";

/*
 * A readable sentence for a failed request —
 * never the raw server code.
 */
export function errorMessage(error: unknown, fallbackKey: "errors.load" | "errors.action"): string {
  const apiError = toApiError(error);

  if (apiError.kind === "network") return i18n.t("errors:server.NETWORK");

  if (apiError.code && i18n.exists(`errors:server.${apiError.code}`)) return i18n.t(`errors:server.${apiError.code}`);

  if (apiError.status === 403) return i18n.t("errors:server.PERMISSION_DENIED");

  return i18n.t(`kds/kds:${fallbackKey}`);
}
