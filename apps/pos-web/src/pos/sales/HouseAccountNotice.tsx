import {
  Building2,
  WifiOff,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  InfoBanner,
} from "@onsetway/ui";

import type {
  PaymentMethod,
} from "../pos-types";

import {
  houseAccountNotice,
} from "./house-account";

/*
 * The note under the methods when "on account"
 * is chosen (SAL §12). "Add a customer" has
 * its own banner in the sheet, so that case
 * shows nothing here.
 */
export function HouseAccountNotice({
  method,
  offline,
  hasCustomer,
}: {
  method: PaymentMethod;
  offline: boolean;
  hasCustomer: boolean;
}) {
  const { t } = useTranslation("pos/pos");
  const notice = houseAccountNotice(method, offline, hasCustomer);

  if (notice === "offline") {
    return <InfoBanner tone="warning" icon={<WifiOff aria-hidden="true" className="size-4" />} title={t("houseAccount.offline")} />;
  }

  if (notice === "houseAccount") {
    return <InfoBanner tone="info" icon={<Building2 aria-hidden="true" className="size-4" />} title={t("houseAccount.title")} description={t("houseAccount.hint")} />;
  }

  return null;
}
