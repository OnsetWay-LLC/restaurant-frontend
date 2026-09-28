import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapRole,
} from "../users/users.mappers";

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
 * The contract has no edit (name /
 * description / 2FA), delete or deactivate
 * for roles — so the UI has none either.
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
