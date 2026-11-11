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

  /*
   * 409 INSUFFICIENT_STOCK on send (and on a
   * payment that sends the unsent items first,
   * P1 §1): names the short item.
   */
  if (api.code === "INSUFFICIENT_STOCK") {
    const item = stockItemName(api.data);

    return item ? i18n.t("pos/pos:stock.short", { item }) : i18n.t("pos/pos:stock.shortPlain");
  }

  /*
   * P1 §4: wrong PIN / phone digits — how many
   * tries are left before the order is blocked.
   */
  if (api.code === "LOY_IDENTITY_FAILED") {
    const left = attemptsLeft(api.data);

    if (left !== null) return i18n.t("pos/pos:loyalty.identityFailedLeft", { count: left });
  }

  if (api.code && i18n.exists(`errors:server.${api.code}`)) {
    return i18n.t(`errors:server.${api.code}`);
  }

  if (api.status === 400) {
    return i18n.t("errors:server.VALIDATION");
  }

  return i18n.t("errors:server.GENERIC");
}

/*
 * A field of the error body, at the top or
 * under `details`.
 */
function field(data: Record<string, unknown> | null | undefined, key: string): unknown {
  if (!data) return undefined;

  if (data[key] !== undefined) return data[key];

  const details = data.details;

  return details && typeof details === "object" ? (details as Record<string, unknown>)[key] : undefined;
}

/*
 * The short item of a 409 INSUFFICIENT_STOCK
 * (item_name, else menu_item's name).
 */
export function stockItemName(data: Record<string, unknown> | null | undefined): string | null {
  const itemName = field(data, "item_name");

  if (typeof itemName === "string" && itemName.trim()) return itemName.trim();

  const menu = field(data, "menu_item");

  if (typeof menu === "string" && menu.trim()) return menu.trim();

  if (menu && typeof menu === "object") {
    const name = (menu as Record<string, unknown>).name;

    if (typeof name === "string" && name.trim()) return name.trim();
  }

  return null;
}

export function attemptsLeft(data: Record<string, unknown> | null | undefined): number | null {
  const raw = field(data, "attempts_left");
  const value = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;

  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

/*
 * P1 §1: a payment that had to send unsent
 * items first and ran out of stock — nothing
 * was paid, the order stays open. Returns
 * true when it handled (and showed) it.
 */
export function showPayStockError(error: unknown): boolean {
  const api = toApiError(error);

  if (api.code !== "INSUFFICIENT_STOCK") return false;

  const item = stockItemName(api.data);

  toast.error(item ? i18n.t("pos/pos:stock.shortPay", { item }) : i18n.t("pos/pos:stock.shortPayPlain"));

  return true;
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

export const errorField = (error: unknown, key: string) => field(toApiError(error).data, key);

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
