import {
  z,
} from "zod";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  addDays,
  daysBetween,
  todayDay,
} from "../../../lib/calendar-day";

import {
  fromUnits,
  sumUnits,
  toUnits,
} from "../../../lib/money";

import {
  CONTRACT_TYPES,
  type Allowance,
  type Contract,
  type ContractDto,
  type ContractType,
  type CreateContractRequestDto,
  type RenewContractRequestDto,
  type TerminateContractRequestDto,
} from "./contracts.types";

/*
 * ==========================================
 * CONTRACT LOGIC (v1.0 §6)
 * ==========================================
 */
export function mapContract(dto: ContractDto): Contract {
  const allowances = Object.entries(dto.allowances ?? {}).map(([name, amount]) => ({
    name,
    amount: fromUnits(toUnits(amount) ?? 0n),
  }));

  return {
    id: dto.id,
    employeeId: dto.employee_id,
    type: dto.contract_type,
    startDate: dto.start_date,
    endDate: dto.end_date,
    baseSalary: dto.base_salary,
    currencyCode: dto.currency_code,
    allowances,
    allowancesTotal: dto.allowances_total ?? fromUnits(sumUnits(allowances.map((row) => row.amount))),
    status: dto.status,
    previousId: dto.previous_contract_id,
    renewedById: dto.renewed_by_contract_id,
    terminationDate: dto.termination_date,
    terminationReason: dto.termination_reason,
    notes: dto.notes,
    daysToEnd: dto.days_to_end,
    createdAt: dto.created_at,
    employeeCode: dto.employee_code ?? null,
    employeeName: dto.employee_full_name ?? null,
    branchId: dto.branch_id ?? null,
  };
}

/*
 * permanent: no end date · fixed term and
 * probation: end date required · part time:
 * optional.
 */
export function endDateRule(type: ContractType): "hidden" | "required" | "optional" {
  if (type === "permanent") return "hidden";
  if (type === "part_time") return "optional";

  return "required";
}

export const MAX_ALLOWANCES = 20;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const MONEY = /^\d+([.,]\d{1,4})?$/;

/*
 * hireDate: the start can't be before it.
 * mustStartAfter: a renewal starts after the
 * old contract's end.
 */
export function contractFormSchema(limits: { hireDate?: string | null; mustStartAfter?: string | null } = {}) {
  return z
    .object({
      type: z.enum(CONTRACT_TYPES),
      startDate: z.string(),
      endDate: z.string(),
      baseSalary: z.string().trim(),
      allowances: z.array(z.object({ name: z.string(), amount: z.string() })).max(MAX_ALLOWANCES, "contracts.form.tooManyAllowances"),
      notes: z.string().trim().max(1000, "employees.form.errors.tooLong"),
    })
    .superRefine((values, context) => {
      const issue = (path: (string | number)[], message: string) =>
        context.addIssue({ code: "custom", path, message });

      if (!DAY.test(values.startDate)) {
        issue(["startDate"], "contracts.form.startRequired");
      } else if (limits.hireDate && values.startDate < limits.hireDate) {
        issue(["startDate"], "contracts.form.startBeforeHire");
      } else if (limits.mustStartAfter && values.startDate <= limits.mustStartAfter) {
        issue(["startDate"], "contracts.form.startAfterOld");
      }

      const rule = endDateRule(values.type);

      if (rule === "required" && !values.endDate) {
        issue(["endDate"], "contracts.form.endRequired");
      } else if (rule !== "hidden" && values.endDate) {
        if (!DAY.test(values.endDate)) {
          issue(["endDate"], "documents.form.dateInvalid");
        } else if (DAY.test(values.startDate) && values.endDate <= values.startDate) {
          issue(["endDate"], "contracts.form.endBeforeStart");
        }
      }

      if (!MONEY.test(values.baseSalary)) {
        issue(["baseSalary"], "employees.form.errors.salaryInvalid");
      }

      const names = new Set<string>();

      values.allowances.forEach((row, index) => {
        const name = row.name.trim().toLowerCase();

        if (!name) {
          issue(["allowances", index, "name"], "contracts.form.allowanceName");
        } else if (names.has(name)) {
          issue(["allowances", index, "name"], "contracts.form.allowanceDuplicate");
        }

        names.add(name);

        if (!MONEY.test(row.amount.trim())) {
          issue(["allowances", index, "amount"], "employees.form.errors.salaryInvalid");
        }
      });
    });
}

export type ContractFormValues = z.infer<ReturnType<typeof contractFormSchema>>;

export const NEW_CONTRACT: ContractFormValues = {
  type: "fixed_term",
  startDate: "",
  endDate: "",
  baseSalary: "",
  allowances: [],
  notes: "",
};

const amount = (value: string) => Number(value.trim().replace(",", "."));

const plainAmount = (value: string) => String(Number(value));

function allowancesBody(rows: readonly Allowance[]): Record<string, number> {
  return Object.fromEntries(rows.map((row) => [row.name.trim(), amount(row.amount)]));
}

