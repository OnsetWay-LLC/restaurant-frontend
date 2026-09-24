import type { ReactNode } from "react";

import { ForbiddenPage } from "@onsetway/error-pages";

import type { PermissionRequirement } from "../helpers/permissions";

import { useCan } from "../hooks/use-can";

export interface RequirePermissionProps {
  /*
   * One code, or a list meaning "any of".
   */
  permission: PermissionRequirement;

  children: ReactNode;

  /*
   * Rendered instead of the unified 403
   * page when given.
   */
  fallback?: ReactNode;

  homeHref?: string;

  productLabel?: string;
}

/*
 * ==========================================
 * REQUIRE PERMISSION (page level)
 * ==========================================
 *
 * <RequirePermission permission="org.branch.view">
 *   <BranchesPage />
 * </RequirePermission>
 *
 * Not allowed → unified 403 page. The
 * Backend still guards every request.
 */
export function RequirePermission({
  permission,
  children,
  fallback,
  homeHref,
  productLabel,
}: RequirePermissionProps) {
  const allowed = useCan(permission);

  if (!allowed) {
    return fallback !== undefined ? (
      <>{fallback}</>
    ) : (
      <ForbiddenPage homeHref={homeHref} productLabel={productLabel} />
    );
  }

  return <>{children}</>;
}
