import { createContext, useContext } from "react";

import { TENANT_SCOPE, type AccessScope } from "../helpers/scope";

export const AccessScopeContext = createContext<AccessScope>(TENANT_SCOPE);

/*
 * Current scope. Defaults to the whole
 * restaurant (tenant) when no provider is
 * mounted.
 */
export function useAccessScope(): AccessScope {
  return useContext(AccessScopeContext);
}
