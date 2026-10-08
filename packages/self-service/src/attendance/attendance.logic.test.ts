import { describe, expect, it } from "vitest";

import { formatMinutes, zonedClock, zonedDay, zonedIso } from "@onsetway/app-kit";

import {
  buildSchedule,
  buildSettingsPatch,
  bulkAssignSchema,
  bulkEstimate,
  correctionSchema,
  decisionActions,
  defaultStandardMinutes,
  isOvernight,
  isValidIpEntry,
  mapSummary,
  mapTemplate,
  outsideGeofence,
  punchAttempt,
  punchButtons,
  settingsFormSchema,
  settingsToForm,
  shiftLengthMinutes,
  templateFormSchema,
  templateToForm,
  toCorrectionRequest,
  toTemplateRequest,
  weekDays,
  weekStart,
} from "./attendance-logic";

import type { BranchSettingsDto, ShiftAssignment, ShiftTemplateDto } from "./attendance.types";

const settingsDto = (over: Partial<BranchSettingsDto> = {}): BranchSettingsDto => ({
  branch_id: "b1",
  configured: true,
  check_in_mode: "ip_or_gps",
  allowed_ips: ["212.34.10.5"],
  center_lat: "31.950000",
  center_lng: "35.910000",
  radius_meters: 100,
  accuracy_margin_meters: 20,
  late_grace_minutes: 10,
  early_leave_grace_minutes: 5,
  default_standard_minutes: 480,
  weekly_off_days: [5],
  overtime_min_threshold_minutes: 15,
  normal_day_multiplier: "1.50",
  weekly_off_multiplier: "2.00",
  public_holiday_multiplier: "2.00",
  updated_by: "u1",
  updated_at: "2026-10-01T08:00:00.000Z",
  ...over,
});

const templateDto: ShiftTemplateDto = {
  id: "t1",
  branch_id: "b1",
  name: "Night",
  start_time: "22:00:00",
  end_time: "06:00:00",
  days_of_week: [4, 0, 6],
  standard_minutes: 450,
  break_type: "unpaid",
  break_max_minutes: 30,
  late_grace_minutes: null,
  early_leave_grace_minutes: null,
  is_active: true,
  created_by: "u1",
  created_at: "2026-10-01T08:00:00.000Z",
  updated_at: null,
};

describe("branch time", () => {
  it("writes a wall-clock time with the branch's offset", () => {
    expect(zonedIso("2026-10-05", "18:30", "Asia/Amman")).toBe("2026-10-05T18:30:00+03:00");
    expect(zonedIso("2026-01-15", "08:00", "Europe/Berlin")).toBe("2026-01-15T08:00:00+01:00");
    expect(zonedIso("2026-07-15", "08:00", "UTC")).toBe("2026-07-15T08:00:00+00:00");
  });

  it("reads day and clock in the branch's zone (not the device's)", () => {
    expect(zonedDay("2026-10-05T22:30:00.000Z", "Asia/Amman")).toBe("2026-10-06");
    expect(zonedClock("2026-10-05T05:00:00.000Z", "Asia/Amman")).toBe("08:00");
  });

  it("formats minutes as hours and minutes", () => {
    expect(formatMinutes(565, "en")).toBe("9h 25m");
    expect(formatMinutes(480, "en")).toBe("8h");
    expect(formatMinutes(25, "en")).toBe("25m");
    expect(formatMinutes(null, "en")).toBe("—");
  });
});

describe("branch settings (§7)", () => {
  it("IP entries: single addresses and CIDR ranges", () => {
    expect(isValidIpEntry("212.34.10.5")).toBe(true);
    expect(isValidIpEntry("212.34.10.0/24")).toBe(true);
    expect(isValidIpEntry("2001:db8::/32")).toBe(true);
    expect(isValidIpEntry("300.1.1.1")).toBe(false);
    expect(isValidIpEntry("10.0.0.0/33")).toBe(false);
    expect(isValidIpEntry("cafe wifi")).toBe(false);
  });

  it("what is required follows the punch method", () => {
    const base = settingsToForm(settingsDto());

    expect(settingsFormSchema.safeParse(base).success).toBe(true);
    expect(settingsFormSchema.safeParse({ ...base, mode: "ip", ips: [] }).success).toBe(false);
    expect(settingsFormSchema.safeParse({ ...base, mode: "gps", ips: [], lat: "" }).success).toBe(false);
    expect(settingsFormSchema.safeParse({ ...base, mode: "ip", lat: "", lng: "" }).success).toBe(true);
    expect(settingsFormSchema.safeParse({ ...base, normalMultiplier: "0.5" }).success).toBe(false);
  });

  it("PUT sends only what changed; the first save sends everything", () => {
    const dto = settingsDto();
    const values = settingsToForm(dto);

    expect(buildSettingsPatch(dto, values)).toEqual({});
    expect(buildSettingsPatch(dto, { ...values, lateGrace: "15", weeklyOff: [5, 6], ips: [{ value: "212.34.10.0/24" }] })).toEqual({
      late_grace_minutes: 15,
      weekly_off_days: [5, 6],
      allowed_ips: ["212.34.10.0/24"],
    });

    const first = buildSettingsPatch(settingsDto({ configured: false }), values);

    expect(Object.keys(first)).toEqual(
      expect.arrayContaining(["check_in_mode", "allowed_ips", "late_grace_minutes", "weekly_off_days", "normal_day_multiplier"]),
    );
  });
});

