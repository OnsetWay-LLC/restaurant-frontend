/*
 * ==========================================
 * DEPARTMENTS (HR & Attendance v1.0 §2)
 * ==========================================
 *
 * A tree of departments. A department belongs
 * to the whole restaurant (branch_id null) or
 * to one branch; a child sits in the same
 * branch as its parent (or under a
 * whole-restaurant parent). No delete.
 */
export interface DepartmentDto {
  id: string;
  name: string;
  branch_id: string | null;
  parent_department_id: string | null;
  manager_employee_id: string | null;
  branch_name: string | null;
  parent_department_name: string | null;
  manager_employee_code: string | null;
  manager_full_name: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface Department {
  id: string;
  name: string;
  branchId: string | null;
  branchName: string | null;
  parentId: string | null;
  parentName: string | null;
  managerId: string | null;
  managerName: string | null;
  managerCode: string | null;
  createdAt: string;
}

export interface CreateDepartmentRequestDto {
  name: string;
  branch_id?: string;
  parent_department_id?: string;
  manager_employee_id?: string;
}

/*
 * null clears.
 */
export interface UpdateDepartmentRequestDto {
  name?: string;
  branch_id?: string | null;
  parent_department_id?: string | null;
  manager_employee_id?: string | null;
}
