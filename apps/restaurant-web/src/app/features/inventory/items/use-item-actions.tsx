import {
  useState,
} from "react";

import {
  Archive,
  ArchiveRestore,
  ArrowDownToLine,
  Eye,
  Pencil,
  Ruler,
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
  UOM,
} from "../inventory-permissions";

import {
  MovementSheet,
} from "../stock/components/MovementSheet";

import {
  ArchiveItemDialog,
  RestoreItemDialog,
} from "./components/ArchiveItemDialogs";

import {
  ItemFormSheet,
} from "./components/ItemFormSheet";

import type {
  Item,
} from "./items.types";

/*
 * ==========================================
 * ITEM ACTIONS
 * ==========================================
 *
 * Same actions in the list's ⋯ menu and on
 * the item page, each behind its code:
 *   Open, Edit, Archive/Restore  inv.item.configure
 *   Units                        uom.item-unit.view
 *   Record movement              inv.movement.create
 *                                (active items only)
 *
 * Returns the menu items for an item and the
 * sheets / dialogs to render once.
 */
export function useItemActions({
  includeOpen = true,
}: {
  includeOpen?: boolean;
} = {}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const navigate =
    useNavigate();

  const canConfigure =
    useCan(INV.itemConfigure);

  const canMove =
    useCan(INV.movementCreate);

  const canViewUnits =
    useCan(UOM.itemUnitView);

  const [
    editing,
    setEditing,
  ] =
    useState<Item | null>(null);

  const [
    archiving,
    setArchiving,
  ] =
    useState<Item | null>(null);

  const [
    restoring,
    setRestoring,
  ] =
    useState<Item | null>(null);

  const [
    moving,
    setMoving,
  ] =
    useState<Item | null>(null);

  const itemsFor =
    (item: Item): RowActionItem[] => {
      const items: RowActionItem[] = [];

      if (includeOpen) {
        items.push({
          id: "open",
          label: t("items.actions.open"),
          icon: <Eye />,
          onSelect: () =>
            navigate(
              `/inventory/items/${item.id}`,
            ),
        });
      }

      if (
        canMove &&
        item.status === "active"
      ) {
        items.push({
          id: "move",
          label: t("items.actions.move"),
          icon: <ArrowDownToLine />,
          onSelect: () =>
            setMoving(item),
        });
      }

      if (canViewUnits) {
        items.push({
          id: "units",
          label: t("items.actions.units"),
          icon: <Ruler />,
          onSelect: () =>
            navigate(
              `/inventory/items/${item.id}?tab=units`,
            ),
        });
      }

      if (canConfigure) {
        items.push({
          id: "edit",
          label: t("items.actions.edit"),
          icon: <Pencil />,
          onSelect: () =>
            setEditing(item),
        });

        items.push(
          item.status === "archived"
            ? {
                id: "restore",
                label: t("items.actions.restore"),
                icon: <ArchiveRestore />,
                separatorBefore: true,
                onSelect: () =>
                  setRestoring(item),
              }
            : {
                id: "archive",
                label: t("items.actions.archive"),
                icon: <Archive />,
                destructive: true,
                separatorBefore: true,
                onSelect: () =>
                  setArchiving(item),
              },
        );
      }

      return items;
    };

  const dialogs = (
    <>
      <ItemFormSheet
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
          }
        }}
        item={editing}
      />

      {archiving && (
        <ArchiveItemDialog
          key={archiving.id}
          item={archiving}
          onOpenChange={(open) => {
            if (!open) {
              setArchiving(null);
            }
          }}
        />
      )}

      {restoring && (
        <RestoreItemDialog
          key={restoring.id}
          item={restoring}
          onOpenChange={(open) => {
            if (!open) {
              setRestoring(null);
            }
          }}
        />
      )}

      {moving && (
        <MovementSheet
          key={moving.id}
          onOpenChange={(open) => {
            if (!open) {
              setMoving(null);
            }
          }}
          defaults={{
            itemId: moving.id,
          }}
        />
      )}
    </>
  );

  return {
    itemsFor,
    dialogs,
    canConfigure,
    canMove,
    edit: setEditing,
    archive: setArchiving,
    restore: setRestoring,
    move: setMoving,
  };
}
