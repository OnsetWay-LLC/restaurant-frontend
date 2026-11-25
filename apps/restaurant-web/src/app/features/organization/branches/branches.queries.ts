import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createBranch,
  listBranches,
  listMyBranches,
  updateBranch,
  deleteBranch,
  restoreBranch,
} from "./branches.api";

import type {
  ContractType,
  CreateBranchRequestDto,
  UpdateBranchRequestDto,
} from "./branches.types";

/*
 * ["organization", "branches"] is the prefix
 * of the header selector's key too
 * (accessibleBranchesQueryKey), so one
 * invalidate refreshes the list AND the
 * branch selector.
 */
export const branchesKeys = {
  all: ["organization", "branches"] as const,
  admin: ["organization", "branches", "admin"] as const,
  mine: ["organization", "branches", "mine"] as const,
  archived: ["organization", "branches", "archived"] as const,
};

/*
 * "all": the tenant-wide admin list (§7).
 * "mine": a branch-scoped manager's own
 * branches (§8 + §11).
 */
export type BranchListMode = "all" | "mine";

export function useBranchList(mode: BranchListMode) {
  return useQuery({
    queryKey: mode === "all" ? branchesKeys.admin : branchesKeys.mine,
    queryFn: mode === "all" ? () => listBranches() : listMyBranches,
  });
}

/*
 * O1 §2: the admin list of one contract
 * type (GET /organization/branches?
 * contract_type=). Off when no type is
 * picked.
 */
export function useBranchesOfType(contractType: ContractType | undefined) {
  return useQuery({
    queryKey: [...branchesKeys.admin, { contractType }] as const,
    queryFn: () => listBranches(contractType),
    enabled: Boolean(contractType),
  });
}

/*
 * The archived ones, only when asked for
 * ("Show archived"). No retry: until the
 * backend adds the filter it answers 400.
 */
export function useArchivedBranches(enabled: boolean) {
  return useQuery({
    queryKey: branchesKeys.archived,
    queryFn: () => listBranches(undefined, "archived"),
    enabled,
    retry: false,
  });
}

export function useRestoreBranch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => restoreBranch(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: branchesKeys.all }),
  });
}

export function useCreateBranch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateBranchRequestDto) => createBranch(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: branchesKeys.all }),
  });
}

export function useUpdateBranch(branchId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateBranchRequestDto) => updateBranch(branchId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: branchesKeys.all }),
  });
}

export function useDeleteBranch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteBranch(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: branchesKeys.all }),
      ]),
  });
}
