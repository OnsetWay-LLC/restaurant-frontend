import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  DeleteResultDto,
} from "@onsetway/app-kit";

import {
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  mapEffectivePermissions,
  mapPermissionCatalogItem,
  mapRole,
  mapRoleAssignment,
  mapUserDetail,
  mapUserListPage,
} from "./users.mappers";

import type {
  AssignRoleRequestDto,
  CreatedUser,
  CreateUserRequestDto,
  CreateUserResponseDto,
  EffectivePermissions,
  EffectivePermissionsDto,
  PermissionCatalogItem,
  PermissionCatalogItemDto,
  Role,
  RoleAssignment,
  RoleDto,
  UserDetail,
  UpdateUserRequestDto,
  UserDetailDto,
  UserListPage,
  UserListParams,
  UserListResponseDto,
  UserRolesResponseDto,
} from "./users.types";

/*
 * ==========================================
 * USERS API
 * ==========================================
 *
 * READ  (Addendum v1.1)
 *   GET  /security/users                sec.user.view
 *   GET  /security/users/:id            sec.user.view
 *   GET  /security/users/:id/roles      sec.scope.view
 *
 * ROLES (rbac-contract)
 *   POST /security/users/:id/roles                  sec.user.update
 *   POST /security/users/:uid/roles/:aid/revoke     sec.user.update
 *   GET  /security/users/:id/effective-permissions  sec.permission.view
 *   GET  /security/roles                            sec.permission.view
 *   GET  /security/permissions                      sec.permission.view
 */
export async function listUsers(params: UserListParams): Promise<UserListPage> {
  const { data } = await getApiClient().get<UserListResponseDto>("/security/users", {
    params: {
      page: params.page,
      limit: params.limit,
      search: params.search || undefined,
      status: params.status || undefined,
    },
  });

  return mapUserListPage(data);
}

export async function getUser(userId: string): Promise<UserDetail> {
  const { data } = await getApiClient().get<UserDetailDto>(`/security/users/${userId}`);

  return mapUserDetail(data);
}

export async function getUserRoles(
  userId: string,
  includeRevoked: boolean,
): Promise<RoleAssignment[]> {
  const { data } = await getApiClient().get<UserRolesResponseDto>(
    `/security/users/${userId}/roles`,
    { params: includeRevoked ? { include_revoked: "true" } : undefined },
  );

  return data.items.map(mapRoleAssignment);
}

export async function assignRole(userId: string, body: AssignRoleRequestDto): Promise<void> {
  await getApiClient().post(`/security/users/${userId}/roles`, body);
}

export async function revokeRoleAssignment(userId: string, assignmentId: string): Promise<void> {
  await getApiClient().post(`/security/users/${userId}/roles/${assignmentId}/revoke`);
}

export async function getEffectivePermissions(userId: string): Promise<EffectivePermissions> {
  const { data } = await getApiClient().get<EffectivePermissionsDto>(
    `/security/users/${userId}/effective-permissions`,
  );

  return mapEffectivePermissions(data);
}

export async function listRoles(): Promise<Role[]> {
  const { data } = await getApiClient().get<RoleDto[]>("/security/roles");

  return data.map(mapRole);
}

export async function listPermissionCatalog(): Promise<PermissionCatalogItem[]> {
  const { data } = await getApiClient().get<PermissionCatalogItemDto[]>("/security/permissions");

  return data.map(mapPermissionCatalogItem);
}

/*
 * ==========================================
 * CREATE / EDIT / STATUS (App Access v1.2)
 * ==========================================
 *
 *   POST  /security/users       sec.user.create  §2
 *   PATCH /security/users/:id   sec.user.update  §3
 *         (Idempotency-Key header required)
 *
 * A status change is the same PATCH with
 * { status } only.
 *
 *   DELETE /security/users/:id  sec.user.update (tenant)
 *          after-test contract §A: never signed
 *          in → { deleted }; otherwise the
 *          account becomes "terminated" (roles
 *          end, sessions end) → { archived }.
 *          Yourself → 403 SEC_SELF_DELETE_DENIED,
 *          last owner → 409 LAST_OWNER.
 */
export async function createUser(body: CreateUserRequestDto): Promise<CreatedUser> {
  const { data } = await getApiClient().post<CreateUserResponseDto>("/security/users", body);

  return {
    user: mapUserDetail(data),
    /*
     * v1.3 §1.1: false = the user exists but
     * the verification email failed. Missing
     * (older server) = nothing to warn about.
     */
    verificationEmailSent: data.verification_email_sent !== false,
  };
}

/*
 * ==========================================
 * EMAIL VERIFICATION (v1.3 §3)
 * ==========================================
 *
 *   POST /security/users/:id/send-verification-email
 *   sec.user.update — no body
 *
 * Sends a new link; the old one stops
 * working. 409 EMAIL_ALREADY_VERIFIED,
 * 422 USER_EMAIL_MISSING,
 * 503 EMAIL_DELIVERY_FAILED.
 */
export async function sendVerificationEmail(userId: string): Promise<{ sentTo: string }> {
  const { data } = await getApiClient().post<{ message: string; sent_to: string }>(
    `/security/users/${userId}/send-verification-email`,
  );

  return { sentTo: data.sent_to };
}

export async function updateUser(
  userId: string,
  body: UpdateUserRequestDto,
  idempotencyKey: string,
): Promise<UserDetail> {
  const { data } = await getApiClient().patch<UserDetailDto>(
    `/security/users/${userId}`,
    body,
    { headers: { [IDEMPOTENCY_HEADER]: idempotencyKey } },
  );

  return mapUserDetail(data);
}

export async function deleteUser(userId: string): Promise<DeleteResultDto> {
  const { data } = await getApiClient().delete<DeleteResultDto>(`/security/users/${userId}`);

  return data ?? {};
}
