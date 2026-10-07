import {
  PackageOpen,
  TriangleAlert,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  InfoBanner,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  isolate,
  parseQty,
} from "../../inventory-format";

import {
  useUpdateLocation,
} from "../locations.queries";

import type {
  Location,
} from "../locations.types";

/*
 * ==========================================
 * STOP / REACTIVATE A SHELF
 * ==========================================
 *
 * PATCH /inventory/locations/:id
 * { is_active } — inv.warehouse.update (§1.2)
 *
 * Stop:
 * - a shelf with stock can't stop
 *   (LOCATION_HAS_STOCK): we say so up front
 *   and offer "See what's on it" to move it
 * - stopping clears it as any item's default
 *   shelf (people are told)
 * Reactivate: back in the pickers right away.
 *
 * Mounted per opening.
 */
export function LocationStatusDialog({
  location,
  onOpenChange,
  onShowStock,
}: {
  location: Location;
  onOpenChange: (open: boolean) => void;

  /*
   * Opens the "Stock by shelf" tab on this
   * shelf.
   */
  onShowStock: () => void;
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

  const update =
    useUpdateLocation();

  const stopping =
    location.isActive;

  const hasStock =
    stopping &&
    parseQty(
      location.qtyOnHand,
    ) > 0;

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={
        stopping
          ? t("locations.stop.title", {
              code: isolate(location.code),
            })
          : t("locations.activate.title", {
              code: isolate(location.code),
            })
      }
      description={
        stopping
          ? t("locations.stop.description")
          : t("locations.activate.description")
      }
      cancelLabel={t("common.cancel")}
      confirmLabel={
        stopping
          ? t("locations.stop.confirm")
          : t("locations.activate.confirm")
      }
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant={
        stopping
          ? "destructive"
          : "primary"
      }
      confirmDisabled={hasStock}
      onConfirm={async () => {
        await update.mutateAsync({
          locationId:
            location.id,
          body: {
            is_active:
              !stopping,
          },
        });

        toast.success(
          stopping
            ? t("locations.stop.success", {
                code: isolate(location.code),
              })
            : t("locations.activate.success", {
                code: isolate(location.code),
              }),
        );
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
      {hasStock ? (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t(
            "locations.stop.hasStockTitle",
          )}
          description={t(
            "locations.stop.hasStockDescription",
          )}
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                onShowStock();
              }}
            >
              <PackageOpen
                aria-hidden="true"
                className="size-4"
              />
              {t("locations.actions.stock")}
            </Button>
          }
        />
      ) : stopping ? (
        <p className="type-body-sm text-fg-secondary">
          {t("locations.stop.defaultsNote")}
        </p>
      ) : null}
    </ConfirmDialog>
  );
}
