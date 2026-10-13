import type {
  ReactNode,
} from "react";

import {
  useHeadOfficeCan,
} from "../lib/use-head-office-can";

import {
  ForbiddenContent,
} from "./ForbiddenContent";

/*
 * A head-office-only screen (tenantOnly): the
 * code must be granted for the whole
 * restaurant. A role given on a branch only →
 * the 403 view instead of a screen whose
 * every request the server would refuse.
 */
export function TenantOnlyRoute({
  permission,
  children,
}: {
  permission: string;
  children: ReactNode;
}) {
  return useHeadOfficeCan(permission) ? <>{children}</> : <ForbiddenContent />;
}
