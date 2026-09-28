import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Breadcrumbs,
} from "@onsetway/ui";

export interface BreadcrumbItem {
  labelKey: string;
  /*
   * Already-translated text that wins over
   * labelKey (e.g. a user's name).
   */
  label?: string;
  path?: string;
}

export interface AppBreadcrumbProps {
  items:
    BreadcrumbItem[];
}

/*
 * ==========================================
 * APP BREADCRUMB
 * ==========================================
 *
 * Translates route breadcrumbs and renders
 * the shared <Breadcrumbs> (@onsetway/ui):
 * home icon, current page in brand primary,
 * compact below xl, router links.
 */
export function AppBreadcrumb({
  items,
}: AppBreadcrumbProps) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/common",
    );

  return (
    <Breadcrumbs
      ariaLabel={t(
        "navigation.breadcrumb",
      )}
      homeIcon
      compact
      items={items.map(
        (item) => ({
          label:
            item.label ??
            t(
              item.labelKey,
            ),
          href: item.path,
        }),
      )}
      renderLink={(
        href,
        children,
        className,
      ) => (
        <Link
          to={href}
          className={className}
        >
          {children}
        </Link>
      )}
    />
  );
}
