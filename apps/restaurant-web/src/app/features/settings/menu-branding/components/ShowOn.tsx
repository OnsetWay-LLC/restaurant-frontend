import {
  FileText,
  Smartphone,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  MENU_MEDIA,
} from "@onsetway/menu-renderer";

import type {
  ContactField,
} from "@onsetway/menu-renderer";

import {
  ChoiceChip,
} from "@onsetway/ui";

import {
  useBrandingPage,
} from "../branding-page-context";

/*
 * "Show on: [QR menu] [Printed menu]" under a
 * piece of contact info. Both off = kept but
 * shown nowhere.
 */
const ICONS = { digital: <Smartphone />, print: <FileText /> };

const FIELD_NAME: Record<string, string> = {
  phone: "contact.phone",
  whatsapp: "contact.whatsapp",
  email: "contact.email",
  website: "contact.website",
  address: "contact.address",
};

export function ShowOn({ field }: { field: ContactField }) {
  const { t } = useTranslation("restaurant/menu-branding");
  const { branding, update, canEdit } = useBrandingPage();
  const show = branding.contact.show[field];

  return (
    <div role="group" aria-label={t("contact.showOn.for", { field: t(FIELD_NAME[field] ?? `contact.networks.${field}`) })} className="flex flex-wrap items-center gap-1.5">
      <span className="type-caption text-fg-muted">{t("contact.showOn.label")}</span>
      {MENU_MEDIA.map((medium) => (
        <ChoiceChip
          key={medium}
          className="h-7 px-2.5"
          icon={ICONS[medium]}
          selected={show[medium]}
          disabled={!canEdit}
          onClick={() =>
            update((current) => ({
              ...current,
              contact: {
                ...current.contact,
                show: { ...current.contact.show, [field]: { ...current.contact.show[field], [medium]: !current.contact.show[field][medium] } },
              },
            }))
          }
        >
          {t(`contact.showOn.${medium}`)}
        </ChoiceChip>
      ))}
    </div>
  );
}
