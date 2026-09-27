import {
  createContext,
  useContext,
} from "react";

import type {
  AccessibleBranch,
} from "./branch.types";

export interface BranchContextValue {
  /*
   * Branches of this app the user may pick.
   */
  branches: AccessibleBranch[];

  /*
   * Branch ID, ALL_BRANCHES, or null (none).
   */
  selectedBranchId: string | null;

  /*
   * Tenant access: "All branches" is offered.
   */
  canSelectAll: boolean;

  status: "loading" | "ready" | "error";

  selectBranch: (branchId: string) => void;
}

export const BranchContext =
  createContext<BranchContextValue | null>(null);

export function useBranchContext(): BranchContextValue {
  const value = useContext(BranchContext);

  if (!value) {
    throw new Error("useBranchContext must be used inside <BranchProvider>.");
  }

  return value;
}
