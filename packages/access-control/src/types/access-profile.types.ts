/*
 * ==========================================
 * APPLICATION CODE
 * ==========================================
 *
 * Staff RBAC applications only.
 *
 * customer-web is intentionally NOT
 * part of the Staff App Launcher.
 */
export type ApplicationCode =
  | "restaurant"
  | "pos"
  | "kds";

/*
 * ==========================================
 * PERMISSION EFFECT
 * ==========================================
 *
 * Backend already resolves:
 *
 * DENY > ALLOW
 *
 * Frontend does NOT calculate precedence.
 */
export type PermissionEffect =
  | "allow"
  | "deny";

/*
 * ==========================================
 * EFFECTIVE PERMISSION
 * ==========================================
 */
export interface EffectivePermission {
  code:
    string;

  effect:
    PermissionEffect;
}

/*
 * ==========================================
 * CURRENT USER
 * ==========================================
 */
export interface AccessProfileUser {
  id:
    string;

  username:
    string;

  email:
    string
    | null;

  fullName:
    string
    | null;
}

/*
 * ==========================================
 * APPLICATION ACCESS
 * ==========================================
 */
export interface ApplicationAccess {
  code:
    ApplicationCode;

  tenantAccess:
    boolean;

  branchIds:
    string[];
}

/*
 * ==========================================
 * TENANT SCOPE
 * ==========================================
 */
export interface TenantEffectiveScope {
  permissions:
    EffectivePermission[];
}

/*
 * ==========================================
 * BRANCH SCOPE
 * ==========================================
 */
export interface BranchEffectiveScope {
  branchId:
    string;

  permissions:
    EffectivePermission[];
}

/*
 * ==========================================
 * EFFECTIVE SCOPES
 * ==========================================
 *
 * Station exists in Backend types,
 * but its registry is not available yet.
 *
 * Contract does not define a usable
 * Station response shape yet, therefore
 * Frontend must not invent one.
 */
export interface EffectiveScopes {
  tenant:
    TenantEffectiveScope;

  branches:
    BranchEffectiveScope[];

  stations:
    unknown[];
}

/*
 * ==========================================
 * ACCESS PROFILE
 * ==========================================
 *
 * Frontend-friendly Runtime Authorization
 * state.
 *
 * Derived entirely by Backend.
 */
export interface AccessProfile {
  user:
    AccessProfileUser;

  roles:
    string[];

  requiresMfa:
    boolean;

  applications:
    ApplicationAccess[];

  allowedBranches:
    string[];

  permHash:
    string;

  scopes:
    EffectiveScopes;
}