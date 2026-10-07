/*
 * ==========================================
 * HR PERMISSION CODES
 * ==========================================
 *
 * # HR — Employees.md §1 + HR & Attendance
 * v1.0 §1 (branch scope: a user with one
 * branch sees that branch's data only — the
 * server filters; outside → SCOPE_OUT_OF_BOUNDS).
 */
export const HR = {
  employeeView: "hr.employee.view",
  employeeCreate: "hr.employee.create",
  employeeUpdate: "hr.employee.update",
  /*
   * v1.0 §2 (departments) and §3 (positions +
   * org chart)
   */
  departmentView: "org.department.view",
  departmentManage: "org.department.manage",
  positionView: "hr.position.view",
  positionCreate: "hr.position.create",
  positionUpdate: "hr.position.update",
} as const;
