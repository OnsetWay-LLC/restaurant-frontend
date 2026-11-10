import {
  useMemo,
} from "react";

import {
  Hourglass,
  Siren,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  DataTable,
  FormField,
  Select,
  StatTile,
  StatusBadge,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  formatQty,
} from "../inventory-format";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  BackToTransfers,
} from "./components/BackToTransfers";

import {
  TransferRoute,
} from "./components/transfer-badges";

import {
  pendingSummary,
  sortPending,
  splitAge,
} from "./transfer-admin-logic";

import {
  usePendingVariances,
} from "./transfer-admin.queries";

import type {
  PendingVariance,
} from "./transfer-admin.types";

/*
 * ==========================================
 * STUCK TRANSFERS — /inventory/transfers/pending-variances
 * ==========================================
 *
 * GET /transfers/pending-variances?branch_id=
 * (trf.pending_variance.view, W4 §3)
 *
 * Transfers waiting too long: a variance not
 * classified, or (after the first escalation)
 * a request not signed. Level 2 = "very
 * late" (red). The server checks every 15
 * minutes and notifies by itself.
 */
export function PendingVariancesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
      withUnits: false,
    });

  const {
    branches,
  } =
    useBranchContext();

  const list =
    useListUrlState([
      "branch",
    ]);

  const query =
    usePendingVariances(
      list.filters.branch ??
        undefined,
    );

  const rows =
    useMemo(
      () => sortPending(query.data ?? []),
      [query.data],
    );

  const summary =
    pendingSummary(rows);

  const age =
    (row: PendingVariance) => {
      const parts =
        splitAge(row.ageHours);

      return parts.days > 0
        ? t("pendingVariances.ageDays", {
            days: parts.days,
            hours: parts.hours,
          })
        : t("pendingVariances.ageHours", {
            count: parts.hours,
          });
    };

  const kindBadge =
    (row: PendingVariance) =>
      row.isCritical ? (
        <StatusBadge
          status="error"
          icon={<Siren aria-hidden="true" />}
        >
          {t("pendingVariances.veryLate")}
        </StatusBadge>
      ) : (
        <StatusBadge status="warning">
          {t("pendingVariances.levelN", {
            n: row.escalationLevel,
          })}
        </StatusBadge>
      );

  const columns: DataTableColumnDef<PendingVariance>[] =
    [
        {
          id: "transfer",
          header: t("transfers.columns.number"),
          cell: ({ row }) => (
            <Link
              to={`/inventory/transfers/${row.original.transferId}`}
              dir="ltr"
              className="font-mono font-semibold text-fg hover:text-brand-primary"
            >
              {row.original.transferNumber}
            </Link>
          ),
        },
        {
          id: "kind",
          header: t("pendingVariances.kind"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg">
              {t(`pendingVariances.kinds.${row.original.kind}`)}
            </span>
          ),
        },
        {
          id: "route",
          header: t("pendingVariances.branches"),
          cell: ({ row }) => (
            <TransferRoute
              from={lookups.branchName(row.original.sourceBranchId)}
              to={lookups.branchName(row.original.destinationBranchId)}
              className="type-body-sm text-fg"
            />
          ),
        },
        {
          id: "qty",
          header: t("pendingVariances.qty"),
          cell: ({ row }) => (
            <span className="type-body-sm tabular-nums text-fg">
              {row.original.pendingQty
                ? formatQty(row.original.pendingQty, lookups.locale)
                : "—"}
            </span>
          ),
        },
        {
          id: "age",
          header: t("pendingVariances.waiting"),
          cell: ({ row }) => (
            <span
              className={`type-body-sm tabular-nums ${
                row.original.isCritical
                  ? "font-semibold text-danger"
                  : "text-fg"
              }`}
            >
              {age(row.original)}
            </span>
          ),
        },
        {
          id: "level",
          header: t("pendingVariances.level"),
          cell: ({ row }) => kindBadge(row.original),
        },
    ];

  return (
    <div className="space-y-5">
      <BackToTransfers />

      <ListPageTemplate
        title={t("pendingVariances.title")}
        description={t(
          "pendingVariances.description",
        )}
        total={
          query.data
            ? rows.length
            : undefined
        }
        summary={
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              icon={<Hourglass />}
              label={t("pendingVariances.total")}
              value={summary.total}
            />
            <StatTile
              icon={<TriangleAlert />}
              tone={
                summary.critical > 0
                  ? "danger"
                  : "neutral"
              }
              label={t("pendingVariances.critical")}
              value={summary.critical}
            />
            {branches.length > 1 && (
              <FormField
                id="pending-branch"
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
        }
        status={
          query.isPending
            ? "loading"
            : query.isError
              ? "error"
              : "ready"
        }
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(
          list.filters.branch,
        )}
        onClearFilters={() => {
          list.clearAll();
        }}
        isEmpty={
          rows.length === 0
        }
        empty={{
          icon: (
            <Hourglass
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("pendingVariances.empty.title"),
          description: t(
            "pendingVariances.empty.description",
          ),
        }}
      >
        <div className="hidden md:block">
          <DataTable
            data={rows}
            columns={columns}
            enableSorting={false}
            className="rounded-none border-0"
          />
        </div>

        <ul className="divide-y divide-table-divider md:hidden">
          {rows.map(
            (row) => (
              <li
                key={row.key}
                className={`space-y-1.5 px-4 py-3 ${
                  row.isCritical
                    ? "bg-danger/5"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <Link
                    to={`/inventory/transfers/${row.transferId}`}
                    dir="ltr"
                    className="font-mono font-semibold text-fg"
                  >
                    {row.transferNumber}
                  </Link>
                  {kindBadge(row)}
                </div>
                <p className="type-body-sm text-fg">
                  {t(`pendingVariances.kinds.${row.kind}`)}
                  {" · "}
                  <span
                    className={
                      row.isCritical
                        ? "font-semibold text-danger"
                        : "text-fg-secondary"
                    }
                  >
                    {age(row)}
                  </span>
                </p>
                <TransferRoute
                  from={lookups.branchName(row.sourceBranchId)}
                  to={lookups.branchName(row.destinationBranchId)}
                  className="type-caption text-fg-secondary"
                />
              </li>
            ),
          )}
        </ul>
      </ListPageTemplate>
    </div>
  );
}