describe("shift templates (§8)", () => {
  it("night shifts end the next day", () => {
    const template = mapTemplate(templateDto);

    expect(template).toMatchObject({ start: "22:00", end: "06:00", overnight: true, days: [0, 4, 6] });
    expect(isOvernight("08:00", "16:00")).toBe(false);
    expect(shiftLengthMinutes("22:00", "06:00")).toBe(480);
  });

  it("default required time = length minus unpaid break", () => {
    expect(defaultStandardMinutes("08:00", "16:00", "unpaid", 30)).toBe(450);
    expect(defaultStandardMinutes("08:00", "16:00", "paid", 30)).toBe(480);
  });

  it("validates times, days and required time", () => {
    const values = templateToForm(null, "b1");

    expect(templateFormSchema.safeParse({ ...values, name: "Morning" }).success).toBe(true);
    expect(templateFormSchema.safeParse({ ...values, name: "Morning", end: "08:00" }).success).toBe(false);
    expect(templateFormSchema.safeParse({ ...values, name: "Morning", days: [] }).success).toBe(false);
    expect(templateFormSchema.safeParse({ ...values, name: "Morning", standardMinutes: "600" }).success).toBe(false);
  });

  it("create sends the branch; edit sends only changes (clearing grace → null)", () => {
    expect(toTemplateRequest({ ...templateToForm(null, "b1"), name: " Morning " }, null)).toMatchObject({
      branch_id: "b1",
      name: "Morning",
      start_time: "08:00",
      end_time: "16:00",
      break_type: "unpaid",
      break_max_minutes: 30,
    });

    const template = { ...mapTemplate(templateDto), lateGrace: 10 };

    expect(toTemplateRequest(templateToForm(template), template)).toEqual({});
    expect(toTemplateRequest({ ...templateToForm(template), lateGrace: "", active: false }, template)).toEqual({
      late_grace_minutes: null,
      is_active: false,
    });
  });
});

describe("schedule (§8)", () => {
  it("weeks start on Saturday", () => {
    expect(weekStart("2026-10-07")).toBe("2026-10-03");
    expect(weekStart("2026-10-03")).toBe("2026-10-03");
    expect(weekDays("2026-10-03")).toHaveLength(7);
    expect(weekDays("2026-10-03")[6]).toBe("2026-10-09");
  });

  it("one row per employee, shifts per day", () => {
    const shift = (id: string, employeeId: string, name: string, day: string): ShiftAssignment => ({
      id,
      employeeId,
      employeeCode: employeeId,
      employeeName: name,
      branchId: "b1",
      templateId: "t1",
      templateName: "Morning",
      workDate: day,
      startAt: `${day}T05:00:00.000Z`,
      endAt: `${day}T13:00:00.000Z`,
    });

    const rows = buildSchedule(
      [shift("a1", "e2", "Sara", "2026-10-04"), shift("a2", "e1", "Ahmad", "2026-10-04")],
      [{ id: "e3", code: "E3", name: "Omar" }],
      "en",
    );

    expect(rows.map((row) => row.employeeName)).toEqual(["Ahmad", "Omar", "Sara"]);
    expect(rows[0]?.cells["2026-10-04"]?.map((a) => a.id)).toEqual(["a2"]);
    expect(rows[1]?.cells).toEqual({});
  });

  it("bulk: up to 62 days, counted on the template's days", () => {
    expect(bulkAssignSchema.safeParse({ employeeIds: ["e1"], templateId: "t1", from: "2026-10-01", to: "2026-12-15" }).success).toBe(false);
    expect(bulkAssignSchema.safeParse({ employeeIds: [], templateId: "t1", from: "2026-10-01", to: "2026-10-02" }).success).toBe(false);
    // 2026-10-03 (Sat) … 2026-10-09 (Fri): Sat, Sun, Thu
    expect(bulkEstimate({ employeeIds: ["e1", "e2"], from: "2026-10-03", to: "2026-10-09" }, [6, 0, 4])).toBe(6);
  });
});

