import {
  z,
} from "zod";

import {
  DOCUMENT_TYPES,
  type DocumentType,
  type EmployeeDocument,
  type EmployeeDocumentDto,
  type ExpiryStatus,
  type UpdateDocumentRequestDto,
} from "./documents.types";

/*
 * ==========================================
 * DOCUMENT LOGIC (v1.0 §5)
 * ==========================================
 */
export function mapDocument(dto: EmployeeDocumentDto): EmployeeDocument {
  return {
    id: dto.id,
    employeeId: dto.employee_id,
    type: dto.document_type,
    number: dto.document_number,
    issueDate: dto.issue_date,
    expiryDate: dto.expiry_date,
    notes: dto.notes,
    file: dto.has_file ? { name: dto.file_name ?? "—", mime: dto.file_mime, size: dto.file_size } : null,
    archived: dto.status === "archived",
    daysToExpiry: dto.days_to_expiry,
    expiryStatus: dto.expiry_status,
    createdAt: dto.created_at,
    employeeCode: dto.employee_code ?? null,
    employeeName: dto.employee_full_name ?? null,
    branchId: dto.branch_id ?? null,
  };
}

/*
 * PDF / JPG / PNG up to 10 MB (the server
 * also checks the content).
 */
export const DOCUMENT_FILE_ACCEPT = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";

export const DOCUMENT_FILE_MAX_BYTES = 10 * 1024 * 1024;

const ALLOWED_MIME = new Set(["application/pdf", "image/jpeg", "image/png"]);

const ALLOWED_EXT = /\.(pdf|jpe?g|png)$/i;

/*
 * null = fine, otherwise the hr message key.
 */
export function validateDocumentFile(file: File | null): string | null {
  if (!file) {
    return null;
  }

  if (!(ALLOWED_MIME.has(file.type) || (file.type === "" && ALLOWED_EXT.test(file.name)))) {
    return "documents.form.fileType";
  }

  if (file.size > DOCUMENT_FILE_MAX_BYTES) {
    return "documents.form.fileTooLarge";
  }

  return null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const documentFormSchema = z
  .object({
    type: z.enum(DOCUMENT_TYPES),
    number: z.string().trim().max(100, "employees.form.errors.tooLong"),
    issueDate: z.string().refine((v) => v === "" || DAY.test(v), "documents.form.dateInvalid"),
    expiryDate: z.string().refine((v) => v === "" || DAY.test(v), "documents.form.dateInvalid"),
    notes: z.string().trim().max(1000, "employees.form.errors.tooLong"),
  })
  .refine((v) => !v.issueDate || !v.expiryDate || v.expiryDate >= v.issueDate, {
    path: ["expiryDate"],
    message: "documents.form.expiryBeforeIssue",
  });

export type DocumentFormValues = z.infer<typeof documentFormSchema>;

export function documentToForm(document: EmployeeDocument | null): DocumentFormValues {
  return {
    type: document?.type ?? "passport",
    number: document?.number ?? "",
    issueDate: document?.issueDate ?? "",
    expiryDate: document?.expiryDate ?? "",
    notes: document?.notes ?? "",
  };
}

/*
 * POST is multipart: empty fields are left
 * out, the file goes as `file`.
 */
export function toDocumentFormData(values: DocumentFormValues, file: File | null): FormData {
  const data = new FormData();

  data.append("document_type", values.type);

  if (values.number.trim()) data.append("document_number", values.number.trim());
  if (values.issueDate) data.append("issue_date", values.issueDate);
  if (values.expiryDate) data.append("expiry_date", values.expiryDate);
  if (values.notes.trim()) data.append("notes", values.notes.trim());
  if (file) data.append("file", file);

  return data;
}

/*
 * PATCH is JSON: only what changed, cleared
 * fields as null.
 */
export function buildDocumentPatch(document: EmployeeDocument, values: DocumentFormValues): UpdateDocumentRequestDto {
  const patch: UpdateDocumentRequestDto = {};
  const text = (value: string) => value.trim() || null;

  if (values.type !== document.type) patch.document_type = values.type;
  if (text(values.number) !== document.number) patch.document_number = text(values.number);
  if ((values.issueDate || null) !== document.issueDate) patch.issue_date = values.issueDate || null;
  if ((values.expiryDate || null) !== document.expiryDate) patch.expiry_date = values.expiryDate || null;
  if (text(values.notes) !== document.notes) patch.notes = text(values.notes);

  return patch;
}

export type ExpiryTone = "success" | "warning" | "error" | null;

export function expiryTone(status: ExpiryStatus | null): ExpiryTone {
  switch (status) {
    case "valid":
      return "success";
    case "warning":
      return "warning";
    case "critical":
    case "expired":
      return "error";
    default:
      return null;
  }
}

/*
 * Active ones first, nearest expiry first
 * (no expiry last), then by type.
 */
export function sortDocuments(documents: readonly EmployeeDocument[]): EmployeeDocument[] {
  return [...documents].sort(
    (a, b) =>
      Number(a.archived) - Number(b.archived) ||
      (a.daysToExpiry ?? Number.MAX_SAFE_INTEGER) - (b.daysToExpiry ?? Number.MAX_SAFE_INTEGER) ||
      a.type.localeCompare(b.type),
  );
}

export function isPreviewable(mime: string | null): "pdf" | "image" | null {
  if (mime === "application/pdf") return "pdf";
  if (mime === "image/jpeg" || mime === "image/png") return "image";

  return null;
}

export type { DocumentType };
