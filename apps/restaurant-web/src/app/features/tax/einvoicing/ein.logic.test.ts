import {
  describe,
  expect,
  it,
} from "vitest";

import {
  cancelReasonProblem,
  deadlineState,
  documentActions,
  documentParams,
  EMPTY_FILTERS,
  errorKey,
  payloadText,
  qrState,
  retryLabelKey,
  sourcePath,
  validationKey,
  validationRows,
} from "./ein-documents";

import {
  endpointPlaceholder,
  fieldErrors,
  formValues,
  isEmptyBody,
  isEndpointField,
  legalDate,
  missingRequired,
  otpProblem,
  outcomeTone,
  pickEndpoints,
  saStepFromNext,
  settingsBody,
  type EinSettings,
} from "./ein-settings";

const ALL = { retry: true, cancel: true, submit: true };

describe("documentActions", () => {
  it("offers nothing on accepted or cancelled", () => {
    expect(documentActions({ status: "accepted", document_kind: "invoice", last_error_code: null }, ALL)).toEqual([]);
    expect(documentActions({ status: "cancelled", document_kind: "invoice", last_error_code: null }, ALL)).toEqual([]);
  });

  it("rejected: rebuild and cancel, never a plain retry", () => {
    expect(documentActions({ status: "rejected", document_kind: "invoice", last_error_code: "EIN_REJECTED" }, ALL)).toEqual(["resubmit", "cancel"]);
  });

  it("failed and pending: rebuild, retry, cancel", () => {
    expect(documentActions({ status: "failed", document_kind: "invoice", last_error_code: null }, ALL)).toEqual(["resubmit", "retry", "cancel"]);
    expect(documentActions({ status: "pending", document_kind: "invoice", last_error_code: "EIN_NETWORK_ERROR" }, ALL)).toEqual(["resubmit", "retry", "cancel"]);
  });

  it("submitted: retry asks for the status", () => {
    expect(documentActions({ status: "submitted", document_kind: "invoice", last_error_code: null }, ALL)).toEqual(["retry", "cancel"]);
    expect(retryLabelKey("submitted")).toBe("einDocs.actions.checkStatus");
    expect(retryLabelKey("failed")).toBe("einDocs.actions.retry");
  });

  it("credit note waiting for its original gets no send button", () => {
    expect(documentActions({ status: "pending", document_kind: "credit_note", last_error_code: "EIN_ORIGINAL_NOT_ACCEPTED" }, ALL)).toEqual(["cancel"]);
  });

  it("credit note with an unreported original can report it", () => {
    expect(documentActions({ status: "failed", document_kind: "credit_note", last_error_code: "EIN_ORIGINAL_NOT_FOUND" }, ALL)[0]).toBe("report-original");
    expect(documentActions({ status: "failed", document_kind: "invoice", last_error_code: "EIN_ORIGINAL_NOT_FOUND" }, ALL)).not.toContain("report-original");
  });

  it("respects permissions", () => {
    expect(documentActions({ status: "failed", document_kind: "invoice", last_error_code: null }, { retry: false, cancel: false, submit: false })).toEqual([]);
  });
});

