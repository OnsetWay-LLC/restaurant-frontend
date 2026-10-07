import {
  Ban,
  CirclePause,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  StatusBadge,
} from "@onsetway/ui";

import type {
  SupplierStatus,
} from "../suppliers.types";

/*
 * active green · stopped grey · blacklisted
 * red with a ban icon (reads without colour).
 */
export function SupplierStatusBadge({
  status,
}: {
  status: SupplierStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  if (status === "blacklisted") {
    return (
      <StatusBadge
        status="error"
        icon={<Ban />}
      >
        {t("suppliers.status.blacklisted")}
      </StatusBadge>
    );
  }

  if (status === "inactive") {
    return (
      <StatusBadge
        status="inactive"
        icon={<CirclePause />}
      >
        {t("suppliers.status.inactive")}
      </StatusBadge>
    );
  }

  return (
    <StatusBadge status="active">
      {t("suppliers.status.active")}
    </StatusBadge>
  );
}
