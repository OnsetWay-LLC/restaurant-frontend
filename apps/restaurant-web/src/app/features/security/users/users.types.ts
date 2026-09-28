import type {
  AppCode,
} from "./role-apps";

/*
 * ==========================================
 * USERS — API DTOs + APP TYPES
 * ==========================================
 *
 * DTOs mirror docs/contracts:
 * - RBAC_Contract_Addendum_v1.1_Users.md (§2–4)
 * - App Access Contract.md (v1.2 §2–3)
 * - rbac-contract.md (§23–32)
 *
 * App types are camelCase (users.mappers.ts).
 */
export type UserStatus = "active" | "suspended" | "terminated";

export const USER_STATUSES: readonly UserStatus[] = [
  "active",
  "suspended",
  "terminated",
];

export type ScopeType = "tenant" | "branch" | "station";

/* ---------- DTOs ---------- */

export interface UserListItemDto {
  id: string;
  username: string;
  email: string | null;
  /*
   * Email Verification v1.3: null = not
   * verified yet. Missing on older servers
   * (everyone counts as verified then).
   */
  email_verified_at?: string | null;
  phone: string | null;
  full_name: string | null;
  status: UserStatus;
  default_branch_id: string | null;
  mfa_enabled: boolean;
  last_login_at: string | null;
  created_at: string;
  roles: string[];
}

export interface UserListResponseDto {
  items: UserListItemDto[];
  total: number;
  page: number;
  limit: number;
}

export interface UserDetailDto {
  id: string;
  employee_id: string | null;
  username: string;
  email: string | null;
  /*
   * Email Verification v1.3: null = not
   * verified yet. Missing on older servers
   * (everyone counts as verified then).
   */
  email_verified_at?: string | null;
  phone: string | null;
  full_name: string | null;
  status: UserStatus;
  default_branch_id: string | null;
  locale_code: string | null;
  mfa_enabled: boolean;
  must_change_password: boolean;
  last_login_at: string | null;
  locked_until: string | null;
  deactivated_at: string | null;
  deactivated_reason: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface RoleAssignmentDto {
  assignment_id: string;
  role: { id: string; code: string; name: string };
  scope_type: ScopeType;
  branch: { id: string; code: string; name: string } | null;
  station_id: string | null;
  is_active: boolean;
  effective_from: string;
  effective_to: string | null;
  created_by: string | null;
  created_at: string;
}

export interface UserRolesResponseDto {
  user_id: string;
  items: RoleAssignmentDto[];
}

export interface EffectivePermissionDto {
  code: string;
  effect: "allow" | "deny";
}

export interface EffectivePermissionsDto {
  user: {
    id: string;
    username: string;
    email: string | null;
    full_name: string | null;
  };
  roles: string[];
  requires_mfa: boolean;
  has_tenant_scope: boolean;
  allowed_branches: string[];
  perm_hash: string;
  scopes: {
    tenant: { permissions: EffectivePermissionDto[] };
    branches: { branch_id: string; permissions: EffectivePermissionDto[] }[];
    stations: unknown[];
  };
}

export interface RoleDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_system_role: boolean;
  is_active: boolean;
  requires_mfa: boolean;
  parent_role_id: string | null;
  permissions: {
    permission_id: string;
    permission_code: string;
    permission_name: string;
    owner_module: string;
    effect: "allow" | "deny";
  }[];
}

export interface PermissionCatalogItemDto {
  id: string;
  code: string;
  name: string;
  owner_module: string;
  description: string | null;
  is_active: boolean;
}

/* ---------- App types ---------- */

export interface UserListItem {
  id: string;
  username: string;
  email: string | null;
  /*
   * false only when the server says the
   * email is not verified yet.
   */
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  phone: string | null;
  fullName: string;
  status: UserStatus;
  defaultBranchId: string | null;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  roleCodes: string[];
}

export interface UserListPage {
  items: UserListItem[];
  total: number;
  page: number;
  limit: number;
}

export interface UserDetail {
  id: string;
  employeeId: string | null;
  username: string;
  email: string | null;
  /*
   * false only when the server says the
   * email is not verified yet.
   */
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  phone: string | null;
  fullName: string;
  status: UserStatus;
  defaultBranchId: string | null;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  lockedUntil: string | null;
  deactivatedAt: string | null;
  deactivatedReason: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface RoleAssignment {
  assignmentId: string;
  role: { id: string; code: string; name: string };
  scopeType: ScopeType;
  branch: { id: string; code: string; name: string } | null;
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface EffectivePermission {
  code: string;
  effect: "allow" | "deny";
}

export interface EffectivePermissions {
  roles: string[];
  requiresMfa: boolean;
  hasTenantScope: boolean;
  allowedBranches: string[];
  tenant: EffectivePermission[];
  branches: { branchId: string; permissions: EffectivePermission[] }[];
}

export interface Role {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  isActive: boolean;
  requiresMfa: boolean;
  parentRoleId: string | null;
  permissionCount: number;
  /*
   * Apps this role opens by itself
   * (app.*.access), not counting a parent
   * role.
   */
  appCodes: AppCode[];
  /*
   * The role's own permissions (not the
   * parent's).
   */
  permissions: EffectivePermission[];
}

export interface PermissionCatalogItem {
  code: string;
  name: string;
  module: string;
  description: string | null;
}

export interface UserListParams {
  page: number;
  limit: number;
  search?: string;
  status?: UserStatus;
}

/*
 * Role assignment request (rbac §30).
 * tenant → no scope_id; branch → scope_id.
 */
export type AssignRoleRequestDto =
  | { role_id: string; scope_type: "tenant" }
  | { role_id: string; scope_type: "branch"; scope_id: string[] };

/*
 * ==========================================
 * CREATE / EDIT / STATUS (v1.2)
 * ==========================================
 */

/*
 * POST /security/users (§2). Optional fields
 * are left out when empty.
 */
export interface CreateUserRequestDto {
  username: string;
  full_name: string;
  email: string;
  phone?: string;
  default_branch_id?: string;
  password: string;
}

/*
 * PATCH /security/users/:id (§3). Every field
 * optional, at least one. Only these three
 * exist — email / phone / username can't be
 * changed.
 */
export interface UpdateUserRequestDto {
  full_name?: string;
  default_branch_id?: string | null;
  status?: UserStatus;
}

/*
 * Form values ("" = empty optional field).
 * Email is required on create by product
 * decision (sign-in is by email), even
 * though the contract allows it empty.
 */
export interface CreateUserFormValues {
  fullName: string;
  username: string;
  email: string;
  phone: string;
  defaultBranchId: string;
  password: string;
}

export interface EditUserFormValues {
  fullName: string;
  defaultBranchId: string;
}

/*
 * POST /security/users answer (v1.3 §1.1):
 * the profile + whether the verification
 * email went out.
 */
export interface CreateUserResponseDto extends UserDetailDto {
  verification_email_sent?: boolean;
}

export interface CreatedUser {
  user: UserDetail;
  verificationEmailSent: boolean;
}

export type UserStatusAction = "suspend" | "reactivate" | "terminate";

export const STATUS_FOR_ACTION: Record<UserStatusAction, UserStatus> = {
  suspend: "suspended",
  reactivate: "active",
  terminate: "terminated",
};
