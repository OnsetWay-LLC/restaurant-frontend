import {
  z,
} from "zod";

import {
  isCalendarDay,
} from "../../../lib/calendar-day";

import {
  toUnits,
} from "../../../lib/money";

import {
  ATTENDANCE_METHODS,
  type CreateEmployeeRequestDto,
  type Employee,
  type EmployeeDto,
  type EmployeeRow,
  type EmployeeRowDto,
  type EmploymentStatus,
  type UpdateEmployeeRequestDto,
} from "./employees.types";

export function mapEmployee(dto: EmployeeDto): Employee {
  return {
    id: dto.id,
    branchId: dto.branch_id,
    code: dto.employee_code,
    fullName: dto.full_name,
    nationalId: dto.national_id,
    dateOfBirth: dto.date_of_birth ?? null,
    gender: dto.gender ?? null,
    nationality: dto.nationality ?? null,
    hireDate: dto.hire_date,
    terminationDate: dto.termination_date ?? null,
    status: dto.employment_status,
    positionId: dto.position_id ?? null,
    attendanceMethod: dto.attendance_method ?? null,
    socialSecurity: dto.social_security_enrolled !== false,
    bankName: dto.bank_name ?? null,
    bankIban: dto.bank_iban ?? null,
    baseSalary: dto.base_salary ?? "0",
    currencyCode: dto.currency_code ?? null,
    photoUrl: dto.photo_url ?? null,
    user: dto.user
      ? {
          id: dto.user.id,
          username: dto.user.username,
          email: dto.user.email ?? null,
          fullName: dto.user.full_name ?? null,
          status: dto.user.status,
        }
      : null,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at ?? null,
  };
}

export function mapEmployeeRow(dto: EmployeeRowDto): EmployeeRow {
  return {
    id: dto.id,
    code: dto.employee_code,
    fullName: dto.full_name,
    branchId: dto.branch_id,
    positionId: dto.position_id ?? null,
    positionTitle: dto.position_title ?? null,
    status: dto.employment_status,
    hireDate: dto.hire_date,
  };
}

/*
 * ==========================================
 * IBAN (§3: "IBAN صحيح", spaces allowed)
 * ==========================================
 *
 * Saved upper-case without spaces. Checked
 * here with the ISO 13616 mod-97 rule so a
 * typo shows under the field before saving
 * (the server checks again).
 */
export function normalizeIban(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase();
}

export function isValidIban(value: string): boolean {
  const iban = normalizeIban(value);

  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) {
    return false;
  }

  const moved = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;

  for (const char of moved) {
    const digits = /[A-Z]/.test(char) ? String(char.charCodeAt(0) - 55) : char;

    for (const digit of digits) {
      remainder = (remainder * 10 + Number(digit)) % 97;
    }
  }

  return remainder === 1;
}

/*
 * "JO94CBJO0010…" → "JO94 CBJO 0010 …"
 */
export function formatIban(value: string | null): string {
  return value ? normalizeIban(value).replace(/(.{4})/g, "$1 ").trim() : "—";
}

/*
 * ==========================================
 * EMPLOYEE FORM (messages = keys in
 * restaurant/hr)
 * ==========================================
 */
const MONEY_INPUT = /^\d+([.,]\d{1,4})?$/;

export const employeeFormSchema = z
  .object({
    fullName: z.string().trim().min(1, "employees.form.errors.nameRequired").max(200, "employees.form.errors.tooLong"),
    nationalId: z.string().trim().min(1, "employees.form.errors.nationalIdRequired").max(50, "employees.form.errors.tooLong"),
    hireDate: z.string().min(1, "employees.form.errors.hireDateRequired"),
    branchId: z.string().min(1, "employees.form.errors.branchRequired"),
    positionId: z.string(),
    dateOfBirth: z.string(),
    gender: z.string().max(10),
    nationality: z.string().max(50),
    attendanceMethod: z.union([z.enum(ATTENDANCE_METHODS), z.literal("")]),
    socialSecurity: z.boolean(),
    bankName: z.string().trim().max(100, "employees.form.errors.tooLong"),
    bankIban: z.string().trim(),
    baseSalary: z.string().trim(),
    currencyCode: z.string(),
    photoUrl: z.string().trim(),
  })
  .superRefine((values, context) => {
    const issue = (path: string, message: string) =>
      context.addIssue({ code: "custom", path: [path], message });

    if (values.hireDate && !isCalendarDay(values.hireDate)) {
      issue("hireDate", "employees.form.errors.dateInvalid");
    }

    if (values.dateOfBirth) {
      if (!isCalendarDay(values.dateOfBirth)) {
        issue("dateOfBirth", "employees.form.errors.dateInvalid");
      } else if (values.hireDate && values.dateOfBirth >= values.hireDate) {
        issue("dateOfBirth", "employees.form.errors.birthAfterHire");
      }
    }

    if (values.bankIban && !isValidIban(values.bankIban)) {
      issue("bankIban", "employees.form.errors.ibanInvalid");
    }

    if (values.baseSalary && !MONEY_INPUT.test(values.baseSalary)) {
      issue("baseSalary", "employees.form.errors.salaryInvalid");
    }

    if (values.photoUrl && !/^https?:\/\/\S+$/i.test(values.photoUrl)) {
      issue("photoUrl", "employees.form.errors.urlInvalid");
    }
  });

export type EmployeeFormValues = z.infer<typeof employeeFormSchema>;

