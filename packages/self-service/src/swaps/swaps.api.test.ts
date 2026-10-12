import { afterEach, describe, expect, it, vi } from "vitest";

const get = vi.hoisted(() => vi.fn());

vi.mock("@onsetway/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@onsetway/api-client")>()),
  getApiClient: () => ({ get }),
}));

import { listSwapCandidates } from "./swaps.api";

afterEach(() => {
  get.mockReset();
});

describe("listSwapCandidates (staff addendum §1)", () => {
  it("asks for one shift of mine — only shift_assignment_id", async () => {
    get.mockResolvedValue({ data: { shift_assignment_id: "a1", candidates: [] } });

    await listSwapCandidates("a1");

    expect(get).toHaveBeenCalledWith("/hr/shift-swap-requests/candidates", { params: { shift_assignment_id: "a1" } });
  });

  it("returns the mapped colleagues", async () => {
    get.mockResolvedValue({
      data: {
        shift_assignment_id: "a1",
        candidates: [
          { employee_id: "sara", full_name: "Sara Nabil", employee_code: "EMP-0002", position_title: "Cashier", busy_at_my_shift: true, shifts: [] },
        ],
      },
    });

    expect(await listSwapCandidates("a1")).toEqual([
      { id: "sara", name: "Sara Nabil", code: "EMP-0002", position: "Cashier", busy: true, shifts: [] },
    ]);
  });
});
