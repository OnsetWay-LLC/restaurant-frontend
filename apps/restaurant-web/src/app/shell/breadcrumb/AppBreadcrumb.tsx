import {
  ChevronRight,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

export interface BreadcrumbItem {
  labelKey: string;

  path?: string;
}

export interface AppBreadcrumbProps {
  items:
    BreadcrumbItem[];
}

export function AppBreadcrumb({
  items,
}: AppBreadcrumbProps) {
  const {
  t,
  i18n,
} = useTranslation(
  "restaurant/common",
);

  return (
    <nav
      aria-label={
        t(
          "navigation.breadcrumb",
        )
      }
    >
      <ol
        className="
          flex
          min-w-0
          items-center
          gap-1.5

          type-body-sm
        "
      >
        {items.map(
          (
            item,
            index,
          ) => {
            const isLast =
              index ===
              items.length -
                1;

            return (
              <li
                key={`${item.labelKey}-${index}`}
                className="
                  flex
                  min-w-0
                  items-center
                  gap-1.5
                "
              >
                {index >
                  0 && (
                  <ChevronRight
                    aria-hidden="true"
                    className={`
                      size-4
                      shrink-0
                      text-fg-muted

                      ${
                        i18n.dir() ===
                        "rtl"
                          ? "rotate-180"
                          : ""
                      }
                    `}
                  />
                )}

                {item.path &&
                !isLast ? (
                  <Link
                    to={
                      item.path
                    }
                    className="
                      truncate
                      text-fg-secondary

                      hover:text-fg
                    "
                  >
                    {t(
                      item.labelKey,
                    )}
                  </Link>
                ) : (
                  <span
                    aria-current={
                      isLast
                        ? "page"
                        : undefined
                    }
                    className="
                      truncate
                      font-medium
                      text-fg
                    "
                  >
                    {t(
                      item.labelKey,
                    )}
                  </span>
                )}
              </li>
            );
          },
        )}
      </ol>
    </nav>
  );
}