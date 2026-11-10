import {
  useMemo,
} from "react";

import {
  ArrowLeftRight,
  BarChart3,
  Clock,
  FileStack,
  Plus,
  Truck,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
  ChoiceChip,
  DataTable,
  FormField,
  Select,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  TRF,
} from "../inventory-permissions";

import {
  OverdueBadge,
  TransferRoute,
  TransferStatusBadge,
} from "./components/transfer-badges";

import {
  TransferToolsMenu,
} from "./components/TransferToolsMenu";

import {
  isOverdue,
} from "./transfer-logic";

import {
  useControlTower,
  useTransfers,
} from "./transfers.queries";

import {
  TRANSFER_STATUSES,
  type Transfer,
  type TransferListParams,
  type TransferStatus,
} from "./transfers.types";

const PAGE_SIZE = 20;

/*
 * Statuses with a tile on top (what needs
 * someone's attention).
 */
const TOWER_STATUSES: TransferStatus[] = [
  "pending_approval",
  "approved",
  "in_transit",
  "received",
];

/*
 * ==========================================
 * TRANSFERS — /inventory/transfers
 * ==========================================
 *
 * With trf.control_tower.view:
 * GET /transfers/control-tower (same filters
 * + a count per status and how many are late)
 * — tiles on top, one click filters.
 * Else GET /transfers/requests.
 *
 * - status chips, branch (source OR
 *   destination), "Late only", search by
 *   number
 * - columns: number, from → to, lines,
 *   status (+ late), created, expected
 *   arrival
 * - New request · In transit · Templates ·
 *   Performance (each with its code)
 */