describe("punching (§9)", () => {
  it("only the allowed buttons, the main one first", () => {
    expect(punchButtons(["check_out", "break_start"])).toEqual([
      { direction: "break_start", primary: false },
      { direction: "check_out", primary: true },
    ]);
    expect(punchButtons(["check_in"])).toEqual([{ direction: "check_in", primary: true }]);
    expect(punchButtons(["break_end"])).toEqual([{ direction: "break_end", primary: true }]);
  });

  it("a retry of the same punch keeps its id; another punch gets a new one", () => {
    let n = 0;
    const make = () => `id-${++n}`;
    const first = punchAttempt(null, "check_in", make);

    expect(punchAttempt(first, "check_in", make)).toBe(first);
    expect(punchAttempt(first, "check_out", make).id).toBe("id-2");
  });

  it("reads how far away the employee was", () => {
    const error = { isAxiosError: true, response: { status: 422, data: { code: "OUTSIDE_GEOFENCE", distance_meters: 340.4, allowed_meters: 120 } } };

    expect(outsideGeofence(error)).toEqual({ distance: 340, allowed: 120 });
    expect(outsideGeofence(new Error("x"))).toBeNull();
  });
});

describe("corrections, summaries, decisions (§10–§11)", () => {
  it("up to 7 days back, not in the future (unless allowed further back)", () => {
    const today = "2026-10-07";
    const base = { workDate: "2026-10-05", direction: "check_out" as const, time: "18:30", nextDay: false, reason: "Forgot", checkInId: "" };

    expect(correctionSchema(today, false).safeParse(base).success).toBe(true);
    expect(correctionSchema(today, false).safeParse({ ...base, workDate: "2026-09-29" }).success).toBe(false);
    expect(correctionSchema(today, true).safeParse({ ...base, workDate: "2026-09-29" }).success).toBe(true);
    expect(correctionSchema(today, false).safeParse({ ...base, workDate: "2026-10-08" }).success).toBe(false);
    expect(correctionSchema(today, false).safeParse({ ...base, reason: " " }).success).toBe(false);
  });

  it("the request carries the branch offset; next morning moves the day", () => {
    const zoned = (day: string, time: string) => zonedIso(day, time, "Asia/Amman");
    const base = { workDate: "2026-10-05", direction: "check_out" as const, time: "01:30", nextDay: true, reason: " Night shift ", checkInId: "c1" };

    expect(toCorrectionRequest(base, zoned)).toEqual({
      work_date: "2026-10-05",
      requested_direction: "check_out",
      requested_time: "2026-10-06T01:30:00+03:00",
      reason: "Night shift",
      check_in_id: "c1",
    });
    expect(toCorrectionRequest({ ...base, nextDay: false, checkInId: "" }, zoned)).not.toHaveProperty("check_in_id");
  });

  it("flags make a day need review", () => {
    const summary = mapSummary({
      employee_id: "e1",
      employee_code: "EMP-1",
      employee_full_name: "Ahmad",
      branch_id: "b1",
      work_date: "2026-10-05",
      shift_assignment_id: null,
      planned_start_at: null,
      planned_end_at: null,
      first_check_in_at: "2026-10-05T05:25:00.000Z",
      last_check_out_at: null,
      standard_minutes: 450,
      worked_minutes: 0,
      break_minutes: 0,
      deducted_break_minutes: 0,
      net_minutes: 0,
      late_minutes: 25,
      early_leave_minutes: 0,
      overtime_minutes: 0,
      day_type: "normal_day",
      status: "flagged_for_review",
      flags: ["missing_check_out"],
      computed_at: "2026-10-05T20:00:00.000Z",
    });

    expect(summary).toMatchObject({ key: "e1:2026-10-05", flagged: true, late: 25 });
  });

  it("nobody decides on their own request", () => {
    expect(decisionActions({ status: "pending_approval", employeeId: "e1" }, true, "e2")).toEqual({ approve: true, reject: true, own: false });
    expect(decisionActions({ status: "pending_approval", employeeId: "e1" }, true, "e1")).toEqual({ approve: false, reject: false, own: true });
    expect(decisionActions({ status: "approved", employeeId: "e1" }, true, "e2")).toEqual({ approve: false, reject: false, own: false });
    expect(decisionActions({ status: "pending_approval", employeeId: "e1" }, false, "e2")).toEqual({ approve: false, reject: false, own: false });
  });
});
