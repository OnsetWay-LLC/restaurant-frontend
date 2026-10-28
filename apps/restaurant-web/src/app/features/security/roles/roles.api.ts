import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapRole,
} from "../users/users.mappers";

import type {
  DeleteResultDto,
} from "@onsetway/app-kit";

import type {
  UpdateRoleRequestDto,
} from "./role-logic";

import type {
  EffectivePermission,
  Role,
  RoleDto,
} from "../users/users.types";

/*
 * ==========================================
 * ROLES API (rbac-contract §24–29)
 * ==========================================
 *
 *   GET  /security/roles                  sec.permission.view
 *        (listRoles lives in users.api.ts)
 *   GET  /security/roles/:id              sec.permission.view
 *   POST /security/roles                  sec.role.create
 *   PUT  /security/roles/:id/permissions  sec.role.update
 *        FULL REPLACEMENT: send the whole set
 *   PUT  /security/roles/:id/parent       sec.role.update
 *
 * After-test contract §F (owner's roles only;
 * system roles → 403 SYSTEM_ROLE_READONLY):
 *   PATCH  /security/roles/:id            sec.role.update
 *          { name?, description?, requires_mfa? }
 *   POST   /security/roles/:id/clone      sec.role.create
 *          "Create similar": same permissions
 *          and parent, in one step
 *   DELETE /security/roles/:id            sec.role.update
 *          { deleted } | { archived } —
 *          409 ROLE_IN_USE while assigned
 */
export interface CreateRoleRequestDto {
  code: string;
  name: string;
  description?: string;
  requires_mfa: boolean;
}

export async function getRole(roleId: string): Promise<Role> {
  const { data } = await getApiClient().get<RoleDto>(`/security/roles/${roleId}`);

  return mapRole(data);
}

export async function createRole(body: CreateRoleRequestDto): Promise<Role> {
  const { data } = await getApiClient().post<RoleDto>("/security/roles", body);

  return mapRole(data);
}

export async function replaceRolePermissions(
  roleId: string,
  permissions: readonly EffectivePermission[],
): Promise<void> {
  await getApiClient().put(`/security/roles/${roleId}/permissions`, {
    permissions: permissions.map((permission) => ({
      code: permission.code,
      effect: permission.effect,
    })),
  });
}

export async function setRoleParent(roleId: string, parentRoleId: string | null): Promise<void> {
  await getApiClient().put(`/security/roles/${roleId}/parent`, {
    parent_role_id: parentRoleId,
  });
}

export async function updateRole(roleId: string, body: UpdateRoleRequestDto): Promise<Role> {
  const { data } = await getApiClient().patch<RoleDto>(`/security/roles/${roleId}`, body);

  return mapRole(data);
}

export interface CloneRoleRequestDto {
  code: string;
  name: string;
  description?: string;
  requires_mfa?: boolean;
}

export async function cloneRole(sourceRoleId: string, body: CloneRoleRequestDto): Promise<Role> {
  const { data } = await getApiClient().post<RoleDto>(`/security/roles/${sourceRoleId}/clone`, body);

  return mapRole(data);
}

export async function deleteRole(roleId: string): Promise<DeleteResultDto> {
  const { data } = await getApiClient().delete<DeleteResultDto>(`/security/roles/${roleId}`);

  return data ?? {};
}
