import type {
  EffectivePermission,
  EffectivePermissions,
} from "./users.types";

/*
 * ==========================================
 * APP ACCESS OF A ROLE / A USER
 * ==========================================
 *
 * rbac-contract §4 / §28: opening an app is
 * a normal permission on the role. There is
 * no separate "role → app" link.
 *
 * A role (or user) without any of these can
 * sign in, but opens no app ("no access"
 * page).
 */
export type AppCode = "restaurant" | "pos" | "kds";

export const APP_CODES: readonly AppCode[] = ["restaurant", "pos", "kds"];

export const APP_ACCESS_PERMISSION: Record<AppCode, string> = {
  restaurant: "app.restaurant.access",
  pos: "app.pos.access",
  kds: "app.kds.access",
};

/*
 * Apps allowed by a list of permissions.
 * A "deny" beats an "allow" for the same
 * code.
 */
export function appsFromPermissions(permissions: readonly EffectivePermission[]): AppCode[] {
  return APP_CODES.filter((app) => {
    const code = APP_ACCESS_PERMISSION[app];
    const matches = permissions.filter((permission) => permission.code === code);

    return (
      matches.some((permission) => permission.effect === "allow") &&
      !matches.some((permission) => permission.effect === "deny")
    );
  });
}

/*
 * Apps the user can open anywhere (whole
 * restaurant or any branch), from
 * GET /security/users/:id/effective-permissions
 * — includes inherited roles.
 */
export function appsOfUser(effective: EffectivePermissions): AppCode[] {
  const found = new Set<AppCode>(appsFromPermissions(effective.tenant));

  for (const branch of effective.branches) {
    appsFromPermissions(branch.permissions).forEach((app) => found.add(app));
  }

  return APP_CODES.filter((app) => found.has(app));
}
