import {
  describe,
  expect,
  it,
} from "vitest";

import {
  conditionLeaf,
  conditionsFromRoot,
  customerScopeBody,
  emptyWizard,
  newCondition,
  stepProblems,
  tierOptions,
} from "./promotions.logic";

describe("promotions — loyalty tier (PRM §2)", () => {
  it("sends a loyalty_tier condition as tier ids and reads it back", () => {
    const row = { ...newCondition("loyalty_tier"), ids: ["t1", "t2"] };
    const leaf = conditionLeaf(row);

    expect(leaf).toEqual({ type: "loyalty_tier", operator: "in", value: ["t1", "t2"] });
    expect(conditionsFromRoot(leaf).conditions[0]).toMatchObject({ type: "loyalty_tier", ids: ["t1", "t2"] });
  });

  it("asks for at least one tier in the rule step", () => {
    const values = emptyWizard();

    values.conditions = [newCondition("loyalty_tier")];
    expect(Object.values(stepProblems("rule", values))).toContain("errors.pickOne");

    values.conditions = [{ ...newCondition("loyalty_tier"), ids: ["t1"] }];
    expect(Object.values(stepProblems("rule", values))).not.toContain("errors.pickOne");
  });

  it("supports a loyalty tier customer rule", () => {
    const values = emptyWizard();

    values.customer_scopes = [{ key: "a", condition_type: "loyalty_tier", value: "", ids: [] }];
    expect(stepProblems("where", values)["customer.a"]).toBe("errors.pickOne");

    values.customer_scopes = [{ key: "a", condition_type: "loyalty_tier", value: "", ids: ["gold"] }];
    expect(stepProblems("where", values)["customer.a"]).toBeUndefined();
    expect(customerScopeBody(values)).toEqual({ scopes: [{ condition_type: "loyalty_tier", value: ["gold"] }] });
  });

  it("lists tiers by name, active first, never by id", () => {
    expect(
      tierOptions([
        { tier_id: "b", name: "Silver", priority: 2 },
        { id: "a", tier_name: "Gold", priority: 1 },
        { id: "c", name: "Old", is_active: false, priority: 0 },
        { id: "d", name: " " },
      ]),
    ).toEqual([
      { value: "a", label: "Gold" },
      { value: "b", label: "Silver" },
      { value: "c", label: "Old" },
    ]);
  });
});
