import {
  z,
} from "zod";

import type {
  LeaveType,
} from "@onsetway/self-service";

/*
 * ==========================================
 * LEAVE CARRY-OVER & PRO-RATING
 * (W3 HR §6 — FR-ATT-022 / FR-ATT-018)
 * ==========================================
 *
 * Pure: DTO → model, form rules (messages are
 * keys of restaurant/leaves), DTO builders,
 * the pro-rated first-year balance.
 */

type Num = string | number | null | undefined;

const toNumber = (value: Num): number => {
  const parsed = Number(value ?? 0);

  return Number.isFinite(parsed) ? parsed : 0;
};

// ---------- carry-over policy of a leave type ----------
export const DEFAULT_EXPIRY_MONTHS = 3;

export const MAX_EXPIRY_MONTHS = 24;

export interface CarryOverPolicyDto {
  carry_over_enabled: boolean;
  carry_over_max_days: number | null;
  carry_over_expiry_months: number;
}

export const carryOverSchema = z
  .object({
    enabled: z.boolean(),
    maxDays: z.string().trim(),
    expiryMonths: z.string().trim(),
  })
  .superRefine((v, context) => {
    if (!v.enabled) return;

    const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

    if (v.maxDays && (!/^\d+(\.5)?$/.test(v.maxDays) || Number(v.maxDays) <= 0 || Number(v.maxDays) > 365)) {
      issue("maxDays", "form.carryMaxRange");
    }

    if (!/^\d+$/.test(v.expiryMonths) || Number(v.expiryMonths) < 1 || Number(v.expiryMonths) > MAX_EXPIRY_MONTHS) {
      issue("expiryMonths", "form.carryExpiryRange");
    }
  });

export type CarryOverFormValues = z.infer<typeof carryOverSchema>;

export function toCarryOverForm(type: Pick<LeaveType, "carryOver">): CarryOverFormValues {
  return {
    enabled: type.carryOver.enabled,
    maxDays: type.carryOver.maxDays === null ? "" : String(type.carryOver.maxDays),
    expiryMonths: String(type.carryOver.expiryMonths || DEFAULT_EXPIRY_MONTHS),
  };
}

/*
 * PUT …/leave-types/:id/carry-over-policy:
 * empty cap = carry everything (null). Off
 * keeps the last cap and expiry as they were.
 */
export function toCarryOverRequest(v: CarryOverFormValues, before: Pick<LeaveType, "carryOver">): CarryOverPolicyDto {
  if (!v.enabled) {
    return {
      carry_over_enabled: false,
      carry_over_max_days: before.carryOver.maxDays,
      carry_over_expiry_months: before.carryOver.expiryMonths || DEFAULT_EXPIRY_MONTHS,
    };
  }

  return {
    carry_over_enabled: true,
    carry_over_max_days: v.maxDays ? Number(v.maxDays) : null,
    carry_over_expiry_months: Number(v.expiryMonths),
  };
}

// ---------- carried-over balances ----------
export interface CarryOverDto {
  id: string;
  employee_id: string;
  employee_full_name?: string | null;
  leave_type_id: string;
  leave_type_name?: string | null;
  from_year?: number | null;
  to_year?: number | null;
  year?: number | null;
  carried_days?: Num;
  days?: Num;
  consumed_days?: Num;
  used_days?: Num;
  expired_days?: Num;
  remaining_days?: Num;
  expires_at?: string | null;
  expiry_date?: string | null;
}

export interface CarryOver {
  id: string;
  employeeId: string;
  typeId: string;
  typeName: string | null;
  /*
   * The year it was carried into.
   */
  year: number | null;
  carried: number;
  used: number;
  expired: number;
  left: number;
  expiresOn: string | null;
}

export function mapCarryOver(dto: CarryOverDto): CarryOver {
  const carried = toNumber(dto.carried_days ?? dto.days);
  const used = toNumber(dto.consumed_days ?? dto.used_days);
  const expired = toNumber(dto.expired_days);
  const left = dto.remaining_days === undefined || dto.remaining_days === null ? Math.max(0, carried - used - expired) : toNumber(dto.remaining_days);

  return {
    id: dto.id,
    employeeId: dto.employee_id,
    typeId: dto.leave_type_id,
    typeName: dto.leave_type_name ?? null,
    year: dto.to_year ?? dto.year ?? (dto.from_year ? dto.from_year + 1 : null),
    carried,
    used,
    expired,
    left,
    expiresOn: (dto.expires_at ?? dto.expiry_date ?? null)?.slice(0, 10) ?? null,
  };
}

export function mapCarryOvers(data: CarryOverDto[] | { items?: CarryOverDto[] } | null | undefined): CarryOver[] {
  const rows = Array.isArray(data) ? data : (data?.items ?? []);

  return rows.map(mapCarryOver);
}

export interface RolloverResultDto {
  year: number;
  carried_employees: number;
  carried_days: Num;
  expired_records: number;
  expired_days: Num;
}

export interface RolloverResult {
  year: number;
  employees: number;
  carriedDays: number;
  expiredRecords: number;
  expiredDays: number;
}

export function mapRolloverResult(dto: RolloverResultDto): RolloverResult {
  return {
    year: dto.year,
    employees: dto.carried_employees ?? 0,
    carriedDays: toNumber(dto.carried_days),
    expiredRecords: dto.expired_records ?? 0,
    expiredDays: toNumber(dto.expired_days),
  };
}

export const rolloverSchema = z.object({
  year: z.string().trim().refine((value) => value === "" || /^\d{4}$/.test(value), "form.yearRequired"),
});

export type RolloverFormValues = z.infer<typeof rolloverSchema>;

export function toRolloverRequest(v: RolloverFormValues): { year?: number } {
  return v.year ? { year: Number(v.year) } : {};
}

// ---------- pro-rating (FR-ATT-018) ----------
const isLeap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const DAY_MS = 86_400_000;

/*
 * Hired during the year: the type's yearly
 * days × (days from the hire date to 31/12 ÷
 * days in the year), to the nearest half day
 * (hired 1 July ≈ half). Hired before the year
 * = the whole balance; after it = nothing.
 */
export function proratedDays(annualDays: number, hireDate: string | null | undefined, year: number): number {
  if (!(annualDays > 0)) return 0;
  if (!hireDate || !/^\d{4}-\d{2}-\d{2}/.test(hireDate)) return annualDays;

  const hireYear = Number(hireDate.slice(0, 4));

  if (hireYear < year) return annualDays;
  if (hireYear > year) return 0;

  const start = Date.UTC(year, Number(hireDate.slice(5, 7)) - 1, Number(hireDate.slice(8, 10)));
  const end = Date.UTC(year, 11, 31);
  const remaining = Math.round((end - start) / DAY_MS) + 1;
  const total = isLeap(year) ? 366 : 365;

  return Math.round(((annualDays * remaining) / total) * 2) / 2;
}

/*
 * Whether the first-year balance will be cut
 * (a note under the days field).
 */
export function isProrated(annualDays: number, hireDate: string | null | undefined, year: number): boolean {
  return proratedDays(annualDays, hireDate, year) !== annualDays;
}
