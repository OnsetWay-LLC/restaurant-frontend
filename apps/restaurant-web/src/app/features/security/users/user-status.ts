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
  terminated: "error",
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
 * current status. Ending an account is now
 * "Delete" (DELETE /security/users/:id — the
 * server terminates it when it has history),
 * see canDeleteUser.
 */
export function availableStatusActions(status: UserStatus): UserStatusAction[] {
  switch (status) {
    case "active":
      return ["suspend"];
    case "suspended":
      return ["reactivate"];
    case "terminated":
      return [];
  }
}

/*
 * Delete shows for anyone but yourself, until
 * the account is already ended.
 */
export function canDeleteUser(
  user: { id: string; status: UserStatus },
  myId: string | null | undefined,
): boolean {
  return user.status !== "terminated" && user.id !== myId;
}
