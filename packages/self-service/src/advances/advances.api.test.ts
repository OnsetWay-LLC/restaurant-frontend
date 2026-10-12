import { afterEach, describe, expect, it, vi } from "vitest";

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());

vi.mock("@onsetway/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@onsetway/api-client")>()),
  getApiClient: () => ({ get, post }),
}));

import {
  cancelAdvance,
  createAdvance,
  disburseAdvance,
  hrApproveAdvance,
  listAdvances,
  listMyAdvances,
  managerApproveAdvance,
  recordRepayment,
  rejectAdvance,
} from "./advances.api";

const advance = {
  id: "a1",
  request_number: "ADV-000001",
  employee_id: "e1",
  employee_code: "EMP-1",
  employee_full_name: "Ahmad",
  branch_id: "b1",
  amount: "100.0000",
  reason: "x",
  needed_by: null,
  status: "pending_manager",
  plan_type: null,
  installments_count: null,
  first_due_month: null,
  remaining_balance: "100.0000",
  created_at: "2026-10-01T00:00:00Z",
};

afterEach(() => {
  get.mockReset();
  post.mockReset();
});

/*
 * The contract (HR v1.2 §2) to the letter:
 * paths, query fields and bodies.
 */
describe("advances API", () => {
  it("lists with the contract's query only", async () => {
    get.mockResolvedValue({ data: { items: [advance], total: 1, page: 1, limit: 20 } });

    await listAdvances({ branchId: "b1", status: "pending_hr", page: 2, limit: 20 });
    expect(get).toHaveBeenLastCalledWith("/employee-advances/requests", {
      params: { branch_id: "b1", employee_id: undefined, status: "pending_hr", page: 2, limit: 20 },
    });

    await listMyAdvances({ page: 1, limit: 50 });
    expect(get).toHaveBeenLastCalledWith("/employee-advances/me/requests", { params: { status: undefined, page: 1, limit: 50 } });
  });

  it("creates (for me, or on behalf)", async () => {
    post.mockResolvedValue({ data: advance });

    await createAdvance({ amount: 150, reason: "Car", employee_id: "e2" });
    expect(post).toHaveBeenLastCalledWith("/employee-advances/requests", { amount: 150, reason: "Car", employee_id: "e2" });
  });

  it("each action on its own path, with its body", async () => {
    post.mockResolvedValue({ data: advance });

    await managerApproveAdvance("a1", "OK");
    expect(post).toHaveBeenLastCalledWith("/employee-advances/requests/a1/actions/manager-approve", { note: "OK" });

    await managerApproveAdvance("a1");
    expect(post).toHaveBeenLastCalledWith("/employee-advances/requests/a1/actions/manager-approve", {});

    await hrApproveAdvance("a1", { plan_type: "installments", installments_count: 3, first_due_month: "2026-10" });
    expect(post).toHaveBeenLastCalledWith("/employee-advances/requests/a1/actions/hr-approve", { plan_type: "installments", installments_count: 3, first_due_month: "2026-10" });

    await rejectAdvance("a1", "Too much");
    expect(post).toHaveBeenLastCalledWith("/employee-advances/requests/a1/actions/reject", { reason: "Too much" });

    await cancelAdvance("a1");
    expect(post).toHaveBeenLastCalledWith("/employee-advances/requests/a1/actions/cancel", undefined);

    await disburseAdvance("a1", { account_id: "acc1", reference: "Till" });
    expect(post).toHaveBeenLastCalledWith("/employee-advances/requests/a1/actions/disburse", { account_id: "acc1", reference: "Till" });
  });

  it("a cash repayment carries the Idempotency-Key header", async () => {
    post.mockResolvedValue({ data: advance });

    await recordRepayment("a1", { amount: 20, account_id: "acc1" }, "key-1");
    expect(post).toHaveBeenLastCalledWith("/employee-advances/requests/a1/repayments", { amount: 20, account_id: "acc1" }, { headers: { "Idempotency-Key": "key-1" } });
  });
});
