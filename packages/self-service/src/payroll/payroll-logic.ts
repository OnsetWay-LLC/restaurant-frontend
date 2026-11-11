import {
  z,
} from "zod";

import {
  fromUnits,
  toUnits,
} from "../advances/advance-logic";

import type {
  BankSummary,
  BankSummaryDto,
  CalculateResult,
  CalculateResultDto,
  CreateSsRateDto,
  EndOfService,
  EndOfServiceDto,
  EosBasis,
  PayComponent,
  PayrollLine,
  PayrollLineDto,
  PayrollRun,
  PayrollRunDto,
  PayrollSettings,
  PayrollSettingsDto,
  PayrollWarning,
  RunStatus,
  RunWarning,
  SsRate,
  SsRateDto,
  SsRates,
  SsRatesDto,
  UpdatePayrollSettingsDto,
} from "./payroll.types";

const num = (value: string | number | null | undefined) => (value === null || value === undefined || value === "" ? 0 : Number(value));
const numOrNull = (value: string | number | null | undefined) => (value === null || value === undefined || value === "" ? null : Number(value));
const month = (day: string | null | undefined) => (day ? day.slice(0, 7) : null);

// ---------- mapping ----------
export function mapSettings(dto: PayrollSettingsDto): PayrollSettings {
  return {
    dayDivisor: dto.day_divisor,
    hoursPerDay: num(dto.hours_per_day),
    eosBasis: dto.eos_basis ?? "base_salary",
    eosDaysPerYear: num(dto.eos_days_per_year ?? 30),
    eosMinServiceMonths: dto.eos_min_service_months ?? 12,
    eosProrate: dto.eos_prorate_partial_year ?? true,
    updatedAt: dto.updated_at,
  };
}

export function mapRate(dto: SsRateDto): SsRate {
  return {
    id: dto.id,
    effectiveFrom: dto.effective_from,
    employeeRate: num(dto.employee_rate),
    employerRate: num(dto.employer_rate),
    notes: dto.notes,
  };
}

/*
 * Newest first; the current one is in the
 * history too.
 */
export function mapRates(dto: SsRatesDto): SsRates {
  return {
    current: dto.current ? mapRate(dto.current) : null,
    history: (dto.history ?? []).map(mapRate).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)),
  };
}

export function mapRun(dto: PayrollRunDto): PayrollRun {
  return {
    id: dto.id,
    period: month(dto.period_month) ?? "",
    branchId: dto.branch_id,
    status: dto.status,
    employeeCount: dto.employee_count ?? 0,
    currency: dto.currency_code,
    totalEarnings: num(dto.total_earnings),
    totalDeductions: num(dto.total_deductions),
    totalGross: num(dto.total_gross),
    totalEmployeeSs: num(dto.total_employee_ss),
    totalEmployerSs: num(dto.total_employer_ss),
    totalAdvances: num(dto.total_advance_deductions),
    totalNet: num(dto.total_net),
    ssEmployeeRate: numOrNull(dto.ss_employee_rate),
    ssEmployerRate: numOrNull(dto.ss_employer_rate),
    dayDivisor: dto.day_divisor ?? null,
    hoursPerDay: numOrNull(dto.hours_per_day),
    journalEntryId: dto.journal_entry_id,
    calculatedAt: dto.calculated_at,
    submittedAt: dto.submitted_at,
    submittedBy: dto.submitted_by,
    approvedAt: dto.approved_at,
    rejectionReason: dto.rejection_reason,
    cancelledAt: dto.cancelled_at,
    createdAt: dto.created_at,
  };
}

export function mapCalculate(dto: CalculateResultDto): CalculateResult {
  return {
    run: mapRun(dto.run),
    linesCalculated: dto.lines_calculated ?? 0,
    warnings: (dto.warnings ?? []).map<RunWarning>((w) => ({ employeeId: w.employee_id, employeeCode: w.employee_code, code: w.code })),
    skipped: (dto.skipped ?? []).map((row) => ({
      employeeId: row.employee_id,
      employeeCode: row.employee_code ?? "",
      fullName: row.full_name ?? "",
      branchId: row.branch_id ?? null,
      sheetStatus: row.sheet_status ?? null,
      reason: row.reason,
    })),
  };
}

