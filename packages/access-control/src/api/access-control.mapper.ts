import type {
  AccessProfile,
  ApplicationAccess,
  BranchEffectiveScope,
  EffectivePermission,
} from "../types";

import type {
  AccessProfileApiResponse,
  ApplicationAccessApiDto,
  BranchEffectiveScopeApiDto,
  EffectivePermissionApiDto,
} from "./access-control-api.types";

/*
 * ==========================================
 * PERMISSION
 * ==========================================
 */
function mapEffectivePermission(
  permission:
    EffectivePermissionApiDto,
): EffectivePermission {
  return {
    code:
      permission.code,

    effect:
      permission.effect,
  };
}

/*
 * ==========================================
 * APPLICATION ACCESS
 * ==========================================
 */
function mapApplicationAccess(
  application:
    ApplicationAccessApiDto,
): ApplicationAccess {
  return {
    code:
      application.code,

    tenantAccess:
      application
        .tenant_access,

    branchIds:
      application
        .branch_ids,
  };
}

/*
 * ==========================================
 * BRANCH SCOPE
 * ==========================================
 */
function mapBranchScope(
  branch:
    BranchEffectiveScopeApiDto,
): BranchEffectiveScope {
  return {
    branchId:
      branch.branch_id,

    permissions:
      branch.permissions.map(
        mapEffectivePermission,
      ),
  };
}

/*
 * ==========================================
 * ACCESS PROFILE
 * ==========================================
 */
export function mapAccessProfile(
  response:
    AccessProfileApiResponse,
): AccessProfile {
  return {
    user: {
      id:
        response.user.id,

      username:
        response.user
          .username,

      email:
        response.user.email,

      fullName:
        response.user
          .full_name,
    },

    roles:
      response.roles,

    requiresMfa:
      response.requires_mfa,

    applications:
      response
        .applications
        .map(
          mapApplicationAccess,
        ),

    allowedBranches:
      response
        .allowed_branches,

    permHash:
      response.perm_hash,

    scopes: {
      tenant: {
        permissions:
          response
            .scopes
            .tenant
            .permissions
            .map(
              mapEffectivePermission,
            ),
      },

      branches:
        response
          .scopes
          .branches
          .map(
            mapBranchScope,
          ),

      stations:
        response
          .scopes
          .stations,
    },
  };
}