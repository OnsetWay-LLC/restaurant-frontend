import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  getAccessProfileState,
  loadMyAccessProfile,
} from "@onsetway/access-control";

import {
  assignRole,
  createUser,
  deleteUser,
  getEffectivePermissions,
  getUser,
  getUserRoles,
  listPermissionCatalog,
  listRoles,
  listUsers,
  revokeRoleAssignment,
  sendVerificationEmail,
  updateUser,
} from "./users.api";

import {
  USER_STATUSES,
  type AssignRoleRequestDto,
  type CreatedUser,
  type CreateUserRequestDto,
  type UpdateUserRequestDto,
  type UserDetail,
  type UserListParams,
  type UserStatus,
} from "./users.types";

/*
 * ==========================================
 * CACHE KEYS
 * ==========================================
 */
export const usersKeys = {
  all: ["security", "users"] as const,
  list: (params: UserListParams) => ["security", "users", "list", params] as const,
  detail: (userId: string) => ["security", "users", "detail", userId] as const,
  roles: (userId: string, includeRevoked: boolean) =>
    ["security", "users", "detail", userId, "roles", includeRevoked] as const,
  effective: (userId: string) => ["security", "users", "detail", userId, "effective"] as const,
  roleCatalog: ["security", "roles"] as const,
  permissionCatalog: ["security", "permissions"] as const,
};

/* ---------- Reads ---------- */

export function useUsersList(params: UserListParams) {
  return useQuery({
    queryKey: usersKeys.list(params),
    queryFn: () => listUsers(params),
    /*
     * Keep the current rows while the next
     * page / search loads (no flashing).
     */
    placeholderData: keepPreviousData,
  });
}

/*
 * How many users each status filter shows
 * (for the filter tabs), for the current
 * search. Same GET /security/users with
 * limit=1: only `total` is read. Lives under
 * the list key, so every list refresh (add,
 * status change) updates the numbers too.
 */
export function useUserStatusCounts(search: string | undefined) {
  return useQuery({
    queryKey: [...usersKeys.all, "list", "counts", search ?? ""] as const,
    queryFn: async () => {
      const [all, ...byStatus] = await Promise.all([
        listUsers({ page: 1, limit: 1, search }),
        ...USER_STATUSES.map((status) => listUsers({ page: 1, limit: 1, search, status })),
      ]);

      return {
        all: all.total,
        ...Object.fromEntries(
          USER_STATUSES.map((status, index) => [status, byStatus[index]?.total ?? 0]),
        ),
      } as Record<"all" | UserStatus, number>;
    },
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useUser(userId: string, enabled = true) {
  return useQuery({
    queryKey: usersKeys.detail(userId),
    queryFn: () => getUser(userId),
    enabled: enabled && Boolean(userId),
  });
}

export function useUserRoles(userId: string, includeRevoked: boolean, enabled: boolean) {
  return useQuery({
    queryKey: usersKeys.roles(userId, includeRevoked),
    queryFn: () => getUserRoles(userId, includeRevoked),
    enabled,
  });
}

export function useEffectivePermissions(userId: string, enabled: boolean) {
  return useQuery({
    queryKey: usersKeys.effective(userId),
    queryFn: () => getEffectivePermissions(userId),
    enabled,
  });
}

export function useRoleCatalog(enabled: boolean) {
  return useQuery({
    queryKey: usersKeys.roleCatalog,
    queryFn: listRoles,
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function usePermissionCatalog(enabled: boolean) {
  return useQuery({
    queryKey: usersKeys.permissionCatalog,
    queryFn: listPermissionCatalog,
    enabled,
    staleTime: 10 * 60_000,
  });
}

/* ---------- Writes ---------- */

/*
 * After changing someone's access: refresh
 * their roles, effective permissions and the
 * list. If it is the signed-in user, reload
 * our own access profile too, so the sidebar
 * and buttons update right away.
 */
function useRefreshUserAccess() {
  const queryClient = useQueryClient();

  return async (userId: string) => {
    await queryClient.invalidateQueries({ queryKey: usersKeys.detail(userId) });
    await queryClient.invalidateQueries({ queryKey: [...usersKeys.all, "list"] });

    if (getAccessProfileState().profile?.user.id === userId) {
      await loadMyAccessProfile(true).catch(() => undefined);
    }
  };
}

export function useAssignRole(userId: string) {
  const refresh = useRefreshUserAccess();

  return useMutation({
    mutationFn: (body: AssignRoleRequestDto) => assignRole(userId, body),
    onSuccess: () => refresh(userId),
  });
}

export function useRevokeRole(userId: string) {
  const refresh = useRefreshUserAccess();

  return useMutation({
    mutationFn: (assignmentId: string) => revokeRoleAssignment(userId, assignmentId),
    onSuccess: () => refresh(userId),
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateUserRequestDto) => createUser(body),
    onSuccess: async ({ user }: CreatedUser) => {
      queryClient.setQueryData(usersKeys.detail(user.id), user);
      await queryClient.invalidateQueries({ queryKey: [...usersKeys.all, "list"] });
    },
  });
}

/*
 * Edit and status change: the same PATCH
 * (App Access v1.2 §3).
 */
export function useUpdateUser(userId: string) {
  const queryClient = useQueryClient();
  const refresh = useRefreshUserAccess();

  return useMutation({
    mutationFn: ({ body, idempotencyKey }: { body: UpdateUserRequestDto; idempotencyKey: string }) =>
      updateUser(userId, body, idempotencyKey),
    onSuccess: async (user: UserDetail) => {
      queryClient.setQueryData(usersKeys.detail(userId), user);
      await refresh(userId);
    },
  });
}

/*
 * Resend the email verification link
 * (v1.3 §3). "Already verified" also
 * refreshes the profile, so the button goes
 * away.
 */
export function useSendVerificationEmail(userId: string) {
  const queryClient = useQueryClient();

  const refreshUser = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: usersKeys.detail(userId) }),
      queryClient.invalidateQueries({ queryKey: [...usersKeys.all, "list"] }),
    ]);

  return useMutation({
    mutationFn: () => sendVerificationEmail(userId),
    onError: (error) => {
      if (toApiError(error).code === "EMAIL_ALREADY_VERIFIED") {
        void refreshUser();
      }
    },
  });
}

/*
 * Delete (or terminate, when they have
 * history): refresh the lists and the
 * profile.
 */
export function useDeleteUser(userId: string) {
  const refresh = useRefreshUserAccess();

  return useMutation({
    mutationFn: () => deleteUser(userId),
    onSuccess: () => refresh(userId),
  });
}
