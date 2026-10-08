import { describe, expect, it } from "vitest";

import {
  allowancesTotal,
  contractActions,
  contractEndTone,
  contractFormSchema,
  endDateRule,
  mapContract,
  mustStartAfter,
  renewalDefaults,
  sortContracts,
  terminateSchema,
  toCreateContractRequest,
  toRenewRequest,
  type ContractFormValues,
} from "./contracts/contract-logic";

import type { Contract, ContractDto } from "./contracts/contracts.types";

import {
  buildDocumentPatch,
  documentFormSchema,
  documentToForm,
  expiryTone,
  isPreviewable,
  mapDocument,
  sortDocuments,
  toDocumentFormData,
  validateDocumentFile,
} from "./documents/document-logic";

import type { EmployeeDocumentDto } from "./documents/documents.types";

const documentDto = (over: Partial<EmployeeDocumentDto> = {}): EmployeeDocumentDto => ({
  id: "d1",
  employee_id: "e1",
  document_type: "passport",
  document_number: "P123",
  issue_date: "2025-12-10",
  expiry_date: "2026-10-26",
  notes: null,
  has_file: true,
  file_name: "passport.pdf",
  file_mime: "application/pdf",
  file_size: 14,
  status: "active",
  days_to_expiry: 20,
  expiry_status: "warning",
  created_by: "u1",
  updated_by: null,
  created_at: "2026-10-06T08:00:00.000Z",
  updated_at: null,
  ...over,
});

const contractDto = (over: Partial<ContractDto> = {}): ContractDto => ({
  id: "c1",
  employee_id: "e1",
  contract_type: "fixed_term",
  start_date: "2026-01-01",
  end_date: "2026-12-31",
  base_salary: "520.0000",
  currency_code: "JOD",
  allowances: { Housing: 50, Transport: 25 },
  allowances_total: "75.0000",
  status: "active",
  previous_contract_id: null,
  renewed_by_contract_id: null,
  termination_date: null,
  termination_reason: null,
  notes: null,
  days_to_end: 85,
  created_by: "u1",
  updated_by: null,
  created_at: "2026-01-01T08:00:00.000Z",
  updated_at: null,
  ...over,
});

const file = (name: string, type: string, size = 1000) => {
  const blob = new File(["x"], name, { type });

  Object.defineProperty(blob, "size", { value: size });

  return blob;
};

