import type {
  ReactNode,
} from "react";

import {
  AccessScopeProvider,
  useAccessProfile,
} from "@onsetway/access-control";

import {
  BranchZonesProvider,
} from "@onsetway/self-service";

import {
  selfServiceScope,
} from "./self-scope";

import {
  useBranchZones,
} from "./use-self";

/*
 * ==========================================
 * SELF-SERVICE SCOPE
 * ==========================================
 *
 * Around the employee's own screens:
 *
 * - times in their branch's zone
 * - permission checks (swap, see shifts…) in
 *   the right scope (selfServiceScope)
 *
 * The Backend still checks every request.
 */
export function SelfServiceScope({
  branchId,
  children,
}: {
  branchId: string | null;
  children: ReactNode;
}) {
  const {
    profile,
  } =
    useAccessProfile();

  const zones =
    useBranchZones(
      Boolean(branchId),
    );

  const scope =
    selfServiceScope(
      profile,
      branchId,
    );

  return (
    <BranchZonesProvider zones={zones.data ?? []}>
      <AccessScopeProvider scope={scope}>
        {children}
      </AccessScopeProvider>
    </BranchZonesProvider>
  );
}
