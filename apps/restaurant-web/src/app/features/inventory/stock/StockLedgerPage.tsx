import {
  useMemo,
  useState,
} from "react";

import {
  History,
  Layers,
  Plus,
  Undo2,
  X,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  Can,
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  formatRelativeTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ChoiceChip,
  Combobox,
  DataTable,
  FormField,
  Input,
  RowActionsMenu,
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
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useBatchNumbers,
} from "../batches/batches.queries";

import {
  MovementTypeBadge,
} from "../components/inventory-badges";

import {
  ShelfTag,
} from "../locations/components/ShelfTag";

import {
  MOVEMENT_STYLE,
} from "../components/inventory-style";

import {
  formatQty,
  parseQty,
} from "../inventory-format";

import {
  INV,
} from "../inventory-permissions";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  MovementSheet,
} from "./components/MovementSheet";

import {
  MovementNoteAndDocs,
} from "./components/MovementDocLinks";

import {
  ReverseMovementDialog,
} from "./components/ReverseMovementDialog";

import {
  canReverse,
  reversedIdsOf,
} from "./stock-logic";

import {
  useMovements,
} from "./stock.queries";

import {
  MOVEMENT_TYPES,
  type Movement,
  type MovementType,
} from "./stock.types";

const PAGE_SIZE = 20;

/*
 * Start / end of a picked day, as ISO (the
 * API filters on server_received_at).
 */
/*
 * Where incoming stock came from (opening
 * stock / a supplier / a transfer / a surplus
 * adjustment), under the movement type.
 */
function ReceiveKindNote({ movement }: { movement: Movement }) {
  const { t } = useTranslation("restaurant/inventory");

  if (!movement.receiveKind) return null;

  return (
    <span className="type-caption text-fg-secondary">
      {movement.receiveKind === "supplier" && movement.supplierName
        ? t("batches.receiveKinds.supplierNamed", { name: movement.supplierName })
        : t(`batches.receiveKinds.${movement.receiveKind}`)}
    </span>
  );
}

function dayStart(date: string): string | undefined {
  return date ? new Date(`${date}T00:00:00`).toISOString() : undefined;
}

function dayEnd(date: string): string | undefined {
  return date ? new Date(`${date}T23:59:59.999`).toISOString() : undefined;
}

/*
 * ==========================================
 * STOCK LEDGER — /inventory/ledger
 * ==========================================
 *
 * GET /inventory/movements (inv.movement.view,
 * §5) — every movement, newest first, only
 * in the user's branches (§0.1). Read-only:
 * movements are never edited or deleted.
 *
 * - type chips (colour + icon per type), item,
 *   warehouse, date range — all in the URL;
 *   the header's branch narrows it too
 * - quantity with its sign, in the item's
 *   base unit ("−10 kg"), and how it was
 *   typed when that was another unit
 * - item names from the items API (links to
 *   the item page), else the balances list
 * - ⋯ Reverse (inv.movement.create): only on
 *   originals not reversed yet (§4.3)
 * - "New movement" (inv.movement.create)
 */
