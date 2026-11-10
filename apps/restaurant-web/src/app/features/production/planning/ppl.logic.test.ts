import {
  describe,
  expect,
  it,
} from "vitest";

import {
  capacityTone,
  decisionProblem,
  fulfillmentTone,
  linesEditable,
  planActions,
  proposalActions,
  publishDateProblem,
  sensoryOverall,
  sensoryPassed,
} from "./ppl-logic";

const perms = { approve: true, freeze: true, update: true, create: true };
const pPerms = { manage: true, chef: true, cfo: true, publish: true, rollback: true };

describe("plans (K3 §3)", () => {
  it("follows draft → approved → frozen → closed", () => {
    expect(planActions("draft", perms)).toEqual(["approve", "cancel"]);
    expect(planActions("approved", perms)).toEqual(["freeze", "cancel"]);
    expect(planActions("frozen", perms)).toEqual(["close", "revise"]);
    expect(planActions("closed", perms)).toEqual([]);
    expect(planActions("draft", { ...perms, approve: false })).toEqual(["cancel"]);
    expect(linesEditable("draft")).toBe(true);
    expect(linesEditable("frozen")).toBe(false);
  });

  it("colours fulfilment and capacity", () => {
    expect(fulfillmentTone("fulfilled")).toBe("success");
    expect(fulfillmentTone("not_started")).toBe("neutral");
    expect(capacityTone("overloaded")).toBe("danger");
    expect(capacityTone("no_capacity_defined")).toBe("neutral");
  });
});

describe("recipe change cycle (K3 §7)", () => {
  it("offers the next step of each stage", () => {
    expect(proposalActions("draft", pPerms)).toEqual(["evaluateCost", "cancel"]);
    expect(proposalActions("trial_documented", pPerms)).toEqual(["trial", "sensory", "cancel"]);
    expect(proposalActions("chef_review", pPerms)).toEqual(["chef", "cancel"]);
    expect(proposalActions("approved", pPerms)).toEqual(["training", "publish", "cancel"]);
    expect(proposalActions("published", pPerms)).toEqual(["rollback", "extend"]);
    expect(proposalActions("published", { ...pPerms, rollback: false })).toEqual(["extend"]);
    expect(proposalActions("cfo_review", { ...pPerms, cfo: false, manage: false })).toEqual([]);
  });

  it("averages sensory scores against the pass score", () => {
    const scores = { taste: 4, texture: 3, appearance: 4, aroma: 3, consistency: 4 };

    expect(sensoryOverall(scores)).toBe(3.6);
    expect(sensoryPassed(scores)).toBe(true);
    expect(sensoryPassed(scores, 4)).toBe(false);
  });

  it("needs a note to reject and refuses a past publish date", () => {
    expect(decisionProblem("rejected", " ")).toBe("note");
    expect(decisionProblem("approved", "")).toBeNull();
    expect(publishDateProblem("2026-11-09", "2026-11-10")).toBe("past");
    expect(publishDateProblem("", "2026-11-10")).toBeNull();
  });
});