describe("documents (HR & Attendance v1.0 §5)", () => {
  it("maps the document; no file → null", () => {
    expect(mapDocument(documentDto())).toMatchObject({
      type: "passport",
      file: { name: "passport.pdf", mime: "application/pdf", size: 14 },
      archived: false,
      expiryStatus: "warning",
    });
    expect(mapDocument(documentDto({ has_file: false, status: "archived" }))).toMatchObject({ file: null, archived: true });
  });

  it("only PDF / JPG / PNG up to 10 MB", () => {
    expect(validateDocumentFile(null)).toBeNull();
    expect(validateDocumentFile(file("a.pdf", "application/pdf"))).toBeNull();
    expect(validateDocumentFile(file("a.png", "image/png"))).toBeNull();
    expect(validateDocumentFile(file("a.jpg", ""))).toBeNull();
    expect(validateDocumentFile(file("a.docx", "application/msword"))).toBe("documents.form.fileType");
    expect(validateDocumentFile(file("big.pdf", "application/pdf", 10 * 1024 * 1024 + 1))).toBe("documents.form.fileTooLarge");
  });

  it("expiry can't be before issue", () => {
    const values = { ...documentToForm(null), issueDate: "2026-10-01", expiryDate: "2026-09-30" };

    expect(documentFormSchema.safeParse(values).success).toBe(false);
    expect(documentFormSchema.safeParse({ ...values, expiryDate: "" }).success).toBe(true);
  });

  it("the new document goes as multipart without empty fields", () => {
    const pdf = file("scan.pdf", "application/pdf");
    const data = toDocumentFormData({ type: "residency", number: " R-1 ", issueDate: "", expiryDate: "2027-01-01", notes: "" }, pdf);

    expect([...data.keys()]).toEqual(["document_type", "document_number", "expiry_date", "file"]);
    expect(data.get("document_number")).toBe("R-1");
    expect(data.get("file")).toBe(pdf);
  });

  it("the patch sends only changes; cleared fields go as null", () => {
    const document = mapDocument(documentDto());

    expect(buildDocumentPatch(document, documentToForm(document))).toEqual({});
    expect(buildDocumentPatch(document, { ...documentToForm(document), number: "", expiryDate: "", notes: "renewed" })).toEqual({
      document_number: null,
      expiry_date: null,
      notes: "renewed",
    });
  });

  it("badge tone per expiry status", () => {
    expect(expiryTone("valid")).toBe("success");
    expect(expiryTone("warning")).toBe("warning");
    expect(expiryTone("critical")).toBe("error");
    expect(expiryTone("expired")).toBe("error");
    expect(expiryTone(null)).toBeNull();
  });

  it("active first, nearest expiry first, no expiry last", () => {
    const sorted = sortDocuments([
      mapDocument(documentDto({ id: "none", days_to_expiry: null, expiry_status: null })),
      mapDocument(documentDto({ id: "far", days_to_expiry: 200 })),
      mapDocument(documentDto({ id: "archived", days_to_expiry: 1, status: "archived" })),
      mapDocument(documentDto({ id: "expired", days_to_expiry: -3 })),
    ]);

    expect(sorted.map((d) => d.id)).toEqual(["expired", "far", "none", "archived"]);
  });

  it("previews PDF and images only", () => {
    expect(isPreviewable("application/pdf")).toBe("pdf");
    expect(isPreviewable("image/png")).toBe("image");
    expect(isPreviewable("application/zip")).toBeNull();
  });
});

