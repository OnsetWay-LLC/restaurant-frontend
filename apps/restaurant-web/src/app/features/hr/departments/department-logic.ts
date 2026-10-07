import {
  z,
} from "zod";

import type {
  CreateDepartmentRequestDto,
  Department,
  DepartmentDto,
  UpdateDepartmentRequestDto,
} from "./departments.types";

/*
 * ==========================================
 * DEPARTMENT LOGIC (v1.0 §2)
 * ==========================================
 */
export function mapDepartment(dto: DepartmentDto): Department {
  return {
    id: dto.id,
    name: dto.name,
    branchId: dto.branch_id,
    branchName: dto.branch_name,
    parentId: dto.parent_department_id,
    parentName: dto.parent_department_name,
    managerId: dto.manager_employee_id,
    managerName: dto.manager_full_name,
    managerCode: dto.manager_employee_code,
    createdAt: dto.created_at,
  };
}

/*
 * "" in the branch select = the whole
 * restaurant.
 */
export const WHOLE_RESTAURANT = "";

export const departmentFormSchema = z.object({
  name: z.string().trim().min(1, "departments.form.nameRequired").max(100, "employees.form.errors.tooLong"),
  branchId: z.string(),
  parentId: z.string(),
  managerId: z.string(),
});

export type DepartmentFormValues = z.infer<typeof departmentFormSchema>;

export function departmentToForm(department: Department | null, defaults: Partial<DepartmentFormValues> = {}): DepartmentFormValues {
  return {
    name: department?.name ?? "",
    branchId: department?.branchId ?? WHOLE_RESTAURANT,
    parentId: department?.parentId ?? "",
    managerId: department?.managerId ?? "",
    ...defaults,
  };
}

export function toCreateDepartmentRequest(values: DepartmentFormValues): CreateDepartmentRequestDto {
  const body: CreateDepartmentRequestDto = {
    name: values.name.trim(),
  };

  if (values.branchId) body.branch_id = values.branchId;
  if (values.parentId) body.parent_department_id = values.parentId;
  if (values.managerId) body.manager_employee_id = values.managerId;

  return body;
}

export function buildDepartmentPatch(department: Department, values: DepartmentFormValues): UpdateDepartmentRequestDto {
  const patch: UpdateDepartmentRequestDto = {};

  if (values.name.trim() !== department.name) patch.name = values.name.trim();
  if (values.branchId !== (department.branchId ?? "")) patch.branch_id = values.branchId || null;
  if (values.parentId !== (department.parentId ?? "")) patch.parent_department_id = values.parentId || null;
  if (values.managerId !== (department.managerId ?? "")) patch.manager_employee_id = values.managerId || null;

  return patch;
}

/*
 * Every department under `id` (children,
 * grandchildren…) — can't be its parent
 * (CIRCULAR_HIERARCHY).
 */
export function descendantIds(departments: readonly Department[], id: string): Set<string> {
  const out = new Set<string>();
  const queue = [id];

  while (queue.length > 0) {
    const current = queue.shift();

    for (const department of departments) {
      if (department.parentId === current && !out.has(department.id)) {
        out.add(department.id);
        queue.push(department.id);
      }
    }
  }

  return out;
}

/*
 * Parents a department may sit under (§2):
 * not itself or below it; the same branch,
 * or a whole-restaurant parent.
 */
export function parentOptions(
  departments: readonly Department[],
  branchId: string,
  selfId: string | null,
): Department[] {
  const blocked = selfId ? descendantIds(departments, selfId) : new Set<string>();

  return departments.filter(
    (department) =>
      department.id !== selfId &&
      !blocked.has(department.id) &&
      (department.branchId === null || department.branchId === (branchId || null)),
  );
}

/*
 * Alphabetical among siblings (the tree keeps
 * sibling order).
 */
export function sortDepartments(departments: readonly Department[], locale: string): Department[] {
  return [...departments].sort((a, b) => a.name.localeCompare(b.name, locale));
}
