import {
  PAYMENT_METHODS,
  type PaymentMethod,
} from "./vouchers.types";

/*
 * ==========================================
 * PAYMENT METHOD ↔ PAYING ACCOUNT
 * (contract 2026-11-23 §1)
 * ==========================================
 *
 * The server answers 422
 * PAYMENT_METHOD_ACCOUNT_MISMATCH when the
 * method and the account don't go together.
 * By the account code's start:
 *   1101… cash boxes
 *   1102… banks
 *   1103… collections (card / wallet money
 *         on its way to the bank)
 * cash               → 1101 (paying and receiving)
 * transfer / cheque /
 * card / wallet      → paying: 1102 only
 *                      receiving: 1102 or 1103
 * No method sent → nothing checked; an account
 * outside 1101/1102/1103 (added by hand) → not
 * checked either. The screens filter the list
 * so the error never happens.
 */
export type MoneyDirection = "payment" | "receipt";

export type AccountFamily = "cash" | "bank" | "collection" | "other";

export function accountFamily(code: string | null | undefined): AccountFamily {
  const text = (code ?? "").trim();

  if (text.startsWith("1101")) return "cash";
  if (text.startsWith("1102")) return "bank";
  if (text.startsWith("1103")) return "collection";

  return "other";
}

/*
 * The account families a method may use, or
 * null when any account goes (no method).
 */
export function familiesFor(method: string | null | undefined, direction: MoneyDirection): readonly AccountFamily[] | null {
  if (!method) return null;

  if (method === "cash") return ["cash"];

  return direction === "payment" ? ["bank"] : ["bank", "collection"];
}

export function methodFitsAccount(method: string | null | undefined, code: string | null | undefined, direction: MoneyDirection): boolean {
  const family = accountFamily(code);
  const allowed = familiesFor(method, direction);

  if (!allowed || family === "other") return true;

  return allowed.includes(family);
}

/*
 * The accounts that can go with the method
 * (all of them when no method is picked).
 */
export function accountsForMethod<T extends { code: string }>(accounts: readonly T[], method: string | null | undefined, direction: MoneyDirection): T[] {
  return accounts.filter((account) => methodFitsAccount(method, account.code, direction));
}

/*
 * The methods an account allows: every method
 * when it isn't one of the checked families.
 */
export function methodsForAccount(code: string | null | undefined, direction: MoneyDirection): PaymentMethod[] {
  return PAYMENT_METHODS.filter((method) => methodFitsAccount(method, code, direction));
}

/*
 * The methods worth offering in a book: those
 * with at least one account (so the accountant
 * isn't sent to an empty list).
 */
export function methodsWithAccounts(accounts: readonly { code: string }[], direction: MoneyDirection): PaymentMethod[] {
  return PAYMENT_METHODS.filter((method) => accountsForMethod(accounts, method, direction).length > 0);
}

/*
 * Which hint goes under the account list:
 * what the list is limited to.
 */
export function accountHintKey(method: string | null | undefined, direction: MoneyDirection): "any" | "cash" | "bank" | "bankOrCollection" {
  const allowed = familiesFor(method, direction);

  if (!allowed) return "any";
  if (allowed.includes("cash")) return "cash";

  return allowed.includes("collection") ? "bankOrCollection" : "bank";
}

/*
 * Picking another method: keep the account
 * only when it still fits.
 */
export function keepAccountFor<T extends { id: string; code: string }>(accounts: readonly T[], accountId: string, method: string | null | undefined, direction: MoneyDirection): string {
  const account = accounts.find((item) => item.id === accountId);

  return account && methodFitsAccount(method, account.code, direction) ? accountId : "";
}

/*
 * Why there is nothing to pick from, in the
 * words the screen shows:
 *   noBook       the branch's books aren't
 *                set up yet (not "no
 *                accounts")
 *   noAccess     the user can't see that book
 *   loading / error
 *   noCash       the book is open but has no
 *                cash box or bank account
 *   noneForMethod there are accounts, none for
 *                this method
 *   null         there is something to pick
 */
export type CashListProblem = "noBook" | "noAccess" | "loading" | "error" | "noCash" | "noneForMethod" | null;

export function cashListProblem(input: {
  bookKnown: boolean | null;
  bookInitialized: boolean | null;
  accountsStatus: "pending" | "error" | "success";
  accountsForbidden?: boolean;
  allCash: number;
  forMethod: number;
}): CashListProblem {
  if (input.bookInitialized === false) return "noBook";
  if (input.accountsStatus === "pending") return "loading";
  if (input.accountsStatus === "error") return input.accountsForbidden ? "noAccess" : "error";
  if (input.allCash === 0) return input.bookKnown === false ? "noBook" : "noCash";
  if (input.forMethod === 0) return "noneForMethod";

  return null;
}
