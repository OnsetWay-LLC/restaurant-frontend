import {
  ExternalLink,
  Link2Off,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  InfoBanner,
} from "@onsetway/ui";

import {
  INV,
} from "../../inventory-permissions";

/*
 * "No supply link from «X»" — with the way
 * to fix it for people who manage links.
 */
export function NoLinksBanner({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const canManage =
    useCan(
      INV.supplyLinkView,
    );

  return (
    <InfoBanner
      tone="warning"
      icon={<Link2Off />}
      title={title}
      description={description}
      action={
        canManage ? (
          <Link
            to="/inventory/supply-links"
            className="inline-flex items-center gap-1 whitespace-nowrap type-body-sm font-semibold text-brand-primary hover:underline"
          >
            {t("supplyLinks.openPage")}
            <ExternalLink
              aria-hidden="true"
              className="size-3.5"
            />
          </Link>
        ) : undefined
      }
    />
  );
}
