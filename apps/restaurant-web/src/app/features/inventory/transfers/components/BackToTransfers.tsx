import {
  ArrowRight,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

/*
 * "← Transfers" above the transfer tool pages
 * (settings, stuck transfers, pricing, …).
 */
export function BackToTransfers() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return (
    <Link
      to="/inventory/transfers"
      className="inline-flex items-center gap-1.5 type-body-sm text-fg-secondary hover:text-brand-primary"
    >
      <ArrowRight
        aria-hidden="true"
        className="size-4 ltr:rotate-180"
      />
      {t("transfers.detail.back")}
    </Link>
  );
}
