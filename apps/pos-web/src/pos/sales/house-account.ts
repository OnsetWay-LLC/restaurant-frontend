import type {
  PaymentMethod,
} from "../pos-types";

/*
 * ==========================================
 * HOUSE ACCOUNT (SAL v1.0 §12)
 * ==========================================
 *
 * "On account" for a CRM customer linked to a
 * corporate (SAL) customer with the house
 * account on goes through the company's credit
 * check: 409 CREDIT_LIMIT_EXCEEDED or
 * SAL_CUSTOMER_* (blacklisted, on hold,
 * inactive). Settlement stays on receipt
 * vouchers at the head office.
 *
 * The server hasn't wired it into the POS yet
 * (the old pos_credit_limits check still runs),
 * so the sheet only explains it. The request
 * body doesn't change.
 */
export const HOUSE_ACCOUNT_CODES = ["CREDIT_LIMIT_EXCEEDED", "SAL_CUSTOMER_BLACKLISTED", "SAL_CUSTOMER_ON_HOLD", "SAL_CUSTOMER_INACTIVE"] as const;

export type HouseAccountNotice = "offline" | "needsCustomer" | "houseAccount" | null;

/*
 * Which note the payment sheet shows for the
 * chosen method. Offline: on account needs the
 * server (credit check), so it's blocked.
 */
export function houseAccountNotice(method: PaymentMethod, offline: boolean, hasCustomer: boolean): HouseAccountNotice {
  if (method !== "on_account") return null;
  if (offline) return "offline";
  if (!hasCustomer) return "needsCustomer";

  return "houseAccount";
}

export function isHouseAccountError(code: string | null | undefined): boolean {
  return Boolean(code && (HOUSE_ACCOUNT_CODES as readonly string[]).includes(code));
}
