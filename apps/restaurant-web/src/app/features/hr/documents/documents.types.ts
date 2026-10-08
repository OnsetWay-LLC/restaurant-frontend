/*
 * ==========================================
 * EMPLOYEE DOCUMENTS (HR & Attendance v1.0 §5)
 * ==========================================
 */
export const DOCUMENT_TYPES = [
  "national_id",
  "passport",
  "residency",
  "work_permit",
  "health_certificate",
  "driving_license",
  "certificate",
  "other",
] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/*
 * valid (> 30 days) · warning (≤ 30) ·
 * critical (≤ 7) · expired · null (no expiry)
 */
export type ExpiryStatus = "valid" | "warning" | "critical" | "expired";

export interface EmployeeDocumentDto {
  id: string;
  employee_id: string;
  document_type: DocumentType;
  document_number: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  notes: string | null;
  has_file: boolean;
  file_name: string | null;
  file_mime: string | null;
  file_size: number | null;
  status: "active" | "archived";
  days_to_expiry: number | null;
  expiry_status: ExpiryStatus | null;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string | null;
  /*
   * Only on GET /hr/documents/expiring.
   */
  employee_code?: string;
  employee_full_name?: string;
  branch_id?: string;
}

export interface EmployeeDocument {
  id: string;
  employeeId: string;
  type: DocumentType;
  number: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  notes: string | null;
  file: { name: string; mime: string | null; size: number | null } | null;
  archived: boolean;
  daysToExpiry: number | null;
  expiryStatus: ExpiryStatus | null;
  createdAt: string;
  employeeCode: string | null;
  employeeName: string | null;
  branchId: string | null;
}

export interface UpdateDocumentRequestDto {
  document_type?: DocumentType;
  document_number?: string | null;
  issue_date?: string | null;
  expiry_date?: string | null;
  notes?: string | null;
}

export interface ExpiringDocumentsParams {
  withinDays: number;
  includeExpired: boolean;
  branchId?: string;
  page: number;
  limit: number;
}

export interface PageDto<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
