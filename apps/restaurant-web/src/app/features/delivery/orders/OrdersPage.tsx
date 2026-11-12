import {
  useMemo,
  useState,
} from "react";

import {
  ClipboardList,
  Plus,
  RefreshCw,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ChoiceChip,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  useMoney,
} from "../../../lib/money";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  Pager,
} from "../../../templates/Pager";

import {
  DLV_OPS,
} from "../delivery-permissions";

import {
  useDrivers,
} from "../delivery.queries";

import {
  groupByStatus,
  isStatus,
} from "./orders-logic";

import {
  useOrderBoard,
  useOrders,
} from "./orders.queries";

import {
  BOARD_STATUSES,
  ORDER_STATUSES,
  type DeliveryOrder,
} from "./orders.types";

import {
  CreateOrderSheet,
} from "./CreateOrderSheet";

import {
  DispatchPanel,
} from "./DispatchPanel";

import {
  OrderDetailSheet,
} from "./OrderDetailSheet";

import {
  OrderStatusBadge,
  SlaBadge,
} from "./order-ui";

/*
 * ==========================================
 * DELIVERY ORDERS — /delivery/orders
 * ==========================================
 *
 * D1_DLV §2–§3. Three views:
 * - board: the open orders by status
 *   (refreshed every 30 s)
 * - list: every order, filtered by status,
 *   driver and dates
 * - dispatch: waiting orders, drivers,
 *   suggested batches, trips
 *
 * The header's branch narrows everything; a
 * click opens the order.
 */
const PAGE_SIZE = 20;

const VIEWS = ["board", "list", "dispatch"] as const;

type View = (typeof VIEWS)[number];

