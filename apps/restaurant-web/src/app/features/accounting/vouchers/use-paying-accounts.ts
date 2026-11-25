import {
  useMemo,
} from "react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  MAPPING_GROUPS,
  type Account,
} from "../accounting.types";

import {
  useBooks,
  usePostableAccounts,
} from "../accounting.queries";

import {
  accountHintKey,
  accountsForMethod,
  cashListProblem,
  type CashListProblem,
  type MoneyDirection,
} from "./method-accounts";

const CASH_KEYS: readonly string[] = MAPPING_GROUPS.cash;

/*
 * A cash box, bank or collection account: an
 * asset marked "cash" for the cash-flow
 * statement, or mapped to one of the cash
 * system keys.
 */
export function isCashAccount(account: Pick<Account, "type" | "cashFlowClass" | "systemKey">): boolean {
  return account.type === "asset" && (account.cashFlowClass === "cash" || CASH_KEYS.includes(account.systemKey ?? ""));
}

/*
 * ==========================================
 * PAY FROM / RECEIVE INTO
 * ==========================================
 *
 * The cash and bank accounts of one book,
 * narrowed to the chosen method (§1 of
 * 2026-11-23), and why the list is empty
 * when it is: the branch's books not set up
 * yet is not the same as "no accounts".
 */
export function usePayingAccounts({
  bookId,
  method,
  direction,
  enabled = true,
}: {
  bookId: string | null | undefined;
  method: string | null | undefined;
  direction: MoneyDirection;
  enabled?: boolean;
}) {
  const on =
    enabled && Boolean(bookId);

  const books =
    useBooks(on);

  const accounts =
    usePostableAccounts(on, bookId);

  const all =
    useMemo(
      () => (accounts.data ?? []).filter(isCashAccount),
      [accounts.data],
    );

  const fitting =
    useMemo(
      () => accountsForMethod(all, method, direction),
      [all, method, direction],
    );

  const book =
    books.data?.find((item) => item.branchId === bookId);

  const failure =
    accounts.isError ? toApiError(accounts.error) : null;

  const problem: CashListProblem =
    on
      ? cashListProblem({
          bookKnown: books.isSuccess ? Boolean(book) : null,
          bookInitialized: failure?.code === "ACC_BOOK_NOT_INITIALIZED" ? false : book ? book.initialized : null,
          accountsStatus: accounts.status,
          accountsForbidden: failure?.status === 403,
          allCash: all.length,
          forMethod: fitting.length,
        })
      : null;

  return {
    all,
    accounts: fitting,
    problem,
    isPending: on && accounts.isPending,
    retry: () => {
      void accounts.refetch();
      void books.refetch();
    },
  };
}

export type PayingAccounts = ReturnType<typeof usePayingAccounts>;

/*
 * The line under the account list: what it
 * is limited to.
 */
export function usePayingAccountHint(method: string | null | undefined, direction: MoneyDirection): string {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return t(`vouchers.payFrom.hint.${direction}.${accountHintKey(method, direction)}`);
}
