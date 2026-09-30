import {
  useMemo,
} from "react";

import {
  ChevronRight,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Avatar,
  DataTable,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  formatQty,
  parseQty,
} from "../../inventory-format";

import type {
  BalanceRow,
} from "../stock.types";

/*
 * ==========================================
 * BALANCES TABLE
 * ==========================================
 *
 * One row = one item in one warehouse
 * (GET /inventory/balances, §7). The item
 * opens its balance panel.
 *
 * Quantities are in the item's base unit,
 * named when units are readable ("40 kg").
 * Zero / negative stock is flagged red.
 */
export function BalancesTable({
  rows,
  onOpenItem,
  warehouseName,
  branchName,
  locale,
  unitShort,
  showWarehouse = true,
}: {
  rows: readonly BalanceRow[];
  onOpenItem: (row: BalanceRow) => void;
  warehouseName: (id: string) => string;
  branchName: (id: string | null) => string;
  locale: string;

  /*
   * Unit id → "kg" (lookups.unitShort).
   */
  unitShort: (unitId: string) => string;

  showWarehouse?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const columns =
    useMemo<DataTableColumnDef<BalanceRow>[]>(
      () => [
        {
          id: "item",
          header: t("balances.columns.item"),
          cell: ({ row }) => (
            <ItemCell
              row={row.original}
              onOpen={() =>
                onOpenItem(row.original)
              }
            />
          ),
        },
        ...(showWarehouse
          ? [
              {
                id: "warehouse",
                header: t("balances.columns.warehouse"),
                cell: ({ row }: { row: { original: BalanceRow } }) => (
                  <div className="min-w-0">
                    <p className="truncate type-body-sm font-medium text-fg">
                      {warehouseName(
                        row.original.warehouseId,
                      )}
                    </p>
                    <p className="truncate type-caption text-fg-muted">
                      {branchName(
                        row.original.branchId,
                      )}
                    </p>
                  </div>
                ),
              } satisfies DataTableColumnDef<BalanceRow>,
            ]
          : []),
        {
          id: "qty",
          header: () => (
            <span className="block text-end">
              {t("balances.columns.onHand")}
            </span>
          ),
          cell: ({ row }) => (
            <QtyCell
              value={row.original.qtyOnHand}
              locale={locale}
              unit={unitShort(
                row.original.baseUomId,
              )}
            />
          ),
        },
      ],
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [t, locale, showWarehouse, warehouseName, branchName, unitShort],
    );

  return (
    <>
      <div className="hidden md:block">
        <DataTable
          data={[...rows]}
          columns={columns}
          enableSorting={false}
          className="rounded-none border-0"
        />
      </div>

      <ul className="divide-y divide-table-divider md:hidden">
        {rows.map(
          (row) => (
            <li
              key={`${row.itemId}-${row.warehouseId}`}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0 space-y-1">
                <ItemCell
                  row={row}
                  onOpen={() =>
                    onOpenItem(row)
                  }
                />
                {showWarehouse && (
                  <p className="truncate ps-12 type-caption text-fg-muted">
                    {warehouseName(
                      row.warehouseId,
                    )}{" "}
                    · {branchName(row.branchId)}
                  </p>
                )}
              </div>
              <QtyCell
                value={row.qtyOnHand}
                locale={locale}
                unit={unitShort(
                  row.baseUomId,
                )}
              />
            </li>
          ),
        )}
      </ul>
    </>
  );
}

function ItemCell({
  row,
  onOpen,
}: {
  row: BalanceRow;
  onOpen: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t(
        "balances.openItem",
        {
          name: row.itemName,
        },
      )}
      className="
        group
        flex
        min-w-0
        items-center
        gap-3
        rounded-button
        text-start
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-focus-ring
      "
    >
      <Avatar
        name={row.itemName}
        size="md"
      />
      <span className="min-w-0">
        <span className="flex items-center gap-1 truncate font-semibold text-fg transition-colors group-hover:text-brand-primary">
          {row.itemName}
          <ChevronRight
            aria-hidden="true"
            className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 rtl:rotate-180"
          />
        </span>
        {row.sku && (
          <span
            dir="ltr"
            className="block truncate font-mono type-caption text-fg-muted rtl:text-end"
          >
            {row.sku}
          </span>
        )}
      </span>
    </button>
  );
}

function QtyCell({
  value,
  locale,
  unit,
}: {
  value: string;
  locale: string;
  unit: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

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
            qty <= 0
              ? "text-danger"
              : "text-fg"
          }
        `}
      >
        {formatQty(
          value,
          locale,
        )}
      </p>
      <p
        className={`
          type-caption
          ${
            qty <= 0
              ? "font-medium text-danger"
              : "text-fg-muted"
          }
        `}
      >
        {qty <= 0
          ? t("balances.outOfStockUnit", {
              unit,
            })
          : unit}
      </p>
    </div>
  );
}
