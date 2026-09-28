import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
} from "@onsetway/ui";

import type {
  Role,
} from "../../users/users.types";

/*
 * The apps a role opens by itself, or a
 * warning when it opens none (and has no
 * parent that might).
 */
export function RoleAppBadges({
  role,
}: {
  role: Pick<Role, "appCodes" | "parentRoleId">;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/permissions",
    );

  if (
    role.appCodes.length === 0
  ) {
    return role.parentRoleId ? (
      <Badge variant="neutral">
        {t("appStatus.fromParent")}
      </Badge>
    ) : (
      <Badge variant="warning">
        {t("appStatus.noApp")}
      </Badge>
    );
  }

  return (
    <span className="flex flex-wrap gap-1.5">
      {role.appCodes.map(
        (app) => (
          <Badge
            key={app}
            variant="primary"
          >
            {t(
              `apps.${app}.title`,
            )}
          </Badge>
        ),
      )}
    </span>
  );
}
