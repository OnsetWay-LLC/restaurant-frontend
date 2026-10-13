import {
  z,
} from "zod";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  addDays,
  daysBetween,
} from "@onsetway/app-kit";

import {
  CHECK_IN_MODES,
  type BranchSettingsDto,
  type CheckInDto,
  type CheckInMode,
  type Correction,
  type CorrectionDto,
  type CorrectionRequestDto,
  type DailySummary,
  type DailySummaryDto,
  type DecisionStatus,
  type MeToday,
  type MeTodayDto,
  type Overtime,
  type OvertimeDto,
  type Punch,
  type PunchDirection,
  type ShiftAssignment,
  type ShiftAssignmentDto,
  type ShiftTemplate,
  type ShiftTemplateDto,
  type ShiftTemplateRequestDto,
  type UpdateBranchSettingsDto,
} from "./attendance.types";

/*
 * ==========================================
 * ATTENDANCE LOGIC (v1.0 §7–§11)
 * ==========================================
 */

// ---------- mapping ----------
const hhmm = (time: string) => time.slice(0, 5);

export function mapTemplate(dto: ShiftTemplateDto): ShiftTemplate {
  return {
    id: dto.id,
    branchId: dto.branch_id,
    name: dto.name,
    start: hhmm(dto.start_time),
    end: hhmm(dto.end_time),
    overnight: isOvernight(dto.start_time, dto.end_time),
    days: [...(dto.days_of_week ?? [])].sort((a, b) => a - b),
    standardMinutes: dto.standard_minutes,
    breakType: dto.break_type,
    breakMaxMinutes: dto.break_max_minutes,
    lateGrace: dto.late_grace_minutes,
    earlyLeaveGrace: dto.early_leave_grace_minutes,
    active: dto.is_active,
  };
}

export function mapAssignment(dto: ShiftAssignmentDto): ShiftAssignment {
  return {
    id: dto.id,
    employeeId: dto.employee_id,
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    branchId: dto.branch_id,
    templateId: dto.shift_template_id,
    /*
     * me/today's assignment comes without the
     * template name on the live server.
     */
    templateName: dto.shift_template_name ?? "",
    workDate: dto.work_date,
    startAt: dto.planned_start_at,
    endAt: dto.planned_end_at,
  };
}

export function mapPunch(dto: CheckInDto): Punch {
  return {
    id: dto.id,
    employeeId: dto.employee_id,
    employeeCode: dto.employee_code ?? null,
    employeeName: dto.employee_full_name ?? null,
    branchId: dto.branch_id,
    workDate: dto.work_date,
    direction: dto.direction,
    method: dto.method,
    at: dto.occurred_at,
    verifiedBy: dto.verified_by,
    distance: dto.distance_meters,
    voided: Boolean(dto.voided_at),
  };
}

export function mapSummary(dto: DailySummaryDto): DailySummary {
  return {
    key: `${dto.employee_id}:${dto.work_date}`,
    employeeId: dto.employee_id,
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    branchId: dto.branch_id,
    workDate: dto.work_date,
    plannedStart: dto.planned_start_at,
    plannedEnd: dto.planned_end_at,
    firstIn: dto.first_check_in_at,
    lastOut: dto.last_check_out_at,
    standard: dto.standard_minutes,
    worked: dto.worked_minutes,
    breaks: dto.break_minutes,
    net: dto.net_minutes,
    late: dto.late_minutes,
    earlyLeave: dto.early_leave_minutes,
    overtime: dto.overtime_minutes,
    dayType: dto.day_type,
    flagged: dto.status === "flagged_for_review" || (dto.flags ?? []).length > 0,
    flags: dto.flags ?? [],
  };
}

export function mapToday(dto: MeTodayDto): MeToday {
  return {
    employee: { id: dto.employee.id, code: dto.employee.employee_code, name: dto.employee.full_name, branchId: dto.employee.branch_id },
    workDate: dto.work_date,
    state: dto.state,
    allowed: dto.allowed ?? [],
    mode: dto.check_in_mode,
    assignment: dto.assignment ? mapAssignment(dto.assignment) : null,
    punches: (dto.punches ?? []).map(mapPunch),
    summary: dto.summary ? mapSummary(dto.summary) : null,
  };
}

