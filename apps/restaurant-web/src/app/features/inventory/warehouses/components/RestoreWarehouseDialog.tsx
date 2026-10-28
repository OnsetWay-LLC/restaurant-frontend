import {
  Check,
  Info,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  useRestoreWarehouse,
} from "../warehouses.queries";

import type {
  Warehouse,
} from "../warehouses.types";

/*
 * ==========================================
 * RESTORE AN ARCHIVED WAREHOUSE
 * ==========================================
 *
 * POST /inventory/warehouses/:id/restore
 * (inv.warehouse.update). Says what comes
 * back with it (archive contract §1):
 *   - shelves archived with it
 *   - supply links in automatic mode
 *   - not: items' default shelves
 *   - a frozen warehouse stays frozen
 * 409 BRANCH_ARCHIVED / 403
 * ENTITLEMENT_EXCEEDED → a toast.
 */
export function RestoreWarehouseDialog({
  warehouse,
  onOpenChange,
  onRestored,
}: {
  warehouse: Warehouse;
  onOpenChange: (open: boolean) => void;
  onRestored?: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const restore =
    useRestoreWarehouse();

  /*
   * What comes back (✓) and what doesn't (i).
   */
  const points = [
    { key: "shelves", back: true },
    { key: "links", back: true },
    { key: "defaults", back: false },
    { key: "frozen", back: false },
  ] as const;

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("warehouses.restore.title", {
        name: warehouse.name,
      })}
      description={t(
        "warehouses.restore.description",
      )}
      cancelLabel={t("warehouses.restore.cancel")}
      confirmLabel={t(
        "warehouses.restore.confirm",
      )}
      confirmVariant="primary"
      onConfirm={async () => {
        await restore.mutateAsync(
          warehouse.id,
        );

        toast.success(
          t("warehouses.restore.success", {
            name: warehouse.name,
          }),
        );

        onRestored?.();
      }}
      onConfirmError={(error) => {
        const mapped =
          mapServerError(
            error,
          );

        toast.error(
          tErrors(
            mapped.alert?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          ),
        );
      }}
    >
      <ul className="space-y-2 rounded-input border border-border bg-surface-muted px-3 py-2.5">
        {points.map(
          (point) => (
            <li
              key={point.key}
              className="flex items-start gap-2 type-body-sm text-fg-secondary"
            >
              {point.back ? (
                <Check
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-success"
                />
              ) : (
                <Info
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-fg-muted"
                />
              )}
              {t(`warehouses.restore.${point.key}`)}
            </li>
          ),
        )}
      </ul>
    </ConfirmDialog>
  );
}