export function mapLine(dto: PayrollLineDto): PayrollLine {
  return {
    id: dto.id,
    runId: dto.payroll_run_id,
    employeeId: dto.employee_id,
    branchId: dto.branch_id,
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    period: month(dto.period_month),
    payableDays: num(dto.payable_days),
    baseSalary: num(dto.base_salary),
    allowances: num(dto.allowances_amount),
    overtime: num(dto.overtime_amount),
    bonuses: num(dto.bonus_amount),
    attendanceDeductions: num(dto.attendance_deduction_amount),
    penalties: num(dto.penalty_amount),
    advances: num(dto.advance_deduction_amount),
    gross: num(dto.gross_pay),
    ssBase: num(dto.social_security_base),
    employeeSs: num(dto.employee_ss),
    employerSs: num(dto.employer_ss),
    net: num(dto.net_pay),
    dayValue: num(dto.day_value),
    hourValue: num(dto.hour_value),
    bankName: dto.bank_name ?? null,
    bankIban: dto.bank_iban ?? null,
    warnings: (dto.warnings ?? []).map((w) => (typeof w === "string" ? w : w.code)),
    components: (dto.components ?? []).map<PayComponent>((c) => ({
      code: c.code,
      type: c.type,
      label: c.label,
      amount: num(c.amount),
      days: numOrNull(c.days),
      sourceId: c.source_id ?? null,
    })),
  };
}

export function mapBankSummary(dto: BankSummaryDto): BankSummary {
  return {
    filename: dto.filename,
    included: dto.included ?? 0,
    total: num(dto.total_amount),
    exceptions: (dto.exceptions ?? []).map((e) => ({ employeeId: e.employee_id, employeeCode: e.employee_code, name: e.full_name, net: num(e.net_pay) })),
  };
}

export function mapEndOfService(dto: EndOfServiceDto): EndOfService {
  return {
    employeeId: dto.employee_id,
    status: dto.employment_status,
    hireDate: dto.hire_date,
    endDate: dto.end_date,
    serviceDays: dto.service_days,
    serviceMonths: dto.service_months,
    serviceYears: num(dto.service_years),
    countedYears: num(dto.counted_years),
    basis: dto.basis,
    baseSalary: num(dto.base_salary),
    allowances: num(dto.allowances),
    basisAmount: num(dto.basis_amount),
    dayValue: num(dto.day_value),
    daysPerYear: num(dto.days_per_year),
    minServiceMonths: dto.min_service_months,
    prorate: dto.prorate_partial_year,
    entitled: dto.entitled,
    amount: num(dto.amount),
    currency: dto.currency_code,
  };
}

// ---------- status & buttons ----------
export const RUN_TONE: Record<RunStatus, "pending" | "info" | "success" | "inactive"> = {
  draft: "pending",
  pending_approval: "info",
  posted: "success",
  cancelled: "inactive",
};

/*
 * Where the run stands, for the steps bar:
 * a draft that was calculated is one step on.
 */
export type RunStage = "created" | "calculated" | "submitted" | "posted" | "cancelled";

export const RUN_STAGES: readonly Exclude<RunStage, "cancelled">[] = ["created", "calculated", "submitted", "posted"];

export function runStage(run: Pick<PayrollRun, "status" | "calculatedAt">): RunStage {
  if (run.status === "cancelled") return "cancelled";
  if (run.status === "posted") return "posted";
  if (run.status === "pending_approval") return "submitted";

  return run.calculatedAt ? "calculated" : "created";
}

export interface PayrollPermissions {
  create: boolean;
  calculate: boolean;
  approve: boolean;
  bankFile: boolean;
}

/*
 * Buttons on a run:
 *
 * - draft            → calculate (again and again), submit once calculated, cancel
 * - pending_approval → approve / send back (someone else than who submitted:
 *                      CANNOT_APPROVE_OWN_SUBMISSION), cancel
 * - posted           → bank file
 * - cancelled        → nothing
 */
export function runActions(run: Pick<PayrollRun, "status" | "calculatedAt" | "submittedBy">, perms: PayrollPermissions, me: string | null) {
  const draft = run.status === "draft";
  const pending = run.status === "pending_approval";
  const ownSubmission = pending && Boolean(me) && run.submittedBy === me;

  return {
    calculate: draft && perms.calculate,
    submit: draft && perms.calculate && Boolean(run.calculatedAt),
    approve: pending && perms.approve && !ownSubmission,
    reject: pending && perms.approve && !ownSubmission,
    cancel: (draft || pending) && perms.create,
    bankFile: run.status === "posted" && perms.bankFile,
    ownSubmission: ownSubmission && perms.approve,
  };
}

/*
 * One run per month: a month with a run that
 * isn't cancelled can't get another
 * (PAYROLL_RUN_EXISTS).
 */
export function runForPeriod<T extends Pick<PayrollRun, "period" | "status">>(runs: readonly T[], period: string): T | undefined {
  return runs.find((run) => run.period === period && run.status !== "cancelled");
}

/*
 * A new run is for last month by default.
 */
