import {
  z,
} from "zod";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  SETUP_ISSUE_CODES,
  TAX_CHANNELS,
  TAX_PERIOD_MONTHS,
  type AuditEntry,
  type AuditEntryDto,
  type BranchRates,
  type BranchRatesDto,
  type ChannelTaxGroup,
  type ChannelTaxGroupDto,
  type ComputeRequestDto,
  type Exemption,
  type ExemptionDto,
  type ExemptionReason,
  type ExemptionReasonDto,
  type PutTaxSettingsDto,
  type RateOverride,
  type RateOverrideDto,
  type RateState,
  type SetupIssue,
  type SetupIssueDto,
  type SetupStatus,
  type TaxBranch,
  type TaxBranchDto,
  type TaxChannel,
  type TaxGroup,
  type TaxGroupDto,
  type TaxRate,
  type TaxRateDto,
  type TaxSettings,
  type TaxSettingsDto,
} from "./tax.types";

/*
 * "16.0000" → 16; null / "" / junk → null.
 */
export function num(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
}

/*
 * 16 → "16", 7.5 → "7.5" (rates as people
 * write them, no trailing zeros).
 */
export function formatRate(value: number | null | undefined, locale = "en"): string {
  if (value === null || value === undefined) {
    return "—";
  }

  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(value)}%`;
}

// ---------- mappers ----------
export function mapSettings(dto: TaxSettingsDto): TaxSettings {
  return {
    taxBasis: dto.tax_basis ?? null,
    priceIncludesTax: dto.price_includes_tax ?? null,
    serviceChargeEnabled: Boolean(dto.service_charge_enabled),
    serviceChargeRate: num(dto.service_charge_rate),
    serviceChargeTaxable: dto.service_charge_taxable ?? null,
    serviceChargeTreatment: dto.service_charge_treatment ?? null,
    serviceChargeChannels: (dto.service_charge_channels ?? []).filter((channel) => TAX_CHANNELS.includes(channel)),
    taxPeriodMonths: dto.tax_period_months ?? null,
    taxPeriodStartDate: dto.tax_period_start_date ?? null,
    updatedAt: dto.updated_at ?? null,
    exemptItems: (dto.service_charge_exempt_items ?? []).map((item) => ({ id: item.item_id, name: item.name || "—" })),
  };
}

export function mapGroup(dto: TaxGroupDto): TaxGroup {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    description: dto.description ?? null,
    treatment: dto.tax_treatment,
    isActive: dto.is_active,
    usage: dto.usage ? { menuItems: dto.usage.menu_items ?? 0, channels: dto.usage.channels ?? 0 } : null,
  };
}

export function mapRate(dto: TaxRateDto): TaxRate {
  return {
    id: dto.id,
    groupId: dto.tax_group_id,
    groupCode: dto.tax_group_code,
    groupName: dto.tax_group_name ?? null,
    countryCode: dto.country_code,
    rate: num(dto.rate_value) ?? 0,
    effectiveFrom: dto.effective_from,
    effectiveTo: dto.effective_to ?? null,
    cancelledAt: dto.cancelled_at ?? null,
  };
}

export function mapChannel(dto: ChannelTaxGroupDto): ChannelTaxGroup {
  return {
    channel: dto.channel,
    groupId: dto.tax_group_id ?? null,
    groupCode: dto.tax_group_code ?? null,
    groupName: dto.tax_group_name ?? null,
    groupActive: dto.tax_group_active ?? null,
  };
}

export function mapBranch(dto: TaxBranchDto): TaxBranch {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    countryCode: dto.country_code ?? null,
    currencyCode: dto.currency_code ?? null,
    isHeadOffice: Boolean(dto.is_head_office),
    isActive: dto.status === "active",
    taxRegistrationNumber: dto.tax_registration_number ?? null,
    commercialRegistrationNumber: dto.commercial_registration_number ?? null,
    einvoiceSystem: dto.einvoice_system ?? null,
    exemptionThreshold: num(dto.exemption_approval_threshold),
    activeOverrides: dto.active_overrides ?? 0,
  };
}

export function mapBranchRates(dto: BranchRatesDto): BranchRates {
  return {
    branch: mapBranch(dto.branch),
    asOf: dto.as_of,
    groups: dto.groups.map((group) => ({
      groupId: group.tax_group_id,
      groupCode: group.tax_group_code,
      groupName: group.tax_group_name ?? null,
      treatment: group.tax_treatment,
      headOfficeRate: num(group.head_office_rate),
      branchRate: num(group.branch_rate),
      effectiveRate: num(group.effective_rate),
      source: group.source,
      overrideId: group.branch_override_id ?? null,
    })),
  };
}

export function mapOverride(dto: RateOverrideDto): RateOverride {
  return {
    id: dto.id,
    branchId: dto.branch_id,
    branchName: dto.branch_name ?? null,
    groupId: dto.tax_group_id,
    groupCode: dto.tax_group_code,
    groupName: dto.tax_group_name ?? null,
    rate: num(dto.rate_value) ?? 0,
    headOfficeRate: num(dto.head_office_rate),
    difference: num(dto.difference),
    effectiveFrom: dto.effective_from,
    effectiveTo: dto.effective_to ?? null,
    reason: dto.reason ?? null,
    createdByName: dto.created_by_name ?? null,
    createdAt: dto.created_at ?? null,
    status: dto.status,
  };
}

export function mapSetupStatus(dto: { ready: boolean; issues: SetupIssueDto[] }): SetupStatus {
  const issues: SetupIssue[] = (dto.issues ?? []).map((issue) => ({
    severity: issue.severity === "error" ? "error" : "warning",
    code: issue.code,
    known: (SETUP_ISSUE_CODES as readonly string[]).includes(issue.code),
    message: issue.message ?? null,
    countryCode: issue.country_code ?? null,
    groupCode: issue.tax_group_code ?? null,
    channel: issue.channel ?? null,
    branchId: issue.branch_id ?? null,
    codes: issue.codes ?? [],
    count: issue.count ?? null,
  }));

  return {
    ready: Boolean(dto.ready),
    // errors first: they stop every sale
    issues: issues.slice().sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1)),
  };
}

/*
 * old → new, one line per field that moved
 * (ids and bookkeeping left out).
 */
const AUDIT_HIDDEN = new Set(["id", "updated_at", "updated_by", "created_at", "created_by", "closed_override_id"]);

export function auditChanges(oldValues: Record<string, unknown> | null, newValues: Record<string, unknown> | null) {
  const before = oldValues ?? {};
  const after = newValues ?? {};
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((field) => !AUDIT_HIDDEN.has(field));

  return fields
    .filter((field) => JSON.stringify(before[field] ?? null) !== JSON.stringify(after[field] ?? null))
    .map((field) => ({ field, before: before[field] ?? null, after: after[field] ?? null }));
}

export function mapAudit(dto: AuditEntryDto): AuditEntry {
  return {
    id: dto.id,
    entity: dto.entity,
    entityId: dto.entity_id ?? null,
    branchId: dto.branch_id ?? null,
    action: dto.action,
    changes: auditChanges(dto.old_values, dto.new_values),
    changedByName: dto.changed_by_name ?? null,
    changedAt: dto.changed_at,
  };
}

export function mapReason(dto: ExemptionReasonDto): ExemptionReason {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    requiresCertificate: Boolean(dto.requires_certificate),
    requiresAttachment: Boolean(dto.requires_attachment),
    isActive: Boolean(dto.is_active),
    sortOrder: dto.sort_order ?? 0,
  };
}

export function mapExemption(dto: ExemptionDto): Exemption {
  return {
    id: dto.id,
    branchId: dto.branch_id,
    branchName: dto.branch_name ?? null,
    reasonCode: dto.reason_code,
    reasonName: dto.reason_name ?? null,
    requiresAttachment: Boolean(dto.requires_attachment),
    entityName: dto.entity_name,
    certificateNo: dto.certificate_no ?? null,
    notes: dto.notes ?? null,
    taxAmount: dto.tax_amount,
    currencyCode: dto.currency_code ?? null,
    status: dto.status,
    approvalMode: dto.approval_mode ?? null,
    hasAttachment: Boolean(dto.has_attachment),
    fileName: dto.file_name ?? null,
    fileSize: dto.file_size ?? null,
    requestedBy: dto.requested_by ?? null,
    requestedByName: dto.requested_by_name ?? null,
    requestedAt: dto.requested_at,
    decidedByName: dto.decided_by_name ?? null,
    decidedAt: dto.decided_at ?? null,
    rejectionReason: dto.rejection_reason ?? null,
    usedAt: dto.used_at ?? null,
    usedDocument: dto.used_document_id ? `${dto.used_document_type ?? ""} ${dto.used_document_id}`.trim() : null,
    cancelledAt: dto.cancelled_at ?? null,
  };
}

// ---------- rates ----------
/*
 * Where a rate stands today (the head
 * office's day).
 */
export function rateState(rate: Pick<TaxRate, "effectiveFrom" | "effectiveTo" | "cancelledAt">, today: string): RateState {
  if (rate.cancelledAt) {
    return "cancelled";
  }

  if (rate.effectiveFrom > today) {
    return "scheduled";
  }

  if (rate.effectiveTo && rate.effectiveTo < today) {
    return "past";
  }

  return "current";
}

export interface RateTimeline {
  groupId: string;
  groupCode: string;
  groupName: string | null;
  countryCode: string;
  current: TaxRate | null;
  rates: TaxRate[];
}

/*
 * One timeline per group × country, newest
 * period first. Countries the restaurant has
 * branches in show even without a rate yet,
 * so the gap is visible.
 */
export function rateTimelines(rates: TaxRate[], groups: TaxGroup[], countries: string[], today: string): RateTimeline[] {
  const standard = groups.filter((group) => group.treatment === "standard");
  const lines: RateTimeline[] = [];

  for (const group of standard) {
    const own = rates.filter((rate) => rate.groupId === group.id);
    const groupCountries = [...new Set([...countries, ...own.map((rate) => rate.countryCode)])].sort();

    for (const countryCode of groupCountries) {
      const list = own
        .filter((rate) => rate.countryCode === countryCode)
        .sort((a, b) => (a.effectiveFrom === b.effectiveFrom ? 0 : a.effectiveFrom < b.effectiveFrom ? 1 : -1));

      lines.push({
        groupId: group.id,
        groupCode: group.code,
        groupName: group.name,
        countryCode,
        current: list.find((rate) => rateState(rate, today) === "current") ?? null,
        rates: list,
      });
    }
  }

  return lines;
}

/*
 * The checklist: which tab fixes each issue
 * (the menu ones are fixed in the menu).
 */
export type SetupTab = "groups" | "rates" | "calculation" | "service" | "branches" | "period" | "reasons";

export const SETUP_TABS: readonly SetupTab[] = ["groups", "rates", "calculation", "service", "branches", "period", "reasons"];

export function issueTab(code: string): SetupTab | null {
  switch (code) {
    case "NO_TAX_GROUPS":
      return "groups";
    case "RATE_MISSING":
      return "rates";
    case "TAX_BASIS_MISSING":
    case "PRICE_MODE_MISSING":
    case "CHANNEL_GROUP_INACTIVE":
    case "CHANNEL_GROUP_MISSING":
      return "calculation";
    case "TAX_REGISTRATION_MISSING":
      return "branches";
    case "TAX_PERIOD_MISSING":
      return "period";
    default:
      return null;
  }
}

/*
 * A branch's rate against the head office's:
 * lower → green, higher → red.
 */
export function differenceTone(difference: number | null): "success" | "danger" | "neutral" {
  if (difference === null || difference === 0) {
    return "neutral";
  }

  return difference < 0 ? "success" : "danger";
}

// ---------- forms ----------
const CODE = /^[A-Za-z0-9_]+$/;

const rateValue = z
  .string()
  .trim()
  .min(1, "form.errors.rateRequired")
  .refine((value) => /^\d+([.,]\d{1,4})?$/.test(value) && Number(value.replace(",", ".")) <= 100, "form.errors.rateRange");

export const toRate = (value: string): number => Number(value.trim().replace(",", "."));

export const groupFormSchema = z.object({
  code: z.string().trim().min(1, "form.errors.codeRequired").max(40, "form.errors.tooLong").regex(CODE, "form.errors.codeFormat"),
  name: z.string().trim().min(1, "form.errors.nameRequired").max(120, "form.errors.tooLong"),
  description: z.string().trim().max(300, "form.errors.tooLong"),
  treatment: z.enum(["standard", "zero_rated", "exempt"]),
});

export type GroupFormValues = z.infer<typeof groupFormSchema>;

export function rateFormSchema(today: string) {
  return z.object({
    groupId: z.string().min(1, "form.errors.groupRequired"),
    countryCode: z.string().trim().regex(/^[A-Za-z]{2}$/, "form.errors.countryFormat"),
    rate: rateValue,
    effectiveFrom: z.string().min(1, "form.errors.dateRequired").refine((day) => day >= today, "form.errors.dateInPast"),
  });
}

export type RateFormValues = z.infer<ReturnType<typeof rateFormSchema>>;

export function overrideFormSchema(today: string) {
  return z.object({
    groupId: z.string().min(1, "form.errors.groupRequired"),
    rate: rateValue,
    effectiveFrom: z.string().min(1, "form.errors.dateRequired").refine((day) => day >= today, "form.errors.dateInPast"),
    reason: z.string().trim().min(1, "form.errors.reasonRequired").max(300, "form.errors.tooLong"),
  });
}

export type OverrideFormValues = z.infer<ReturnType<typeof overrideFormSchema>>;

const amountText = z
  .string()
  .trim()
  .refine((value) => value === "" || /^\d+([.,]\d{1,4})?$/.test(value), "form.errors.amountFormat");

export const branchConfigSchema = z.object({
  taxRegistrationNumber: z.string().trim().max(50, "form.errors.tooLong"),
  commercialRegistrationNumber: z.string().trim().max(50, "form.errors.tooLong"),
  einvoiceSystem: z
    .string()
    .trim()
    .max(30, "form.errors.tooLong")
    .refine((value) => value === "" || CODE.test(value), "form.errors.codeFormat"),
  exemptionThreshold: amountText,
});

export type BranchConfigValues = z.infer<typeof branchConfigSchema>;

const orNull = (value: string): string | null => value.trim() || null;

/*
 * Only what changed; "" clears.
 */
export function toBranchConfig(branch: TaxBranch, values: BranchConfigValues) {
  const body: Record<string, string | number | null> = {};
  const threshold = values.exemptionThreshold.trim() ? Number(values.exemptionThreshold.replace(",", ".")) : null;

  if (orNull(values.taxRegistrationNumber) !== branch.taxRegistrationNumber) {
    body.tax_registration_number = orNull(values.taxRegistrationNumber);
  }

  if (orNull(values.commercialRegistrationNumber) !== branch.commercialRegistrationNumber) {
    body.commercial_registration_number = orNull(values.commercialRegistrationNumber);
  }

  const einvoice = orNull(values.einvoiceSystem.toUpperCase());

  if (einvoice !== branch.einvoiceSystem) {
    body.einvoice_system = einvoice;
  }

  if (threshold !== branch.exemptionThreshold) {
    body.exemption_approval_threshold = threshold;
  }

  return body;
}

/*
 * Service charge: on → rate, treatment,
 * channels and "taxed?" all needed (no
 * default for "taxed?": the owner says yes
 * or no).
 */
export const serviceFormSchema = z
  .object({
    enabled: z.boolean(),
    rate: z.string().trim(),
    taxable: z.enum(["yes", "no", ""]),
    treatment: z.enum(["revenue", "staff_payable", ""]),
    channels: z.array(z.enum(TAX_CHANNELS)),
  })
  .superRefine((values, context) => {
    if (!values.enabled) {
      return;
    }

    const rate = Number(values.rate.replace(",", "."));

    if (!values.rate) {
      context.addIssue({ code: "custom", path: ["rate"], message: "form.errors.rateRequired" });
    } else if (!/^\d+([.,]\d{1,4})?$/.test(values.rate) || rate <= 0 || rate > 100) {
      context.addIssue({ code: "custom", path: ["rate"], message: "form.errors.serviceRateRange" });
    }

    if (!values.taxable) {
      context.addIssue({ code: "custom", path: ["taxable"], message: "form.errors.choose" });
    }

    if (!values.treatment) {
      context.addIssue({ code: "custom", path: ["treatment"], message: "form.errors.choose" });
    }

    if (values.channels.length === 0) {
      context.addIssue({ code: "custom", path: ["channels"], message: "form.errors.channelsRequired" });
    }
  });

export type ServiceFormValues = z.infer<typeof serviceFormSchema>;

export function serviceFormValues(settings: TaxSettings | null): ServiceFormValues {
  return {
    enabled: settings?.serviceChargeEnabled ?? false,
    rate: settings?.serviceChargeRate === null || settings?.serviceChargeRate === undefined ? "" : String(settings.serviceChargeRate),
    taxable: settings?.serviceChargeTaxable === null || settings?.serviceChargeTaxable === undefined ? "" : settings.serviceChargeTaxable ? "yes" : "no",
    treatment: settings?.serviceChargeTreatment ?? "",
    channels: settings?.serviceChargeChannels ?? [],
  };
}

/*
 * Off → only the switch (the rest is kept
 * for when it's turned back on).
 */
export function toServicePatch(values: ServiceFormValues): PutTaxSettingsDto {
  if (!values.enabled) {
    return { service_charge_enabled: false };
  }

  return {
    service_charge_enabled: true,
    service_charge_rate: Number(values.rate.replace(",", ".")),
    service_charge_taxable: values.taxable === "yes",
    service_charge_treatment: values.treatment || null,
    service_charge_channels: values.channels,
  };
}

export const periodFormSchema = z
  .object({
    months: z.string(),
    startDate: z.string(),
  })
  .superRefine((values, context) => {
    // both or neither (TAX_PERIOD_INCOMPLETE)
    if (values.months && !values.startDate) {
      context.addIssue({ code: "custom", path: ["startDate"], message: "form.errors.dateRequired" });
    }

    if (!values.months && values.startDate) {
      context.addIssue({ code: "custom", path: ["months"], message: "form.errors.choose" });
    }

    if (values.months && !TAX_PERIOD_MONTHS.includes(Number(values.months) as (typeof TAX_PERIOD_MONTHS)[number])) {
      context.addIssue({ code: "custom", path: ["months"], message: "form.errors.choose" });
    }
  });

export type PeriodFormValues = z.infer<typeof periodFormSchema>;

/*
 * The periods a year is cut into, from the
 * start date: 2 months from 1 Jan → Jan–Feb,
 * Mar–Apr, …
 */
export function periodPreview(months: number, startDate: string, count = 3): { from: string; to: string }[] {
  const [year, month, day] = startDate.split("-").map(Number);

  if (!year || !month || !day) {
    return [];
  }

  const periods: { from: string; to: string }[] = [];

  for (let index = 0; index < count; index += 1) {
    const from = new Date(Date.UTC(year, month - 1 + index * months, day));
    const to = new Date(Date.UTC(year, month - 1 + (index + 1) * months, day - 1));

    periods.push({ from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) });
  }

  return periods;
}

export const reasonFormSchema = z.object({
  code: z.string().trim().min(1, "form.errors.codeRequired").max(40, "form.errors.tooLong").regex(CODE, "form.errors.codeFormat"),
  name: z.string().trim().min(1, "form.errors.nameRequired").max(150, "form.errors.tooLong"),
  requiresCertificate: z.boolean(),
  requiresAttachment: z.boolean(),
  sortOrder: z.string().trim().regex(/^\d{0,6}$/, "form.errors.sortOrder"),
});

export type ReasonFormValues = z.infer<typeof reasonFormSchema>;

/*
 * The cashier's request: a certificate number
 * when the reason asks for one.
 */
export function exemptionFormSchema(reasons: ExemptionReason[]) {
  return z
    .object({
      branchId: z.string().min(1, "form.errors.branchRequired"),
      reasonCode: z.string().min(1, "form.errors.reasonCodeRequired"),
      entityName: z.string().trim().min(1, "form.errors.entityRequired").max(200, "form.errors.tooLong"),
      certificateNo: z.string().trim().max(100, "form.errors.tooLong"),
      notes: z.string().trim().max(500, "form.errors.tooLong"),
      taxAmount: z
        .string()
        .trim()
        .min(1, "form.errors.amountRequired")
        .refine((value) => /^\d+([.,]\d{1,4})?$/.test(value) && Number(value.replace(",", ".")) > 0, "form.errors.amountPositive"),
    })
    .superRefine((values, context) => {
      const reason = reasons.find((entry) => entry.code === values.reasonCode);

      if (reason?.requiresCertificate && !values.certificateNo) {
        context.addIssue({ code: "custom", path: ["certificateNo"], message: "form.errors.certificateRequired" });
      }
    });
}

export type ExemptionFormValues = z.infer<ReturnType<typeof exemptionFormSchema>>;

export const EXEMPTION_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];

export const EXEMPTION_FILE_MAX = 10 * 1024 * 1024;

export function exemptionFileError(file: File | null): "type" | "size" | null {
  if (!file) {
    return null;
  }

  if (!EXEMPTION_FILE_TYPES.includes(file.type)) {
    return "type";
  }

  return file.size > EXEMPTION_FILE_MAX ? "size" : null;
}

/*
 * What I may do with an exemption.
 */
export function exemptionActions(
  exemption: Pick<Exemption, "status" | "requestedBy">,
  can: { request: boolean; approve: boolean },
  me: string | null,
) {
  const open = exemption.status === "pending_approval";
  const live = open || exemption.status === "approved";
  const mine = Boolean(me && exemption.requestedBy === me);

  return {
    // the requester never decides their own (CANNOT_APPROVE_OWN_EXEMPTION)
    approve: open && can.approve && !mine,
    reject: open && can.approve && !mine,
    cancel: live && can.request,
    upload: live && can.request,
  };
}

// ---------- compute preview ----------
export interface PreviewLine {
  key: string;
  itemId: string;
  itemName: string;
  groupCode: string;
  quantity: string;
  unitPrice: string;
  discount: string;
}

export interface PreviewValues {
  branchId: string;
  channel: TaxChannel;
  transactionAt: string;
  tip: string;
  exemptionId: string;
  lines: PreviewLine[];
}

const decimal = (value: string): number => Number(value.trim().replace(",", ".") || 0);

/*
 * A line is a menu item, or a free line with
 * a tax group (open price). Empty lines are
 * left out.
 */
export function toComputeRequest(values: PreviewValues): ComputeRequestDto {
  const lines = values.lines
    .filter((line) => (line.itemId || line.groupCode) && line.unitPrice.trim() !== "")
    .map((line, index) => ({
      line_no: index + 1,
      ...(line.itemId ? { item_id: line.itemId } : { tax_group_code: line.groupCode }),
      quantity: decimal(line.quantity || "1"),
      unit_price: decimal(line.unitPrice),
      ...(line.discount.trim() ? { discount_amount: decimal(line.discount) } : {}),
    }));

  return {
    branch_id: values.branchId,
    channel: values.channel,
    ...(values.transactionAt ? { transaction_at: new Date(values.transactionAt).toISOString() } : {}),
    lines,
    ...(values.tip.trim() ? { tip_amount: decimal(values.tip) } : {}),
    exemption_id: values.exemptionId || null,
    source_document_type: "preview",
  };
}

export function previewLineErrors(line: PreviewLine): ("quantity" | "unitPrice" | "discount")[] {
  const errors: ("quantity" | "unitPrice" | "discount")[] = [];
  const number = /^\d+([.,]\d{1,4})?$/;

  if (line.quantity.trim() && (!number.test(line.quantity.trim()) || decimal(line.quantity) <= 0)) {
    errors.push("quantity");
  }

  if (line.unitPrice.trim() && !number.test(line.unitPrice.trim())) {
    errors.push("unitPrice");
  }

  if (line.discount.trim() && !number.test(line.discount.trim())) {
    errors.push("discount");
  }

  return errors;
}

// ---------- server error details ----------
/*
 * TAX_CONFIG_MISSING / SERVICE_CHARGE_INCOMPLETE
 * → the missing parts; PRICE_MODE_CONFIRMATION
 * → ask first.
 */
export function errorCode(error: unknown): string | null {
  return toApiError(error).code ?? null;
}

export function errorData(error: unknown): Record<string, unknown> {
  return (toApiError(error).data ?? {}) as Record<string, unknown>;
}

export interface MissingPart {
  part: string;
  channel: string | null;
  groupCode: string | null;
  countryCode: string | null;
}

/*
 * `missing` lists names ("tax_basis"), or
 * objects naming what's missing with where
 * ({ field: "rate", tax_group_code, … }).
 */
export function missingParts(error: unknown): MissingPart[] {
  const data = errorData(error);
  const missing = data.missing;

  if (!Array.isArray(missing)) {
    return [];
  }

  const text = (value: unknown) => (typeof value === "string" && value ? value : null);

  return missing.map((entry) => {
    const item = typeof entry === "object" && entry !== null ? (entry as Record<string, unknown>) : {};

    return {
      part: text(entry) ?? text(item.field) ?? text(item.code) ?? text(item.name) ?? "unknown",
      channel: text(item.channel) ?? text(data.channel),
      groupCode: text(item.tax_group_code) ?? text(data.tax_group_code),
      countryCode: text(item.country_code) ?? text(data.country_code),
    };
  });
}