export function DeliveryOrdersPage() {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const money = useMoney();
  const { selectedBranchId } = useBranchContext();
  const canCreate = useCan(DLV_OPS.orderCreate);
  const canDispatch = useCan(DLV_OPS.dispatchView);
  const list = useListUrlState(["view", "status", "driver", "from", "to"]);
  const branchId = selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : "";
  const view: View = (VIEWS as readonly string[]).includes(list.filters.view ?? "") && (list.filters.view !== "dispatch" || canDispatch) ? (list.filters.view as View) : "board";
  const status = isStatus(list.filters.status) ? list.filters.status : undefined;
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  // the board is per branch (the server needs branch_id)
  const board = useOrderBoard(branchId, view === "board" && Boolean(branchId));
  const orders = useOrders(
    { branchId: branchId || undefined, status, driverId: list.filters.driver || undefined, from: list.filters.from || undefined, to: list.filters.to || undefined, page: list.page, limit: PAGE_SIZE },
    view === "list",
  );
  const drivers = useDrivers({ branchId: branchId || undefined, archived: "active", page: 1, limit: 100 });

  const open = (id: string) => setOpenId(id);
  const columns = groupByStatus(board.data ?? [], BOARD_STATUSES);
  const pageCount = Math.max(1, Math.ceil((orders.data?.total ?? 0) / PAGE_SIZE));

  const tableColumns = useMemo<DataTableColumnDef<DeliveryOrder>[]>(
    () => [
      {
        id: "number",
        header: t("orders.columns.order"),
        cell: ({ row }) => (
          <div>
            <bdi
              dir="ltr"
              className="font-semibold text-fg"
            >
              {row.original.orderNo}
            </bdi>
            {row.original.createdAt && (
              <p className="type-caption text-fg-muted">
                <bdi>{formatDateTime(row.original.createdAt, locale)}</bdi>
              </p>
            )}
          </div>
        ),
      },
      {
        id: "status",
        header: t("orders.columns.status"),
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <OrderStatusBadge status={row.original.status} />
            <SlaBadge sla={row.original.sla} />
          </div>
        ),
      },
      {
        id: "recipient",
        header: t("orders.columns.recipient"),
        cell: ({ row }) => (
          <div className="type-body-sm">
            <p className="text-fg">{row.original.recipientName}</p>
            <bdi className="type-caption text-fg-muted">{[row.original.address?.area, row.original.address?.line1].filter(Boolean).join(" — ")}</bdi>
          </div>
        ),
      },
      {
        id: "driver",
        header: t("orders.columns.driver"),
        cell: ({ row }) => <span className="type-body-sm text-fg-secondary">{row.original.driver?.name || "—"}</span>,
      },
      {
        id: "cash",
        header: t("orders.columns.cash"),
        cell: ({ row }) => (
          <bdi
            dir="ltr"
            className="type-body-sm text-fg"
          >
            {money.format(row.original.cashToCollect)}
          </bdi>
        ),
      },
      {
        id: "open",
        header: () => <span className="sr-only">{t("common.actions")}</span>,
        cell: ({ row }) => (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => open(row.original.id)}
          >
            {t("orders.openOrder")}
          </Button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, money.format],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("orders.title")}
        description={t("orders.description")}
        actions={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("orders.add")}
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          aria-label={t("orders.view")}
          dir={i18n.dir()}
          value={view}
          onValueChange={(value) => list.setFilter("view", value === "board" ? null : value)}
          options={VIEWS.filter((value) => value !== "dispatch" || canDispatch).map((value) => ({ value, label: t(`orders.views.${value}`) }))}
        />
        {view === "board" && (
          <Button
            variant="ghost"
            size="sm"
            disabled={board.isFetching}
            onClick={() => {
              void board.refetch();
            }}
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-4 ${board.isFetching ? "animate-spin" : ""}`}
            />
            {t("orders.refresh")}
          </Button>
        )}
      </div>

      {view === "dispatch" ? (
        branchId ? (
          <DispatchPanel
            branchId={branchId}
            onOpen={open}
          />
        ) : (
          <EmptyState
            title={t("dispatch.pickBranch")}
            description={t("dispatch.pickBranchHint")}
          />
        )
      ) : view === "board" ? (
        !branchId ? (
          <EmptyState
            title={t("dispatch.pickBranch")}
            description={t("orders.boardPickBranch")}
          />
        ) : board.isPending ? (
          <Skeleton className="h-72 w-full" />
        ) : board.isError ? (
          <ErrorState
            title={t("orders.boardError")}
            onRetry={() => {
              void board.refetch();
            }}
            retryLabel={t("common.retry")}
          />
        ) : (board.data ?? []).length === 0 ? (
          <EmptyState
            icon={
              <ClipboardList
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("orders.boardEmpty")}
            description={t("orders.boardEmptyHint")}
          />
        ) : (
          <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            <div className="flex snap-x gap-3">
              {BOARD_STATUSES.map((column) => (
                <section
                  key={column}
                  aria-label={t(`orders.status.${column}`)}
                  className="w-72 shrink-0 snap-start space-y-2 rounded-card border border-border bg-surface-muted p-3"
                >
                  <h2 className="flex items-center justify-between type-label text-fg">
                    {t(`orders.status.${column}`)}
                    <span className="type-caption text-fg-muted">{columns[column].length}</span>
                  </h2>
                  {columns[column].length === 0 ? (
                    <p className="py-4 text-center type-caption text-fg-muted">—</p>
                  ) : (
                    columns[column].map((order) => (
                      <button
                        key={order.id}
                        type="button"
                        onClick={() => open(order.id)}
                        className="block w-full space-y-1 rounded-control border border-border bg-surface p-3 text-start shadow-xs transition-colors hover:border-border-strong dark:shadow-none"
                      >
                        <span className="flex items-center justify-between gap-2">
                          <bdi
                            dir="ltr"
                            className="font-semibold text-fg"
                          >
                            {order.orderNo}
                          </bdi>
                          <SlaBadge sla={order.sla} />
                        </span>
                        <span className="block type-body-sm text-fg-secondary">{order.recipientName}</span>
                        <bdi className="block truncate type-caption text-fg-muted">{[order.address?.area, order.address?.line1].filter(Boolean).join(" — ")}</bdi>
                        <span className="flex items-center justify-between gap-2 type-caption text-fg-muted">
                          <span>{order.driver?.name || t("orders.noDriver")}</span>
                          {order.promisedAt && <bdi>{formatDateTime(order.promisedAt, locale)}</bdi>}
                        </span>
                      </button>
                    ))
                  )}
                </section>
              ))}
            </div>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="space-y-3">
            <div
              role="group"
              aria-label={t("orders.columns.status")}
              className="flex flex-wrap gap-2"
            >
              <ChoiceChip
                selected={!status}
                onClick={() => list.setFilter("status", null)}
              >
                {t("orders.allStatuses")}
              </ChoiceChip>
              {ORDER_STATUSES.map((value) => (
                <ChoiceChip
                  key={value}
                  selected={status === value}
                  onClick={() => list.setFilter("status", status === value ? null : value)}
                >
                  {t(`orders.status.${value}`)}
                </ChoiceChip>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <FormField
                id="orders-driver"
                label={t("orders.fields.driver")}
              >
                <Select
                  aria-label={t("orders.fields.driver")}
                  dir={i18n.dir()}
                  value={list.filters.driver ?? "all"}
                  onValueChange={(value) => list.setFilter("driver", value === "all" ? null : value)}
                  options={[{ value: "all", label: t("orders.allDrivers") }, ...(drivers.data?.items ?? []).map((driver) => ({ value: driver.id, label: driver.name }))]}
                />
              </FormField>
              <FormField
                id="orders-from"
                label={t("orders.from")}
              >
                <Input
                  id="orders-from"
                  type="date"
                  value={list.filters.from ?? ""}
                  onChange={(event) => list.setFilter("from", event.target.value || null)}
                />
              </FormField>
              <FormField
                id="orders-to"
                label={t("orders.to")}
              >
                <Input
                  id="orders-to"
                  type="date"
                  value={list.filters.to ?? ""}
                  onChange={(event) => list.setFilter("to", event.target.value || null)}
                />
              </FormField>
            </div>
          </div>

          {orders.isPending ? (
            <Skeleton className="h-64 w-full" />
          ) : orders.isError ? (
            <ErrorState
              title={t("orders.listError")}
              onRetry={() => {
                void orders.refetch();
              }}
              retryLabel={t("common.retry")}
            />
          ) : (orders.data?.items ?? []).length === 0 ? (
            <EmptyState
              icon={
                <ClipboardList
                  aria-hidden="true"
                  className="size-6"
                />
              }
              title={t("orders.empty")}
            />
          ) : (
            <div
              className={`overflow-hidden rounded-card border border-border bg-surface transition-opacity ${orders.isPlaceholderData ? "opacity-60" : ""}`}
              aria-busy={orders.isFetching}
            >
              <div className="hidden md:block">
                <DataTable
                  data={orders.data?.items ?? []}
                  columns={tableColumns}
                  enableSorting={false}
                  className="rounded-none border-0"
                />
              </div>
              <ul className="divide-y divide-table-divider md:hidden">
                {(orders.data?.items ?? []).map((order) => (
                  <li key={order.id}>
                    <button
                      type="button"
                      onClick={() => open(order.id)}
                      className="block w-full space-y-1 px-4 py-3 text-start"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <bdi
                          dir="ltr"
                          className="font-semibold text-fg"
                        >
                          {order.orderNo}
                        </bdi>
                        <OrderStatusBadge status={order.status} />
                      </span>
                      <span className="block type-body-sm text-fg-secondary">{order.recipientName}</span>
                      <span className="flex items-center justify-between type-caption text-fg-muted">
                        <span>{order.driver?.name || t("orders.noDriver")}</span>
                        <bdi dir="ltr">{money.format(order.cashToCollect)}</bdi>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Pager
            page={list.page}
            pageCount={pageCount}
            onPageChange={list.setPage}
          />
        </div>
      )}

      {creating && (
        <CreateOrderSheet
          onOpenChange={(value) => !value && setCreating(false)}
          onCreated={open}
        />
      )}
      {openId && (
        <OrderDetailSheet
          key={openId}
          orderId={openId}
          onOpenChange={(value) => !value && setOpenId(null)}
        />
      )}
    </div>
  );
}
