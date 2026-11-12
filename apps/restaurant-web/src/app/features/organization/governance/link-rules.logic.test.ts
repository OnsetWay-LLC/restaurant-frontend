import {
  describe,
  expect,
  it,
} from "vitest";

import {
  linkAllowed,
  linkRuleProblem,
} from "./governance.logic";

const RULES = [
  { parent_contract_type: "company_owned", child_contract_type: "company_owned", is_allowed: true },
  { parent_contract_type: "company_owned", child_contract_type: "franchise", is_allowed: false },
  { parent_contract_type: "company_owned", child_contract_type: "managed_third_party", is_allowed: true },
  { parent_contract_type: "franchise", child_contract_type: "company_owned", is_allowed: false },
];

describe("ownership linking rules", () => {
  it("allowed, forbidden, and unlisted pairs", () => {
    expect(linkAllowed(RULES, "company_owned", "managed_third_party")).toBe(true);
    expect(linkAllowed(RULES, "company_owned", "franchise")).toBe(false);
    expect(linkAllowed(RULES, "managed_third_party", "franchise")).toBe(true);
    expect(linkAllowed(RULES, null, "franchise")).toBe(true);
  });

  it("a franchise under a company-owned head office is a problem", () => {
    expect(linkRuleProblem(RULES, "franchise", "company_owned")).toEqual({ parent: "company_owned", child: "franchise" });
    expect(linkRuleProblem(RULES, "company_owned", "company_owned")).toBeNull();
    expect(linkRuleProblem(RULES, "franchise", null)).toBeNull();
  });

  it("changing a parent's type checks its children too", () => {
    expect(linkRuleProblem(RULES, "franchise", null, ["company_owned"])).toEqual({ parent: "franchise", child: "company_owned" });
    expect(linkRuleProblem(RULES, "company_owned", null, ["managed_third_party", "company_owned"])).toBeNull();
  });
});