export function StockLedgerPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const list =
    useListUrlState([
      "type",
      "item",
      "warehouse",
      "from",
      "to",
      "batch",
    ]);

  const {
    selectedBranchId,
  } =
    useBranchContext();

  const branchId =
    selectedBranchId &&
    selectedBranchId !== ALL_BRANCHES
      ? selectedBranchId
      : undefined;

  const typeFilter =
    MOVEMENT_TYPES.includes(
      list.filters.type as MovementType,
    )
      ? (list.filters.type as MovementType)
      : undefined;

  const lookups =
    useInventoryLookups();

  const canCreate =
    useCan(INV.movementCreate);

  const canViewBatches =
    useCan(INV.batchView);

  const batchNumbers =
    useBatchNumbers(
      canViewBatches,
    );

  const money =
    useMoney();

  const query =
    useMovements({
      page: list.page,
      limit: PAGE_SIZE,
      type: typeFilter,
      itemId:
        list.filters.item,
      warehouseId:
        list.filters.warehouse,
      branchId,
      from: dayStart(
        list.filters.from ??
          "",
      ),
      to: dayEnd(
        list.filters.to ??
          "",
      ),
      batchId:
        list.filters.batch,
    });

  const batchNo =
    (batchId: string | null) =>
      batchId
        ? (batchNumbers.data?.get(
            batchId,
          ) ?? null)
        : null;

  const [
    movementOpen,
    setMovementOpen,
  ] =
    useState(false);

  const [
    reversing,
    setReversing,
  ] =
    useState<Movement | null>(null);

  /*
   * Reversed per the server (409) but not on
   * this page.
   */
  const [
    alsoReversed,
    setAlsoReversed,
  ] =
    useState<ReadonlySet<string>>(
      () => new Set(),
    );

  const movements =
    useMemo(
      () => query.data?.items ?? [],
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

  const reversedIds =
    useMemo(
      () =>
        new Set([
          ...reversedIdsOf(movements),
          ...alsoReversed,
        ]),
      [movements, alsoReversed],
    );

  const locale =
    lookups.locale;

  const actionsFor =
    (movement: Movement) =>
      canCreate &&
      canReverse(
        movement,
        reversedIds,
      )
        ? [
            {
              id: "reverse",
              label: t(
                "movements.reverse.action",
              ),
              icon: <Undo2 />,
              onSelect: () =>
                setReversing(movement),
            },
          ]
        : [];

  const columns =
    useMemo<DataTableColumnDef<Movement>[]>(
      () => [
        {
          id: "when",
          header: t("movements.columns.when"),
          cell: ({ row }) => (
            <time
              dateTime={row.original.receivedAt}
              title={formatDateTime(
                row.original.receivedAt,
                locale,
              )}
              className="block"
            >
              <span className="block type-body-sm font-medium text-fg">
                {formatDateTime(
                  row.original.receivedAt,
                  locale,
                )}
              </span>
              <span className="block type-caption text-fg-muted">
                {formatRelativeTime(
                  row.original.receivedAt,
                  locale,
                )}
              </span>
            </time>
          ),
        },
        {
          id: "type",
          header: t("movements.columns.type"),
          cell: ({ row }) => (
            <div className="flex flex-col items-start gap-1">
              <MovementTypeBadge
                type={row.original.type}
                isReversal={
                  row.original.reversedMovementId !==
                  null
                }
              />
              <ReceiveKindNote movement={row.original} />
              {reversedIds.has(
                row.original.id,
              ) && (
                <span className="type-caption text-fg-muted line-through decoration-fg-muted/60">
                  {t("movements.wasReversed")}
                </span>
              )}
              <MovementNoteAndDocs
                movement={row.original}
              />
            </div>
          ),
        },
        {
          id: "batch",
          header: t("movements.columns.batch"),
          cell: ({ row }) => (
            <div className="flex min-w-0 flex-col items-start gap-0.5">
              <BatchCell
                batchId={row.original.batchId}
                batchNo={batchNo(
                  row.original.batchId,
                )}
                canOpen={canViewBatches}
              />
              <ShelfTag
                warehouseId={
                  row.original.warehouseId
                }
                locationId={
                  row.original.locationId
                }
              />
            </div>
          ),
        },
        {
          id: "item",
          header: t("movements.columns.item"),
          cell: ({ row }) => (
            <ItemNameCell
              itemId={row.original.itemId}
              lookups={lookups}
            />
          ),
        },
        {
          id: "warehouse",
          header: t("movements.columns.warehouse"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="truncate type-body-sm text-fg">
                {lookups.warehouseName(
                  row.original.warehouseId,
                )}
              </p>
              <p className="truncate type-caption text-fg-muted">
                {lookups.branchName(
                  row.original.branchId,
                )}
              </p>
            </div>
          ),
        },
        {
          id: "qty",
          header: () => (
            <span className="block text-end">
              {t("movements.columns.qty")}
            </span>
          ),
          cell: ({ row }) => (
            <SignedQty
              movement={row.original}
              lookups={lookups}
              muted={reversedIds.has(
                row.original.id,
              )}
            />
          ),
        },
        {
          id: "cost",
          header: () => (
            <span className="block text-end">
              {t("movements.columns.cost")}
            </span>
          ),
          cell: ({ row }) => (
            <CostCell
              movement={row.original}
              money={money}
              unit={lookups.unitShort(
                lookups.itemById.get(
                  row.original.itemId,
                )?.baseUomId,
              )}
            />
          ),
        },
        {
          id: "actions",
          header: () => (
            <span className="sr-only">
              {t("common.actions")}
            </span>
          ),
          cell: ({ row }) => (
            <div className="flex justify-end">
              <RowActionsMenu
                dir={i18n.dir()}
                label={t(
                  "common.actionsFor",
                  {
                    name: lookups.itemName(
                      row.original.itemId,
                    ),
                  },
                )}
                items={actionsFor(
                  row.original,
                )}
              />
            </div>
          ),
        },
      ],
      // actionsFor / batchNo depend on these
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, locale, lookups, reversedIds, canCreate, batchNumbers.data, canViewBatches, money],
    );

  const newMovementButton = (
    <Can permission={INV.movementCreate}>
      <Button
        onClick={() =>
          setMovementOpen(true)
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("movements.add")}
      </Button>
    </Can>
  );

  const isFiltered =
    Boolean(typeFilter) ||
    Boolean(list.filters.item) ||
    Boolean(list.filters.warehouse) ||
    Boolean(list.filters.from) ||
    Boolean(list.filters.to) ||
    Boolean(list.filters.batch);

  return (
    <>
      <ListPageTemplate
        title={t("movements.title")}
        description={t(
          "movements.description",
        )}
        total={
          query.data
            ? total
            : undefined
        }
        primaryAction={
          newMovementButton
        }
        summary={
          <div className="space-y-3">
            {/* From a batch page: one batch */}
            {list.filters.batch && (
              <div className="flex flex-wrap items-center gap-2 rounded-input border border-brand-primary/25 bg-brand-soft px-3 py-2">
                <Layers
                  aria-hidden="true"
                  className="size-4 text-brand-primary"
                />
                <span className="type-body-sm text-fg">
                  {t("movements.filters.batchOnly", {
                    batch:
                      batchNo(
                        list.filters.batch,
                      ) ??
                      t("movements.batchUnknown"),
                  })}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    list.setFilter(
                      "batch",
                      null,
                    )
                  }
                >
                  <X
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("movements.filters.allBatches")}
                </Button>
              </div>
            )}

            {/* Type chips */}
            <div
              role="group"
              aria-label={t(
                "movements.filters.type",
              )}
              className="flex flex-wrap gap-2"
            >
              <ChoiceChip
                selected={!typeFilter}
                onClick={() =>
                  list.setFilter(
                    "type",
                    null,
                  )
                }
              >
                {t("movements.filters.allTypes")}
              </ChoiceChip>

              {MOVEMENT_TYPES.map(
                (type) => {
                  const Icon =
                    MOVEMENT_STYLE[type].icon;

                  return (
                    <ChoiceChip
                      key={type}
                      selected={
                        typeFilter ===
                        type
                      }
                      icon={<Icon />}
                      onClick={() =>
                        list.setFilter(
                          "type",
                          typeFilter === type
                            ? null
                            : type,
                        )
                      }
                    >
                      {t(
                        `movements.types.${type}.label`,
                      )}
                    </ChoiceChip>
                  );
                },
              )}
            </div>

            {/* Item, warehouse, dates */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <FormField
                id="ledger-item"
                label={t(
                  "movements.filters.item",
                )}
                className="gap-1"
              >
              <Combobox
                options={[
                  {
                    value: "",
                    label: t(
                      "balances.filters.allItems",
                    ),
                  },
                  ...lookups.items.map(
                    (item) => ({
                      value: item.id,
                      label: item.name,
                      keywords: item.sku
                        ? [item.sku]
                        : [],
                    }),
                  ),
                ]}
                value={
                  list.filters.item ??
                  ""
                }
                onValueChange={(value) =>
                  list.setFilter(
                    "item",
                    value || null,
                  )
                }
                placeholder={t(
                  "balances.filters.allItems",
                )}
                emptyLabel={t(
                  "common.noMatches",
                )}
              />
              </FormField>
              <FormField
                id="ledger-warehouse"
                label={t(
                  "movements.filters.warehouse",
                )}
                className="gap-1"
              >
              <Combobox
                options={[
                  {
                    value: "",
                    label: t(
                      "balances.filters.allWarehouses",
                    ),
                  },
                  ...lookups.warehouses.map(
                    (warehouse) => ({
                      value:
                        warehouse.id,
                      label:
                        warehouse.name,
                    }),
                  ),
                ]}
                value={
                  list.filters.warehouse ??
                  ""
                }
                onValueChange={(value) =>
                  list.setFilter(
                    "warehouse",
                    value || null,
                  )
                }
                placeholder={t(
                  "balances.filters.allWarehouses",
                )}
                emptyLabel={t(
                  "common.noMatches",
                )}
              />
              </FormField>
              <FormField
                id="ledger-from"
                label={t(
                  "movements.filters.from",
                )}
                className="gap-1"
              >
                <Input
                  id="ledger-from"
                  type="date"
                  value={
                    list.filters.from ??
                    ""
                  }
                  max={
                    list.filters.to ||
                    undefined
                  }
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
                id="ledger-to"
                label={t(
                  "movements.filters.to",
                )}
                className="gap-1"
              >
                <Input
                  id="ledger-to"
                  type="date"
                  value={
                    list.filters.to ??
                    ""
                  }
                  min={
                    list.filters.from ||
                    undefined
                  }
                  onChange={(event) =>
                    list.setFilter(
                      "to",
                      event.target.value ||
                        null,
                    )
                  }
                />
              </FormField>
            </div>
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
        onClearFilters={
          list.clearAll
        }
        isEmpty={
          movements.length === 0
        }
        empty={{
          icon: (
            <History
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t(
            "movements.empty.title",
          ),
          description: t(
            "movements.empty.description",
          ),
          action:
            newMovementButton,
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
              data={movements}
              columns={columns}
              enableSorting={false}
              className="rounded-none border-0"
            />
          </div>

          <ul className="divide-y divide-table-divider md:hidden">
            {movements.map(
              (movement) => (
                <li
                  key={movement.id}
                  className="space-y-2 px-4 py-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <MovementTypeBadge
                        type={movement.type}
                        isReversal={
                          movement.reversedMovementId !==
                          null
                        }
                      />
                      <ReceiveKindNote movement={movement} />
                      <p className="truncate font-semibold text-fg">
                        {lookups.itemName(
                          movement.itemId,
                        )}
                      </p>
                      <p className="truncate type-caption text-fg-muted">
                        {lookups.warehouseName(
                          movement.warehouseId,
                        )}{" "}
                        ·{" "}
                        {formatRelativeTime(
                          movement.receivedAt,
                          locale,
                        )}
                      </p>
                      <MovementNoteAndDocs
                        movement={movement}
                        noteClassName="block truncate"
                      />
                    </div>
                    <div className="flex shrink-0 items-start gap-2">
                      <div className="space-y-1">
                        <SignedQty
                          movement={movement}
                          lookups={lookups}
                          muted={reversedIds.has(
                            movement.id,
                          )}
                        />
                        <CostCell
                          movement={movement}
                          money={money}
                          unit={lookups.unitShort(
                            lookups.itemById.get(
                              movement.itemId,
                            )?.baseUomId,
                          )}
                          compact
                        />
                      </div>
                      <RowActionsMenu
                        dir={i18n.dir()}
                        label={t(
                          "common.actionsFor",
                          {
                            name: lookups.itemName(
                              movement.itemId,
                            ),
                          },
                        )}
                        items={actionsFor(
                          movement,
                        )}
                      />
                    </div>
                  </div>
                </li>
              ),
            )}
          </ul>
        </div>
      </ListPageTemplate>

      {movementOpen && (
        <MovementSheet
          onOpenChange={
            setMovementOpen
          }
          defaults={{
            itemId:
              list.filters.item,
            warehouseId:
              list.filters.warehouse,
          }}
        />
      )}

      {reversing && (
        <ReverseMovementDialog
          key={reversing.id}
          movement={reversing}
          itemName={lookups.itemName(
            reversing.itemId,
          )}
          warehouseName={lookups.warehouseName(
            reversing.warehouseId,
          )}
          locale={locale}
          unit={lookups.unitShort(
            lookups.itemById.get(
              reversing.itemId,
            )?.baseUomId,
          )}
          onOpenChange={(open) => {
            if (!open) {
              setReversing(null);
            }
          }}
          onAlreadyReversed={(id) =>
            setAlsoReversed(
              (current) =>
                new Set([
                  ...current,
                  id,
                ]),
            )
          }
        />
      )}
    </>
  );
}

/*
 * The item's name — a link to its page when
 * items are readable, "Archived" when it is.
 */
function ItemNameCell({
  itemId,
  lookups,
}: {
  itemId: string;
  lookups: ReturnType<typeof useInventoryLookups>;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const item =
    lookups.itemById.get(itemId);

  const name =
    lookups.itemName(itemId);

  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      {lookups.canListItems && item ? (
        <Link
          to={`/inventory/items/${itemId}`}
          className="
            max-w-full
            truncate
            rounded-sm
            font-semibold
            text-fg
            transition-colors
            hover:text-brand-primary
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
          "
        >
          {name}
        </Link>
      ) : (
        <span className="truncate font-semibold text-fg">
          {name}
        </span>
      )}
      {item?.status === "archived" && (
        <Badge>
          {t("items.status.archived")}
        </Badge>
      )}
    </div>
  );
}

/*
 * +50 kg green (in), −10 kg amber (out), in
 * the item's base unit; when it was typed in
 * another unit, that too ("as 2 cartons").
 * Struck through once reversed.
 */
function SignedQty({
  movement,
  lookups,
  muted = false,
}: {
  movement: Movement;
  lookups: ReturnType<typeof useInventoryLookups>;
  muted?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const value =
    movement.qtySigned;

  const locale =
    lookups.locale;

  const baseUomId =
    lookups.itemById.get(
      movement.itemId,
    )?.baseUomId;

  const typedOther =
    Boolean(baseUomId) &&
    movement.uomEnteredId !==
      baseUomId;

  const qty =
    parseQty(value);

  return (
    <div className="text-end">
      <p
        className={`
          text-lg
          font-bold
          tabular-nums
          leading-tight
          ${
            muted
              ? "text-fg-muted line-through"
              : qty > 0
                ? "text-success"
                : qty < 0
                  ? "text-warning"
                  : "text-fg"
          }
        `}
      >
        {formatQty(
          value,
          locale,
          {
            signed: true,
          },
        )}{" "}
        <span className="type-body-sm font-semibold">
          {lookups.unitShort(
            baseUomId,
          )}
        </span>
      </p>
      {typedOther && (
        <p className="type-caption text-fg-muted">
          {t("movements.enteredAs", {
            qty: lookups.qtyWithUnit(
              movement.qtyEntered,
              movement.uomEnteredId,
            ),
          })}
        </p>
      )}
    </div>
  );
}

/*
 * The batch a movement touched (a link to
 * its page), or "old stock" from before
 * batches (Batches v1.2 §1.3).
 */
function BatchCell({
  batchId,
  batchNo,
  canOpen,
}: {
  batchId: string | null;
  batchNo: string | null;
  canOpen: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  if (!batchId) {
    return (
      <span className="type-caption text-fg-muted">
        {t("movements.result.oldStock")}
      </span>
    );
  }

  const label =
    batchNo ??
    t("movements.batchUnknown");

  return canOpen ? (
    <Link
      to={`/inventory/batches/${batchId}`}
      dir={batchNo ? "ltr" : undefined}
      className="
        block
        max-w-full
        truncate
        rounded-sm
        font-mono
        type-body-sm
        font-semibold
        text-fg
        transition-colors
        hover:text-brand-primary
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-focus-ring
      "
    >
      {label}
    </Link>
  ) : (
    <span
      dir={batchNo ? "ltr" : undefined}
      className="font-mono type-body-sm text-fg"
    >
      {label}
    </span>
  );
}

/*
 * Costing v1.3 §2: total (signed, like the
 * quantity) and the cost of one base unit at
 * the time. "—" before costing existed.
 */
function CostCell({
  movement,
  money,
  unit,
  compact = false,
}: {
  movement: Movement;
  money: ReturnType<typeof useMoney>;
  unit: string;
  compact?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  if (!movement.totalCost) {
    return compact ? null : (
      <span className="block text-end text-fg-muted">
        —
      </span>
    );
  }

  return (
    <div className="text-end">
      <p className="font-semibold tabular-nums text-fg">
        {money.format(
          movement.totalCost,
          {
            signed: true,
          },
        )}{" "}
        <span className="type-caption font-normal text-fg-muted">
          {money.currency}
        </span>
      </p>
      {!compact &&
        movement.unitCost && (
          <p className="type-caption tabular-nums text-fg-muted">
            {t("movements.unitCostLine", {
              cost: money.format(
                movement.unitCost,
              ),
              unit,
            })}
          </p>
        )}
    </div>
  );
}