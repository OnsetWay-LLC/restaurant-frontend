import type { ReactNode } from "react";

import type { PermissionRequirement } from "../helpers/permissions";

import { useCan } from "../hooks/use-can";

export interface CanProps {
  /*
   * One code, or a list meaning "any of".
   */
  permission: PermissionRequirement;

  children: ReactNode;

  /*
   * Shown when not allowed. Default: nothing.
   */
  fallback?: ReactNode;
}

/*
 * ==========================================
 * CAN (element level)
 * ==========================================
 *
 * <Can permission="org.branch.create">
 *   <Button>Add branch</Button>
 * </Can>
 */
export function Can({ permission, children, fallback = null }: CanProps) {
  return <>{useCan(permission) ? children : fallback}</>;
}
