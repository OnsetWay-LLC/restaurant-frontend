import {
  useTranslation,
} from "@onsetway/i18n";

import type {
  StatusBadgeStatus,
} from "@onsetway/ui";

/*
 * Status colours and labels of platform
 * orders; an unknown value gets a plain
 * "other" label, never the raw code.
 */
export const PO_TONE: Record<string, StatusBadgeStatus> = {
  new: "pending",
  accepted: "info",
  preparing: "info",
  ready: "warning",
  picked_up: "info",
  delivered: "success",
  rejected: "error",
  cancelled: "inactive",
};

export function usePoLabels() {
  const { t } = useTranslation("restaurant/delivery");

  return {
    status: (value: string) => t(`platformOrders.status.${value}`, { defaultValue: t("platformOrders.status.other") }),
    stock: (value: string) => t(`platformOrders.stock.${value}`, { defaultValue: t("platformOrders.stock.other") }),
    collection: (value: string) => t(`platformOrders.collection.${value}`, { defaultValue: t("platformOrders.collection.other") }),
  };
}
