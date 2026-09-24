import type {
  AccessProfile,
  ApplicationCode,
  EffectivePermission,
} from "../types";

/*
 * ==========================================
 * TEST FIXTURES
 * ==========================================
 *
 * makeAccessProfile({
 *   apps: ["restaurant"],
 *   tenant: ["org.branch.view"],
 *   branches: { "branch-a": ["org.branch.update"] },
 * })
 *
 * Codes listed are "allow"; prefix with "!"
 * for "deny".
 */
export interface AccessProfileFixtureOptions {
  userId?: string;

  apps?: ApplicationCode[];

  tenant?: string[];

  branches?: Record<string, string[]>;
}

function toPermissions(codes: string[]): EffectivePermission[] {
  return codes.map((code) =>
    code.startsWith("!")
      ? { code: code.slice(1), effect: "deny" }
      : { code, effect: "allow" },
  );
}

export function makeAccessProfile({
  userId = "user-1",
  apps = [],
  tenant = [],
  branches = {},
}: AccessProfileFixtureOptions = {}): AccessProfile {
  const branchIds = Object.keys(branches);

  return {
    user: {
      id: userId,
      username: userId,
      email: null,
      fullName: null,
    },

    roles: [],

    requiresMfa: false,

    applications: apps.map((code) => ({
      code,
      tenantAccess: true,
      branchIds,
    })),

    allowedBranches: branchIds,

    permHash: `hash-${userId}`,

    scopes: {
      tenant: { permissions: toPermissions(tenant) },

      branches: branchIds.map((branchId) => ({
        branchId,
        permissions: toPermissions(branches[branchId]),
      })),

      stations: [],
    },
  };
}