export function mapCorrection(dto: CorrectionDto): Correction {
  return {
    id: dto.id,
    employeeId: dto.employee_id,
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    branchId: dto.branch_id,
    checkInId: dto.check_in_id,
    workDate: dto.work_date,
    direction: dto.requested_direction,
    requestedTime: dto.requested_time,
    reason: dto.reason,
    status: dto.status,
    decidedAt: dto.decided_at,
    rejectionReason: dto.rejection_reason,
    createdBy: dto.created_by,
    createdAt: dto.created_at,
  };
}

export function mapOvertime(dto: OvertimeDto): Overtime {
  return {
    id: dto.id,
    employeeId: dto.employee_id,
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    branchId: dto.branch_id,
    workDate: dto.work_date,
    minutes: dto.overtime_minutes,
    dayType: dto.day_type,
    multiplier: dto.multiplier,
    status: dto.status,
    decidedAt: dto.decided_at,
    rejectionReason: dto.rejection_reason,
  };
}

// ---------- §7 branch settings ----------
const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

/*
 * "212.34.10.5" or "212.34.10.0/24" (IPv4),
 * or an IPv6 address / range.
 */
export function isValidIpEntry(value: string): boolean {
  const [ip, prefix, extra] = value.trim().split("/");

  if (extra !== undefined || !ip) return false;

  if (IPV4.test(ip)) {
    return prefix === undefined || (/^\d{1,2}$/.test(prefix) && Number(prefix) <= 32);
  }

  if (/^[0-9a-f:]+$/i.test(ip) && ip.includes(":")) {
    return prefix === undefined || (/^\d{1,3}$/.test(prefix) && Number(prefix) <= 128);
  }

  return false;
}

export const usesIp = (mode: CheckInMode) => mode !== "gps";

export const usesGps = (mode: CheckInMode) => mode !== "ip";

const WHOLE = /^\d+$/;
const MULTIPLIER = /^\d{1,2}(\.\d{1,2})?$/;
const COORD = /^-?\d{1,3}(\.\d{1,8})?$/;

export const settingsFormSchema = z
  .object({
    mode: z.enum(CHECK_IN_MODES),
    ips: z.array(z.object({ value: z.string() })),
    lat: z.string().trim(),
    lng: z.string().trim(),
    radius: z.string().trim(),
    accuracy: z.string().trim(),
    lateGrace: z.string().trim(),
    earlyGrace: z.string().trim(),
    standardMinutes: z.string().trim(),
    weeklyOff: z.array(z.number().int().min(0).max(6)),
    overtimeThreshold: z.string().trim(),
    normalMultiplier: z.string().trim(),
    offMultiplier: z.string().trim(),
    holidayMultiplier: z.string().trim(),
  })
  .superRefine((v, context) => {
    const issue = (path: (string | number)[], message: string) => context.addIssue({ code: "custom", path, message });

    if (usesIp(v.mode)) {
      if (v.ips.length === 0) issue(["ips"], "settings.errors.ipsRequired");
      v.ips.forEach((ip, index) => {
        if (!isValidIpEntry(ip.value)) issue(["ips", index, "value"], "settings.errors.ipInvalid");
      });
    }

    if (usesGps(v.mode)) {
      const lat = Number(v.lat);
      const lng = Number(v.lng);

      if (!COORD.test(v.lat) || Math.abs(lat) > 90) issue(["lat"], "settings.errors.latInvalid");
      if (!COORD.test(v.lng) || Math.abs(lng) > 180) issue(["lng"], "settings.errors.lngInvalid");
      if (!WHOLE.test(v.radius) || Number(v.radius) < 10 || Number(v.radius) > 5000) issue(["radius"], "settings.errors.radiusInvalid");
      if (v.accuracy && (!WHOLE.test(v.accuracy) || Number(v.accuracy) > 500)) issue(["accuracy"], "settings.errors.accuracyInvalid");
    }

    for (const key of ["lateGrace", "earlyGrace", "overtimeThreshold"] as const) {
      if (!WHOLE.test(v[key]) || Number(v[key]) > 240) issue([key], "settings.errors.minutesInvalid");
    }

    if (!WHOLE.test(v.standardMinutes) || Number(v.standardMinutes) < 1 || Number(v.standardMinutes) > 1440) {
      issue(["standardMinutes"], "settings.errors.standardInvalid");
    }

    for (const key of ["normalMultiplier", "offMultiplier", "holidayMultiplier"] as const) {
      if (!MULTIPLIER.test(v[key]) || Number(v[key]) < 1) issue([key], "settings.errors.multiplierInvalid");
    }
  });