/*
 * Live total of the rows being typed (bad
 * rows count as 0).
 */
export function allowancesTotal(rows: readonly Allowance[]): string {
  return fromUnits(sumUnits(rows.map((row) => row.amount.trim() || "0")));
}

export function toCreateContractRequest(values: ContractFormValues): CreateContractRequestDto {
  const body: CreateContractRequestDto = {
    contract_type: values.type,
    start_date: values.startDate,
    base_salary: amount(values.baseSalary),
  };

  if (endDateRule(values.type) !== "hidden" && values.endDate) body.end_date = values.endDate;
  if (values.allowances.length > 0) body.allowances = allowancesBody(values.allowances);
  if (values.notes.trim()) body.notes = values.notes.trim();

  return body;
}

/*
 * The renewal form starts from the old
 * contract: the day after it ends (or today),
 * the same length, salary and allowances.
 */
export function renewalDefaults(old: Contract, today = todayDay()): ContractFormValues {
  const startDate = old.endDate ? addDays(old.endDate, 1) : today;
  const length = old.endDate ? daysBetween(old.startDate, old.endDate) : 0;

  return {
    type: old.type,
    startDate,
    endDate: endDateRule(old.type) !== "hidden" && length > 0 ? addDays(startDate, length) : "",
    baseSalary: plainAmount(old.baseSalary),
    allowances: old.allowances.map((row) => ({ name: row.name, amount: plainAmount(row.amount) })),
    notes: "",
  };
}

const sameAllowances = (a: readonly Allowance[], b: readonly Allowance[]) =>
  a.length === b.length &&
  a.every((row) => {
    const other = b.find((entry) => entry.name.trim() === row.name.trim());

    return other !== undefined && toUnits(other.amount) === toUnits(row.amount);
  });

/*
 * POST /hr/contracts/:id/renew — what's left
 * out is copied from the old contract, so only
 * the start and what changed are sent.
 */
export function toRenewRequest(values: ContractFormValues, old: Contract): RenewContractRequestDto {
  const body: RenewContractRequestDto = { start_date: values.startDate };

  if (values.type !== old.type) body.contract_type = values.type;
  if (endDateRule(values.type) !== "hidden" && values.endDate) body.end_date = values.endDate;
  if (toUnits(values.baseSalary) !== toUnits(old.baseSalary)) body.base_salary = amount(values.baseSalary);
  if (!sameAllowances(values.allowances, old.allowances)) body.allowances = allowancesBody(values.allowances);
  if (values.notes.trim()) body.notes = values.notes.trim();

  return body;
}

export function terminateSchema(contract: Pick<Contract, "startDate" | "endDate">) {
  return z
    .object({
      date: z.string(),
      reason: z.string().trim().min(1, "contracts.terminate.reasonRequired").max(500, "employees.form.errors.tooLong"),
    })
    .superRefine((values, context) => {
      if (
        !DAY.test(values.date) ||
        values.date < contract.startDate ||
        (contract.endDate !== null && values.date > contract.endDate)
      ) {
        context.addIssue({ code: "custom", path: ["date"], message: "contracts.terminate.dateOutside" });
      }
    });
}

export type TerminateFormValues = z.infer<ReturnType<typeof terminateSchema>>;

export function toTerminateRequest(values: TerminateFormValues): TerminateContractRequestDto {
  return { termination_date: values.date, reason: values.reason.trim() };
}

/*
 * What a contract card offers (hr.contract.update).
 * Renew: not ended early and not renewed yet.
 * End: active only.
 */
export function contractActions(contract: Contract, canUpdate: boolean): { renew: boolean; terminate: boolean } {
  if (!canUpdate) {
    return { renew: false, terminate: false };
  }

  return {
    renew: contract.status !== "terminated" && !contract.renewedById,
    terminate: contract.status === "active",
  };
}

/*
 * Newest first: the active one, then by start.
 */
export function sortContracts(contracts: readonly Contract[]): Contract[] {
  return [...contracts].sort(
    (a, b) => Number(b.status === "active") - Number(a.status === "active") || b.startDate.localeCompare(a.startDate),
  );
}

/*
 * Alerts: ended and not renewed / ≤ 7 days →
 * red, ≤ 30 → amber, later → info.
 */
export function contractEndTone(contract: Pick<Contract, "status" | "daysToEnd">): "error" | "warning" | "info" {
  const days = contract.daysToEnd ?? 0;

  if (contract.status === "expired" || days <= 7) return "error";
  if (days <= 30) return "warning";

  return "info";
}

/*
 * INVALID_RENEWAL_START → the day it must
 * start after.
 */
export function mustStartAfter(error: unknown): string | null {
  const apiError = toApiError(error);

  if (apiError.code !== "INVALID_RENEWAL_START") {
    return null;
  }

  const value = apiError.data?.must_start_after;

  return typeof value === "string" ? value.slice(0, 10) : null;
}

export type { ContractType };
