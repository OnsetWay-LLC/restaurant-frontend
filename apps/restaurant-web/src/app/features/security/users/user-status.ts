import type {
  StatusBadgeStatus,
} from "@onsetway/ui";

import type {
  UserDetail,
  UserStatus,
  UserStatusAction,
} from "./users.types";

/*
 * ==========================================
 * USER STATUS HELPERS
 * ==========================================
 */
export const USER_STATUS_BADGE: Record<UserStatus, StatusBadgeStatus> = {
  active: "active",
  suspended: "warning",
  terminated: "inactive",
};

/*
 * Locked out right now (too many failed
 * sign-ins): locked_until is in the future.
 */
export function isLockedNow(user: Pick<UserDetail, "lockedUntil">, now = new Date()): boolean {
  if (!user.lockedUntil) {
    return false;
  }

  const until = new Date(user.lockedUntil);

  return !Number.isNaN(until.getTime()) && until > now;
}

/*
 * Which status changes make sense from the
 * current status (FR-SEC-001: terminate is a
 * soft delete; a terminated account stays).
 */
export function availableStatusActions(status: UserStatus): UserStatusAction[] {
  switch (status) {
    case "active":
      return ["suspend", "terminate"];
    case "suspended":
      return ["reactivate", "terminate"];
    case "terminated":
      return [];
  }
}
