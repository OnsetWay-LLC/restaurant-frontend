import {
  useState,
} from "react";

import {
  Eye,
  Pencil,
  RotateCcw,
  Snowflake,
  Sun,
  Trash2,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  DeleteEntityDialog,
  type DeleteBlockerInfo,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import type {
  RowActionItem,
} from "@onsetway/ui";

import {
  INV,
} from "../inventory-permissions";

import {
  FreezeWarehouseDialog,
  UnfreezeWarehouseDialog,
} from "./components/FreezeDialogs";

import {
  RestoreWarehouseDialog,
} from "./components/RestoreWarehouseDialog";

import {
  WarehouseFormSheet,
} from "./components/WarehouseFormSheet";

import {
  useDeleteWarehouse,
} from "./warehouses.queries";

import type {
  Warehouse,
} from "./warehouses.types";

/*
 * Where to fix each reason a warehouse
 * can't be deleted.
 */
const BLOCKER_LINK: Readonly<Record<string, string>> = {
  openTransfers: "/inventory/transfers",
  openCount: "/inventory/counts",
};

/*
 * Stock left inside: pick where it goes
 * (weekly edits v2 §1) instead of emptying
 * the warehouse by hand.
 */
const STOCK_BLOCKERS = new Set(["stock", "stockQty"]);

/*
 * ==========================================
 * WAREHOUSE ACTIONS
 * ==========================================
 *
 * Same actions in the list's ⋯ menu and on
 * the detail page, each behind its code:
 *   Open            inv.warehouse.view
 *   Edit            inv.warehouse.update
 *   Freeze/Unfreeze inv.warehouse.freeze
 *   Delete          inv.warehouse.update
 *                   (after-test §A: archived
 *                   when it has history)
 *   Restore         inv.warehouse.update
 *                   (archive contract: an
 *                   archived one has Open +
 *                   Restore only)
 * System warehouses: Open only.
 *
 * Returns the menu items for a warehouse and
 * the sheet / dialogs to render once.
 */
export function useWarehouseActions(
  warehouses: readonly Warehouse[],
  {
    includeOpen = true,
    onDeleted,
  }: {
    includeOpen?: boolean;
    onDeleted?: () => void;
  } = {},
) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const navigate =
    useNavigate();

  const canUpdate =
    useCan(INV.warehouseUpdate);

  const canFreeze =
    useCan(INV.warehouseFreeze);

  const [
    editing,
    setEditing,
  ] =
    useState<Warehouse | null>(null);

  const [
    freezing,
    setFreezing,
  ] =
    useState<Warehouse | null>(null);

  const [
    unfreezing,
    setUnfreezing,
  ] =
    useState<Warehouse | null>(null);

  const [
    deleting,
    setDeleting,
  ] =
    useState<Warehouse | null>(null);

  const [
    restoring,
    setRestoring,
  ] =
    useState<Warehouse | null>(null);

  const removeWarehouse =
    useDeleteWarehouse();

  const blockerLink =
    (blocker: DeleteBlockerInfo) => {
      if (
        STOCK_BLOCKERS.has(blocker.key) &&
        deleting &&
        canUpdate
      ) {
        const target =
          deleting;

        return (
          <button
            type="button"
            className="type-caption font-semibold text-brand-primary hover:underline"
            onClick={() => {
              setDeleting(null);
              setEditing(target);
            }}
          >
            {t(
              "warehouses.remove.fix.pickRelocation",
            )}
          </button>
        );
      }

      const to =
        BLOCKER_LINK[blocker.key];

      return to ? (
        <Link
          to={to}
          className="type-caption font-semibold text-brand-primary hover:underline"
        >
          {t(`warehouses.remove.fix.${blocker.key}`)}
        </Link>
      ) : undefined;
    };

  const itemsFor =
    (warehouse: Warehouse): RowActionItem[] => {
      const items: RowActionItem[] = [];

      if (includeOpen) {
        items.push({
          id: "open",
          label: t("warehouses.actions.open"),
          icon: <Eye />,
          onSelect: () =>
            navigate(
              `/inventory/warehouses/${warehouse.id}`,
            ),
        });
      }

      /*
       * System warehouses (in transit,
       * scrap) are read-only (v1.5 §1.1).
       */
      if (warehouse.isSystem) {
        return items;
      }

      if (warehouse.archivedAt) {
        if (canUpdate) {
          items.push({
            id: "restore",
            label: t("warehouses.restore.confirm"),
            icon: <RotateCcw />,
            separatorBefore:
              items.length > 0,
            onSelect: () =>
              setRestoring(warehouse),
          });
        }

        return items;
      }

      if (canUpdate) {
        items.push({
          id: "edit",
          label: t("warehouses.actions.edit"),
          icon: <Pencil />,
          onSelect: () =>
            setEditing(warehouse),
        });
      }

      if (canFreeze) {
        items.push(
          warehouse.status === "frozen"
            ? {
                id: "unfreeze",
                label: t("warehouses.actions.unfreeze"),
                icon: <Sun />,
                separatorBefore:
                  items.length > 0,
                onSelect: () =>
                  setUnfreezing(warehouse),
              }
            : {
                id: "freeze",
                label: t("warehouses.actions.freeze"),
                icon: <Snowflake />,
                separatorBefore:
                  items.length > 0,
                onSelect: () =>
                  setFreezing(warehouse),
              },
        );
      }

      if (canUpdate) {
        items.push({
          id: "delete",
          label: t("warehouses.remove.button"),
          icon: <Trash2 />,
          destructive: true,
          separatorBefore: true,
          onSelect: () =>
            setDeleting(warehouse),
        });
      }

      return items;
    };

  const dialogs = (
    <>
      <WarehouseFormSheet
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
          }
        }}
        warehouse={editing}
        warehouses={warehouses}
      />

      {freezing && (
        <FreezeWarehouseDialog
          key={freezing.id}
          warehouse={freezing}
          onOpenChange={(open) => {
            if (!open) {
              setFreezing(null);
            }
          }}
        />
      )}

      {deleting && (
        <DeleteEntityDialog
          key={deleting.id}
          open
          onOpenChange={(open) => {
            if (!open) {
              setDeleting(null);
            }
          }}
          name={deleting.name}
          description={
            deleting.relocationWarehouseId
              ? t(
                  "warehouses.remove.relocates",
                  {
                    name:
                      warehouses.find(
                        (item) =>
                          item.id ===
                          deleting.relocationWarehouseId,
                      )?.name ??
                      "—",
                  },
                )
              : t("warehouses.remove.description")
          }
          request={() =>
            removeWarehouse.mutateAsync(
              deleting.id,
            )
          }
          blockerAction={blockerLink}
          onDone={() =>
            onDeleted?.()
          }
        />
      )}

      {restoring && (
        <RestoreWarehouseDialog
          key={restoring.id}
          warehouse={restoring}
          onOpenChange={(open) => {
            if (!open) {
              setRestoring(null);
            }
          }}
        />
      )}

      {unfreezing && (
        <UnfreezeWarehouseDialog
          key={unfreezing.id}
          warehouse={unfreezing}
          onOpenChange={(open) => {
            if (!open) {
              setUnfreezing(null);
            }
          }}
        />
      )}
    </>
  );

  return {
    itemsFor,
    dialogs,
    canUpdate,
    canFreeze,
    edit: setEditing,
    freeze: setFreezing,
    unfreeze: setUnfreezing,
    remove: setDeleting,
    restore: setRestoring,
  };
}
