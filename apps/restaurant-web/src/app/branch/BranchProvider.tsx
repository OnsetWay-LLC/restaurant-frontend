import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  AccessScopeProvider,
  getApplicationAccess,
  useAccessProfile,
} from "@onsetway/access-control";

import {
  BranchZonesProvider,
} from "@onsetway/self-service";

import {
  accessibleBranchesQueryKey,
  getAccessibleBranches,
} from "./branch-api";

import {
  BranchContext,
  type BranchContextValue,
} from "./branch-context";

import {
  getAppBranches,
  resolveSelectedBranch,
  scopeForSelection,
} from "./branch-selection";

/*
 * ==========================================
 * REMEMBERED BRANCH
 * ==========================================
 *
 * Per user, so a shared device never opens
 * on the previous user's branch.
 */
const STORAGE_KEY =
  "onsetway:restaurant:branch";

function readStoredBranch(userId: string): string | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;

    if (
      parsed &&
      typeof parsed === "object" &&
      (parsed as { userId?: unknown }).userId === userId &&
      typeof (parsed as { branchId?: unknown }).branchId === "string"
    ) {
      return (parsed as { branchId: string }).branchId;
    }
  } catch {
    /*
     * Storage blocked or corrupted: fall back
     * to the default choice.
     */
  }

  return null;
}

function writeStoredBranch(userId: string, branchId: string): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ userId, branchId }),
    );
  } catch {
    /*
     * Not remembered — still works for this
     * visit.
     */
  }
}

/*
 * ==========================================
 * BRANCH PROVIDER
 * ==========================================
 *
 * - loads the runtime branch list
 * - keeps the selected branch (remembered)
 * - sets the permission scope for everything
 *   below (AccessScopeProvider)
 *
 * Place inside RequireAppAccess("restaurant").
 */
export function BranchProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { profile } = useAccessProfile();

  const userId = profile?.user.id ?? "";

  const appAccess = profile
    ? getApplicationAccess(profile, "restaurant")
    : null;

  const canSelectAll = Boolean(appAccess?.tenantAccess);

  const query = useQuery({
    queryKey: accessibleBranchesQueryKey,
    queryFn: getAccessibleBranches,
  });

  const branches = useMemo(
    () => getAppBranches(query.data ?? [], appAccess),
    [query.data, appAccess],
  );

  const [picked, setPicked] = useState<string | null>(() =>
    readStoredBranch(userId),
  );

  /*
   * Until the list arrives, the branch IDs in
   * the access profile are the candidates, so
   * the permission scope is right at once.
   */
  const candidates = query.data
    ? branches.map((branch) => branch.id)
    : (appAccess?.branchIds ?? []);

  const selectedBranchId = resolveSelectedBranch({
    stored: picked,
    candidates,
    canSelectAll,
  });

  const selectBranch = useCallback(
    (branchId: string) => {
      setPicked(branchId);
      writeStoredBranch(userId, branchId);
    },
    [userId],
  );

  const scope = useMemo(
    () => scopeForSelection(selectedBranchId, appAccess),
    [selectedBranchId, appAccess],
  );

  const value = useMemo<BranchContextValue>(
    () => ({
      branches,
      selectedBranchId,
      canSelectAll,
      status: query.isError ? "error" : query.data ? "ready" : "loading",
      selectBranch,
    }),
    [
      branches,
      selectedBranchId,
      canSelectAll,
      query.isError,
      query.data,
      selectBranch,
    ],
  );

  return (
    <BranchContext.Provider value={value}>
      <AccessScopeProvider scope={scope}>
        <BranchZonesProvider zones={branches}>{children}</BranchZonesProvider>
      </AccessScopeProvider>
    </BranchContext.Provider>
  );
}
