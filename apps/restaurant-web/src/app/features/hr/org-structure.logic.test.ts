import { describe, expect, it } from "vitest";

import {
  buildDepartmentPatch,
  departmentFormSchema,
  departmentToForm,
  descendantIds,
  mapDepartment,
  parentOptions,
  toCreateDepartmentRequest,
} from "./departments/department-logic";

import type { Department } from "./departments/departments.types";

import {
  buildEmployeePatch,
  employeeToForm,
  mapEmployee,
  mapEmployeeRow,
  NEW_EMPLOYEE,
  toCreateEmployeeRequest,
} from "./employees/employee-logic";

import type { EmployeeDto } from "./employees/employees.types";

import {
  buildPositionPatch,
  flattenOrgChart,
  mapPosition,
  positionFormSchema,
  positionInUse,
  positionToForm,
  reportsToOptions,
  sortPositions,
  toCreatePositionRequest,
} from "./positions/position-logic";

import type { Position } from "./positions/positions.types";

const dept = (id: string, parentId: string | null, branchId: string | null = null): Department => ({
  id,
  name: id,
  branchId,
  branchName: null,
  parentId,
  parentName: null,
  managerId: null,
  managerName: null,
  managerCode: null,
  createdAt: "2026-10-07T08:00:00.000Z",
});

const pos = (id: string, reportsToId: string | null, over: Partial<Position> = {}): Position => ({
  id,
  title: id,
  departmentId: null,
  reportsToId,
  gradeLevel: null,
  active: true,
  archivedAt: null,
  createdAt: "2026-10-07T08:00:00.000Z",
  ...over,
});

describe("departments (HR & Attendance v1.0 §2)", () => {
  it("maps the department", () => {
    expect(
      mapDepartment({
        id: "d1",
        name: "Kitchen",
        branch_id: "b1",
        parent_department_id: "d0",
        manager_employee_id: "e1",
        branch_name: "Abdoun",
        parent_department_name: "Operations",
        manager_employee_code: "EMP-00002",
        manager_full_name: "Ahmad Saleh",
        created_at: "2026-10-07T08:00:00.000Z",
        updated_at: null,
      }),
    ).toMatchObject({ branchId: "b1", parentId: "d0", managerName: "Ahmad Saleh", managerCode: "EMP-00002" });
  });

  it("name is required; whole restaurant / no parent / no manager are left out", () => {
    expect(departmentFormSchema.safeParse(departmentToForm(null)).success).toBe(false);
    expect(toCreateDepartmentRequest({ name: " Kitchen ", branchId: "", parentId: "", managerId: "" })).toEqual({ name: "Kitchen" });
    expect(toCreateDepartmentRequest({ name: "Bar", branchId: "b1", parentId: "d1", managerId: "e1" })).toEqual({
      name: "Bar",
      branch_id: "b1",
      parent_department_id: "d1",
      manager_employee_id: "e1",
    });
  });

  it("the patch sends only changes; cleared fields go as null", () => {
    const department = { ...dept("d1", "d0", "b1"), name: "Kitchen", managerId: "e1" };

    expect(buildDepartmentPatch(department, departmentToForm(department))).toEqual({});
    expect(buildDepartmentPatch(department, { name: "Kitchen", branchId: "", parentId: "", managerId: "" })).toEqual({
      branch_id: null,
      parent_department_id: null,
      manager_employee_id: null,
    });
  });

  it("parents: never itself or below it; same branch or whole restaurant", () => {
    const all = [dept("root", null), dept("ops", "root"), dept("kitchen", "ops"), dept("abdoun", null, "b2"), dept("bar", null, "b1")];

    expect([...descendantIds(all, "root")].sort()).toEqual(["kitchen", "ops"]);
    expect(parentOptions(all, "", "ops").map((d) => d.id)).toEqual(["root"]);
    expect(parentOptions(all, "b1", null).map((d) => d.id)).toEqual(["root", "ops", "kitchen", "bar"]);
  });
});

