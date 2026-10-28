import {
  useMemo,
  useState,
} from "react";

import {
  AlertTriangle,
  Boxes,
  Package,
  Plus,
  Warehouse as WarehouseIcon,
} from "lucide-react";

import {
  Can,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  FormField,
  StatTile,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  INV,
} from "../inventory-permissions";

import {
  parseQty,
} from "../inventory-format";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  BalancesTable,
} from "./components/BalancesTable";

import {
  ItemBalanceSheet,
} from "./components/ItemBalanceSheet";

import {
  MovementSheet,
} from "./components/MovementSheet";

import {
  useBalances,
} from "./stock.queries";

import type {
  KnownItem,
} from "./stock.types";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * STOCK BALANCES — /inventory/balances
 * ==========================================
 *
 * GET /inventory/balances (inv.balance.view, §7)
 * — one row per item per warehouse, only
 * items that ever moved, A→Z. The server
 * keeps only the user's branches (§0.1).
 *
 * - summary: items in stock, warehouses with
 *   stock, lines at zero or below
 * - filters (in the URL): item, warehouse;
 *   the header's branch narrows it too
 * - item → balance panel (GET /items/:id/balance)
 * - "New movement" (inv.movement.create)
 */
export function StockBalancesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const list =
    useListUrlState([
      "item",
      "warehouse",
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

  const lookups =
    useInventoryLookups();

  const query =
    useBalances({
      page: list.page,
      limit: PAGE_SIZE,
      itemId:
        list.filters.item,
      warehouseId:
        list.filters.warehouse,
      branchId,
    });

  const [
    openItem,
    setOpenItem,
  ] =
    useState<KnownItem | null>(null);

  const [
    movementOpen,
    setMovementOpen,
  ] =
    useState(false);

  const rows =
    query.data?.items ?? [];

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

  const summary =
    useMemo(
      () => {
        const all =
          lookups.balanceRows.filter(
            (row) =>
              !branchId ||
              row.branchId ===
                branchId,
          );

        return {
          items: new Set(
            all
              .filter(
                (row) =>
                  parseQty(row.qtyOnHand) > 0,
              )
              .map((row) => row.itemId),
          ).size,
          warehouses: new Set(
            all
              .filter(
                (row) =>
                  parseQty(row.qtyOnHand) > 0,
              )
              .map((row) => row.warehouseId),
          ).size,
          out: all.filter(
            (row) =>
              parseQty(row.qtyOnHand) <= 0,
          ).length,
        };
      },
      [lookups.balanceRows, branchId],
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

  return (
    <>
      <ListPageTemplate
        title={t("balances.title")}
        description={t(
          "balances.description",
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
          lookups.balanceRows.length >
            0 && (
            <div className="grid gap-3 sm:grid-cols-3">
              <StatTile
                icon={<Package />}
                label={t(
                  "balances.summary.items",
                )}
                value={summary.items}
              />
              <StatTile
                icon={<WarehouseIcon />}
                label={t(
                  "balances.summary.warehouses",
                )}
                value={summary.warehouses}
              />
              <StatTile
                icon={<AlertTriangle />}
                label={t(
                  "balances.summary.out",
                )}
                value={summary.out}
                className={
                  summary.out > 0
                    ? "border-danger/30"
                    : undefined
                }
              />
            </div>
          )
        }
        filters={
          <div className="grid w-full gap-3 sm:grid-cols-2 lg:w-[34rem] lg:shrink-0">
            <FormField
              id="balances-item"
              label={t(
                "balances.filters.item",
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
              id="balances-warehouse"
              label={t(
                "balances.filters.warehouse",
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
        isFiltered={
          Boolean(
            list.filters.item,
          ) ||
          Boolean(
            list.filters.warehouse,
          )
        }
        onClearFilters={
          list.clearAll
        }
        isEmpty={
          rows.length === 0
        }
        empty={{
          icon: (
            <Boxes
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t(
            "balances.empty.title",
          ),
          description: t(
            "balances.empty.description",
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
          <BalancesTable
            rows={rows}
            onOpenItem={(row) =>
              setOpenItem({
                id: row.itemId,
                name: row.itemName,
                sku: row.sku,
                baseUomId:
                  row.baseUomId,
              })
            }
            warehouseName={
              lookups.warehouseName
            }
            branchName={
              lookups.branchName
            }
            locale={lookups.locale}
            unitShort={
              lookups.unitShort
            }
          />
        </div>
      </ListPageTemplate>

      <ItemBalanceSheet
        item={openItem}
        onOpenChange={(open) => {
          if (!open) {
            setOpenItem(null);
          }
        }}
        warehouseName={
          lookups.warehouseName
        }
        branchName={
          lookups.branchName
        }
        locale={lookups.locale}
        unitShort={
          lookups.unitShort
        }
      />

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
    </>
  );
}