describe("contracts (v1.0 §6)", () => {
  const base: ContractFormValues = {
    type: "fixed_term",
    startDate: "2026-11-01",
    endDate: "2027-10-31",
    baseSalary: "520",
    allowances: [],
    notes: "",
  };

  it("maps allowances to rows", () => {
    const contract = mapContract(contractDto());

    expect(contract.allowances).toEqual([
      { name: "Housing", amount: "50.0000" },
      { name: "Transport", amount: "25.0000" },
    ]);
    expect(contract.allowancesTotal).toBe("75.0000");
  });

  it("end date: hidden for permanent, required for fixed term / probation, optional part time", () => {
    expect(endDateRule("permanent")).toBe("hidden");
    expect(endDateRule("fixed_term")).toBe("required");
    expect(endDateRule("probation")).toBe("required");
    expect(endDateRule("part_time")).toBe("optional");

    const schema = contractFormSchema();

    expect(schema.safeParse({ ...base, endDate: "" }).success).toBe(false);
    expect(schema.safeParse({ ...base, type: "part_time", endDate: "" }).success).toBe(true);
    expect(schema.safeParse({ ...base, type: "permanent", endDate: "" }).success).toBe(true);
    expect(schema.safeParse({ ...base, endDate: "2026-10-01" }).success).toBe(false);
  });

  it("start not before hire; renewal after the old end", () => {
    expect(contractFormSchema({ hireDate: "2026-12-01" }).safeParse(base).success).toBe(false);
    expect(contractFormSchema({ mustStartAfter: "2026-11-01" }).safeParse(base).success).toBe(false);
    expect(contractFormSchema({ mustStartAfter: "2026-10-31" }).safeParse(base).success).toBe(true);
  });

  it("allowances: names required and unique, amounts ≥ 0, up to 20", () => {
    const schema = contractFormSchema();
    const row = (name: string, amount: string) => ({ name, amount });

    expect(schema.safeParse({ ...base, allowances: [row("Housing", "50"), row("housing", "10")] }).success).toBe(false);
    expect(schema.safeParse({ ...base, allowances: [row("", "50")] }).success).toBe(false);
    expect(schema.safeParse({ ...base, allowances: [row("Housing", "-5")] }).success).toBe(false);
    expect(schema.safeParse({ ...base, allowances: Array.from({ length: 21 }, (_, i) => row(`a${i}`, "1")) }).success).toBe(false);
    expect(allowancesTotal([row("Housing", "50.5"), row("Transport", "25"), row("Bad", "x")])).toBe("75.5000");
  });

  it("create request: permanent drops the end date; allowances as an object", () => {
    expect(
      toCreateContractRequest({ ...base, type: "permanent", allowances: [{ name: " Housing ", amount: "50" }], notes: " first " }),
    ).toEqual({
      contract_type: "permanent",
      start_date: "2026-11-01",
      base_salary: 520,
      allowances: { Housing: 50 },
      notes: "first",
    });
  });

  it("renewal starts the day after, same length; sends only what changed", () => {
    const old = mapContract(contractDto());
    const defaults = renewalDefaults(old);

    expect(defaults).toMatchObject({ type: "fixed_term", startDate: "2027-01-01", endDate: "2027-12-31", baseSalary: "520" });
    expect(toRenewRequest(defaults, old)).toEqual({ start_date: "2027-01-01", end_date: "2027-12-31" });
    expect(toRenewRequest({ ...defaults, baseSalary: "600", allowances: [{ name: "Housing", amount: "60" }] }, old)).toEqual({
      start_date: "2027-01-01",
      end_date: "2027-12-31",
      base_salary: 600,
      allowances: { Housing: 60 },
    });
    expect(renewalDefaults(mapContract(contractDto({ contract_type: "permanent", end_date: null })), "2026-10-07")).toMatchObject({
      startDate: "2026-10-07",
      endDate: "",
    });
  });

  it("ending early: inside the contract, reason required", () => {
    const schema = terminateSchema({ startDate: "2026-01-01", endDate: "2026-12-31" });

    expect(schema.safeParse({ date: "2026-06-30", reason: "Resigned" }).success).toBe(true);
    expect(schema.safeParse({ date: "2027-01-01", reason: "Resigned" }).success).toBe(false);
    expect(schema.safeParse({ date: "2026-06-30", reason: " " }).success).toBe(false);
  });

  it("actions: renew unless ended early or renewed; end only when active", () => {
    const active = mapContract(contractDto());

    expect(contractActions(active, true)).toEqual({ renew: true, terminate: true });
    expect(contractActions(active, false)).toEqual({ renew: false, terminate: false });
    expect(contractActions({ ...active, status: "expired" }, true)).toEqual({ renew: true, terminate: false });
    expect(contractActions({ ...active, status: "expired", renewedById: "c2" }, true)).toEqual({ renew: false, terminate: false });
    expect(contractActions({ ...active, status: "terminated" }, true)).toEqual({ renew: false, terminate: false });
  });

  it("active first, then newest start", () => {
    const c = (id: string, status: Contract["status"], start: string) => mapContract(contractDto({ id, status, start_date: start }));

    expect(sortContracts([c("old", "expired", "2024-01-01"), c("now", "active", "2025-01-01"), c("mid", "terminated", "2024-06-01")]).map((x) => x.id)).toEqual([
      "now",
      "mid",
      "old",
    ]);
  });

  it("INVALID_RENEWAL_START gives the day; alert tones", () => {
    const error = { isAxiosError: true, response: { status: 422, data: { code: "INVALID_RENEWAL_START", must_start_after: "2026-12-31" } } };

    expect(mustStartAfter(error)).toBe("2026-12-31");
    expect(mustStartAfter(new Error("x"))).toBeNull();
    expect(contractEndTone({ status: "expired", daysToEnd: -2 })).toBe("error");
    expect(contractEndTone({ status: "active", daysToEnd: 5 })).toBe("error");
    expect(contractEndTone({ status: "active", daysToEnd: 20 })).toBe("warning");
    expect(contractEndTone({ status: "active", daysToEnd: 60 })).toBe("info");
  });
});
