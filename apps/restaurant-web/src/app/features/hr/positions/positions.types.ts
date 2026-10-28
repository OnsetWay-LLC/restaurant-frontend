/*
 * ==========================================
 * JOB POSITIONS (HR & Attendance v1.0 §3)
 * ==========================================
 *
 * A tree of titles: each position may report
 * to another one (Branch Manager → Owner),
 * may belong to a department and has an
 * optional grade. A position with active
 * employees or active children can't be
 * stopped (POSITION_IN_USE).
 */
export interface PositionDto {
  id: string;
  title: string;
  department_id: string | null;
  reports_to_position_id: string | null;
  grade_level: number | null;
  active: boolean;
  /* Archive contract (2026-10-21) */
  archived_at?: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface Position {
  id: string;
  title: string;
  departmentId: string | null;
  reportsToId: string | null;
  gradeLevel: number | null;
  active: boolean;
  archivedAt: string | null;
  createdAt: string;
}

export interface PositionPageDto {
  items: PositionDto[];
  total: number;
  page: number;
  limit: number;
}

export interface CreatePositionRequestDto {
  title: string;
  department_id?: string;
  reports_to_position_id?: string;
  grade_level?: number;
}

/*
 * null clears.
 */
export interface UpdatePositionRequestDto {
  title?: string;
  department_id?: string | null;
  reports_to_position_id?: string | null;
  grade_level?: number | null;
  active?: boolean;
}

/*
 * GET /hr/org-chart?branch_id= — the positions
 * tree with the people in each. The employee
 * shape isn't spelled out in the contract;
 * read defensively.
 */
export interface OrgChartEmployeeDto {
  id: string;
  employee_code?: string | null;
  full_name?: string | null;
  photo_url?: string | null;
}

export interface OrgChartNodeDto {
  id: string;
  title: string;
  department_id: string | null;
  grade_level: number | null;
  employees: OrgChartEmployeeDto[];
  direct_reports_count: number;
  children: OrgChartNodeDto[];
}

export interface OrgChartDto {
  branch_id: string | null;
  roots: OrgChartNodeDto[];
}

export interface OrgChartRow {
  id: string;
  parentId: string | null;
  title: string;
  departmentId: string | null;
  gradeLevel: number | null;
  employees: { id: string; code: string | null; name: string }[];
  directReports: number;
}
