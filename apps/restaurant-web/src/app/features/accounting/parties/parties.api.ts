import {
  keepPreviousData,
  useQuery,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * ==========================================
 * PARTY BALANCES & STATEMENTS (Accounting
 * v4.0 §9) — acc.general-ledger.view
 * ==========================================
 *
 *   GET /accounting/parties/:partyType/balances?book_branch_id&as_of&only_open
 *   GET /accounting/parties/:partyType/:partyId/statement?book_branch_id&from&to
 *
 * partyType: supplier (natural side credit —
 * what we owe) | delivery_provider (debit —
 * what they owe us). Customers come with the
 * CRM. Balances are positive on the natural
 * side.
 */
export const PARTY_KINDS = ["supplier", "delivery_provider"] as const;

export type PartyKind = (typeof PARTY_KINDS)[number];

export const AGING_BUCKETS = ["d0_30", "d31_60", "d61_90", "d91_plus"] as const;

export type AgingBucket = (typeof AGING_BUCKETS)[number];

export type Aging = Record<AgingBucket, string>;

export interface PartyBalance {
  partyId: string;
  code: string;
  name: string;
  accountId: string | null;
  balance: string;
  aging: Aging;

  /*
   * Paid / received beyond the open items.
   */
  unapplied: string;
}

export interface PartyBalances {
  partyType: PartyKind;
  asOf: string;
  naturalSide: "debit" | "credit";
  items: PartyBalance[];
  totals: { balance: string; aging: Aging; unapplied: string };
}

export interface StatementLine {
  entryId: string;
  entryNumber: string;
  date: string;
  type: string;
  sourceModule: string | null;
  description: string | null;
  debit: string;
  credit: string;
  balance: string;
}

export interface PartyStatement {
  partyName: string;
  partyCode: string;
  account: { id: string; code: string; name: string } | null;
  naturalSide: "debit" | "credit";
  from: string | null;
  to: string;
  openingBalance: string;
  totalDebit: string;
  totalCredit: string;
  closingBalance: string;
  lines: StatementLine[];
}

interface BalancesDto {
  party_type: PartyKind;
  as_of: string;
  natural_side: "debit" | "credit";
  items: { party_id: string; code: string; name: string; account_id: string | null; balance: string; aging: Aging; unapplied: string }[];
  totals: { balance: string; aging: Aging; unapplied: string };
}

interface StatementDto {
  party_code: string;
  party_name: string;
  account: { id: string; code: string; name: string } | null;
  natural_side: "debit" | "credit";
  from: string | null;
  to: string;
  opening_balance: string;
  total_debit: string;
  total_credit: string;
  closing_balance: string;
  lines: { entry_id: string; entry_number: string; entry_date: string; entry_type: string; source_module: string | null; description: string | null; debit: string; credit: string; balance: string }[];
}

export function mapBalances(dto: BalancesDto): PartyBalances {
  return {
    partyType: dto.party_type,
    asOf: dto.as_of,
    naturalSide: dto.natural_side,
    items: dto.items.map((item) => ({
      partyId: item.party_id,
      code: item.code,
      name: item.name,
      accountId: item.account_id ?? null,
      balance: item.balance,
      aging: item.aging,
      unapplied: item.unapplied,
    })),
    totals: dto.totals,
  };
}

export function mapStatement(dto: StatementDto): PartyStatement {
  return {
    partyName: dto.party_name,
    partyCode: dto.party_code,
    account: dto.account ?? null,
    naturalSide: dto.natural_side,
    from: dto.from ?? null,
    to: dto.to,
    openingBalance: dto.opening_balance,
    totalDebit: dto.total_debit,
    totalCredit: dto.total_credit,
    closingBalance: dto.closing_balance,
    lines: dto.lines.map((line) => ({
      entryId: line.entry_id,
      entryNumber: line.entry_number,
      date: line.entry_date,
      type: line.entry_type,
      sourceModule: line.source_module ?? null,
      description: line.description ?? null,
      debit: line.debit,
      credit: line.credit,
      balance: line.balance,
    })),
  };
}

export function isPartyKind(value: string | undefined): value is PartyKind {
  return (PARTY_KINDS as readonly string[]).includes(value ?? "");
}

export function usePartyBalances(params: { type: PartyKind; bookId: string | null; asOf?: string; onlyOpen: boolean }, enabled: boolean) {
  return useQuery({
    queryKey: ["accounting", "parties", "balances", params],
    queryFn: async () => {
      const { data } = await getApiClient().get<BalancesDto>(`/accounting/parties/${params.type}/balances`, {
        params: { book_branch_id: params.bookId ?? undefined, as_of: params.asOf || undefined, only_open: String(params.onlyOpen) },
      });

      return mapBalances(data);
    },
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function usePartyStatement(params: { type: PartyKind; partyId: string; bookId: string | null; from?: string; to?: string }, enabled: boolean) {
  return useQuery({
    queryKey: ["accounting", "parties", "statement", params],
    queryFn: async () => {
      const { data } = await getApiClient().get<StatementDto>(`/accounting/parties/${params.type}/${params.partyId}/statement`, {
        params: { book_branch_id: params.bookId ?? undefined, from: params.from || undefined, to: params.to || undefined },
      });

      return mapStatement(data);
    },
    placeholderData: keepPreviousData,
    enabled,
  });
}
