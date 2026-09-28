import { describe, expect, it } from "vitest";

import { appsFromPermissions, appsOfUser } from "./role-apps";
import { mapRole } from "./users.mappers";

describe("role → app access (rbac-contract §4, §28)", () => {
  it("reads app.*.access from a role's permissions", () => {
    expect(
      appsFromPermissions([
        { code: "app.pos.access", effect: "allow" },
        { code: "pos.sale.create", effect: "allow" },
      ]),
    ).toEqual(["pos"]);
  });

  it("a role with no permissions opens no app (the ACCOUNTANT case)", () => {
    expect(appsFromPermissions([])).toEqual([]);
  });

  it("deny wins over allow", () => {
    expect(
      appsFromPermissions([
        { code: "app.restaurant.access", effect: "allow" },
        { code: "app.restaurant.access", effect: "deny" },
      ]),
    ).toEqual([]);
  });

  it("maps the apps and the parent onto the role", () => {
    expect(
      mapRole({
        id: "r1",
        code: "OWNER",
        name: "Owner",
        description: null,
        is_system_role: true,
        is_active: true,
        requires_mfa: true,
        parent_role_id: null,
        permissions: ["app.kds.access", "app.restaurant.access", "app.pos.access"].map(
          (code, index) => ({
            permission_id: `p${index}`,
            permission_code: code,
            permission_name: code,
            owner_module: "APP",
            effect: "allow" as const,
          }),
        ),
      }),
    ).toMatchObject({ appCodes: ["restaurant", "pos", "kds"], parentRoleId: null, permissionCount: 3 });
  });

  it("a user's apps come from the whole restaurant and every branch", () => {
    const base = { roles: [], requiresMfa: false, hasTenantScope: false, allowedBranches: [] };

    expect(appsOfUser({ ...base, tenant: [], branches: [{ branchId: "b1", permissions: [] }] })).toEqual(
      [],
    );

    expect(
      appsOfUser({
        ...base,
        tenant: [],
        branches: [{ branchId: "b1", permissions: [{ code: "app.restaurant.access", effect: "allow" }] }],
      }),
    ).toEqual(["restaurant"]);
  });
});
