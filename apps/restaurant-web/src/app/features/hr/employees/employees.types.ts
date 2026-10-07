/*
 * ==========================================
 * EMPLOYEE (# HR — Employees.md v1.0)
 * ==========================================
 *
 * An HR record (name, ID, salary, branch…),
 * NOT a login: most staff (cooks, waiters)
 * have no user account (§0).
 *
 * employee_code (EMP-00001) is made by the
 * server and never sent. Dates are plain
 * days ("2026-09-01"); money is a string
 * with 4 decimals.
 */
export const EMPLOYMENT_STATUSES = [
  "active",
  "on_leave",
  "suspended",
  "terminated",
] as const;

export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const ATTENDANCE_METHODS = [
  "biometric",
  "pin",
  "geofenced_mobile",
] as const;

export type AttendanceMethod = (typeof ATTENDANCE_METHODS)[number];

export const GENDERS = [
  "male",
  "female",
] as const;

export interface EmployeeDto {
  id: string;
  branch_id: string;
  employee_code: string;
  full_name: string;
  national_id: string;
  date_of_birth: string | null;
  gender: string | null;
  nationality: string | null;
  hire_date: string;
  termination_date: string | null;
  employment_status: EmploymentStatus;
  position_id: string | null;
  attendance_method: AttendanceMethod | null;
  social_security_enrolled: boolean;
  bank_name: string | null;
  bank_iban: string | null;
  base_salary: string;
  currency_code: string | null;
  photo_url: string | null;

  /*
   * HR & Attendance v1.0 §4: the system user
   * linked to this employee (null = none).
   * Needed for punching in and "me" screens.
   */
  user?: EmployeeUserDto | null;
  created_at: string;
  updated_at: string | null;
}

export interface EmployeeUserDto {
  id: string;
  username: string;
  email: string | null;
  full_name: string | null;
  status: string;
}

export interface EmployeeUser {
  id: string;
  username: string;
  email: string | null;
  fullName: string | null;
  status: string;
}

export interface Employee {
  id: string;
  branchId: string;
  code: string;
  fullName: string;
  nationalId: string;
  dateOfBirth: string | null;
  gender: string | null;
  nationality: string | null;
  hireDate: string;
  terminationDate: string | null;
  status: EmploymentStatus;
  positionId: string | null;
  attendanceMethod: AttendanceMethod | null;
  socialSecurity: boolean;
  bankName: string | null;
  bankIban: string | null;
  baseSalary: string;
  currencyCode: string | null;
  photoUrl: string | null;
  user: EmployeeUser | null;
  createdAt: string;
  updatedAt: string | null;
}

/*
 * The list is short (§4): details come from
 * GET /hr/employees/:id.
 */
export interface EmployeeRowDto {
  id: string;
  employee_code: string;
  full_name: string;
  branch_id: string;
  position_id: string | null;
  position_title: string | null;
  employment_status: EmploymentStatus;
  hire_date: string;
}

export interface EmployeeRow {
  id: string;
  code: string;
  fullName: string;
  branchId: string;
  positionId: string | null;
  positionTitle: string | null;
  status: EmploymentStatus;
  hireDate: string;
}

export interface EmployeePageDto {
  items: EmployeeRowDto[];
  total: number;
  page: number;
  limit: number;
}

export interface EmployeeListParams {
  page: number;
  limit: number;
  search?: string;
  branchId?: string;
  status?: EmploymentStatus;
  positionId?: string;
}

/*
 * POST /hr/employees (§3). Never: code,
 * termination date, status (always active).
 */
export interface CreateEmployeeRequestDto {
  full_name: string;
  national_id: string;
  hire_date: string;
  branch_id: string;
  position_id?: string;
  date_of_birth?: string;
  gender?: string;
  nationality?: string;
  attendance_method?: AttendanceMethod;
  social_security_enrolled?: boolean;
  bank_name?: string;
  bank_iban?: string;
  base_salary?: number;
  currency_code?: string;
  photo_url?: string;
}

/*
 * PATCH /hr/employees/:id (§6): only what
 * changed; null clears an optional field.
 */
export interface UpdateEmployeeRequestDto {
  full_name?: string;
  national_id?: string;
  hire_date?: string;
  branch_id?: string;
  position_id?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  nationality?: string | null;
  attendance_method?: AttendanceMethod | null;
  social_security_enrolled?: boolean;
  bank_name?: string | null;
  bank_iban?: string | null;
  base_salary?: number;
  currency_code?: string;
  photo_url?: string | null;
  employment_status?: EmploymentStatus;
  termination_date?: string;
}
