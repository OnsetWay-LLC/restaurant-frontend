import {
  useState,
  type ReactNode,
} from "react";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  AlertTriangle,
  ArrowRight,
  BadgeDollarSign,
  ClipboardCheck,
  CreditCard,
  PackageMinus,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Store,
  TrendingUp,
  Undo2,
  Wallet,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  formatDay,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  IconButton,
  Meter,
  SectionCard,
  SegmentedControl,
  Skeleton,
  StatTile,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  cleanQuery,
} from "../../../lib/file-download";

import {
  currencyDecimals,
  formatMoney,
} from "../../../lib/money";

import {
  DSH,
  RANGE_PRESETS,
  byCurrency,
  countEntries,
  currencies,
  num,
  rangeParams,
  toSummary,
  withShare,
  type DashboardSummary,
  type RangePreset,
  type SalesTotal,
} from "./dashboard-logic";

/*
 * ==========================================
 * KPI DASHBOARD (W5 §2) — on the home page
 * ==========================================
 *
 * Sales, orders, best sellers, payment mix and
 * branch comparison (dashboard.view); drawer
 * differences, low stock and waiting approvals
 * (dashboard.operations.view). One request to
 * /dashboard/summary, refreshed every minute
 * (no live stream). Follows the branch picked
 * in the top bar ("all" = every branch of mine).
 */
const REFRESH_MS = 60_000;

function useMoneyText() {
  const locale = i18n.resolvedLanguage ?? "en";

  return (value: unknown, currency: string) => `${formatMoney(value as string, locale, currencyDecimals(currency))} ${currency}`;
}

function useCount() {
  const locale = i18n.resolvedLanguage ?? "en";

  return (value: unknown) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(num(value));
}

function Bars({ rows, empty }: { rows: { key: string; label: ReactNode; value: string; share: number }[]; empty: string }) {
  if (rows.length === 0) return <p className="type-body-sm text-fg-muted">{empty}</p>;

  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.key} className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3 type-body-sm">
            <span className="min-w-0 truncate text-fg">{row.label}</span>
            <bdi className="shrink-0 font-semibold tabular-nums text-fg">{row.value}</bdi>
          </div>
          <Meter value={Math.round(row.share * 100)} max={100} label={typeof row.label === "string" ? row.label : row.key} />
        </li>
      ))}
    </ul>
  );
}

