import {
  PieChart,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  formatMenuPrice,
  SALES_CHANNELS,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useCostReport,
} from "./recipes-common";

import {
  plainQty,
  money4,
} from "./recipes-logic";

import {
  LevelBadge,
} from "./recipes-ui";

/*
 * ==========================================
 * FOOD COST — /recipes/cost-report (v1.5 §3.4)
 * ==========================================
 *
 * Every menu recipe's cost against its price for
 * one channel, highest food cost first. A branch
 * uses its own recipe copy and prices.
 */
export function CostReportPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const {
    branches,
  } =
    useBranchContext();

  const list =
    useListUrlState(["branch", "channel", "level", "sort"]);

  const query =
    useCostReport({ branch_id: list.filters.branch, channel: list.filters.channel ?? "dine_in", level: list.filters.level, sort: list.filters.sort ?? "food_cost_pct" });

  const rows =
    query.data?.rows ?? [];

  return (
    <ListPageTemplate
      title={t("report.title")}
      description={query.data ? t("report.description", { warning: plainQty(query.data.thresholds.warning_pct), critical: plainQty(query.data.thresholds.critical_pct) }) : t("report.descriptionShort")}
      filters={
        <>
          <Select
            aria-label={t("common.branch")}
            dir={i18n.dir()}
            value={list.filters.branch ?? "head"}
            onValueChange={(value) => list.setFilter("branch", value === "head" ? null : value)}
            options={[{ value: "head", label: t("list.headOffice") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
          />
          <Select
            aria-label={t("cost.channel")}
            dir={i18n.dir()}
            value={list.filters.channel ?? "dine_in"}
            onValueChange={(value) => list.setFilter("channel", value === "dine_in" ? null : value)}
            options={SALES_CHANNELS.map((code) => ({ value: code, label: t(`channels.${code}`) }))}
          />
          <Select
            aria-label={t("report.level")}
            dir={i18n.dir()}
            value={list.filters.level ?? "all"}
            onValueChange={(value) => list.setFilter("level", value === "all" ? null : value)}
            options={[{ value: "all", label: t("report.allLevels") }, ...(["critical", "warning", "ok"] as const).map((level) => ({ value: level, label: t(`report.levels.${level}`) }))]}
          />
          <Select
            aria-label={t("report.sort")}
            dir={i18n.dir()}
            value={list.filters.sort ?? "food_cost_pct"}
            onValueChange={(value) => list.setFilter("sort", value === "food_cost_pct" ? null : value)}
            options={(["food_cost_pct", "cost_per_unit", "name"] as const).map((sort) => ({ value: sort, label: t(`report.sorts.${sort}`) }))}
          />
        </>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(list.filters.branch || list.filters.channel || list.filters.level || list.filters.sort)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <PieChart
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("report.empty"),
        description: t("report.emptyHint"),
      }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("report.item")}</TableHead>
              <TableHead>{t("cost.perPortion")}</TableHead>
              <TableHead>{t("cost.price")}</TableHead>
              <TableHead>{t("cost.foodCost")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.recipe_id}>
                <TableCell>
                  <Link
                    to={`/recipes/${row.recipe_id}?tab=cost`}
                    className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"
                  >
                    <bdi>{row.menu_item_name}</bdi>
                  </Link>
                  {row.is_branch_copy && <Badge variant="info" className="ms-2">{t("report.branchCopy")}</Badge>}
                </TableCell>
                <TableCell>
                  {formatMenuPrice(money4(row.cost_per_unit), row.currency_code, language)}
                  {!row.cost_complete && <Badge variant="warning" className="ms-2">{t("cost.noCost")}</Badge>}
                </TableCell>
                <TableCell>{row.price === null ? t("cost.openPrice") : formatMenuPrice(money4(row.price), row.price_currency_code ?? row.currency_code, language)}</TableCell>
                <TableCell>
                  {row.currency_mismatch ? (
                    <span className="type-caption text-fg-secondary">{t("report.currencyMismatch")}</span>
                  ) : (
                    <LevelBadge
                      level={row.level}
                      pct={row.food_cost_pct}
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
