import { describe, expect, it } from "vitest";

import {
  buildEmployeePatch,
  employeeFormSchema,
  employeeToForm,
  formatIban,
  isValidIban,
  mapEmployee,
  NEW_EMPLOYEE,
  normalizeIban,
  statusChange,
  terminationProblem,
  toCreateEmployeeRequest,
  type EmployeeFormValues,
} from "./employees/employee-logic";

import type { EmployeeDto } from "./employees/employees.types";

const DTO: EmployeeDto = {
  id: "e1",
  branch_id: "b1",
  employee_code: "EMP-00002",
  full_name: "Ahmad Saleh",
  national_id: "9901012345",
  date_of_birth: null,
  gender: null,
  nationality: null,
  hire_date: "2026-09-01",
  termination_date: null,
  employment_status: "active",
  position_id: null,
  attendance_method: "pin",
  social_security_enrolled: true,
  bank_name: "Arab Bank",
  bank_iban: "JO94CBJO0010000000000131000302",
  base_salary: "450.0000",
  currency_code: "JOD",
  photo_url: null,
  created_at: "2026-09-30T12:23:49.215Z",
  updated_at: null,
};

const form = (extra: Partial<EmployeeFormValues> = {}): EmployeeFormValues => ({
  ...NEW_EMPLOYEE,
  fullName: "Ahmad Saleh",
  nationalId: "9901012345",
  hireDate: "2026-09-01",
  branchId: "b1",
  ...extra,
});

const errorsOf = (values: EmployeeFormValues) => {
  const result = employeeFormSchema.safeParse(values);

  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe("IBAN (mod-97, spaces allowed, saved upper-case)", () => {
  it("accepts the contract's example with or without spaces", () => {
    expect(isValidIban("JO94 CBJO 0010 0000 0000 0131 0003 02")).toBe(true);
    expect(isValidIban("jo94cbjo0010000000000131000302")).toBe(true);
    expect(normalizeIban("jo94 cbjo 0010")).toBe("JO94CBJO0010");
  });

  it("rejects a typo", () => {
    expect(isValidIban("JO95 CBJO 0010 0000 0000 0131 0003 02")).toBe(false);
    expect(isValidIban("123")).toBe(false);
  });

  it("shows it in groups of four", () => {
    expect(formatIban("JO94CBJO0010000000000131000302")).toBe("JO94 CBJO 0010 0000 0000 0131 0003 02");
    expect(formatIban(null)).toBe("—");
  });
});

describe("employee form", () => {
  it("needs name, national ID, hire date and branch", () => {
    expect(errorsOf(form())).toEqual([]);
    expect(errorsOf(form({ fullName: " " }))).toContain("employees.form.errors.nameRequired");
    expect(errorsOf(form({ nationalId: "" }))).toContain("employees.form.errors.nationalIdRequired");
    expect(errorsOf(form({ hireDate: "" }))).toContain("employees.form.errors.hireDateRequired");
    expect(errorsOf(form({ branchId: "" }))).toContain("employees.form.errors.branchRequired");
  });

  it("checks dates, IBAN, salary and photo link", () => {
    expect(errorsOf(form({ dateOfBirth: "2026-10-01" }))).toContain("employees.form.errors.birthAfterHire");
    expect(errorsOf(form({ hireDate: "2026-02-30" }))).toContain("employees.form.errors.dateInvalid");
    expect(errorsOf(form({ bankIban: "JO95CBJO0010000000000131000302" }))).toContain(
      "employees.form.errors.ibanInvalid",
    );
    expect(errorsOf(form({ baseSalary: "-5" }))).toContain("employees.form.errors.salaryInvalid");
    expect(errorsOf(form({ photoUrl: "photo.jpg" }))).toContain("employees.form.errors.urlInvalid");
  });

  it("create: only what's filled; never code, status or termination date", () => {
    expect(toCreateEmployeeRequest(form())).toEqual({
      full_name: "Ahmad Saleh",
      national_id: "9901012345",
      hire_date: "2026-09-01",
      branch_id: "b1",
      social_security_enrolled: true,
    });

    expect(
      toCreateEmployeeRequest(
        form({ bankIban: "jo94 cbjo 0010 0000 0000 0131 0003 02", baseSalary: "450,5", attendanceMethod: "pin" }),
      ),
    ).toMatchObject({
      bank_iban: "JO94CBJO0010000000000131000302",
      base_salary: 450.5,
      attendance_method: "pin",
    });
  });

  it("edit: only what changed; cleared fields become null", () => {
    const employee = mapEmployee(DTO);
    const same = employeeToForm(employee);

    expect(buildEmployeePatch(employee, same)).toEqual({});
    expect(buildEmployeePatch(employee, { ...same, baseSalary: "450.0" })).toEqual({});
    expect(buildEmployeePatch(employee, { ...same, baseSalary: "500" })).toEqual({ base_salary: 500 });
    expect(buildEmployeePatch(employee, { ...same, bankName: "" })).toEqual({ bank_name: null });
    expect(buildEmployeePatch(employee, { ...same, attendanceMethod: "" })).toEqual({ attendance_method: null });
    expect(buildEmployeePatch(employee, { ...same, branchId: "b2" })).toEqual({ branch_id: "b2" });
  });
});

describe("status and ending employment", () => {
  it("terminated carries the last day; other statuses never do", () => {
    expect(statusChange("terminated", "2026-09-30")).toEqual({
      employment_status: "terminated",
      termination_date: "2026-09-30",
    });
    expect(statusChange("on_leave", "2026-09-30")).toEqual({ employment_status: "on_leave" });
  });

  it("the last day is required, real, and not before hiring", () => {
    expect(terminationProblem("2026-09-01", "")).toBe("required");
    expect(terminationProblem("2026-09-01", "2026-02-30")).toBe("invalid");
    expect(terminationProblem("2026-09-01", "2026-08-31")).toBe("beforeHire");
    expect(terminationProblem("2026-09-01", "2026-09-01")).toBeNull();
  });
});
