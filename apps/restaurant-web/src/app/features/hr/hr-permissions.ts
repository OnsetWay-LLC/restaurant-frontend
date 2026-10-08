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
  /*
   * v1.0 §5 (documents) and §6 (contracts)
   */
  documentView: "hr.employee_document.view",
  documentCreate: "hr.employee_document.create",
  documentUpdate: "hr.employee_document.update",
  contractView: "hr.contract.view",
  contractCreate: "hr.contract.create",
  contractUpdate: "hr.contract.update",
  /*
   * HR v1.2 §4 (shift swaps)
   */
  swapCreate: "hr.shift_swap.create",
  swapApprove: "hr.shift_swap.approve",
} as const;
