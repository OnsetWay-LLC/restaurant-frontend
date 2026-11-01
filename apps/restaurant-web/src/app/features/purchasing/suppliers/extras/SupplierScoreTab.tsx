import {
  useState,
} from "react";

import {
  Gauge,
  PackageCheck,
} from "lucide-react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  Skeleton,
  StatTile,
} from "@onsetway/ui";

import {
  todayDay,
} from "../../../../lib/calendar-day";

import {
  GradeBadge,
  ScoreAxes,
  ScoreRange,
} from "../../scores/score-ui";

import {
  scoreRange,
  useSupplierScore,
} from "./supplier-extras";

/*
 * ==========================================
 * SUPPLIER — PERFORMANCE TAB (BR-PUR-15)
 * ==========================================
 *
 * GET /purchasing/suppliers/:id/score?from&to
 * (pur.report.view) — worked out on request
 * from the posted receipts in the range:
 * on time 40 · quality 30 · price 20 ·
 * returns 10.
 */
export function SupplierScoreTab({
  supplierId,
}: {
  supplierId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const [
    range,
    setRange,
  ] =
    useState({ from: "", to: "" });

  const period =
    scoreRange(range, todayDay());

  const score =
    useSupplierScore(supplierId, period);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-xl type-body-sm text-fg-secondary">{t("score.hint")}</p>
        <ScoreRange
          idPrefix="supplier-score"
          from={period.from}
          to={period.to}
          onChange={setRange}
        />
      </div>

      {score.isPending ? (
        <Skeleton className="h-48 rounded-card" />
      ) : score.isError ? (
        <QueryErrorState
          error={score.error}
          onRetry={() => {
            void score.refetch();
          }}
        />
      ) : !score.data || score.data.receipts === 0 ? (
        <EmptyState
          icon={
            <Gauge
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("score.empty")}
          description={t("score.emptyHint")}
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <StatTile
              icon={<Gauge />}
              label={t("score.total")}
              value={<GradeBadge score={score.data} />}
            />
            <StatTile
              icon={<PackageCheck />}
              label={t("score.receipts")}
              value={score.data.receipts}
            />
          </div>
          <div className="rounded-card border border-border bg-surface p-4">
            <ScoreAxes score={score.data} />
          </div>
        </div>
      )}
    </div>
  );
}