export function TransfersListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const {
    branches,
  } =
    useBranchContext();

  const can = {
    create:
      useCan(TRF.create),
    tower:
      useCan(TRF.controlTower),
    inTransit:
      useCan(TRF.inTransitView),
    templates:
      useCan(TRF.templateView),
    performance:
      useCan(TRF.performance),
  };

  const list =
    useListUrlState([
      "status",
      "branch",
      "late",
    ]);

  const status =
    TRANSFER_STATUSES.includes(
      list.filters.status as TransferStatus,
    )
      ? (list.filters.status as TransferStatus)
      : undefined;

  const params: TransferListParams = {
    page: list.page,
    limit: PAGE_SIZE,
    status,
    branchId:
      list.filters.branch ??
      undefined,
    search: list.search,
    overdue:
      list.filters.late === "1",
  };

  const tower =
    useControlTower(
      params,
      can.tower,
    );

  const plain =
    useTransfers(
      params,
      !can.tower,
    );

  const query =
    can.tower
      ? tower
      : plain;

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

  const columns =
    useMemo<DataTableColumnDef<Transfer>[]>(
      () => [
        {
          id: "number",
          header: t("transfers.columns.number"),
          cell: ({ row }) => (
            <Link
              to={`/inventory/transfers/${row.original.id}`}
              dir="ltr"
              className="font-mono font-semibold text-fg transition-colors hover:text-brand-primary"
            >
              {row.original.number}
            </Link>
          ),
        },
        {
          id: "route",
          header: t("transfers.columns.route"),
          cell: ({ row }) => (
            <TransferRoute
              from={row.original.sourceWarehouseName}
              to={row.original.destinationWarehouseName}
              className="type-body-sm text-fg"
            />
          ),
        },
        {
          id: "lines",
          header: t("transfers.columns.lines"),
          cell: ({ row }) => (
            <span className="type-body-sm tabular-nums text-fg">
              {row.original.linesCount}
            </span>
          ),
        },
        {
          id: "status",
          header: t("transfers.columns.status"),
          cell: ({ row }) => (
            <div className="flex flex-wrap gap-1.5">
              <TransferStatusBadge
                status={row.original.status}
              />
              {isOverdue(row.original) && (
                <OverdueBadge />
              )}
            </div>
          ),
        },
        {
          id: "date",
          header: t("transfers.columns.date"),
          cell: ({ row }) => (
            <span className="type-body-sm text-fg-secondary">
              {formatDay(
                row.original.createdAt.slice(0, 10),
                locale,
              )}
            </span>
          ),
        },
        {
          id: "arrival",
          header: t("transfers.columns.arrival"),
          cell: ({ row }) =>
            row.original.shipment.expectedArrivalAt ? (
              <span
                className={`type-body-sm ${
                  isOverdue(row.original)
                    ? "font-semibold text-danger"
                    : "text-fg-secondary"
                }`}
              >
                {formatDay(
                  row.original.shipment.expectedArrivalAt.slice(0, 10),
                  locale,
                )}
              </span>
            ) : (
              <span className="text-fg-muted">
                —
              </span>
            ),
        },
      ],
      [t, locale],
    );

  const actions = (
    <div className="flex flex-wrap gap-2">
      {can.inTransit && (
        <Link
          to="/inventory/transfers/in-transit"
          className={buttonVariants({
            variant: "outline",
          })}
        >
          <Truck
            aria-hidden="true"
            className="size-4"
          />
          {t("transfers.inTransit.title")}
        </Link>
      )}
      {can.templates && (
        <Link
          to="/inventory/transfers/templates"
          className={buttonVariants({
            variant: "outline",
          })}
        >
          <FileStack
            aria-hidden="true"
            className="size-4"
          />
          {t("transfers.templates.title")}
        </Link>
      )}
      {can.performance && (
        <Link
          to="/inventory/transfers/performance"
          className={buttonVariants({
            variant: "outline",
          })}
        >
          <BarChart3
            aria-hidden="true"
            className="size-4"
          />
          {t("transfers.performance.title")}
        </Link>
      )}
      <TransferToolsMenu />
      {can.create && (
        <Link
          to="/inventory/transfers/new"
          className={buttonVariants()}
        >
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          {t("transfers.new")}
        </Link>
      )}
    </div>
  );

  const towerData =
    can.tower
      ? tower.data
      : undefined;

  const isFiltered =
    Boolean(list.search) ||
    Boolean(status) ||
    Boolean(list.filters.branch) ||
    list.filters.late === "1";

  return (
    <ListPageTemplate
      title={t("transfers.title")}
      description={t(
        "transfers.description",
      )}
      total={
        query.data
          ? total
          : undefined
      }
      primaryAction={actions}
      search={{
        value: list.search,
        onChange: list.setSearch,
        placeholder: t(
          "transfers.search",
        ),
      }}
      filters={
        <div
          role="group"
          aria-label={t(
            "transfers.filters.status",
          )}
          className="flex flex-wrap gap-2"
        >
          <ChoiceChip
            selected={!status}
            onClick={() =>
              list.setFilter(
                "status",
                null,
              )
            }
          >
            {t("transfers.filters.allStatuses")}
          </ChoiceChip>
          {TRANSFER_STATUSES.map(
            (value) => (
              <ChoiceChip
                key={value}
                selected={
                  status === value
                }
                onClick={() =>
                  list.setFilter(
                    "status",
                    status === value
                      ? null
                      : value,
                  )
                }
              >
                {t(
                  `transfers.status.${value}`,
                )}
              </ChoiceChip>
            ),
          )}
          <ChoiceChip
            selected={
              list.filters.late === "1"
            }
            onClick={() =>
              list.setFilter(
                "late",
                list.filters.late === "1"
                  ? null
                  : "1",
              )
            }
          >
            <Clock
              aria-hidden="true"
              className="size-3.5"
            />
            {t("transfers.filters.late")}
          </ChoiceChip>
        </div>
      }
      summary={
        <div className="space-y-3">
          {towerData && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {TOWER_STATUSES.map(
                (value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() =>
                      list.setFilters({
                        status:
                          status === value
                            ? null
                            : value,
                        late: null,
                      })
                    }
                    className={`rounded-card border px-4 py-3 text-start transition-colors ${
                      status === value
                        ? "border-brand-primary bg-brand-soft"
                        : "border-border bg-surface hover:border-brand-primary/40"
                    }`}
                  >
                    <span className="block type-caption text-fg-secondary">
                      {t(`transfers.status.${value}`)}
                    </span>
                    <span className="block type-section-title font-bold tabular-nums text-fg">
                      {towerData.summary[value] ?? 0}
                    </span>
                  </button>
                ),
              )}
              <button
                type="button"
                onClick={() =>
                  list.setFilters({
                    late:
                      list.filters.late === "1"
                        ? null
                        : "1",
                    status: null,
                  })
                }
                className={`rounded-card border px-4 py-3 text-start transition-colors ${
                  towerData.overdueCount > 0
                    ? "border-danger/40 bg-danger/10"
                    : "border-border bg-surface"
                }`}
              >
                <span className="flex items-center gap-1.5 type-caption text-danger">
                  <Clock
                    aria-hidden="true"
                    className="size-3.5"
                  />
                  {t("transfers.filters.late")}
                </span>
                <span className="block type-section-title font-bold tabular-nums text-fg">
                  {towerData.overdueCount}
                </span>
              </button>
            </div>
          )}
          {branches.length > 1 && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <FormField
                id="transfers-branch"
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
            </div>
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
      isFiltered={isFiltered}
      onClearFilters={() => {
        list.clearAll();
      }}
      isEmpty={
        rows.length === 0
      }
      empty={{
        icon: (
          <ArrowLeftRight
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("transfers.empty.title"),
        description: t(
          "transfers.empty.description",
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
      <div
        className={`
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
            (transfer) => (
              <li
                key={transfer.id}
                className="space-y-1.5 px-4 py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <Link
                    to={`/inventory/transfers/${transfer.id}`}
                    dir="ltr"
                    className="font-mono font-semibold text-fg hover:text-brand-primary"
                  >
                    {transfer.number}
                  </Link>
                  <TransferStatusBadge
                    status={transfer.status}
                  />
                </div>
                <TransferRoute
                  from={transfer.sourceWarehouseName}
                  to={transfer.destinationWarehouseName}
                  className="type-body-sm text-fg"
                />
                <p className="flex flex-wrap items-center gap-2 type-caption text-fg-secondary">
                  {t("transfers.linesCount", {
                    count:
                      transfer.linesCount,
                  })}
                  {" · "}
                  {formatDay(
                    transfer.createdAt.slice(0, 10),
                    locale,
                  )}
                  {isOverdue(transfer) && (
                    <OverdueBadge />
                  )}
                </p>
              </li>
            ),
          )}
        </ul>
      </div>
    </ListPageTemplate>
  );
}
