import {
  describe,
  expect,
  it,
} from "vitest";

import type {
  AccessProfile,
} from "../types";

import {
  hasAppAccess,
} from "./applications";

import {
  can,
  canAtBranch,
  canAtTenant,
  getBranchPermissions,
} from "./permissions";

const BRANCH_A =
  "branch-a";

const BRANCH_B =
  "branch-b";

const profile: AccessProfile = {
  user: {
    id: "user-1",
    username: "manager",
    email: null,
    fullName: null,
  },

  roles: [
    "BRANCH_MANAGER",
  ],

  requiresMfa:
    false,

  applications: [
    {
      code: "restaurant",
      tenantAccess: false,
      branchIds: [
        BRANCH_A,
      ],
    },
  ],

  allowedBranches: [
    BRANCH_A,
  ],

  permHash:
    "hash",

  scopes: {
    tenant: {
      permissions: [
        {
          code: "app.restaurant.access",
          effect: "allow",
        },
      ],
    },

    branches: [
      {
        branchId:
          BRANCH_A,

        permissions: [
          {
            code: "org.branch.view",
            effect: "allow",
          },
          {
            code: "org.branch.update",
            effect: "deny",
          },
        ],
      },
    ],

    stations: [],
  },
};

describe("can", () => {
  it("allows only an explicit allow", () => {
    const permissions =
      profile.scopes.branches[0]!
        .permissions;

    expect(
      can(
        permissions,
        "org.branch.view",
      ),
    ).toBe(true);

    expect(
      can(
        permissions,
        "org.branch.update",
      ),
    ).toBe(false);

    expect(
      can(
        permissions,
        "org.branch.create",
      ),
    ).toBe(false);
  });
});

describe("scope lookups", () => {
  it("reads tenant permissions only from the tenant scope", () => {
    expect(
      canAtTenant(
        profile,
        "app.restaurant.access",
      ),
    ).toBe(true);

    expect(
      canAtTenant(
        profile,
        "org.branch.view",
      ),
    ).toBe(false);
  });

  it("reads branch permissions only from that branch", () => {
    expect(
      canAtBranch(
        profile,
        BRANCH_A,
        "org.branch.view",
      ),
    ).toBe(true);

    expect(
      canAtBranch(
        profile,
        BRANCH_B,
        "org.branch.view",
      ),
    ).toBe(false);

    expect(
      getBranchPermissions(
        profile,
        BRANCH_B,
      ),
    ).toEqual([]);
  });
});

describe("hasAppAccess", () => {
  it("uses applications[] only", () => {
    expect(
      hasAppAccess(
        profile,
        "restaurant",
      ),
    ).toBe(true);

    expect(
      hasAppAccess(
        profile,
        "pos",
      ),
    ).toBe(false);
  });
});