export function defaultRunPeriod(today: string): string {
  const [year, monthNumber] = today.slice(0, 7).split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 2, 1));

  return date.toISOString().slice(0, 7);
}

// ---------- warnings ----------
/*
 * Only a negative net stops the submission;
 * the rest are things to look at.
 */
export const BLOCKING_WARNINGS: readonly string[] = ["NEGATIVE_NET_PAY"];

export const WARNING_TONE: Record<PayrollWarning, "danger" | "warning" | "info"> = {
  NEGATIVE_NET_PAY: "danger",
  MISSING_BANK_IBAN: "warning",
  ADVANCE_PARTIALLY_DEDUCTED: "warning",
  PARTIAL_MONTH: "info",
  ZERO_BASE_SALARY: "warning",
};

/*
 * The calculation's warnings, one group per
 * code — the blocking one first.
 */
export function groupWarnings(warnings: readonly RunWarning[]): { code: string; blocking: boolean; employees: RunWarning[] }[] {
  const groups = new Map<string, RunWarning[]>();

  for (const warning of warnings) groups.set(warning.code, [...(groups.get(warning.code) ?? []), warning]);

  return [...groups.entries()]
    .map(([code, employees]) => ({ code, blocking: BLOCKING_WARNINGS.includes(code), employees }))
    .sort((a, b) => Number(b.blocking) - Number(a.blocking) || a.code.localeCompare(b.code));
}

// ---------- a line, explained ----------
export interface LineBreakdown {
  earnings: PayComponent[];
  deductions: PayComponent[];
  info: PayComponent[];
  totalEarnings: number;
  totalDeductions: number;
}

/*
 * A payslip: what was earned, what was taken
 * off (the employee's social security and
 * advance installments among them), and what
 * the company pays on top (its social
 * security share — not from the salary).
 */
export function lineBreakdown(line: Pick<PayrollLine, "components">): LineBreakdown {
  const of = (type: PayComponent["type"]) => line.components.filter((c) => c.type === type);
  const sum = (rows: PayComponent[]) => fromUnits(rows.reduce((total, row) => total + toUnits(row.amount), 0));
  const earnings = of("earning");
  const deductions = of("deduction");

  return { earnings, deductions, info: of("info"), totalEarnings: sum(earnings), totalDeductions: sum(deductions) };
}

/*
 * Where a component comes from, to open it:
 * a bonus / penalty → the disciplinary
 * action; an advance installment → the
 * advance.
 */
export function componentSource(code: string): "discipline" | "advance" | null {
  if (code === "bonus" || code === "recurring_bonus" || code === "penalty") return "discipline";
  if (code === "advance_installment") return "advance";

  return null;
}

// ---------- settings form ----------
const INT = /^\d+$/;
const DEC2 = /^\d+(\.\d{1,2})?$/;
const DEC4 = /^\d+(\.\d{1,4})?$/;

export const payrollSettingsSchema = z
  .object({
    dayDivisor: z.string().trim(),
    hoursPerDay: z.string().trim(),
    eosBasis: z.enum(["base_salary", "base_plus_allowances"]),
    eosDaysPerYear: z.string().trim(),
    eosMinServiceMonths: z.string().trim(),
    eosProrate: z.boolean(),
  })
  .superRefine((v, context) => {
    const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });
    const between = (value: string, re: RegExp, min: number, max: number) => re.test(value) && Number(value) >= min && Number(value) <= max;

    if (!v.dayDivisor) issue("dayDivisor", "form.required");
    else if (!between(v.dayDivisor, INT, 1, 31)) issue("dayDivisor", "form.dayDivisorRange");
    if (!v.hoursPerDay) issue("hoursPerDay", "form.required");
    else if (!between(v.hoursPerDay, DEC2, 1, 24)) issue("hoursPerDay", "form.hoursRange");
    if (!v.eosDaysPerYear) issue("eosDaysPerYear", "form.required");
    else if (!between(v.eosDaysPerYear, DEC2, 0, 365)) issue("eosDaysPerYear", "form.daysPerYearRange");
    if (!v.eosMinServiceMonths) issue("eosMinServiceMonths", "form.required");
    else if (!between(v.eosMinServiceMonths, INT, 0, 600)) issue("eosMinServiceMonths", "form.minMonthsRange");
  });

export type PayrollSettingsValues = z.infer<typeof payrollSettingsSchema>;

export function settingsToValues(settings: PayrollSettings): PayrollSettingsValues {
  return {
    dayDivisor: String(settings.dayDivisor),
    hoursPerDay: String(settings.hoursPerDay),
    eosBasis: settings.eosBasis,
    eosDaysPerYear: String(settings.eosDaysPerYear),
    eosMinServiceMonths: String(settings.eosMinServiceMonths),
    eosProrate: settings.eosProrate,
  };
}

