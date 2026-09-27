import {
  ShieldX,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  buttonVariants,
} from "@onsetway/ui";

/*
 * ==========================================
 * FORBIDDEN (inside the shell)
 * ==========================================
 *
 * A page the user may not open. Unlike the
 * full-page 403, the sidebar and header stay,
 * so the user can simply go somewhere else.
 */
export function ForbiddenContent() {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  const {
    t: tRestaurant,
  } =
    useTranslation(
      "restaurant/common",
    );

  return (
    <div
      className="
        rounded-card
        border
        border-border
        bg-surface
        py-10
      "
    >
      <EmptyState
        icon={
          <ShieldX
            aria-hidden="true"
            className="size-6"
          />
        }
        title={t(
          "pages.forbidden.title",
        )}
        description={t(
          "pages.forbidden.description",
        )}
        action={
          <Link
            to="/"
            className={buttonVariants({
              variant: "secondary",
            })}
          >
            {tRestaurant(
              "home.backHome",
            )}
          </Link>
        }
      />
    </div>
  );
}
