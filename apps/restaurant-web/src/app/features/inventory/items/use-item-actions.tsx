import {
  useState,
} from "react";

import {
  ArchiveRestore,
  ArrowDownToLine,
  Eye,
  Pencil,
  Ruler,
  Trash2,
} from "lucide-react";

import {
  DeleteEntityDialog,
} from "@onsetway/app-kit";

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
  RestoreItemDialog,
} from "./components/ArchiveItemDialogs";

import {
  useDeleteItem,
} from "./items.queries";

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
 *   Open, Edit, Delete/Restore   inv.item.configure
 *     Delete (after-test §A): removed when
 *     never used, archived when it has
 *     history; refused while stock is left
 *   Units                        uom.item-unit.view
 *   Record movement              inv.movement.create
 *                                (active items only)
 *
 * Returns the menu items for an item and the
 * sheets / dialogs to render once.
 */
export function useItemActions({
  includeOpen = true,
  onDeleted,
}: {
  includeOpen?: boolean;
  onDeleted?: () => void;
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
    deleting,
    setDeleting,
  ] =
    useState<Item | null>(null);

  const removeItem =
    useDeleteItem();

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
                id: "delete",
                label: t("items.remove.button"),
                icon: <Trash2 />,
                destructive: true,
                separatorBefore: true,
                onSelect: () =>
                  setDeleting(item),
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
          description={t("items.remove.description")}
          request={() =>
            removeItem.mutateAsync(
              deleting.id,
            )
          }
          onDone={(outcome) => {
            if (outcome === "deleted") {
              onDeleted?.();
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
    remove: setDeleting,
    restore: setRestoring,
    move: setMoving,
  };
}
