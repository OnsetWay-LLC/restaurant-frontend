/*
 * ==========================================
 * EFFECTIVE PERMISSION API DTO
 * ==========================================
 */
export interface EffectivePermissionApiDto {
  code:
    string;

  effect:
    "allow"
    | "deny";
}

/*
 * ==========================================
 * APPLICATION ACCESS API DTO
 * ==========================================
 */
export interface ApplicationAccessApiDto {
  code:
    "restaurant"
    | "pos"
    | "kds";

  tenant_access:
    boolean;

  branch_ids:
    string[];
}

/*
 * ==========================================
 * CURRENT USER API DTO
 * ==========================================
 */
export interface AccessProfileUserApiDto {
  id:
    string;

  username:
    string;

  email:
    string
    | null;

  full_name:
    string
    | null;
}

/*
 * ==========================================
 * BRANCH SCOPE API DTO
 * ==========================================
 */
export interface BranchEffectiveScopeApiDto {
  branch_id:
    string;

  permissions:
    EffectivePermissionApiDto[];
}

/*
 * ==========================================
 * ACCESS PROFILE RESPONSE
 * ==========================================
 *
 * GET /security/me/access-profile
 */
export interface AccessProfileApiResponse {
  user:
    AccessProfileUserApiDto;

  roles:
    string[];

  requires_mfa:
    boolean;

  applications:
    ApplicationAccessApiDto[];

  allowed_branches:
    string[];

  perm_hash:
    string;

  scopes: {
    tenant: {
      permissions:
        EffectivePermissionApiDto[];
    };

    branches:
      BranchEffectiveScopeApiDto[];

    /*
     * Station registry is not implemented.
     */
    stations:
      unknown[];
  };
}