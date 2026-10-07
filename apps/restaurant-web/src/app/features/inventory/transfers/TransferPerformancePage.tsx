import {
  ArrowRight,
  BarChart3,
  Clock,
  Gauge,
  PackageCheck,
  Timer,
  Truck,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ErrorState,
  FormField,
  Input,
  Meter,
  PageHeader,
  Select,
  Skeleton,
  StatTile,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  addDays,
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  formatQty,
} from "../inventory-format";

import {
  TransferStatusBadge,
} from "./components/transfer-badges";

import {
  usePerformance,
} from "./transfers.queries";

/*
 * ==========================================
 * TRANSFER PERFORMANCE — /inventory/transfers/performance
 * ==========================================
 *
 * GET /transfers/performance-metrics
 * (trf.performance_report.view, v1.5 §4.9)
 *
 * Period (default: the last 30 days) and
 * branch. Transfers CREATED in the period:
 * - how many, per status
 * - average hours: approval (submit →
 *   approve), on the road (issue → fully
 *   received), whole cycle (create → close)
 * - fill rate (% sent of requested), receipt
 *   accuracy (% received of sent)
 * - quantities requested / sent / received /
 *   returned / written off
 */
export function TransferPerformancePage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const {
    branches,
  } =
    useBranchContext();

  const list =
    useListUrlState([
      "from",
      "to",
      "branch",
    ]);

  const today =
    todayDay();

  const from =
    list.filters.from ??
    addDays(today, -30);

  const to =
    list.filters.to ??
    today;

  const query =
    usePerformance({
      dateFrom: from,
      dateTo: to,
      branchId:
        list.filters.branch ??
        undefined,
    });

  const data =
    query.data;

  const hours =
    (value: string | null | undefined) =>
      value === null || value === undefined
        ? "—"
        : t("transfers.performance.hours", {
            value: formatQty(
              value,
              locale,
            ),
          });

  const percent =
    (value: string | null | undefined) =>
      value === null || value === undefined
        ? null
        : Number(value);

  const fill =
    percent(data?.fill_rate);

  const accuracy =
    percent(data?.receipt_accuracy);

  return (
    <div className="space-y-5">
      <Link
        to="/inventory/transfers"
        className="inline-flex items-center gap-1.5 type-body-sm text-fg-secondary hover:text-brand-primary"
      >
        <ArrowRight
          aria-hidden="true"
          className="size-4 ltr:rotate-180"
        />
        {t("transfers.detail.back")}
      </Link>

      <PageHeader
        title={t("transfers.performance.title")}
        description={t(
          "transfers.performance.description",
        )}
      />

      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-3 dark:shadow-none">
        <FormField
          id="perf-from"
          label={t("vouchers.filters.from")}
          className="gap-1"
        >
          <Input
            id="perf-from"
            type="date"
            value={from}
            max={to}
            onChange={(event) =>
              list.setFilter(
                "from",
                event.target.value ||
                  null,
              )
            }
          />
        </FormField>
        <FormField
          id="perf-to"
          label={t("vouchers.filters.to")}
          className="gap-1"
        >
          <Input
            id="perf-to"
            type="date"
            value={to}
            min={from}
            onChange={(event) =>
              list.setFilter(
                "to",
                event.target.value ||
                  null,
              )
            }
          />
        </FormField>
        {branches.length > 1 && (
          <FormField
            id="perf-branch"
            label={t("transfers.filters.branch")}
            className="gap-1"
          >
            <Select
              aria-label={t(
                "transfers.filters.branch",
              )}
              dir={i18n.dir()}
              value={
                list.filters.branch ??
                "all"
              }
              onValueChange={(value) =>
                list.setFilter(
                  "branch",
                  value === "all"
                    ? null
                    : value,
                )
              }
              options={[
                {
                  value: "all",
                  label: t(
                    "transfers.filters.allBranches",
                  ),
                },
                ...branches.map(
                  (branch) => ({
                    value: branch.id,
                    label: branch.name,
                  }),
                ),
              ]}
            />
          </FormField>
        )}
      </div>

      {query.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map(
            (index) => (
              <Skeleton
                key={index}
                className="h-24"
              />
            ),
          )}
        </div>
      ) : query.isError || !data ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon(
              "composite.errorTitle",
            )}
            retryLabel={tCommon(
              "composite.retry",
            )}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </div>
      ) : (
        <div
          className={`space-y-5 transition-opacity ${
            query.isPlaceholderData
              ? "opacity-60"
              : ""
          }`}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              icon={<BarChart3 />}
              label={t("transfers.performance.total")}
              value={data.transfers_total}
            />
            <StatTile
              icon={<Clock />}
              label={t("transfers.performance.approval")}
              value={hours(data.avg_approval_hours)}
            />
            <StatTile
              icon={<Truck />}
              label={t("transfers.performance.transit")}
              value={hours(data.avg_transit_hours)}
            />
            <StatTile
              icon={<Timer />}
              label={t("transfers.performance.cycle")}
              value={hours(data.avg_cycle_hours)}
            />
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            {(
              [
                ["fillRate", fill, Gauge],
                ["accuracy", accuracy, PackageCheck],
              ] as const
            ).map(
              ([key, value, Icon]) => (
                <section
                  key={key}
                  className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-xs dark:shadow-none"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="flex items-center gap-2 type-label text-fg">
                      <Icon
                        aria-hidden="true"
                        className="size-4 text-brand-primary"
                      />
                      {t(`transfers.performance.${key}`)}
                    </h3>
                    <span className="type-section-title font-bold tabular-nums text-fg">
                      {value === null
                        ? "—"
                        : `${formatQty(value, locale)}%`}
                    </span>
                  </div>
                  <Meter
                    value={value ?? 0}
                    max={100}
                    tone={
                      value === null
                        ? "neutral"
                        : value >= 95
                          ? "success"
                          : value >= 80
                            ? "warning"
                            : "danger"
                    }
                    label={t(`transfers.performance.${key}`)}
                  />
                  <p className="type-caption text-fg-secondary">
                    {t(`transfers.performance.${key}Hint`)}
                  </p>
                </section>
              ),
            )}
          </div>

          <section className="rounded-card border border-border bg-surface p-4 shadow-xs dark:shadow-none">
            <h3 className="mb-3 type-label text-fg">
              {t("transfers.performance.quantities")}
            </h3>
            <dl className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {(
                [
                  ["requested", data.requested_qty],
                  ["issued", data.issued_qty],
                  ["received", data.received_qty],
                  ["returned", data.returned_qty],
                  ["writtenOff", data.written_off_qty],
                ] as const
              ).map(
                ([key, value]) => (
                  <div key={key}>
                    <dt className="type-caption text-fg-muted">
                      {t(`transfers.qty.${key}`)}
                    </dt>
                    <dd className="type-body font-semibold tabular-nums text-fg">
                      {formatQty(
                        value,
                        locale,
                      )}
                    </dd>
                  </div>
                ),
              )}
            </dl>
            <p className="mt-2 type-caption text-fg-muted">
              {t("transfers.performance.mixedUnits")}
            </p>
          </section>

          {data.by_status.length > 0 && (
            <section className="rounded-card border border-border bg-surface p-4 shadow-xs dark:shadow-none">
              <h3 className="mb-3 type-label text-fg">
                {t("transfers.performance.byStatus")}
              </h3>
              <ul className="flex flex-wrap gap-3">
                {data.by_status.map(
                  (entry) => (
                    <li
                      key={entry.status}
                      className="flex items-center gap-2"
                    >
                      <TransferStatusBadge
                        status={entry.status}
                      />
                      <span className="type-body-sm font-semibold tabular-nums text-fg">
                        {entry.count}
                      </span>
                    </li>
                  ),
                )}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
