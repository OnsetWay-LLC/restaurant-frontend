import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
} from "@onsetway/i18n";

import {
  toast,
} from "@onsetway/ui";

/*
 * ==========================================
 * SERVER ERROR → PLAIN MESSAGE
 * ==========================================
 *
 * The server's `code` → errors:server.<CODE>
 * in the user's language; unknown codes → a
 * generic message. Never shows a raw code.
 */
export function errorMessage(error: unknown): string {
  if (error instanceof OfflineBlocked) {
    return i18n.t("pos/pos:offline.blocked");
  }

  if (error instanceof ItemOnHold) {
    return i18n.t("pos/pos:quality.onHold", { name: error.itemName });
  }

  const api = toApiError(error);

  if (api.kind === "network") {
    return i18n.t("pos/pos:offline.needsServer");
  }

  /*
   * 423 SES_PERIOD_LOCKED names the closed
   * period ({{name}}).
   */
  if (api.code === "SES_PERIOD_LOCKED") {
    const period = api.data.period;
    const name = period && typeof period === "object" ? (period as Record<string, unknown>).name : null;

    return i18n.t("errors:server.SES_PERIOD_LOCKED", { name: typeof name === "string" && name.trim() ? name : "—" });
  }

  if (api.code && i18n.exists(`errors:server.${api.code}`)) {
    return i18n.t(`errors:server.${api.code}`);
  }

  if (api.status === 400) {
    return i18n.t("errors:server.VALIDATION");
  }

  return i18n.t("errors:server.GENERIC");
}

export function showError(error: unknown) {
  if (error instanceof ApprovalCancelled) {
    return;
  }

  /*
   * An ended session (12 h, revoked) is handled
   * by the shared client: the refresh fails,
   * the session goes, the PIN pad comes back.
   */
  toast.error(errorMessage(error));
}

/*
 * The manager closed the approval dialog:
 * nothing happened, nothing to show.
 */
export class ApprovalCancelled extends Error {
  constructor() {
    super("Approval cancelled");
    this.name = "ApprovalCancelled";
  }
}

export const errorCode = (error: unknown) => toApiError(error).code;

export const errorStatus = (error: unknown) => toApiError(error).status;

export const errorData = (error: unknown) => toApiError(error).data;

/*
 * Offline and this action needs the server
 * (approvals, cheques, refunds, reports…).
 */
export class OfflineBlocked extends Error {
  constructor() {
    super("Not available offline");
    this.name = "OfflineBlocked";
  }
}

/*
 * K4 QLT §5: the item is on a quality hold —
 * not added (checked before adding).
 */
export class ItemOnHold extends Error {
  readonly itemName: string;

  constructor(itemName: string) {
    super("Item on hold");
    this.itemName = itemName;
    this.name = "ItemOnHold";
  }
}