describe("documents helpers", () => {
  it("cancel reason 3..500", () => {
    expect(cancelReasonProblem(" a ")).toBe("einDocs.cancel.errors.short");
    expect(cancelReasonProblem("wrong buyer")).toBeNull();
    expect(cancelReasonProblem("x".repeat(501))).toBe("einDocs.cancel.errors.long");
  });

  it("list params drop empty filters and bad countries", () => {
    expect(documentParams({ ...EMPTY_FILTERS, country: "J", number: " INV-1 " }, 50, 0)).toEqual({
      status: undefined, country_code: undefined, branch_id: undefined, source_type: undefined, document_kind: undefined, local_number: "INV-1", from: undefined, to: undefined, limit: 50, offset: 0,
    });
    expect(documentParams({ ...EMPTY_FILTERS, country: "EG", status: "failed" }, 50, 100).country_code).toBe("EG");
  });

  it("source links by type", () => {
    expect(sourcePath({ source_type: "pos_refund", source_id: "r1" })).toBe("/pos/refunds/r1");
    expect(sourcePath({ source_type: "sal_invoice_void", source_id: "i1" })).toBe("/sales/invoices/i1");
    expect(sourcePath({ source_type: "sal_credit_note", source_id: "c1" })).toBe("/sales/credit-notes/c1");
    expect(sourcePath({ source_type: "other", source_id: "x" })).toBeNull();
  });

  it("validation rows from strings or objects", () => {
    expect(validationRows({ validation: { errors: ["EG_SELLER_RIN", "Bad date", { code: "EG_LINE_3", message: "Line 3 qty" }] } })).toEqual([
      { code: "EG_SELLER_RIN", message: null, field: null },
      { code: null, message: "Bad date", field: null },
      { code: "EG_LINE_3", message: "Line 3 qty", field: null },
    ]);
    expect(validationRows(null)).toEqual([]);
    expect(validationKey("EG_LINE_3")).toBe("einDocs.validation.EG_LINE");
    expect(validationKey("EG_RECEIVER_NAME")).toBe("einDocs.validation.EG_RECEIVER");
    expect(validationKey("XX")).toBe("einDocs.validation.other");
  });

  it("error keys", () => {
    expect(errorKey(null)).toBeNull();
    expect(errorKey("EIN_NETWORK_ERROR")).toBe("einDocs.lastError.EIN_NETWORK_ERROR");
    expect(errorKey("JO_SOMETHING")).toBe("einDocs.lastError.other");
  });

  it("payload text pretty-prints JSON", () => {
    expect(payloadText('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(payloadText("<xml/>")).toBe("<xml/>");
    expect(payloadText(null)).toBe("");
  });

  it("QR state", () => {
    expect(qrState({ qr_payload: "", qr_is_final: false, status: "accepted" })).toBe("none");
    expect(qrState({ qr_payload: "PENDING-EINV|EG|1|x", qr_is_final: false, status: "pending" })).toBe("placeholder");
    expect(qrState({ qr_payload: "abc", qr_is_final: true, status: "pending" })).toBe("final");
  });

  it("deadline state", () => {
    const now = Date.parse("2026-11-10T10:00:00Z");

    expect(deadlineState({ deadline_at: "2026-11-10T09:00:00Z", status: "pending" }, now)).toBe("past");
    expect(deadlineState({ deadline_at: "2026-11-10T12:00:00Z", status: "pending" }, now)).toBe("near");
    expect(deadlineState({ deadline_at: "2026-11-11T12:00:00Z", status: "pending" }, now)).toBeNull();
    expect(deadlineState({ deadline_at: "2026-11-10T09:00:00Z", status: "accepted" }, now)).toBeNull();
  });
});

const SETTINGS: EinSettings = {
  country_code: "EG",
  display_name: "Egypt",
  implemented: true,
  status: "implemented",
  integration_model: "direct_api",
  enabled: false,
  environment: "sandbox",
  config: { seller_rin: "100015840", sign_receipts: true, buyer_required_threshold: 150000 },
  credentials: [{ key: "client_id", set: true, masked: "ab••yz" }, { key: "client_secret", set: false, masked: null }],
  credential_fields: [
    { key: "client_id", label: "Client ID", location: "credentials", type: "string", required: true },
    { key: "client_secret", label: "Client secret", location: "credentials", type: "secret", required: true },
  ],
  config_fields: [
    { key: "seller_rin", label: "RIN", location: "config", type: "string", required: true },
    { key: "activity_code", label: "Activity", location: "config", type: "string", required: true },
    { key: "sign_receipts", label: "Sign", location: "config", type: "boolean" },
    { key: "buyer_required_threshold", label: "Threshold", location: "config", type: "number" },
    { key: "document_mode", label: "Mode", location: "config", type: "select", options: ["auto", "receipt", "invoice"], default: "auto" },
  ],
};

describe("settings form", () => {
  it("values: config prefilled, secrets never", () => {
    const values = formValues(SETTINGS);

    expect(values.config).toEqual({ seller_rin: "100015840", activity_code: "", sign_receipts: true, buyer_required_threshold: "150000", document_mode: "auto" });
    expect(values.credentials).toEqual({ client_id: "", client_secret: "" });
  });

  it("body: unchanged form is empty except defaults the server lacks", () => {
    const body = settingsBody(SETTINGS, formValues(SETTINGS));

    expect(body).toEqual({ config: { document_mode: "auto" } });
  });

  it("body: typed secrets, removed secrets, cleared config, numbers", () => {
    const values = formValues(SETTINGS);

    values.credentials.client_secret = "s3cret";
    values.clear.client_id = true;
    values.config.seller_rin = "";
    values.config.buyer_required_threshold = "200000";
    values.config.sign_receipts = false;
    values.config.document_mode = "auto";
    values.enabled = true;

    expect(settingsBody(SETTINGS, values)).toEqual({
      enabled: true,
      credentials: { client_secret: "s3cret", client_id: "" },
      config: { seller_rin: null, buyer_required_threshold: 200000, sign_receipts: false, document_mode: "auto" },
    });
  });

  it("isEmptyBody", () => {
    expect(isEmptyBody({})).toBe(true);
    expect(isEmptyBody({ enabled: true })).toBe(false);
  });

  it("missing required before enabling", () => {
    const values = formValues(SETTINGS);

    expect(missingRequired(SETTINGS, values)).toEqual(["config.activity_code", "credentials.client_secret"]);
    values.clear.client_id = true;
    expect(missingRequired(SETTINGS, values)).toContain("credentials.client_id");
  });

  it("server errors land beside their field, the rest on top", () => {
    const specs = [...(SETTINGS.config_fields ?? []), ...(SETTINGS.credential_fields ?? [])];

    expect(fieldErrors([
      { field: "config.activity_code", code: "REQUIRED", message: "Activity code is required" },
      { field: "credentials.client_id", code: "X", message: "Bad id" },
      { field: "config.unknown", code: "Y", message: "Something else" },
    ], specs)).toEqual({
      "config.activity_code": "Activity code is required",
      "credentials.client_id": "Bad id",
      "": "Something else",
    });
    expect(fieldErrors(null, specs)).toEqual({});
  });

  it("legal date tags", () => {
    expect(legalDate("ATCUD + QR from 2025 [SEC]")).toEqual({ text: "ATCUD + QR from 2025", tag: "SEC" });
    expect(legalDate("No tag")).toEqual({ text: "No tag", tag: null });
    expect(legalDate("Phase 2 [CONFLICT]").tag).toBe("CONFLICT");
  });
});

describe("Saudi onboarding", () => {
  it("next step by its words", () => {
    expect(saStepFromNext("compliance-csid")).toBe(1);
    expect(saStepFromNext("Enter the OTP from Fatoora")).toBe(1);
    expect(saStepFromNext("run_compliance_checks")).toBe(2);
    expect(saStepFromNext("production-csid")).toBe(3);
    expect(saStepFromNext("enable settings")).toBe(4);
    expect(saStepFromNext("generate-csr")).toBe(0);
    expect(saStepFromNext("")).toBeNull();
    expect(saStepFromNext(undefined)).toBeNull();
  });

  it("OTP is six digits", () => {
    expect(otpProblem("123456")).toBeNull();
    expect(otpProblem("12345")).toBe("einSettings.sa.errors.otp");
    expect(otpProblem("12a456")).toBe("einSettings.sa.errors.otp");
  });

  it("check outcomes", () => {
    expect(outcomeTone("PASSED")).toBe("success");
    expect(outcomeTone("failed")).toBe("error");
    expect(outcomeTone("WARNING")).toBe("warning");
    expect(outcomeTone(null)).toBe("error");
  });
});

describe("API address (X4 addendum)", () => {
  const endpoints = { production: "https://api.example/prod", sandbox: "https://api.example/sandbox", effective: "https://custom.example", overridden: true };

  it("is shown under base_url only", () => {
    expect(isEndpointField({ key: "base_url", location: "config" })).toBe(true);
    expect(isEndpointField({ key: "api_url", location: "config" })).toBe(false);
    expect(isEndpointField({ key: "base_url", location: "credentials" })).toBe(false);
  });

  it("uses the picked environment's address as the placeholder", () => {
    expect(endpointPlaceholder(endpoints, "sandbox", "x")).toBe("https://api.example/sandbox");
    expect(endpointPlaceholder(endpoints, "production", "x")).toBe("https://api.example/prod");
    expect(endpointPlaceholder({ production: " " }, "production", "https://default")).toBe("https://default");
    expect(endpointPlaceholder(null, "sandbox", undefined)).toBeUndefined();
  });

  it("prefers the settings reply's endpoints", () => {
    expect(pickEndpoints({ endpoints }, { endpoints: null })).toBe(endpoints);
    expect(pickEndpoints(undefined, { endpoints })).toBe(endpoints);
    expect(pickEndpoints(null, null)).toBeNull();
  });
});
