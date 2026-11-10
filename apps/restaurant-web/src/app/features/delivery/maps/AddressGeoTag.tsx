import {
  LocateFixed,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  MAP,
} from "../delivery-permissions";

import {
  useReconcileAddress,
} from "./maps.api";

/*
 * ==========================================
 * CRM ADDRESS — on the map or not (D2 §2)
 * ==========================================
 *
 * An address without coordinates is refused by
 * delivery orders (422 MAP_ADDRESS_NOT_GEOCODABLE).
 * Shows that, and offers "locate" which geocodes
 * the address text and saves the point.
 */
export function AddressGeoTag({ addressId, latitude, longitude }: { addressId: string; latitude: unknown; longitude: unknown }) {
  const { t } = useTranslation("restaurant/delivery");
  const canGeocode = useCan(MAP.addressGeocode);
  const reconcile = useReconcileAddress();
  const errorToast = useErrorToast();
  const located = latitude !== null && latitude !== undefined && latitude !== "" && longitude !== null && longitude !== undefined && longitude !== "";

  if (located) {
    return <Badge variant="success">{t("maps.address.located")}</Badge>;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="warning">{t("maps.address.notLocated")}</Badge>
      {canGeocode && (
        <Button
          size="sm"
          variant="ghost"
          disabled={reconcile.isPending}
          onClick={() =>
            reconcile
              .mutateAsync({ addressId })
              .then((result) => (result.geocodable ? toast.success(t("maps.address.locatedDone")) : toast.error(t("maps.address.notFound"))))
              .catch(errorToast)
          }
        >
          <LocateFixed aria-hidden="true" className="size-4" />
          {reconcile.isPending ? t("maps.address.locating") : t("maps.address.locate")}
        </Button>
      )}
    </div>
  );
}
