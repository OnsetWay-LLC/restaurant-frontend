import { describe, expect, it } from "vitest";

import {
  currentStep,
  mapApproval,
  mapInboxItem,
  mapPolicy,
  notApproverDetails,
  pastRounds,
  policyFor,
  policyFormSchema,
  policyFormValues,
  toPutPolicy,
} from "./approvals-logic";

import type { ApprovalPolicyDto, DocumentApprovalDto } from "./approvals.types";

const policyDto = (over: Partial<ApprovalPolicyDto> = {}): ApprovalPolicyDto => ({
  id: "p1",
  document_type: "inv_voucher",
  voucher_type_id: null,
  requires_approval: true,
  levels: [
    { level_no: 2, name: "Finance", role_codes: ["ACCOUNTANT"], users: [] },
    { level_no: 1, name: "Branch manager", role_codes: [], users: [{ id: "u2", full_name: "Sara" }] },
  ],
  ...over,
});

describe("approval settings (APR §2)", () => {
  it("levels in order, people with names (ids only when the server sends no names)", () => {
    const policy = mapPolicy(policyDto());

    expect(policy.levels.map((level) => level.name)).toEqual(["Branch manager", "Finance"]);
    expect(policy.levels[0]?.users).toEqual([{ id: "u2", name: "Sara" }]);
    expect(mapPolicy(policyDto({ levels: [{ name: "L", role_codes: [], user_ids: ["u9"] }] })).levels[0]?.users).toEqual([{ id: "u9", name: "—" }]);
  });

  it("a voucher type's own setting wins over the general one", () => {
    const general = mapPolicy(policyDto());
    const own = mapPolicy(policyDto({ id: "p2", voucher_type_id: "kitchen" }));
    const transfers = mapPolicy(policyDto({ id: "p3", document_type: "trf_transfer" }));

    expect(policyFor([general, own], "inv_voucher", "kitchen")?.id).toBe("p2");
    expect(policyFor([general, own], "inv_voucher", "waste")?.id).toBe("p1");
    expect(policyFor([general], "inv_stock_count")).toBeNull();
    expect(policyFor([transfers], "trf_transfer")?.id).toBe("p3");
  });

  it("form: each level needs a name and a role or person; no approval needs no levels", () => {
    const level = { name: "Finance", roleCodes: ["ACCOUNTANT"], userIds: [] };
    const ok = { requiresApproval: true, notes: "", levels: [level] };

    expect(policyFormSchema.safeParse(ok).success).toBe(true);
    expect(policyFormSchema.safeParse({ ...ok, levels: [] }).success).toBe(false);
    expect(policyFormSchema.safeParse({ ...ok, levels: [{ ...level, roleCodes: [] }] }).success).toBe(false);
    expect(policyFormSchema.safeParse({ ...ok, levels: [{ ...level, name: " " }] }).success).toBe(false);
    expect(policyFormSchema.safeParse({ ...ok, levels: Array(6).fill(level) }).success).toBe(false);
    expect(policyFormSchema.safeParse({ requiresApproval: false, notes: "", levels: [] }).success).toBe(true);
  });

  it("PUT body: no levels for no approval; voucher type only for vouchers", () => {
    const values = policyFormValues(mapPolicy(policyDto()));

    expect(toPutPolicy("inv_voucher", "kitchen", { ...values, notes: "  " })).toEqual({
      document_type: "inv_voucher",
      voucher_type_id: "kitchen",
      requires_approval: true,
      levels: [
        { name: "Branch manager", role_codes: [], user_ids: ["u2"] },
        { name: "Finance", role_codes: ["ACCOUNTANT"], user_ids: [] },
      ],
    });
    expect(toPutPolicy("trf_transfer", "kitchen", { ...values, requiresApproval: false, notes: "x" })).toEqual({
      document_type: "trf_transfer",
      voucher_type_id: null,
      requires_approval: false,
      notes: "x",
      levels: [],
    });
    expect(policyFormValues(null).levels).toHaveLength(1);
  });
});

describe("approval path on a document (APR §4)", () => {
  const dto: DocumentApprovalDto = {
    mode: "policy",
    requires_approval: true,
    round_no: 2,
    total_levels: 2,
    current_level: 2,
    levels: [
      {
        level_no: 1,
        name: "Branch manager",
        role_codes: [],
        users: [],
        status: "signed",
        signature: { full_name: "Sara", round_no: 2, level_no: 1, decision: "approved", signed_at: "2026-10-28T09:00:00Z" },
      },
      { level_no: 2, name: "Finance", role_codes: ["ACCOUNTANT"], users: [], status: "pending", signature: null },
    ],
    history: [
      { full_name: "Omar", round_no: 1, level_no: 2, decision: "rejected", reason: "Wrong qty" },
      { full_name: "Sara", round_no: 1, level_no: 1, decision: "approved" },
      { full_name: "Sara", round_no: 2, level_no: 1, decision: "approved" },
    ],
  };

  it("levels with their state, the step under way", () => {
    const approval = mapApproval(dto);

    expect(approval?.levels.map((level) => level.state)).toEqual(["signed", "waiting"]);
    expect(approval?.levels[0]?.signature?.userName).toBe("Sara");
    expect(currentStep(approval)).toEqual({ levelNo: 2, totalLevels: 2, name: "Finance" });
    expect(currentStep(mapApproval({ ...dto, mode: "permission" }))).toBeNull();
    expect(mapApproval(null)).toBeNull();
  });

  it("earlier rounds kept, each rejection starting a new one", () => {
    const rounds = pastRounds(mapApproval(dto)!);

    expect(rounds).toHaveLength(1);
    expect(rounds[0]?.roundNo).toBe(1);
    expect(rounds[0]?.signatures.map((s) => [s.userName, s.decision, s.note])).toEqual([
      ["Sara", "approved", null],
      ["Omar", "rejected", "Wrong qty"],
    ]);
  });

  it("inbox row, and who can sign when I can't", () => {
    expect(
      mapInboxItem({
        document_type: "inv_stock_count",
        document_id: "c1",
        document_number: "CNT-1",
        branch: { name: "Main" },
        created_by: { full_name: "Ali" },
        level_no: 1,
        total_levels: 3,
        level_name: null,
      }),
    ).toMatchObject({ branchName: "Main", createdBy: "Ali", submittedBy: null, levelNo: 1, totalLevels: 3 });

    const error = {
      isAxiosError: true,
      response: { status: 403, data: { code: "NOT_AN_APPROVER", level_name: "Finance", role_codes: ["ACCOUNTANT"], user_ids: [] } },
    };

    expect(notApproverDetails(error)).toEqual({ levelName: "Finance", roleCodes: ["ACCOUNTANT"], userIds: [] });
    expect(notApproverDetails(new Error("x"))).toBeNull();
  });
});
