import {
  useState,
} from "react";

import {
  Eye,
  Pencil,
  Snowflake,
  Sun,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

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
  WarehouseFormSheet,
} from "./components/WarehouseFormSheet";

import type {
  Warehouse,
} from "./warehouses.types";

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
 * System warehouses: Open only.
 *
 * Returns the menu items for a warehouse and
 * the sheet / dialogs to render once.
 */
export function useWarehouseActions(
  warehouses: readonly Warehouse[],
  { includeOpen = true }: { includeOpen?: boolean } = {},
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
  };
}
