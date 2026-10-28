import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getAccessProfileState,
  loadMyAccessProfile,
} from "@onsetway/access-control";

import {
  usersKeys,
} from "../users/users.queries";

import type {
  EffectivePermission,
} from "../users/users.types";

import {
  cloneRole,
  createRole,
  deleteRole,
  getRole,
  replaceRolePermissions,
  setRoleParent,
  updateRole,
  type CloneRoleRequestDto,
  type CreateRoleRequestDto,
} from "./roles.api";

import type {
  UpdateRoleRequestDto,
} from "./role-logic";

/*
 * ["security", "roles"] is the roles list
 * (shared with "Add role"); details live
 * under it, so one invalidate refreshes both.
 */
export const rolesKeys = {
  all: usersKeys.roleCatalog,
  detail: (roleId: string) => [...usersKeys.roleCatalog, "detail", roleId] as const,
};

export function useRole(roleId: string) {
  return useQuery({
    queryKey: rolesKeys.detail(roleId),
    queryFn: () => getRole(roleId),
  });
}

/*
 * A role change can change anyone's access:
 * refresh roles and every user's effective
 * permissions. Our own access profile only
 * when we hold this role (reloading it
 * re-mounts the whole app).
 */
function useRefreshAfterRoleChange(roleCode: string | undefined) {
  const queryClient = useQueryClient();

  return async () => {
    await queryClient.invalidateQueries({ queryKey: rolesKeys.all });
    await queryClient.invalidateQueries({ queryKey: usersKeys.all });

    if (roleCode && getAccessProfileState().profile?.roles.includes(roleCode)) {
      await loadMyAccessProfile(true).catch(() => undefined);
    }
  };
}

export function useCreateRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateRoleRequestDto) => createRole(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: rolesKeys.all }),
  });
}

export function useReplaceRolePermissions(roleId: string, roleCode?: string) {
  const refresh = useRefreshAfterRoleChange(roleCode);

  return useMutation({
    mutationFn: (permissions: readonly EffectivePermission[]) =>
      replaceRolePermissions(roleId, permissions),
    onSuccess: refresh,
  });
}

export function useSetRoleParent(roleId: string, roleCode?: string) {
  const refresh = useRefreshAfterRoleChange(roleCode);

  return useMutation({
    mutationFn: (parentRoleId: string | null) => setRoleParent(roleId, parentRoleId),
    onSuccess: refresh,
  });
}

export function useUpdateRole(roleId: string, roleCode?: string) {
  const refresh = useRefreshAfterRoleChange(roleCode);

  return useMutation({
    mutationFn: (body: UpdateRoleRequestDto) => updateRole(roleId, body),
    onSuccess: refresh,
  });
}

export function useCloneRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ sourceRoleId, body }: { sourceRoleId: string; body: CloneRoleRequestDto }) =>
      cloneRole(sourceRoleId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: rolesKeys.all }),
  });
}

/*
 * After a delete the role leaves every list
 * (and the users' role names).
 */
export function useDeleteRole(roleId: string, roleCode?: string) {
  const refresh = useRefreshAfterRoleChange(roleCode);

  return useMutation({
    mutationFn: () => deleteRole(roleId),
    onSuccess: refresh,
  });
}
