import {
  useMemo,
} from "react";

import {
  BellRing,
  Building2,
  X,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ChoiceChip,
  FormField,
  Meter,
  SegmentedControl,
  Select,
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
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  SeverityBadge,
} from "./components/SeverityBadge";

import {
  stockRatio,
} from "./reorder-logic";

import {
  useOpenAlertCount,
  useReorderAlerts,
} from "./reorder.queries";

import type {
  AlertStatus,
  ReorderAlert,
} from "./reorder.types";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * SHORTAGE ALERTS — /inventory/reorder-alerts
 * ==========================================
 *
 * GET /inventory/reorder-alerts
 * (inv.reorder_alert.view, v1.5 §3.3)
 *
 * - Open / Closed tabs (?status=resolved);
 *   open = worst first (stock ÷ level), closed
 *   = newest first (server order)
 * - branch filter; ?item= (from an item page)
 * - each alert: severity, item (→ its reorder
 *   tab), branch ("Main warehouses" for the
 *   head office), stock vs level with a bar,
 *   shortage, suggested order, since when;
 *   closed ones say why (stock came in /
 *   level changed / watching stopped)
 */
export function ReorderAlertsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const {
    branches,
  } =
    useBranchContext();

  const list =
    useListUrlState([
      "status",
      "branch",
      "item",
    ]);

  const status: AlertStatus =
    list.filters.status === "resolved"
      ? "resolved"
      : "open";

  const query =
    useReorderAlerts({
      page: list.page,
      limit: PAGE_SIZE,
      status,
      branchId:
        list.filters.branch ??
        undefined,
      itemId:
        list.filters.item ??
        undefined,
    });

  const openCount =
    useOpenAlertCount();

  const rows =
    useMemo(
      () =>
        query.data?.items ?? [],
      [query.data],
    );

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(
      1,
      Math.ceil(
        total /
          PAGE_SIZE,
      ),
    );

  const itemFilterName =
    list.filters.item
      ? (rows.find(
          (row) =>
            row.itemId ===
            list.filters.item,
        )?.itemName ??
        lookups.itemName(
          list.filters.item,
        ))
      : null;

  return (
    <ListPageTemplate
      title={t("reorder.alerts.title")}
      description={t(
        "reorder.alerts.description",
      )}
      total={
        query.data
          ? total
          : undefined
      }
      filters={
        <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="w-full lg:w-72">
            <SegmentedControl
              aria-label={t(
                "reorder.alerts.statusLabel",
              )}
              dir={i18n.dir()}
              size="sm"
              value={status}
              onValueChange={(value) =>
                list.setFilter(
                  "status",
                  value === "open"
                    ? null
                    : value,
                )
              }
              options={[
                {
                  value: "open",
                  label: t(
                    "reorder.alerts.open",
                  ),
                  count:
                    openCount.data,
                },
                {
                  value: "resolved",
                  label: t(
                    "reorder.alerts.resolved",
                  ),
                },
              ]}
            />
          </div>
          {itemFilterName && (
            <ChoiceChip
              selected
              onClick={() =>
                list.setFilter(
                  "item",
                  null,
                )
              }
            >
              {t("reorder.alerts.itemFilter", {
                item: itemFilterName,
              })}
              <X
                aria-hidden="true"
                className="size-3.5"
              />
            </ChoiceChip>
          )}
        </div>
      }
      summary={
        branches.length > 1 ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <FormField
              id="alerts-branch"
              label={t("reorder.alerts.branch")}
              className="gap-1"
            >
              <Select
                aria-label={t(
                  "reorder.alerts.branch",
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
                      "reorder.alerts.allBranches",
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
          </div>
        ) : undefined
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
      isFiltered={
        Boolean(list.filters.branch) ||
        Boolean(list.filters.item)
      }
      onClearFilters={() => {
        list.setFilters({
          branch: null,
          item: null,
        });
      }}
      isEmpty={
        rows.length === 0
      }
      empty={{
        icon: (
          <BellRing
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t(
          `reorder.alerts.empty.${status}.title`,
        ),
        description: t(
          `reorder.alerts.empty.${status}.description`,
        ),
      }}
      pagination={{
        page: Math.min(
          list.page,
          pageCount,
        ),
        pageCount,
        onPageChange:
          list.setPage,
      }}
    >
      <ul
        className={`
          divide-y
          divide-table-divider
          transition-opacity
          ${
            query.isPlaceholderData
              ? "opacity-60"
              : ""
          }
        `}
        aria-busy={
          query.isFetching
        }
      >
        {rows.map(
          (alert) => (
            <AlertRow
              key={alert.id}
              alert={alert}
              locale={locale}
              lookups={lookups}
            />
          ),
        )}
      </ul>
    </ListPageTemplate>
  );
}

function AlertRow({
  alert,
  locale,
  lookups,
}: {
  alert: ReorderAlert;
  locale: string;
  lookups: ReturnType<typeof useInventoryLookups>;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const branch =
    alert.branchId
      ? (alert.branchName ??
        lookups.branchName(
          alert.branchId,
        ))
      : t("reorder.headOffice");

  const open =
    alert.status === "open";

  return (
    <li className="grid gap-3 px-4 py-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] md:items-center md:gap-6">
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          {open && (
            <SeverityBadge
              severity={alert.severity}
            />
          )}
          <Link
            to={`/inventory/items/${alert.itemId}?tab=reorder`}
            className="truncate font-semibold text-fg hover:text-brand-primary"
          >
            {alert.itemName}
          </Link>
        </div>
        <p className="flex items-center gap-1.5 type-caption text-fg-secondary">
          <Building2
            aria-hidden="true"
            className="size-3.5"
          />
          {branch}
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-3 type-caption text-fg-secondary">
          <span>
            {t("reorder.alerts.stockVsLevel", {
              qty: lookups.qtyWithUnit(
                alert.currentQty,
                alert.baseUomId,
              ),
              level: lookups.qtyWithUnit(
                alert.level,
                alert.baseUomId,
              ),
            })}
          </span>
        </div>
        <Meter
          value={
            stockRatio(
              alert.currentQty,
              alert.level,
            ) * 100
          }
          max={100}
          tone={
            !open
              ? "neutral"
              : alert.severity === "critical"
                ? "danger"
                : "warning"
          }
          label={t("reorder.alerts.stockVsLevel", {
            qty: lookups.qtyWithUnit(
              alert.currentQty,
              alert.baseUomId,
            ),
            level: lookups.qtyWithUnit(
              alert.level,
              alert.baseUomId,
            ),
          })}
        />
        {open && (
          <p className="type-caption font-medium text-danger">
            {t("reorder.alerts.shortage", {
              qty: lookups.qtyWithUnit(
                alert.shortageQty,
                alert.baseUomId,
              ),
            })}
          </p>
        )}
      </div>

      <div className="space-y-1 text-start md:text-end">
        {open && alert.reorderQty && (
          <p className="type-body-sm font-semibold text-fg">
            {t("reorder.alerts.suggested", {
              qty: lookups.qtyWithUnit(
                alert.reorderQty,
                alert.reorderUomId ??
                  alert.baseUomId,
              ),
            })}
          </p>
        )}
        <p className="type-caption text-fg-muted">
          {open
            ? t("reorder.alerts.since", {
                date: formatDateTime(
                  alert.updatedAt ??
                    alert.triggeredAt,
                  locale,
                ),
              })
            : t("reorder.alerts.closedOn", {
                date: alert.resolvedAt
                  ? formatDateTime(
                      alert.resolvedAt,
                      locale,
                    )
                  : "—",
              })}
        </p>
        {!open &&
          alert.resolvedReason && (
            <p className="type-caption text-fg-secondary">
              {t(
                `reorder.alerts.reason.${alert.resolvedReason}`,
              )}
            </p>
          )}
      </div>
    </li>
  );
}
