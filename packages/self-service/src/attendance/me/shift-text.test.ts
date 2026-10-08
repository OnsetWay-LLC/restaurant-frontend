import { describe, expect, it } from "vitest";

import { mapAssignment } from "../attendance-logic";

import type { ShiftAssignmentDto } from "../attendance.types";

import { shiftText } from "./shift-text";

const t = (key: string, values?: Record<string, unknown>) => `${key}${values ? JSON.stringify(values) : ""}`;

const strip = (value: string) => value.replace(/[⁨⁩]/g, "");

describe("today's shift line", () => {
  const shift = { startAt: "2026-10-08T05:00:00Z", endAt: "2026-10-08T13:00:00Z" };

  it("name + times when the server sends the template name", () => {
    expect(strip(shiftText({ ...shift, templateName: "Morning" }, "Asia/Amman", "en-GB", t))).toBe(
      'today.shift{"name":"Morning","from":"08:00","to":"16:00"}',
    );
  });

  it("times only when the name is missing — never «undefined»", () => {
    const text = strip(shiftText({ ...shift, templateName: "" }, "Asia/Amman", "en-GB", t));

    expect(text).toBe('today.shiftTime{"from":"08:00","to":"16:00"}');
    expect(text).not.toContain("undefined");
  });

  it("no shift today", () => {
    expect(shiftText(null, "Asia/Amman", "en-GB", t)).toBe("today.noShift");
  });

  it("me/today's assignment without shift_template_name maps to an empty name", () => {
    const dto = {
      id: "a1",
      employee_id: "e1",
      employee_code: "EMP-1",
      employee_full_name: "Sara",
      branch_id: "b1",
      shift_template_id: "t1",
      work_date: "2026-10-08",
      planned_start_at: shift.startAt,
      planned_end_at: shift.endAt,
    } as ShiftAssignmentDto;

    expect(mapAssignment(dto).templateName).toBe("");
  });
});