describe("positions (v1.0 §3)", () => {
  it("maps and builds requests; grade is a whole number 0–99", () => {
    const position = mapPosition({
      id: "p1",
      title: "Branch Manager",
      department_id: null,
      reports_to_position_id: "p0",
      grade_level: 2,
      active: true,
      created_by: "u1",
      updated_by: null,
      created_at: "2026-10-07T08:00:00.000Z",
      updated_at: null,
    });

    expect(position.archivedAt).toBeNull();
    expect(
      mapPosition({
        id: "p9",
        title: "Old title",
        department_id: null,
        reports_to_position_id: null,
        grade_level: null,
        active: false,
        archived_at: "2026-10-20T08:00:00.000Z",
        created_by: null,
        updated_by: null,
        created_at: "2026-10-07T08:00:00.000Z",
        updated_at: null,
      }).archivedAt,
    ).toBe("2026-10-20T08:00:00.000Z");
    expect(positionToForm(position)).toEqual({ title: "Branch Manager", departmentId: "", reportsToId: "p0", gradeLevel: "2" });
    expect(positionFormSchema.safeParse({ title: "x", departmentId: "", reportsToId: "", gradeLevel: "1.5" }).success).toBe(false);
    expect(positionFormSchema.safeParse({ title: "x", departmentId: "", reportsToId: "", gradeLevel: "100" }).success).toBe(false);
    expect(toCreatePositionRequest({ title: " Chef ", departmentId: "d1", reportsToId: "", gradeLevel: "3" })).toEqual({
      title: "Chef",
      department_id: "d1",
      grade_level: 3,
    });
    expect(buildPositionPatch(position, { title: "Branch Manager", departmentId: "", reportsToId: "", gradeLevel: "" })).toEqual({
      reports_to_position_id: null,
      grade_level: null,
    });
  });

  it("reports-to options skip itself, positions below it and stopped ones", () => {
    const all = [pos("owner", null), pos("manager", "owner"), pos("chef", "manager"), pos("old", null, { active: false })];

    expect(reportsToOptions(all, "manager").map((p) => p.id)).toEqual(["owner"]);
    expect(reportsToOptions(all, null).map((p) => p.id)).toEqual(["owner", "manager", "chef"]);
  });

  it("active first, then grade, then title", () => {
    const sorted = sortPositions(
      [pos("b", null, { gradeLevel: 2 }), pos("a", null, { gradeLevel: 2 }), pos("z", null, { gradeLevel: 0 }), pos("x", null, { active: false })],
      "en",
    );

    expect(sorted.map((p) => p.id)).toEqual(["z", "a", "b", "x"]);
  });

  it("POSITION_IN_USE says how many block the stop", () => {
    const error = { isAxiosError: true, response: { status: 409, data: { code: "POSITION_IN_USE", active_employees: 3, active_children: 1 } } };

    expect(positionInUse(error)).toEqual({ employees: 3, children: 1 });
    expect(positionInUse(new Error("x"))).toBeNull();
  });

  it("flattens the org chart with parent ids", () => {
    const rows = flattenOrgChart([
      {
        id: "owner",
        title: "Owner",
        department_id: null,
        grade_level: 0,
        employees: [{ id: "e1", employee_code: "EMP-00001", full_name: "Sara" }],
        direct_reports_count: 1,
        children: [{ id: "manager", title: "Manager", department_id: null, grade_level: 1, employees: [], direct_reports_count: 0, children: [] }],
      },
    ]);

    expect(rows.map((row) => [row.id, row.parentId])).toEqual([
      ["owner", null],
      ["manager", "owner"],
    ]);
    expect(rows[0]?.employees).toEqual([{ id: "e1", code: "EMP-00001", name: "Sara" }]);
  });
});

describe("employee position and sign-in user (v1.0 §4)", () => {
  const dto: EmployeeDto = {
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
    position_id: "p1",
    attendance_method: null,
    social_security_enrolled: true,
    bank_name: null,
    bank_iban: null,
    base_salary: "450.0000",
    currency_code: "JOD",
    photo_url: null,
    user: { id: "u1", username: "ahmad.saleh", email: "a@x.test", full_name: "Ahmad Saleh", status: "active" },
    created_at: "2026-09-30T12:23:49.215Z",
    updated_at: null,
  };

  it("maps the linked user (or none)", () => {
    expect(mapEmployee(dto).user).toEqual({ id: "u1", username: "ahmad.saleh", email: "a@x.test", fullName: "Ahmad Saleh", status: "active" });
    expect(mapEmployee({ ...dto, user: null }).user).toBeNull();
    expect(mapEmployee({ ...dto, user: undefined }).user).toBeNull();
  });

  it("position is sent on create and cleared with null", () => {
    const employee = mapEmployee(dto);

    expect(toCreateEmployeeRequest({ ...NEW_EMPLOYEE, fullName: "A", nationalId: "1", hireDate: "2026-09-01", branchId: "b1", positionId: "p1" })).toMatchObject({
      position_id: "p1",
    });
    expect(buildEmployeePatch(employee, { ...employeeToForm(employee), positionId: "" })).toEqual({ position_id: null });
    expect(buildEmployeePatch(employee, { ...employeeToForm(employee), positionId: "p2" })).toEqual({ position_id: "p2" });
  });

  it("the list row keeps the position id", () => {
    expect(
      mapEmployeeRow({
        id: "e1",
        employee_code: "EMP-00002",
        full_name: "Ahmad",
        branch_id: "b1",
        position_id: "p1",
        position_title: "Chef",
        employment_status: "active",
        hire_date: "2026-09-01",
      }),
    ).toMatchObject({ positionId: "p1", positionTitle: "Chef" });
  });
});
