import {
  useState,
} from "react";

import {
  Ban,
  CirclePause,
  CirclePlay,
  Eye,
  Pencil,
  Trash2,
} from "lucide-react";

import {
  DeleteEntityDialog,
} from "@onsetway/app-kit";

import {
  useNavigate,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import type {
  RowActionItem,
} from "@onsetway/ui";

import {
  PUR,
} from "../purchasing-permissions";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  SupplierFormSheet,
} from "./components/SupplierFormSheet";

import {
  SupplierStatusDialog,
} from "./components/SupplierStatusDialog";

import {
  useDeleteSupplier,
} from "./suppliers.queries";

import {
  supplierStatusActions,
  type SupplierStatusAction,
} from "./supplier-logic";

import type {
  Supplier,
} from "./suppliers.types";

const STATUS_ICON = {
  activate: <CirclePlay />,
  deactivate: <CirclePause />,
  blacklist: <Ban />,
} as const;

/*
 * ==========================================
 * SUPPLIER ACTIONS
 * ==========================================
 *
 * Same actions in the list's ⋯ menu and on
 * the supplier page:
 *   Open                          pur.supplier.view
 *   Edit / Stop / Reactivate /
 *   Blacklist / Delete            pur.supplier.update (head office)
 *     Delete (after-test §A): removed when
 *     never used; with history → archived
 *     (stopped, its supply links removed)
 */
export function useSupplierActions({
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
      "restaurant/purchasing",
    );

  const navigate =
    useNavigate();

  const canUpdate =
    useHeadOfficeCan(
      PUR.supplierUpdate,
    );

  const [
    editing,
    setEditing,
  ] =
    useState<Supplier | null>(null);

  const [
    changing,
    setChanging,
  ] =
    useState<{
      supplier: Supplier;
      action: SupplierStatusAction;
    } | null>(null);

  const [
    deleting,
    setDeleting,
  ] =
    useState<Supplier | null>(null);

  const removeSupplier =
    useDeleteSupplier();

  const itemsFor =
    (supplier: Supplier): RowActionItem[] => {
      const items: RowActionItem[] = [];

      if (includeOpen) {
        items.push({
          id: "open",
          label: t("suppliers.actions.open"),
          icon: <Eye />,
          onSelect: () =>
            navigate(
              `/purchasing/suppliers/${supplier.id}`,
            ),
        });
      }

      if (!canUpdate) {
        return items;
      }

      items.push({
        id: "edit",
        label: t("suppliers.actions.edit"),
        icon: <Pencil />,
        onSelect: () =>
          setEditing(supplier),
      });

      supplierStatusActions(
        supplier.status,
      ).forEach(
        (action, index) =>
          items.push({
            id: action,
            label: t(
              `suppliers.statusActions.${action}.menu`,
            ),
            icon: STATUS_ICON[action],
            destructive:
              action !== "activate",
            separatorBefore:
              index === 0,
            onSelect: () =>
              setChanging({
                supplier,
                action,
              }),
          }),
      );

      items.push({
        id: "delete",
        label: t("suppliers.remove.button"),
        icon: <Trash2 />,
        destructive: true,
        separatorBefore: true,
        onSelect: () =>
          setDeleting(supplier),
      });

      return items;
    };

  const dialogs = (
    <>
      <SupplierFormSheet
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
          }
        }}
        supplier={editing}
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
          description={t("suppliers.remove.description")}
          request={() =>
            removeSupplier.mutateAsync(
              deleting.id,
            )
          }
          onDone={() =>
            onDeleted?.()
          }
        />
      )}

      {changing && (
        <SupplierStatusDialog
          key={`${changing.supplier.id}-${changing.action}`}
          supplier={changing.supplier}
          action={changing.action}
          onOpenChange={(open) => {
            if (!open) {
              setChanging(null);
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
    edit: setEditing,
    remove: setDeleting,
    changeStatus: (
      supplier: Supplier,
      action: SupplierStatusAction,
    ) =>
      setChanging({
        supplier,
        action,
      }),
  };
}
