import {
  CreditCard,
} from "lucide-react";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useBranchName,
  useConfigNames,
  useIntents,
} from "./payments-api";

import {
  INTENT_STATUSES,
  INTENT_TONE,
  SOURCE_TYPES,
  cardLabel,
  formatAmount,
  pageCount,
} from "./payments.logic";

import {
  BranchSelect,
  DayFilter,
  FilterBox,
  TableLink,
  ToneBadge,
} from "./payments-ui";

const LIMIT = 50;

const FILTER_KEYS = ["status", "source", "branch", "from", "to"] as const;

/*
 * ==========================================
 * CARD PAYMENTS — /payments/intents (N1_PAY §2–3)
 * ==========================================
 *
 * Every card payment taken through a provider.
 * Only "Paid" (succeeded) counts as money in.
 */
export function PaymentsPage() {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const branchName = useBranchName();
  const configs = useConfigNames();
  const list = useListUrlState(FILTER_KEYS);
  const page = list.page;
  const filters = list.filters;
  const query = useIntents({
    status: filters.status || undefined,
    source_type: filters.source || undefined,
    branch_id: filters.branch || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    limit: LIMIT,
    offset: (page - 1) * LIMIT,
  });
  const rows = query.data?.items ?? [];
  const setFilter = (key: string, value: string) => list.setFilter(key, value || null);
  const isFiltered = Object.values(filters).some(Boolean);

  return (
    <ListPageTemplate
      title={t("intents.title")}
      description={t("intents.description")}
      total={query.data?.total}
      filters={
        <>
          <FilterBox>
            <Select
              aria-label={t("common.status")}
              dir={i18n.dir()}
              value={filters.status || "all"}
              onValueChange={(value) => setFilter("status", value === "all" ? "" : value)}
              options={[{ value: "all", label: t("common.allStatuses") }, ...INTENT_STATUSES.map((value) => ({ value, label: t(`intents.statuses.${value}`) }))]}
            />
          </FilterBox>
          <FilterBox>
            <Select
              aria-label={t("intents.source")}
              dir={i18n.dir()}
              value={filters.source || "all"}
              onValueChange={(value) => setFilter("source", value === "all" ? "" : value)}
              options={[{ value: "all", label: t("intents.allSources") }, ...SOURCE_TYPES.map((value) => ({ value, label: t(`intents.sources.${value}`) }))]}
            />
          </FilterBox>
          <FilterBox wide>
            <BranchSelect value={filters.branch ?? ""} onChange={(id) => setFilter("branch", id)} withAll />
          </FilterBox>
          <DayFilter id="pay-from" label={t("common.from")} value={filters.from ?? ""} onChange={(value) => setFilter("from", value)} />
          <DayFilter id="pay-to" label={t("common.to")} value={filters.to ?? ""} onChange={(value) => setFilter("to", value)} />
        </>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isFiltered={isFiltered}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{ icon: <CreditCard aria-hidden="true" className="size-6" />, title: t("intents.empty"), description: t("intents.emptyHint") }}
      pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("common.amount")}</TableHead>
              <TableHead>{t("intents.card")}</TableHead>
              <TableHead>{t("intents.source")}</TableHead>
              <TableHead>{t("common.branch")}</TableHead>
              <TableHead>{t("intents.refunded")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <TableLink to={`/payments/intents/${row.id}`}><bdi className="tabular-nums">{formatAmount(row.amount, row.currency, language)}</bdi></TableLink>
                  <p className="type-caption text-fg-secondary">
                    {formatDateTime(row.created_at, language)} · <bdi>{configs.nameOf(row.config_id)}</bdi>
                  </p>
                </TableCell>
                <TableCell><bdi dir="ltr">{cardLabel(row.card_brand, row.card_last4) ?? "—"}</bdi></TableCell>
                <TableCell>{t(`intents.sources.${row.source_type}`, { defaultValue: "—" })}</TableCell>
                <TableCell><bdi>{branchName(row.branch_id, t("common.allBranches"))}</bdi></TableCell>
                <TableCell className="tabular-nums">{Number(row.amount_refunded) > 0 ? <bdi>{formatAmount(row.amount_refunded, row.currency, language)}</bdi> : "—"}</TableCell>
                <TableCell><ToneBadge tone={INTENT_TONE[row.status]}>{t(`intents.statuses.${row.status}`, { defaultValue: "—" })}</ToneBadge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