/*
 * Only what changed goes to PUT.
 */
export function toSettingsPatch(old: PayrollSettings, v: PayrollSettingsValues): UpdatePayrollSettingsDto {
  const patch: UpdatePayrollSettingsDto = {};

  if (Number(v.dayDivisor) !== old.dayDivisor) patch.day_divisor = Number(v.dayDivisor);
  if (toUnits(v.hoursPerDay) !== toUnits(old.hoursPerDay)) patch.hours_per_day = Number(v.hoursPerDay);
  if (v.eosBasis !== old.eosBasis) patch.eos_basis = v.eosBasis;
  if (toUnits(v.eosDaysPerYear) !== toUnits(old.eosDaysPerYear)) patch.eos_days_per_year = Number(v.eosDaysPerYear);
  if (Number(v.eosMinServiceMonths) !== old.eosMinServiceMonths) patch.eos_min_service_months = Number(v.eosMinServiceMonths);
  if (v.eosProrate !== old.eosProrate) patch.eos_prorate_partial_year = v.eosProrate;

  return patch;
}

const round4 = (value: number) => Math.round(value * 10_000) / 10_000;

/*
 * Day and hour value of a salary:
 * day = salary ÷ divisor, hour = day ÷ hours.
 */
export function dayAndHour(salary: number, dayDivisor: number, hoursPerDay: number): { day: number; hour: number } {
  if (!(dayDivisor > 0) || !(hoursPerDay > 0)) return { day: 0, hour: 0 };

  const day = salary / dayDivisor;

  return { day: round4(day), hour: round4(day / hoursPerDay) };
}

/*
 * End of service, as the server counts it:
 *   years  = service days ÷ 365 (whole years only when not prorated)
 *   amount = (basis ÷ day divisor) × days per year × years
 * Nothing under the minimum service.
 */
export function eosPreview(input: {
  basisAmount: number;
  dayDivisor: number;
  daysPerYear: number;
  serviceDays: number;
  serviceMonths: number;
  minServiceMonths: number;
  prorate: boolean;
}): { years: number; dayValue: number; amount: number; entitled: boolean } {
  const exact = input.serviceDays / 365;
  const years = input.prorate ? exact : Math.floor(exact);
  const entitled = input.serviceMonths >= input.minServiceMonths;
  const dayValue = input.dayDivisor > 0 ? input.basisAmount / input.dayDivisor : 0;

  return {
    years: round4(years),
    dayValue: round4(dayValue),
    amount: entitled ? round4(dayValue * input.daysPerYear * years) : 0,
    entitled,
  };
}

export function eosBasisAmount(basis: EosBasis, baseSalary: number, allowances: number): number {
  return basis === "base_plus_allowances" ? fromUnits(toUnits(baseSalary) + toUnits(allowances)) : baseSalary;
}

// ---------- social security rate form ----------
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const ssRateSchema = z
  .object({
    effectiveFrom: z.string(),
    employeeRate: z.string().trim(),
    employerRate: z.string().trim(),
    notes: z.string().trim().max(500, "form.tooLong"),
  })
  .superRefine((v, context) => {
    const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });
    const rate = (path: "employeeRate" | "employerRate") => {
      const value = v[path];

      if (!value) issue(path, "form.required");
      else if (!DEC4.test(value) || Number(value) > 100) issue(path, "form.rateRange");
    };

    if (!DAY.test(v.effectiveFrom)) issue("effectiveFrom", "form.required");
    rate("employeeRate");
    rate("employerRate");
  });

export type SsRateValues = z.infer<typeof ssRateSchema>;

export function toSsRateRequest(v: SsRateValues): CreateSsRateDto {
  const body: CreateSsRateDto = {
    effective_from: v.effectiveFrom,
    employee_rate: Number(v.employeeRate),
    employer_rate: Number(v.employerRate),
  };

  if (v.notes.trim()) body.notes = v.notes.trim();

  return body;
}

/*
 * The share of a salary each side pays.
 */
export function ssShare(base: number, rate: number): number {
  return round4((base * rate) / 100);
}

/*
 * The rate in force on a day: the latest that
 * started on or before it.
 */
export function rateOn(history: readonly SsRate[], day: string): SsRate | null {
  return [...history].filter((r) => r.effectiveFrom <= day).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null;
}

// ---------- years for the payslips filter ----------
export function recentYears(today: string, count = 4): number[] {
  const year = Number(today.slice(0, 4));

  return Array.from({ length: count }, (_, i) => year - i);
}