export type SettingsFormValues = z.infer<typeof settingsFormSchema>;

const str = (value: number | string | null | undefined) => (value === null || value === undefined ? "" : String(value));

const plain = (value: string | null | undefined) => (value === null || value === undefined || value === "" ? "" : String(Number(value)));

export function settingsToForm(dto: BranchSettingsDto): SettingsFormValues {
  return {
    mode: dto.check_in_mode ?? "ip_or_gps",
    ips: (dto.allowed_ips ?? []).map((value) => ({ value })),
    lat: plain(dto.center_lat),
    lng: plain(dto.center_lng),
    radius: str(dto.radius_meters ?? 100),
    accuracy: str(dto.accuracy_margin_meters ?? 20),
    lateGrace: str(dto.late_grace_minutes),
    earlyGrace: str(dto.early_leave_grace_minutes),
    standardMinutes: str(dto.default_standard_minutes),
    weeklyOff: [...(dto.weekly_off_days ?? [])].sort((a, b) => a - b),
    overtimeThreshold: str(dto.overtime_min_threshold_minutes),
    normalMultiplier: plain(dto.normal_day_multiplier),
    offMultiplier: plain(dto.weekly_off_multiplier),
    holidayMultiplier: plain(dto.public_holiday_multiplier),
  };
}

const sameList = (a: readonly (string | number)[], b: readonly (string | number)[]) =>
  a.length === b.length && [...a].sort().every((value, index) => value === [...b].sort()[index]);

/*
 * PUT is partial: only what changed. The
 * first save of a branch sends everything
 * (configured: false).
 */
export function buildSettingsPatch(dto: BranchSettingsDto, v: SettingsFormValues): UpdateBranchSettingsDto {
  const before = settingsToForm(dto);
  const all = !dto.configured;
  const patch: UpdateBranchSettingsDto = {};
  const changed = (key: Exclude<keyof SettingsFormValues, "ips" | "weeklyOff">) => all || before[key] !== v[key];
  const num = (value: string) => (value === "" ? null : Number(value));

  if (changed("mode")) patch.check_in_mode = v.mode;

  const ips = v.ips.map((ip) => ip.value.trim()).filter(Boolean);

  if (all || !sameList(ips, before.ips.map((ip) => ip.value))) patch.allowed_ips = ips;
  if (changed("lat")) patch.center_lat = num(v.lat);
  if (changed("lng")) patch.center_lng = num(v.lng);
  if (changed("radius")) patch.radius_meters = num(v.radius);
  if (changed("accuracy")) patch.accuracy_margin_meters = num(v.accuracy);
  if (changed("lateGrace")) patch.late_grace_minutes = Number(v.lateGrace);
  if (changed("earlyGrace")) patch.early_leave_grace_minutes = Number(v.earlyGrace);
  if (changed("standardMinutes")) patch.default_standard_minutes = Number(v.standardMinutes);
  if (all || !sameList(v.weeklyOff, before.weeklyOff)) patch.weekly_off_days = [...v.weeklyOff].sort((a, b) => a - b);
  if (changed("overtimeThreshold")) patch.overtime_min_threshold_minutes = Number(v.overtimeThreshold);
  if (changed("normalMultiplier")) patch.normal_day_multiplier = Number(v.normalMultiplier);
  if (changed("offMultiplier")) patch.weekly_off_multiplier = Number(v.offMultiplier);
  if (changed("holidayMultiplier")) patch.public_holiday_multiplier = Number(v.holidayMultiplier);

  if (!usesGps(v.mode) && all) {
    delete patch.center_lat;
    delete patch.center_lng;
  }

  return patch;
}

