import { afterEach, describe, expect, it, vi } from "vitest";

const get = vi.hoisted(() => vi.fn());

vi.mock("@onsetway/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@onsetway/api-client")>()),
  getApiClient: () => ({ get }),
}));

import { listMyAssignments } from "./attendance.api";

afterEach(() => {
  get.mockReset();
});

describe("listMyAssignments (staff addendum §2)", () => {
  it("my own shifts — only date_from / date_to, never an employee or branch", async () => {
    get.mockResolvedValue({ data: [] });

    await listMyAssignments({ from: "2026-10-12", to: "2026-10-25" });

    expect(get).toHaveBeenCalledWith("/attendance/me/shift-assignments", {
      params: { date_from: "2026-10-12", date_to: "2026-10-25" },
    });
  });

  it("same rows as the manager list", async () => {
    get.mockResolvedValue({
      data: [
        {
          id: "a1",
          employee_id: "e1",
          employee_code: "EMP-1",
          employee_full_name: "Ahmad",
          branch_id: "b1",
          shift_template_id: "t1",
          shift_template_name: "Morning",
          work_date: "2026-10-13",
          planned_start_at: "2026-10-13T05:00:00.000Z",
          planned_end_at: "2026-10-13T13:00:00.000Z",
        },
      ],
    });

    const [row] = await listMyAssignments({ from: "2026-10-12", to: "2026-10-25" });

    expect(row).toMatchObject({ id: "a1", workDate: "2026-10-13", startAt: "2026-10-13T05:00:00.000Z" });
  });
});
