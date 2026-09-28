import {
  useTranslation,
} from "@onsetway/i18n";

import {
  StatusBadge,
} from "@onsetway/ui";

import {
  USER_STATUS_BADGE,
} from "../user-status";

import type {
  UserStatus,
} from "../users.types";

/*
 * Active (green) / Suspended (amber) /
 * Terminated (grey).
 */
export function UserStatusBadge({
  status,
}: {
  status: UserStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  return (
    <StatusBadge status={USER_STATUS_BADGE[status]}>
      {t(`status.${status}`)}
    </StatusBadge>
  );
}