// ---------- §8 shift templates ----------
const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);

  return h * 60 + m;
};

/*
 * End before start = ends the next day.
 */
export function isOvernight(start: string, end: string): boolean {
  return toMinutes(hhmm(end)) < toMinutes(hhmm(start));
}

export function shiftLengthMinutes(start: string, end: string): number {
  const length = toMinutes(hhmm(end)) - toMinutes(hhmm(start));

  return length <= 0 ? length + 1440 : length;
}

/*
 * What the server fills when "standard" is
 * left empty: length − unpaid break.
 */
export function defaultStandardMinutes(start: string, end: string, breakType: "unpaid" | "paid", breakMax: number): number {
  return Math.max(0, shiftLengthMinutes(start, end) - (breakType === "unpaid" ? breakMax : 0));
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const templateFormSchema = z
  .object({
    branchId: z.string().min(1, "templates.form.branchRequired"),
    name: z.string().trim().min(1, "templates.form.nameRequired").max(60, "templates.form.tooLong"),
    start: z.string().regex(TIME, "templates.form.timeInvalid"),
    end: z.string().regex(TIME, "templates.form.timeInvalid"),
    days: z.array(z.number().int().min(0).max(6)).min(1, "templates.form.daysRequired"),
    standardMinutes: z.string().trim(),
    breakType: z.enum(["unpaid", "paid"]),
    breakMax: z.string().trim(),
    lateGrace: z.string().trim(),
    earlyGrace: z.string().trim(),
    active: z.boolean(),
  })
  .superRefine((v, context) => {
    const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

    if (TIME.test(v.start) && v.start === v.end) issue("end", "templates.form.sameTimes");
    if (v.breakMax && !WHOLE.test(v.breakMax)) issue("breakMax", "settings.errors.minutesInvalid");

    if (v.standardMinutes) {
      const length = TIME.test(v.start) && TIME.test(v.end) ? shiftLengthMinutes(v.start, v.end) : 1440;

      if (!WHOLE.test(v.standardMinutes) || Number(v.standardMinutes) < 1 || Number(v.standardMinutes) > length) {
        issue("standardMinutes", "templates.form.standardInvalid");
      }
    }

    for (const key of ["lateGrace", "earlyGrace"] as const) {
      if (v[key] && (!WHOLE.test(v[key]) || Number(v[key]) > 240)) issue(key, "settings.errors.minutesInvalid");
    }
  });

export type TemplateFormValues = z.infer<typeof templateFormSchema>;

export function templateToForm(template: ShiftTemplate | null, branchId = ""): TemplateFormValues {
  return {
    branchId: template?.branchId ?? branchId,
    name: template?.name ?? "",
    start: template?.start ?? "08:00",
    end: template?.end ?? "16:00",
    days: template?.days ?? [0, 1, 2, 3, 4, 6],
    standardMinutes: template ? String(template.standardMinutes) : "",
    breakType: template?.breakType ?? "unpaid",
    breakMax: template ? String(template.breakMaxMinutes) : "30",
    lateGrace: str(template?.lateGrace),
    earlyGrace: str(template?.earlyLeaveGrace),
    active: template?.active ?? true,
  };
}

export function toTemplateRequest(v: TemplateFormValues, template: ShiftTemplate | null): ShiftTemplateRequestDto {
  const body: ShiftTemplateRequestDto = {};
  const before = template ? templateToForm(template) : null;
  const changed = (key: keyof TemplateFormValues) =>
    !before || (Array.isArray(v[key]) ? !sameList(v[key] as number[], before[key] as number[]) : before[key] !== v[key]);
  const optional = (value: string) => (value === "" ? null : Number(value));

  if (!template) body.branch_id = v.branchId;
  if (changed("name")) body.name = v.name.trim();
  if (changed("start")) body.start_time = v.start;
  if (changed("end")) body.end_time = v.end;
  if (changed("days")) body.days_of_week = [...v.days].sort((a, b) => a - b);
  if (changed("standardMinutes") && v.standardMinutes) body.standard_minutes = Number(v.standardMinutes);
  if (changed("breakType")) body.break_type = v.breakType;
  if (changed("breakMax") && v.breakMax) body.break_max_minutes = Number(v.breakMax);

  if (changed("lateGrace") && (template || v.lateGrace)) body.late_grace_minutes = optional(v.lateGrace);
  if (changed("earlyGrace") && (template || v.earlyGrace)) body.early_leave_grace_minutes = optional(v.earlyGrace);
  if (template && changed("active")) body.is_active = v.active;

  return body;
}

// ---------- §8 week grid ----------
/*
 * The week that holds `day`, starting on
 * `firstDay` (0 = Sunday … 6 = Saturday).
 */
export function weekStart(day: string, firstDay = 6): string {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

  return addDays(day, -((weekday - firstDay + 7) % 7));
}

export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function weekdayOf(day: string): number {
  const [y, m, d] = day.split("-").map(Number);

  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export interface ScheduleRow {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  cells: Record<string, ShiftAssignment[]>;
}

/*
 * One row per employee (by name), one cell
 * per day. Employees without shifts that
 * week still get a row when passed in.
 */
export function buildSchedule(
  assignments: readonly ShiftAssignment[],
  employees: readonly { id: string; code: string; name: string }[],
  locale: string,
): ScheduleRow[] {
  const rows = new Map<string, ScheduleRow>();

  for (const employee of employees) {
    rows.set(employee.id, { employeeId: employee.id, employeeCode: employee.code, employeeName: employee.name, cells: {} });
  }

  for (const assignment of assignments) {
    const row =
      rows.get(assignment.employeeId) ??
      { employeeId: assignment.employeeId, employeeCode: assignment.employeeCode, employeeName: assignment.employeeName, cells: {} };

    (row.cells[assignment.workDate] ??= []).push(assignment);
    rows.set(assignment.employeeId, row);
  }

  for (const row of rows.values()) {
    for (const list of Object.values(row.cells)) list.sort((a, b) => a.startAt.localeCompare(b.startAt));
  }

  return [...rows.values()].sort((a, b) => a.employeeName.localeCompare(b.employeeName, locale));
}

export const MAX_RANGE_DAYS = 62;

export const bulkAssignSchema = z
  .object({
    employeeIds: z.array(z.string()).min(1, "schedule.bulk.employeesRequired"),
    templateId: z.string().min(1, "schedule.bulk.templateRequired"),
    from: z.string().min(1, "schedule.bulk.fromRequired"),
    to: z.string().min(1, "schedule.bulk.toRequired"),
  })
  .superRefine((v, context) => {
    if (!v.from || !v.to) return;

    const days = daysBetween(v.from, v.to);

    if (days < 0) context.addIssue({ code: "custom", path: ["to"], message: "schedule.bulk.toBeforeFrom" });
    else if (days + 1 > MAX_RANGE_DAYS) context.addIssue({ code: "custom", path: ["to"], message: "schedule.bulk.tooLong" });
  });

export type BulkAssignValues = z.infer<typeof bulkAssignSchema>;

/*
 * How many shifts a bulk run would try to
 * make: the template's days in the range ×
 * employees (before skips).
 */
export function bulkEstimate(v: Pick<BulkAssignValues, "employeeIds" | "from" | "to">, templateDays: readonly number[]): number {
  if (!v.from || !v.to || daysBetween(v.from, v.to) < 0) return 0;

  let days = 0;

  for (let day = v.from; day <= v.to; day = addDays(day, 1)) {
    if (templateDays.includes(weekdayOf(day))) days += 1;
  }

  return days * v.employeeIds.length;
}

// ---------- §9 punches ----------
export const PUNCH_ORDER: PunchDirection[] = ["check_in", "break_start", "break_end", "check_out"];

/*
 * Only what the server allows, in a steady
 * order (the main action first).
 */
export function punchButtons(allowed: readonly PunchDirection[]): { direction: PunchDirection; primary: boolean }[] {
  const list = PUNCH_ORDER.filter((direction) => allowed.includes(direction));
  const main = list.includes("check_in") ? "check_in" : list.includes("break_end") ? "break_end" : list.includes("check_out") ? "check_out" : list[0];

  return list.map((direction) => ({ direction, primary: direction === main }));
}

/*
 * «My day» on Home: the four punches in
 * order. Done = a kept punch of that kind
 * (its latest time); the step due now = the
 * first one not done yet that the server
 * allows (falls back to the main allowed
 * punch, e.g. a second check-in); a break the
 * day went past without = skipped. `others`
 * are the other punches allowed right now
 * (check out without a break).
 */
export type JourneyStatus = "done" | "current" | "upcoming" | "skipped";

export interface JourneyStep {
  direction: PunchDirection;
  status: JourneyStatus;
  at: string | null;
}

export function dayJourney(
  me: Pick<MeToday, "allowed" | "punches">,
): { steps: JourneyStep[]; current: PunchDirection | null; others: PunchDirection[] } {
  const kept = me.punches.filter((punch) => !punch.voided);

  const latest = (direction: PunchDirection): string | null =>
    kept
      .filter((punch) => punch.direction === direction)
      .map((punch) => punch.at)
      .sort()
      .reverse()[0] ?? null;

  const buttons = punchButtons(me.allowed);

  const current =
    PUNCH_ORDER.find((direction) => me.allowed.includes(direction) && latest(direction) === null) ??
    buttons.find((button) => button.primary)?.direction ??
    null;

  const checkedOut = latest("check_out") !== null && current === null;

  const steps = PUNCH_ORDER.map((direction): JourneyStep => {
    const at = latest(direction);

    if (direction === current) {
      return { direction, status: "current", at };
    }

    if (at !== null) {
      return { direction, status: "done", at };
    }

    const passed =
      checkedOut ||
      (current !== null && PUNCH_ORDER.indexOf(direction) < PUNCH_ORDER.indexOf(current));

    return { direction, status: passed ? "skipped" : "upcoming", at };
  });

  return {
    steps,
    current,
    others: buttons.map((button) => button.direction).filter((direction) => direction !== current),
  };
}

export function newClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;

    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/*
 * A punch keeps its client id until it gets
 * a definite answer, so a retry after a lost
 * reply never makes a second punch.
 */
export function punchAttempt(
  pending: { direction: PunchDirection; id: string } | null,
  direction: PunchDirection,
  makeId: () => string = newClientId,
): { direction: PunchDirection; id: string } {
  return pending && pending.direction === direction ? pending : { direction, id: makeId() };
}

/*
 * Network failures (no answer) keep the
 * attempt for a retry; a server answer ends it.
 */
export function isLostReply(error: unknown): boolean {
  return toApiError(error).kind === "network";
}

export function outsideGeofence(error: unknown): { distance: number; allowed: number } | null {
  const apiError = toApiError(error);

  if (apiError.code !== "OUTSIDE_GEOFENCE") return null;

  return {
    distance: Math.round(Number(apiError.data?.distance_meters ?? 0)),
    allowed: Math.round(Number(apiError.data?.allowed_meters ?? 0)),
  };
}

// ---------- §10 corrections ----------
export const CORRECTION_WINDOW_DAYS = 7;

export function correctionSchema(today: string, overrideWindow: boolean) {
  return z
    .object({
      workDate: z.string(),
      direction: z.enum(["check_in", "check_out", "break_start", "break_end"]),
      time: z.string(),
      nextDay: z.boolean(),
      reason: z.string().trim().min(1, "corrections.form.reasonRequired").max(500, "corrections.form.tooLong"),
      checkInId: z.string(),
    })
    .superRefine((v, context) => {
      const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.workDate)) issue("workDate", "corrections.form.dayRequired");
      else if (v.workDate > today) issue("workDate", "corrections.form.dayFuture");
      else if (!overrideWindow && daysBetween(v.workDate, today) > CORRECTION_WINDOW_DAYS) issue("workDate", "corrections.form.dayTooOld");

      if (!TIME.test(v.time)) issue("time", "templates.form.timeInvalid");
    });
}

