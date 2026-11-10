import {
  useState,
} from "react";

import {
  BarChart3,
  Hourglass,
} from "lucide-react";

import {
  addDays,
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Skeleton,
  StatTile,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  fromUnits,
} from "../../lib/money";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  listOf,
  pageCount,
} from "../pos/pos-logic";

import {
  useAging,
  useAnalytics,
} from "./sales-common";

import {
  useToday,
} from "./sales-hooks";

import {
  AGING_BUCKETS,
  agingOf,
  agingTotals,
  compareProblem,
} from "./sales-logic";

import {
  BranchSelect,
  CustomerName,
  Money,
  UserSelect,
} from "./sales-ui";

const LIMIT = 50;

/*
 * ==========================================
 * AGING — /sales/aging (§10)
 * ==========================================
 *
 * A live query: "as of" only moves the bucket
 * edges, it doesn't rebuild old balances.
 */
export function AgingPage() {
  const { t } = useTranslation("restaurant/sales");
  const today = useToday();
  const list = useListUrlState(["asOf", "branch", "collector"]);
  const asOf = list.filters.asOf ?? today;
  const query = useAging({ as_of: asOf, branch_id: list.filters.branch, collector_id: list.filters.collector, page: list.page, limit: LIMIT });
  const rows = query.data?.items ?? [];
  const totals = query.data?.totals ? agingOf(query.data.totals) : agingTotals(rows);

  return (
    <ListPageTemplate
      title={t("aging.title")}
      description={t("aging.description")}
      total={query.data?.total}
      filters={
        <>
          <Input aria-label={t("aging.asOf")} type="date" dir="ltr" className="sm:w-44" value={asOf} onChange={(event) => list.setFilter("asOf", event.target.value || null)} />
          <div className="sm:w-48">
            <BranchSelect value={list.filters.branch ?? ""} allLabel={t("common.allBranches")} onChange={(value) => list.setFilter("branch", value || null)} />
          </div>
          <div className="sm:w-56">
            <UserSelect label={t("fields.collector")} value={list.filters.collector ?? ""} noneLabel={t("collection.allCollectors")} onChange={(value) => list.setFilter("collector", value || null)} />
          </div>
        </>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isFiltered={Boolean(list.filters.asOf || list.filters.branch || list.filters.collector)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{ icon: <Hourglass aria-hidden="true" className="size-6" />, title: t("aging.empty") }}
      pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("fields.customer")}</TableHead>
              {AGING_BUCKETS.map((bucket) => (
                <TableHead key={bucket} className="text-end">{t(`bucket.${bucket}`)}</TableHead>
              ))}
              <TableHead className="text-end">{t("fields.total")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => {
              const one = agingOf(row);

              return (
                <TableRow key={String(row.customer_id ?? index)}>
                  <TableCell><CustomerName id={typeof row.customer_id === "string" ? row.customer_id : null} name={typeof row.customer_name === "string" ? row.customer_name : null} /></TableCell>
                  {AGING_BUCKETS.map((bucket) => (
                    <TableCell key={bucket} className={`text-end ${bucket === "d90_plus" && one[bucket] > 0n ? "text-danger" : ""}`}><Money value={fromUnits(one[bucket])} /></TableCell>
                  ))}
                  <TableCell className="text-end font-semibold"><Money value={fromUnits(one.total)} /></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell className="font-semibold">{t("aging.totals")}</TableCell>
              {AGING_BUCKETS.map((bucket) => (
                <TableCell key={bucket} className="text-end font-semibold"><Money value={fromUnits(totals[bucket])} /></TableCell>
              ))}
              <TableCell className="text-end font-semibold"><Money value={fromUnits(totals.total)} /></TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </ListPageTemplate>
  );
}

const MONEY_METRICS = ["total_sales", "revenue", "invoiced", "net_sales", "collected", "outstanding", "overdue", "credited", "average_invoice"] as const;
const COUNT_METRICS = ["invoice_count", "customer_count", "active_customers", "new_customers", "average_days_to_pay", "dso"] as const;

function numberText(value: unknown, language: string): string {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;

  return Number.isFinite(number) ? number.toLocaleString(language, { maximumFractionDigits: 1 }) : "—";
}

/*
 * ==========================================
 * CUSTOMER ANALYTICS — /sales/analytics (§10)
 * ==========================================
 *
 * The reply isn't spelled out: known figures
 * are shown when present, plus the customer
 * list when one comes back.
 */
export function AnalyticsPage() {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";
  const today = useToday();
  const [from, setFrom] = useState(() => addDays(today, -30));
  const [to, setTo] = useState(today);
  const [compareFrom, setCompareFrom] = useState("");
  const [compareTo, setCompareTo] = useState("");
  const [branch, setBranch] = useState("");
  const [rep, setRep] = useState("");
  const problem = compareProblem(from, to, compareFrom, compareTo);
  const query = useAnalytics({ date_from: from, date_to: to, compare_from: compareFrom || undefined, compare_to: compareTo || undefined, branch_id: branch || undefined, sales_rep_id: rep || undefined }, !problem);
  const data = query.data && !query.isPlaceholderData ? query.data : undefined;
  const summary = (data?.summary ?? data?.totals ?? data ?? {}) as Record<string, unknown>;
  const compare = (data?.compare ?? data?.comparison ?? null) as Record<string, unknown> | null;
  const customers = listOf<Record<string, unknown>>(data, ["top_customers", "customers", "items", "rows"]);
  const metrics = [...MONEY_METRICS, ...COUNT_METRICS].filter((key) => summary[key] != null);

  return (
    <section className="space-y-5">
      <PageHeader title={t("analytics.title")} description={t("analytics.description")} />
      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-3">
        <FormField id="an-from" label={t("fields.from")} required>
          <Input id="an-from" type="date" dir="ltr" value={from} onChange={(event) => setFrom(event.target.value)} />
        </FormField>
        <FormField id="an-to" label={t("fields.to")} required>
          <Input id="an-to" type="date" dir="ltr" value={to} onChange={(event) => setTo(event.target.value)} />
        </FormField>
        <FormField id="an-branch" label={t("fields.branch")}>
          <BranchSelect value={branch} allLabel={t("common.allBranches")} onChange={setBranch} />
        </FormField>
        <FormField id="an-cfrom" label={t("analytics.compareFrom")}>
          <Input id="an-cfrom" type="date" dir="ltr" value={compareFrom} onChange={(event) => setCompareFrom(event.target.value)} />
        </FormField>
        <FormField id="an-cto" label={t("analytics.compareTo")}>
          <Input id="an-cto" type="date" dir="ltr" value={compareTo} onChange={(event) => setCompareTo(event.target.value)} />
        </FormField>
        <FormField id="an-rep" label={t("fields.salesRep")}>
          <UserSelect id="an-rep" label={t("fields.salesRep")} value={rep} noneLabel={t("analytics.allReps")} onChange={setRep} />
        </FormField>
      </div>

      {problem ? (
        <InfoBanner tone="warning" title={t(problem)} />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <>
          {metrics.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {metrics.map((key) => {
                const money = (MONEY_METRICS as readonly string[]).includes(key);
                const before = compare?.[key];

                return (
                  <StatTile
                    key={key}
                    icon={<BarChart3 aria-hidden="true" className="size-5" />}
                    label={t(`analytics.metrics.${key}`)}
                    value={
                      <span className="flex flex-col">
                        {money ? <Money value={summary[key] as string} /> : <span dir="ltr">{numberText(summary[key], language)}</span>}
                        {before != null && (
                          <span className="type-caption font-normal text-fg-secondary">
                            {t("analytics.before")} {money ? <Money value={before as string} /> : <span dir="ltr">{numberText(before, language)}</span>}
                          </span>
                        )}
                      </span>
                    }
                  />
                );
              })}
            </div>
          ) : (
            <EmptyState title={t("analytics.noFigures")} />
          )}
          {customers.length > 0 && (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("fields.customer")}</TableHead>
                    <TableHead className="text-end">{t("analytics.metrics.revenue")}</TableHead>
                    <TableHead className="text-end">{t("analytics.metrics.invoice_count")}</TableHead>
                    <TableHead className="text-end">{t("analytics.metrics.outstanding")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((row, index) => (
                    <TableRow key={String(row.customer_id ?? index)}>
                      <TableCell><CustomerName id={typeof row.customer_id === "string" ? row.customer_id : null} name={typeof row.customer_name === "string" ? row.customer_name : null} /></TableCell>
                      <TableCell className="text-end"><Money value={(row.revenue ?? row.total_sales ?? row.total ?? null) as string | null} /></TableCell>
                      <TableCell className="text-end" dir="ltr">{numberText(row.invoice_count, language)}</TableCell>
                      <TableCell className="text-end"><Money value={(row.outstanding ?? null) as string | null} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
