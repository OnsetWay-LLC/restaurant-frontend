import {
  keepPreviousData,
  useQuery,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * ==========================================
 * FINANCIAL STATEMENTS (Accounting v4.0 §13)
 * ==========================================
 *
 * acc.trial-balance.view, one book each
 * (book_branch_id, the mother by default) +
 * an optional branch tag filter. Amounts are
 * 4-decimal strings, SIGNED as they count in
 * the statement (a contra account shows
 * negative).
 *
 *   GET /accounting/reports/income-statement  from? to?
 *   GET /accounting/reports/balance-sheet     as_of?
 *   GET /accounting/reports/equity-changes    from to (required)
 *   GET /accounting/reports/cash-flow         from to (required)
 *   GET /accounting/reports/tax-return        from to  (§13.5: from the ledger,
 *                                              not the filed return)
 *   GET /accounting/reports/consolidated      from? to? ownership_scope?  (tenant, §12, O1 §3)
 */
export const STATEMENTS = ["income", "balance", "equity", "cash", "tax"] as const;

export type StatementKind = (typeof STATEMENTS)[number];

const PATH: Record<StatementKind, string> = {
  income: "income-statement",
  balance: "balance-sheet",
  equity: "equity-changes",
  cash: "cash-flow",
  tax: "tax-return",
};

/*
 * equity changes and cash flow need both
 * dates; the balance sheet one date.
 */
export function statementDates(kind: StatementKind): "range" | "required-range" | "as-of" {
  if (kind === "balance") return "as-of";

  return kind === "equity" || kind === "cash" || kind === "tax" ? "required-range" : "range";
}

export interface StatementAccount {
  account_id: string;
  code: string;
  name: string;
  amount: string;
}

export interface StatementGroup {
  code: string;
  name: string;
  amount: string;
  accounts: StatementAccount[];
}

export interface StatementSection {
  key: string;
  label: string;
  total: string;
  groups: StatementGroup[];
}

export interface IncomeStatement {
  from: string | null;
  to: string;
  sections: StatementSection[];
  summary: {
    net_sales: string;
    cost_of_sales: string;
    gross_profit: string;
    gross_margin_pct: string | null;
    operating_expenses: string;
    operating_profit: string;
    financial_expenses: string;
    other_income: string;
    other_expenses: string;
    net_income: string;
  };
}

export interface BalanceSheet {
  as_of: string;
  sections: StatementSection[];
  current_result: string;
  total_assets: string;
  total_liabilities: string;
  total_equity: string;
  total_liabilities_and_equity: string;
  is_balanced: boolean;
  difference: string;
}

export interface EquityChanges {
  from: string;
  to: string;
  rows: { key: string; label: string; code: string | null; opening: string; additions: string; deductions: string; closing: string }[];
  total_opening: string;
  total_additions: string;
  total_deductions: string;
  total_closing: string;
}

export interface CashFlow {
  from: string;
  to: string;
  net_income: string;
  unclassified_accounts: { account_id: string; code: string; name: string }[];
  sections: StatementSection[];
  opening_cash: string;
  net_change: string;
  closing_cash: string;
  difference: string;
  cash_accounts: { account_id: string; code: string; name: string }[];
}

export interface TaxReport {
  from: string;
  to: string;
  net_sales: string;
  output_vat: { collected: string; reductions: string; net: string };
  input_vat: { claimed: string; reductions: string; net: string };
  net_vat_for_period: string;
  opening_balance: string;
  settlements: { paid: string; refunded: string; net_paid: string };
  closing_balance: string;
  vat_accounts_mapped: boolean;
}

export interface StatementResult {
  income: IncomeStatement;
  balance: BalanceSheet;
  equity: EquityChanges;
  cash: CashFlow;
  tax: TaxReport;
}

export interface StatementParams {
  bookId: string | null;
  branchId?: string;
  from?: string;
  to?: string;
  asOf?: string;
  hideZero?: boolean;
}

/*
 * Ready to ask: the dates the statement
 * needs are there and in order.
 */
export function statementReady(kind: StatementKind, params: StatementParams): boolean {
  const dates = statementDates(kind);

  if (dates === "required-range" && (!params.from || !params.to)) return false;

  return !(params.from && params.to && params.from > params.to);
}

export function useStatement<K extends StatementKind>(kind: K, params: StatementParams, enabled: boolean) {
  return useQuery({
    queryKey: ["accounting", "statements", kind, params],
    queryFn: async () => {
      const dates = statementDates(kind);
      const { data } = await getApiClient().get<StatementResult[K]>(`/accounting/reports/${PATH[kind]}`, {
        params: {
          book_branch_id: params.bookId ?? undefined,
          branch_id: params.branchId || undefined,
          ...(dates === "as-of" ? { as_of: params.asOf || undefined } : { from: params.from || undefined, to: params.to || undefined }),
          // §13.5 (sales tax) takes only the dates, the book and the branch
          hide_zero: params.hideZero && kind !== "tax" ? "true" : undefined,
        },
      });

      return data;
    },
    placeholderData: keepPreviousData,
    enabled: enabled && statementReady(kind, params),
    retry: false,
  });
}

/*
 * ---------- consolidated view (§12) ----------
 */
export interface ConsolidatedEntity {
  branch_id: string;
  branch_name: string;
  is_mother: boolean;
  mode: string;
  linked_to_mother: boolean;

  /*
   * O1 §3: company_owned / franchise /
   * managed_third_party (older servers may
   * not send it).
   */
  contract_type?: string | null;
}

/*
 * O1 §3: which branches are consolidated.
 *   owned     — owned + managed (default;
 *               franchises left out)
 *   all       — every branch
 *   franchise — franchise branches only
 * A franchise's current accounts (1108 /
 * 2105) are a real balance with the
 * franchisee: never eliminated.
 */
export const OWNERSHIP_SCOPES = ["owned", "all", "franchise"] as const;

export type OwnershipScope = (typeof OWNERSHIP_SCOPES)[number];

export function parseOwnershipScope(value: string | null | undefined): OwnershipScope {
  return OWNERSHIP_SCOPES.includes(value as OwnershipScope) ? (value as OwnershipScope) : "owned";
}

export interface ConsolidatedAccount {
  id: string;
  code: string;
  name: string;
  level: number;
  account_type: string;
  normal_balance: string;
  statement: string;
  parent_id: string | null;

  /*
   * A branch-only account ("<branch>:<account>").
   */
  branch_only_of: string | null;

  /*
   * 1108 / 2105: shown grey, out of the total.
   */
  eliminated: boolean;
  columns: Record<string, string>;
  total: string;
  children: ConsolidatedAccount[];
}

export interface Consolidated {
  from: string | null;
  to: string;
  ownership_scope?: OwnershipScope;
  entities: ConsolidatedEntity[];
  accounts: ConsolidatedAccount[];
  checks: { branch_id: string; branch_name: string; mother_balance: string; branch_balance: string; difference: string; matched: boolean }[];
}

export function flattenConsolidated(accounts: readonly ConsolidatedAccount[]): ConsolidatedAccount[] {
  return accounts.flatMap((account) => [account, ...flattenConsolidated(account.children ?? [])]);
}

export function useConsolidated(params: { from?: string; to?: string; ownershipScope?: OwnershipScope }) {
  return useQuery({
    queryKey: ["accounting", "consolidated", params],
    queryFn: async () => {
      const { data } = await getApiClient().get<Consolidated>("/accounting/reports/consolidated", {
        params: { from: params.from || undefined, to: params.to || undefined, ownership_scope: params.ownershipScope ?? "owned" },
      });

      return data;
    },
    placeholderData: keepPreviousData,
  });
}
