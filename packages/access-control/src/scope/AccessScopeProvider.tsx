import type { ReactNode } from "react";

import type { AccessScope } from "../helpers/scope";

import { AccessScopeContext } from "./access-scope-context";

export interface AccessScopeProviderProps {
  scope: AccessScope;

  children: ReactNode;
}

/*
 * ==========================================
 * ACCESS SCOPE PROVIDER
 * ==========================================
 *
 * Sets the scope used by useCan / <Can> /
 * <RequirePermission> below it.
 *
 * Restaurant uses tenant today; the branch
 * selector will switch it to a branch.
 */
export function AccessScopeProvider({
  scope,
  children,
}: AccessScopeProviderProps) {
  return (
    <AccessScopeContext.Provider value={scope}>
      {children}
    </AccessScopeContext.Provider>
  );
}