export const NEW_EMPLOYEE: EmployeeFormValues = {
  fullName: "",
  nationalId: "",
  hireDate: "",
  branchId: "",
  positionId: "",
  dateOfBirth: "",
  gender: "",
  nationality: "",
  attendanceMethod: "",
  socialSecurity: true,
  bankName: "",
  bankIban: "",
  baseSalary: "",
  currencyCode: "",
  photoUrl: "",
};

export function employeeToForm(employee: Employee): EmployeeFormValues {
  return {
    fullName: employee.fullName,
    nationalId: employee.nationalId,
    hireDate: employee.hireDate,
    branchId: employee.branchId,
    positionId: employee.positionId ?? "",
    dateOfBirth: employee.dateOfBirth ?? "",
    gender: employee.gender ?? "",
    nationality: employee.nationality ?? "",
    attendanceMethod: employee.attendanceMethod ?? "",
    socialSecurity: employee.socialSecurity,
    bankName: employee.bankName ?? "",
    bankIban: employee.bankIban ? normalizeIban(employee.bankIban) : "",
    baseSalary: employee.baseSalary ? String(Number(employee.baseSalary)) : "",
    currencyCode: employee.currencyCode ?? "",
    photoUrl: employee.photoUrl ?? "",
  };
}

const salaryNumber = (value: string) => Number(value.replace(",", "."));

/*
 * Optional fields left empty are not sent:
 * the server fills the defaults (salary 0,
 * branch currency, social security on).
 */
export function toCreateEmployeeRequest(values: EmployeeFormValues): CreateEmployeeRequestDto {
  const body: CreateEmployeeRequestDto = {
    full_name: values.fullName.trim(),
    national_id: values.nationalId.trim(),
    hire_date: values.hireDate,
    branch_id: values.branchId,
    social_security_enrolled: values.socialSecurity,
  };

  if (values.positionId) body.position_id = values.positionId;
  if (values.dateOfBirth) body.date_of_birth = values.dateOfBirth;
  if (values.gender) body.gender = values.gender;
  if (values.nationality) body.nationality = values.nationality;
  if (values.attendanceMethod) body.attendance_method = values.attendanceMethod;
  if (values.bankName.trim()) body.bank_name = values.bankName.trim();
  if (values.bankIban) body.bank_iban = normalizeIban(values.bankIban);
  if (values.baseSalary) body.base_salary = salaryNumber(values.baseSalary);
  if (values.currencyCode) body.currency_code = values.currencyCode;
  if (values.photoUrl) body.photo_url = values.photoUrl.trim();

  return body;
}

/*
 * Only what changed (an empty PATCH is
 * NOTHING_TO_UPDATE); a cleared optional
 * field is sent as null.
 */
export function buildEmployeePatch(
  employee: Employee,
  values: EmployeeFormValues,
): UpdateEmployeeRequestDto {
  const patch: UpdateEmployeeRequestDto = {};
  const before = employeeToForm(employee);

  if (values.fullName.trim() !== before.fullName) patch.full_name = values.fullName.trim();
  if (values.nationalId.trim() !== before.nationalId) patch.national_id = values.nationalId.trim();
  if (values.hireDate !== before.hireDate) patch.hire_date = values.hireDate;
  if (values.branchId !== before.branchId) patch.branch_id = values.branchId;
  if (values.positionId !== before.positionId) patch.position_id = values.positionId || null;
  if (values.dateOfBirth !== before.dateOfBirth) patch.date_of_birth = values.dateOfBirth || null;
  if (values.gender !== before.gender) patch.gender = values.gender || null;
  if (values.nationality !== before.nationality) patch.nationality = values.nationality || null;

  if (values.attendanceMethod !== before.attendanceMethod) {
    patch.attendance_method = values.attendanceMethod || null;
  }

  if (values.socialSecurity !== before.socialSecurity) patch.social_security_enrolled = values.socialSecurity;
  if (values.bankName.trim() !== before.bankName) patch.bank_name = values.bankName.trim() || null;

  if (normalizeIban(values.bankIban) !== before.bankIban) {
    patch.bank_iban = values.bankIban ? normalizeIban(values.bankIban) : null;
  }

  if (toUnits(values.baseSalary || "0") !== toUnits(employee.baseSalary || "0")) {
    patch.base_salary = salaryNumber(values.baseSalary || "0");
  }

  if (values.currencyCode && values.currencyCode !== before.currencyCode) {
    patch.currency_code = values.currencyCode;
  }

  if (values.photoUrl.trim() !== before.photoUrl) patch.photo_url = values.photoUrl.trim() || null;

  return patch;
}

/*
 * ==========================================
 * STATUS & ENDING EMPLOYMENT (§6)
 * ==========================================
 *
 * terminated ⇒ a termination date, never
 * before the hire date. Any other status
 * sends no date (the server clears it).
 */
export function statusChange(
  status: EmploymentStatus,
  terminationDate?: string,
): UpdateEmployeeRequestDto {
  return status === "terminated"
    ? { employment_status: status, termination_date: terminationDate }
    : { employment_status: status };
}

export function terminationProblem(
  hireDate: string,
  terminationDate: string,
): "required" | "invalid" | "beforeHire" | null {
  if (!terminationDate) return "required";
  if (!isCalendarDay(terminationDate)) return "invalid";
  if (terminationDate < hireDate) return "beforeHire";

  return null;
}

/*
 * Status → look:
 *   active      green
 *   on_leave    blue
 *   suspended   amber
 *   terminated  grey
 */
export const EMPLOYMENT_STATUS_TONE = {
  active: "success",
  on_leave: "info",
  suspended: "warning",
  terminated: "inactive",
} as const satisfies Record<EmploymentStatus, string>;