export type CorrectionFormValues = z.infer<ReturnType<typeof correctionSchema>>;

/*
 * The time goes in the branch's zone with its
 * offset; "next morning" moves it to the day
 * after (night shifts).
 */
export function toCorrectionRequest(
  v: CorrectionFormValues,
  zonedIso: (day: string, time: string) => string,
): CorrectionRequestDto {
  const body: CorrectionRequestDto = {
    work_date: v.workDate,
    requested_direction: v.direction,
    requested_time: zonedIso(v.nextDay ? addDays(v.workDate, 1) : v.workDate, v.time),
    reason: v.reason.trim(),
  };

  if (v.checkInId) body.check_in_id = v.checkInId;

  return body;
}

export const DECISION_TABS: DecisionStatus[] = ["pending_approval", "approved", "rejected"];

/*
 * Approve / reject: never on one's own
 * request (CANNOT_APPROVE_OWN_REQUEST).
 */
export function decisionActions(item: { status: DecisionStatus; employeeId: string }, canDecide: boolean, myEmployeeId: string | null) {
  const open = item.status === "pending_approval" && canDecide;
  const own = Boolean(myEmployeeId) && item.employeeId === myEmployeeId;

  return { approve: open && !own, reject: open && !own, own: open && own };
}

export function flagTone(flags: readonly string[]): "error" | "warning" | null {
  if (flags.includes("absent") || flags.includes("missing_check_out")) return "error";

  return flags.length > 0 ? "warning" : null;
}

