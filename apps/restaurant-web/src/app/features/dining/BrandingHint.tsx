import {
  Palette,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

/*
 * ==========================================
 * WHERE THE LOOK COMES FROM
 * ==========================================
 *
 * Table QR, the kiosk, the online store and the
 * printed menu all wear the menu branding
 * (template, logo, colours, fonts). One line
 * that says so, with a way there.
 */
export function BrandingHint() {
  const { t } = useTranslation("restaurant/dining");

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-3">
      <span className="flex min-w-0 items-center gap-2 type-body-sm text-fg-secondary">
        <Palette aria-hidden="true" className="size-4 shrink-0 text-brand-primary" />
        {t("branding.hint")}
      </span>
      <Link
        to="/settings/menu-branding"
        className="inline-flex h-9 items-center gap-2 rounded-control border border-border px-3 type-body-sm font-semibold text-fg hover:bg-surface-muted"
      >
        {t("branding.edit")}
      </Link>
    </div>
  );
}
