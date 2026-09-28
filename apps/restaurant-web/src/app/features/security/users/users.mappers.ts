import {
  appsFromPermissions,
} from "./role-apps";

import type {
  EffectivePermissions,
  EffectivePermissionsDto,
  PermissionCatalogItem,
  PermissionCatalogItemDto,
  Role,
  RoleAssignment,
  RoleAssignmentDto,
  RoleDto,
  UserDetail,
  UserDetailDto,
  UserListItem,
  UserListItemDto,
  UserListPage,
  UserListResponseDto,
} from "./users.types";

/*
 * ==========================================
 * USERS MAPPERS (API → app)
 * ==========================================
 *
 * The ONLY place that knows the Backend field
 * names. If the real API differs from the
 * contract, fix it here.
 *
 * A user without full_name shows their
 * username instead (never an empty title).
 */
function displayName(fullName: string | null, username: string): string {
  return fullName?.trim() || username;
}

export function mapUserListItem(dto: UserListItemDto): UserListItem {
  return {
    id: dto.id,
    username: dto.username,
    email: dto.email,
    emailVerified: dto.email_verified_at !== null,
    emailVerifiedAt: dto.email_verified_at ?? null,
    phone: dto.phone,
    fullName: displayName(dto.full_name, dto.username),
    status: dto.status,
    defaultBranchId: dto.default_branch_id,
    mfaEnabled: dto.mfa_enabled,
    lastLoginAt: dto.last_login_at,
    createdAt: dto.created_at,
    roleCodes: dto.roles ?? [],
  };
}

export function mapUserListPage(dto: UserListResponseDto): UserListPage {
  return {
    items: dto.items.map(mapUserListItem),
    total: dto.total,
    page: dto.page,
    limit: dto.limit,
  };
}

export function mapUserDetail(dto: UserDetailDto): UserDetail {
  return {
    id: dto.id,
    employeeId: dto.employee_id,
    username: dto.username,
    email: dto.email,
    emailVerified: dto.email_verified_at !== null,
    emailVerifiedAt: dto.email_verified_at ?? null,
    phone: dto.phone,
    fullName: displayName(dto.full_name, dto.username),
    status: dto.status,
    defaultBranchId: dto.default_branch_id,
    mfaEnabled: dto.mfa_enabled,
    mustChangePassword: dto.must_change_password,
    lastLoginAt: dto.last_login_at,
    lockedUntil: dto.locked_until,
    deactivatedAt: dto.deactivated_at,
    deactivatedReason: dto.deactivated_reason,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
  };
}

export function mapRoleAssignment(dto: RoleAssignmentDto): RoleAssignment {
  return {
    assignmentId: dto.assignment_id,
    role: dto.role,
    scopeType: dto.scope_type,
    branch: dto.branch,
    isActive: dto.is_active,
    effectiveFrom: dto.effective_from,
    effectiveTo: dto.effective_to,
  };
}

export function mapEffectivePermissions(dto: EffectivePermissionsDto): EffectivePermissions {
  return {
    roles: dto.roles,
    requiresMfa: dto.requires_mfa,
    hasTenantScope: dto.has_tenant_scope,
    allowedBranches: dto.allowed_branches,
    tenant: dto.scopes.tenant.permissions,
    branches: dto.scopes.branches.map((branch) => ({
      branchId: branch.branch_id,
      permissions: branch.permissions,
    })),
  };
}

export function mapRole(dto: RoleDto): Role {
  const permissions = (dto.permissions ?? []).map((permission) => ({
    code: permission.permission_code,
    effect: permission.effect,
  }));

  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    description: dto.description,
    isSystemRole: dto.is_system_role,
    isActive: dto.is_active,
    requiresMfa: dto.requires_mfa,
    parentRoleId: dto.parent_role_id,
    permissionCount: permissions.length,
    appCodes: appsFromPermissions(permissions),
    permissions,
  };
}

export function mapPermissionCatalogItem(dto: PermissionCatalogItemDto): PermissionCatalogItem {
  return {
    code: dto.code,
    name: dto.name,
    module: dto.owner_module,
    description: dto.description,
  };
}