/*
 * "Good morning / afternoon / evening" from
 * the hour in the branch (0–23).
 */
export function greetingPart(hour: number): "morning" | "afternoon" | "evening" {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";

  return "evening";
}

/*
 * "Sara Nabil" → "SN", "سارة" → "س".
 */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  return parts
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? "")
    .join("")
    .toUpperCase();
}

/*
 * Is the signed-in user an employee (from GET
 * /attendance/me/today)?
 *
 * - pending      → still asking
 * - linked       → yes (punch, schedule…)
 * - not_linked   → no employee file
 *                  (EMPLOYEE_NOT_LINKED, older
 *                  NOT_LINKED_TO_EMPLOYEE)
 * - not_active   → file not active
 *                  (EMPLOYEE_INACTIVE, older
 *                  EMPLOYEE_NOT_ACTIVE)
 *
 * HR Self-Service: a linked, active employee
 * serves themselves with no permission, so
 * this — not a role — decides what «My
 * account» shows.
 * - unavailable  → anything else (no
 *                  permission, offline…)
 */
export type LinkStatus = "pending" | "linked" | "not_linked" | "not_active" | "unavailable";

export function linkStatus(query: { isPending: boolean; data?: unknown; error?: unknown }): LinkStatus {
  if (query.data) return "linked";
  if (query.isPending) return "pending";

  const code = toApiError(query.error).code;

  if (code === "EMPLOYEE_NOT_LINKED" || code === "NOT_LINKED_TO_EMPLOYEE") return "not_linked";
  if (code === "EMPLOYEE_INACTIVE" || code === "EMPLOYEE_NOT_ACTIVE") return "not_active";

  return "unavailable";
}
