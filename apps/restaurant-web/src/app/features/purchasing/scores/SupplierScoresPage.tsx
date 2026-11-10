import {
  Gauge,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Meter,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  axisTone,
  SCORE_AXES,
  scoreRange,
  sortScores,
  useSupplierScores,
} from "../suppliers/extras/supplier-extras";

import {
  PUR_GAPS,
} from "../pur-gaps";

import {
  GradeBadge,
  ScoreRange,
} from "./score-ui";

/*
 * ==========================================
 * SUPPLIER PERFORMANCE — /purchasing/supplier-scores
 * ==========================================
 *
 * GET /purchasing/suppliers-scoring?from&to
 * (pur.report.view) — every supplier that
 * isn't stopped, best first:
 *
 *  Supplier       Grade    On time  Rejects  Price  Returns  Receipts
 *  Fresh Veg.     A 97.0   96%      2%       98%    1%       12
 */
export function SupplierScoresPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const canMonthly =
    useCan(PUR_GAPS.scoreView);

  const list =
    useListUrlState(["from", "to"]);

  const range =
    scoreRange(list.filters, todayDay());

  const query =
    useSupplierScores(range);

  const needle =
    list.search.trim().toLowerCase();

  const rows =
    sortScores(query.data ?? []).filter((row) => !needle || row.supplier_name.toLowerCase().includes(needle));

  return (
    <ListPageTemplate
      title={t("scores.title")}
      description={t("scores.description")}
      primaryAction={
        canMonthly ? (
          <Link
            to="/purchasing/supplier-scores/monthly"
            className="inline-flex items-center gap-1 type-body-sm text-brand-primary hover:underline"
          >
            <Gauge
              aria-hidden="true"
              className="size-4"
            />
            {t("gaps.scores.monthly")}
          </Link>
        ) : undefined
      }
      search={{ value: list.search, onChange: list.setSearch, placeholder: t("scores.search") }}
      filters={
        <ScoreRange
          idPrefix="scores"
          from={range.from}
          to={range.to}
          onChange={(range) => list.setFilters({ from: range.from || null, to: range.to || null })}
        />
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(list.search || list.filters.from || list.filters.to)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <Gauge
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("scores.empty"),
        description: t("score.emptyHint"),
      }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("scores.columns.supplier")}</TableHead>
              <TableHead>{t("scores.columns.grade")}</TableHead>
              {SCORE_AXES.map((axis) => (
                <TableHead
                  key={axis.key}
                  className="min-w-28"
                >
                  {t(`score.axes.${axis.key}`)}
                </TableHead>
              ))}
              <TableHead className="text-end">{t("score.receipts")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.supplier_id}>
                <TableCell>
                  <Link
                    to={`/purchasing/suppliers/${row.supplier_id}?tab=score`}
                    className="font-medium text-fg hover:text-brand-primary hover:underline"
                  >
                    <bdi>{row.supplier_name}</bdi>
                  </Link>
                </TableCell>
                <TableCell>
                  <GradeBadge score={row} />
                </TableCell>
                {SCORE_AXES.map((axis) => {
                  const value = row[axis.key];

                  return (
                    <TableCell key={axis.key}>
                      {value === null ? (
                        "—"
                      ) : (
                        <div className="space-y-1">
                          <span
                            dir="ltr"
                            className="type-body-sm tabular-nums"
                          >
                            {`${Number(value).toFixed(1)}%`}
                          </span>
                          <Meter
                            label={t(`score.axes.${axis.key}`)}
                            value={Number(value)}
                            max={100}
                            tone={axisTone(value, axis.good)}
                          />
                        </div>
                      )}
                    </TableCell>
                  );
                })}
                <TableCell className="text-end tabular-nums">{row.receipts}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
