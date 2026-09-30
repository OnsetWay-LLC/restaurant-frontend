import {
  Archive,
  PackageCheck,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  InfoBanner,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  parseQty,
} from "../../inventory-format";

import {
  INV,
} from "../../inventory-permissions";

import {
  useItemBalance,
} from "../../stock/stock.queries";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  useUpdateItem,
} from "../items.queries";

import type {
  Item,
} from "../items.types";

function useShowError() {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  return (error: unknown) => {
    const mapped =
      mapServerError(
        error,
      );

    toast.error(
      t(
        mapped.alert?.messageKey ??
          "server.GENERIC",
        mapped.alert?.values,
      ),
    );
  };
}

/*
 * ==========================================
 * ARCHIVE AN ITEM
 * ==========================================
 *
 * PATCH /inventory/items/:id
 * { status: "archived" } (Items §5)
 *
 * Not while it has stock: we check the
 * balance first (inv.balance.view) and say
 * how much is left; the server still has the
 * final word (409 ITEM_HAS_STOCK + qty).
 * Archived: no new movements, history kept,
 * can be restored any time.
 * Mounted per opening.
 */
export function ArchiveItemDialog({
  item,
  onOpenChange,
}: {
  item: Item;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const canViewBalance =
    useCan(INV.balanceView);

  const balance =
    useItemBalance(
      canViewBalance
        ? item.id
        : null,
    );

  const update =
    useUpdateItem(item.id);

  const showError =
    useShowError();

  const onHand =
    parseQty(
      balance.data?.qtyOnHand,
    );

  const hasStock =
    onHand > 0;

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("items.archive.title", {
        name: item.name,
      })}
      description={t(
        "items.archive.description",
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        "items.archive.confirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmDisabled={
        hasStock ||
        (canViewBalance &&
          balance.isPending)
      }
      onConfirm={async () => {
        await update.mutateAsync({
          status: "archived",
        });

        toast.success(
          t("items.archive.success", {
            name: item.name,
          }),
        );
      }}
      onConfirmError={showError}
    >
      {hasStock ? (
        <InfoBanner
          tone="warning"
          icon={<Archive />}
          title={t(
            "items.archive.hasStockTitle",
            {
              qty: lookups.qtyWithUnit(
                onHand,
                item.baseUomId,
              ),
            },
          )}
          description={t(
            "items.archive.hasStockDescription",
          )}
        />
      ) : (
        <ul className="list-disc space-y-1 ps-5 type-body-sm text-fg-secondary">
          <li>
            {t("items.archive.point1")}
          </li>
          <li>
            {t("items.archive.point2")}
          </li>
          <li>
            {t("items.archive.point3")}
          </li>
        </ul>
      )}
    </ConfirmDialog>
  );
}

/*
 * PATCH { status: "active" }: movements can
 * be recorded again right away.
 */
export function RestoreItemDialog({
  item,
  onOpenChange,
}: {
  item: Item;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const update =
    useUpdateItem(item.id);

  const showError =
    useShowError();

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("items.restore.title", {
        name: item.name,
      })}
      description={t(
        "items.restore.description",
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        "items.restore.confirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      onConfirm={async () => {
        await update.mutateAsync({
          status: "active",
        });

        toast.success(
          t("items.restore.success", {
            name: item.name,
          }),
        );
      }}
      onConfirmError={showError}
    >
      <InfoBanner
        tone="info"
        icon={<PackageCheck />}
        title={t(
          "items.restore.note",
        )}
      />
    </ConfirmDialog>
  );
}