function SalesTiles({ total, showCurrency }: { total: SalesTotal; showCurrency: boolean }) {
  const { t } = useTranslation("restaurant/home");
  const money = useMoneyText();
  const count = useCount();

  return (
    <div className="space-y-2">
      {showCurrency && <p className="type-label font-semibold text-fg-secondary">{t("dashboard.inCurrency", { currency: total.currency_code })}</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile icon={<TrendingUp />} tone="success" label={t("dashboard.netSales")} value={money(total.net_sales, total.currency_code)} valueDir="ltr" />
        <StatTile icon={<BadgeDollarSign />} label={t("dashboard.grossSales")} value={money(total.gross_sales, total.currency_code)} valueDir="ltr" />
        <StatTile icon={<Receipt />} label={t("dashboard.invoicesAndTicket")} value={`${count(total.invoices)} · ${money(total.avg_ticket, total.currency_code)}`} valueDir="ltr" />
        <StatTile
          icon={<Undo2 />}
          tone={num(total.refunds_total) > 0 ? "warning" : "neutral"}
          label={t("dashboard.refunds", { count: num(total.refunds_count) })}
          value={money(total.refunds_total, total.currency_code)}
          valueDir="ltr"
        />
      </div>
    </div>
  );
}

function SalesSections({ data, multiDay }: { data: DashboardSummary; multiDay: boolean }) {
  const { t } = useTranslation("restaurant/home");
  const { t: tPos } = useTranslation("restaurant/pos");
  const money = useMoneyText();
  const count = useCount();
  const locale = i18n.resolvedLanguage ?? "en";
  const saleCurrencies = currencies([...data.sales.totals, ...data.topItems, ...data.paymentsMix]);
  const main = saleCurrencies[0] ?? "";
  const days = byCurrency(data.sales.by_day, main);
  const items = byCurrency(data.topItems, main);
  const mix = byCurrency(data.paymentsMix, main);
  const statuses = countEntries(data.orders.by_status);
  const types = countEntries(data.orders.by_type);

  return (
    <>
      {data.sales.totals.length === 0 ? (
        <p className="rounded-card border border-dashed border-border-strong bg-surface p-5 type-body-sm text-fg-secondary">{t("dashboard.noSales")}</p>
      ) : (
        data.sales.totals.map((total) => <SalesTiles key={total.currency_code} total={total} showCurrency={data.sales.totals.length > 1} />)
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title={t("dashboard.orders")} icon={<ShoppingBag />}>
          <div className="flex flex-wrap gap-6">
            <div>
              <p className="type-caption text-fg-secondary">{t("dashboard.ordersTotal")}</p>
              <p className="text-2xl font-bold tabular-nums text-fg">{count(data.orders.total)}</p>
            </div>
            <div>
              <p className="type-caption text-fg-secondary">{t("dashboard.openNow")}</p>
              <p className="text-2xl font-bold tabular-nums text-fg">{count(data.orders.open_now)}</p>
            </div>
          </div>
          {(statuses.length > 0 || types.length > 0) && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {types.map(([key, value]) => (
                <li key={`type-${key}`} className="rounded-full bg-brand-soft px-2.5 py-1 type-caption text-brand-primary">
                  {tPos(`orderTypes.${key}`, { defaultValue: key })}: <bdi className="font-semibold tabular-nums">{count(value)}</bdi>
                </li>
              ))}
              {statuses.map(([key, value]) => (
                <li key={`status-${key}`} className="rounded-full bg-surface-muted px-2.5 py-1 type-caption text-fg-secondary">
                  {t(`dashboard.orderStatus.${key}`, { defaultValue: key })}: <bdi className="font-semibold tabular-nums">{count(value)}</bdi>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title={t("dashboard.paymentsMix")} icon={<CreditCard />}>
          <Bars
            empty={t("dashboard.noPayments")}
            rows={mix.map((row) => ({
              key: row.method,
              label: tPos(`methods.${row.method}`, { defaultValue: row.method }),
              value: `${money(row.amount, row.currency_code)} · ${count(row.share_percent)}%`,
              share: num(row.share_percent) / 100,
            }))}
          />
        </SectionCard>

        <SectionCard title={t("dashboard.topItems")} icon={<Store />}>
          <Bars
            empty={t("dashboard.noItems")}
            rows={withShare(items, (row) => row.revenue).map(({ row, share }) => ({
              key: row.item_id,
              label: <bdi>{row.name}</bdi>,
              value: `${count(row.quantity)} · ${money(row.revenue, row.currency_code)}`,
              share,
            }))}
          />
        </SectionCard>

        {multiDay && (
          <SectionCard title={t("dashboard.byDay")} icon={<TrendingUp />}>
            <Bars
              empty={t("dashboard.noSales")}
              rows={withShare(days, (row) => row.gross_sales).map(({ row, share }) => ({
                key: row.business_date,
                label: formatDay(row.business_date, locale),
                value: money(row.gross_sales, row.currency_code),
                share,
              }))}
            />
          </SectionCard>
        )}
      </div>

      {data.branchComparison.length > 1 && (
        <SectionCard title={t("dashboard.branchComparison")} icon={<Store />} bodyClassName="px-0 pb-2">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("dashboard.branch")}</TableHead>
                  <TableHead>{t("dashboard.invoices")}</TableHead>
                  <TableHead>{t("dashboard.grossSales")}</TableHead>
                  <TableHead>{t("dashboard.avgTicket")}</TableHead>
                  <TableHead>{t("dashboard.refundsTotal")}</TableHead>
                  <TableHead>{t("dashboard.netSales")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.branchComparison.map((row) => (
                  <TableRow key={row.branch_id}>
                    <TableCell><bdi className="font-semibold text-fg">{row.name}</bdi></TableCell>
                    <TableCell className="tabular-nums">{count(row.invoices)}</TableCell>
                    <TableCell><bdi dir="ltr">{money(row.gross_sales, row.currency_code)}</bdi></TableCell>
                    <TableCell><bdi dir="ltr">{money(row.avg_ticket, row.currency_code)}</bdi></TableCell>
                    <TableCell><bdi dir="ltr">{money(row.refunds_total, row.currency_code)}</bdi></TableCell>
                    <TableCell><bdi dir="ltr" className="font-semibold">{money(row.net_sales, row.currency_code)}</bdi></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
      )}
    </>
  );
}

function OperationsSections({ data }: { data: DashboardSummary }) {
  const { t } = useTranslation("restaurant/home");
  const money = useMoneyText();
  const count = useCount();
  const cash = data.cashVariance;
  const stock = data.lowStock;
  const approvals = data.pendingApprovals;

  if (!cash && !stock && !approvals) return null;

  const seeAll = (to: string) => (
    <Link to={to} className="inline-flex items-center gap-1 type-caption font-medium text-brand-primary hover:underline">
      {t("dashboard.seeAll")}
      <ArrowRight aria-hidden="true" className="size-3.5 rtl:rotate-180" />
    </Link>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {cash && (
        <SectionCard title={t("dashboard.cashVariance")} icon={<Wallet />}>
          {cash.totals.length === 0 ? (
            <p className="type-body-sm text-fg-muted">{t("dashboard.noSessions")}</p>
          ) : (
            <ul className="space-y-3">
              {cash.totals.map((row) => (
                <li key={row.currency_code} className="space-y-1 type-body-sm">
                  <p className="flex justify-between gap-2">
                    <span className="text-fg-secondary">{t("dashboard.sessions", { count: num(row.sessions) })}</span>
                    {num(row.flagged) > 0 && (
                      <span className="inline-flex items-center gap-1 font-semibold text-danger">
                        <AlertTriangle aria-hidden="true" className="size-3.5" />
                        {t("dashboard.flagged", { count: num(row.flagged) })}
                      </span>
                    )}
                  </p>
                  <p className="flex justify-between gap-2"><span>{t("dashboard.netVariance")}</span><bdi dir="ltr" className="font-semibold">{money(row.net_variance, row.currency_code)}</bdi></p>
                  <p className="flex justify-between gap-2 text-fg-secondary"><span>{t("dashboard.shortage")}</span><bdi dir="ltr">{money(row.shortage, row.currency_code)}</bdi></p>
                  <p className="flex justify-between gap-2 text-fg-secondary"><span>{t("dashboard.overage")}</span><bdi dir="ltr">{money(row.overage, row.currency_code)}</bdi></p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      )}
      {stock && (
        <SectionCard title={t("dashboard.lowStock", { count: stock.total })} icon={<PackageMinus />} actions={stock.total > 0 ? seeAll("/inventory/reorder-alerts") : undefined}>
          {stock.items.length === 0 ? (
            <p className="type-body-sm text-fg-muted">{t("dashboard.noLowStock")}</p>
          ) : (
            <ul className="divide-y divide-table-divider">
              {stock.items.slice(0, 6).map((row) => (
                <li key={`${row.item_id}-${row.branch_id}`} className="flex items-center justify-between gap-3 py-2 type-body-sm">
                  <span className="min-w-0">
                    <bdi className="block truncate font-medium text-fg">{row.name}</bdi>
                    <bdi className="block truncate type-caption text-fg-muted">{row.branch_name}</bdi>
                  </span>
                  <span className="shrink-0 text-end type-caption">
                    <bdi className="block font-semibold text-danger tabular-nums">{count(row.current_qty)}</bdi>
                    <span className="text-fg-muted">{t("dashboard.reorderAt", { level: count(row.reorder_level) })}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      )}
      {approvals && (
        <SectionCard title={t("dashboard.pendingApprovals", { count: approvals.total })} icon={<ClipboardCheck />} actions={approvals.total > 0 ? seeAll("/approvals") : undefined}>
          {approvals.items.filter((row) => num(row.count) > 0).length === 0 ? (
            <p className="type-body-sm text-fg-muted">{t("dashboard.noApprovals")}</p>
          ) : (
            <ul className="space-y-2">
              {approvals.items
                .filter((row) => num(row.count) > 0)
                .map((row) => (
                  <li key={row.type} className="flex items-center justify-between gap-3 type-body-sm">
                    <span className="text-fg">{t(`dashboard.approvalTypes.${row.type}`, { defaultValue: row.type })}</span>
                    <span className="rounded-full bg-warning/15 px-2.5 py-0.5 font-semibold tabular-nums text-warning">{count(row.count)}</span>
                  </li>
                ))}
            </ul>
          )}
        </SectionCard>
      )}
    </div>
  );
}

export function KpiDashboard() {
  const { t } = useTranslation("restaurant/home");
  const canView = useCan(DSH.view);
  const canOperate = useCan(DSH.operations);
  const { selectedBranchId } = useBranchContext();
  const [preset, setPreset] = useState<RangePreset>("today");
  const branchId = selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : undefined;
  const params = { branch_id: branchId, ...rangeParams(preset, new Date()) };
  const query = useQuery({
    queryKey: ["dashboard", "summary", params],
    queryFn: async () => toSummary((await getApiClient().get("/dashboard/summary", { params: cleanQuery(params) })).data),
    refetchInterval: REFRESH_MS,
    enabled: canView || canOperate,
  });
  const locale = i18n.resolvedLanguage ?? "en";

  if (!canView && !canOperate) return null;

  return (
    <section aria-labelledby="home-dashboard" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="home-dashboard" className="type-label font-semibold text-fg-secondary">{t("dashboard.title")}</h2>
          {query.dataUpdatedAt > 0 && (
            <p className="type-caption text-fg-muted">{t("dashboard.updatedAt", { time: formatDateTime(new Date(query.dataUpdatedAt).toISOString(), locale) })}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {canView && (
            <SegmentedControl
              size="sm"
              aria-label={t("dashboard.period")}
              value={preset}
              onValueChange={(value) => setPreset(value as RangePreset)}
              options={RANGE_PRESETS.map((value) => ({ value, label: t(`dashboard.presets.${value}`) }))}
            />
          )}
          <IconButton
            variant="ghost"
            aria-label={t("dashboard.refresh")}
            icon={<RefreshCw className={query.isFetching ? "animate-spin motion-reduce:animate-none" : undefined} />}
            onClick={() => void query.refetch()}
          />
        </div>
      </div>
      {query.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((key) => <Skeleton key={key} className="h-24 w-full" />)}
        </div>
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <div className={`space-y-4 transition-opacity ${query.isFetching ? "opacity-80" : ""}`}>
          {canView && <SalesSections data={query.data} multiDay={preset !== "today"} />}
          {canOperate && <OperationsSections data={query.data} />}
        </div>
      )}
    </section>
  );
}
