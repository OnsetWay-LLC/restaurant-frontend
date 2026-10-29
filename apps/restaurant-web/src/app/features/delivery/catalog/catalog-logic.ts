import {
  z,
} from "zod";

import {
  toApiError,
} from "@onsetway/api-client";

import type {
  StatusBadgeStatus,
} from "@onsetway/ui";

import type {
  CatalogEntry,
  CatalogEntryDto,
  CatalogImportEntry,
  Mapping,
  MappingDto,
  PriceList,
  PriceListDto,
  PriceListStatus,
  PriceRow,
  PriceRowDto,
  ProblemRow,
  RowKind,
  SavePriceListDto,
} from "./catalog.types";

const num = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

const toNumber = (value: string): number => Number(value.trim().replace(",", "."));

const decimal = /^\d+([.,]\d{1,4})?$/;

// ---------- price lists ----------
export const LIST_STATUS: Record<PriceListStatus, StatusBadgeStatus> = {
  draft: "pending",
  published: "active",
  archived: "inactive",
};

export function mapPriceList(dto: PriceListDto): PriceList {
  return {
    id: dto.id,
    providerId: dto.provider_id,
    providerName: dto.provider_name ?? null,
    branchId: dto.branch_id ?? null,
    branchName: dto.branch_name ?? null,
    name: dto.name,
    markupMode: dto.markup_mode,
    markupPercent: num(dto.markup_percent),
    markupAmount: num(dto.markup_amount),
    roundingStep: num(dto.rounding_step),
    currency: dto.currency_code,
    status: dto.status,
    version: dto.version_no,
    effectiveFrom: dto.effective_from ?? null,
    generatedAt: dto.generated_at ?? null,
    publishedAt: dto.published_at ?? null,
    counts: dto.counts ?? { items: 0, combos: 0, modifiers: 0, overrides: 0 },
  };
}

export function mapPriceRow(dto: PriceRowDto): PriceRow {
  return {
    id: dto.id,
    kind: dto.kind,
    name: dto.name,
    groupName: dto.group_name ?? null,
    basePrice: num(dto.base_price) ?? 0,
    price: num(dto.price) ?? 0,
    isOverride: Boolean(dto.is_override),
    isOrphaned: Boolean(dto.is_orphaned),
    belowBase: Boolean(dto.below_base),
  };
}

/*
 * The platform price against ours, in %:
 * 4.000 → 4.800 = +20. A negative add-on
 * ("Small" −0.25) divides by its size, so
 * −0.30 is −20 (a lower price).
 */
export function priceDifference(row: Pick<PriceRow, "basePrice" | "price">): number | null {
  if (!row.basePrice) {
    return null;
  }

  return ((row.price - row.basePrice) / Math.abs(row.basePrice)) * 100;
}

export const priceListFormSchema = z
  .object({
    branchId: z.string(),
    name: z.string().trim().min(1, "priceLists.errors.nameRequired").max(120, "priceLists.errors.tooLong"),
    markupMode: z.enum(["percent", "amount", "none"]),
    markupPercent: z.string().trim(),
    markupAmount: z.string().trim(),
    roundingStep: z.string().trim().refine((value) => value === "" || (decimal.test(value) && toNumber(value) > 0), "priceLists.errors.rounding"),
    currency: z.string(),
    effectiveFrom: z.string(),
  })
  .superRefine((values, context) => {
    if (values.markupMode === "percent" && (!decimal.test(values.markupPercent) || toNumber(values.markupPercent) > 500)) {
      context.addIssue({ code: "custom", path: ["markupPercent"], message: "priceLists.errors.percent" });
    }

    if (values.markupMode === "amount" && !decimal.test(values.markupAmount)) {
      context.addIssue({ code: "custom", path: ["markupAmount"], message: "priceLists.errors.amount" });
    }
  });

export type PriceListFormValues = z.infer<typeof priceListFormSchema>;

export function priceListFormValues(list: PriceList | null, baseCurrency: string): PriceListFormValues {
  return {
    branchId: list?.branchId ?? "",
    name: list?.name ?? "",
    markupMode: list?.markupMode ?? "percent",
    markupPercent: list?.markupPercent === null || list?.markupPercent === undefined ? "15" : String(list.markupPercent),
    markupAmount: list?.markupAmount === null || list?.markupAmount === undefined ? "" : String(list.markupAmount),
    roundingStep: list?.roundingStep === null || list?.roundingStep === undefined ? "0.05" : String(list.roundingStep),
    currency: list?.currency ?? baseCurrency,
    effectiveFrom: list?.effectiveFrom ?? "",
  };
}

/*
 * A branch list takes the branch's currency
 * (not sent); only a general one chooses.
 * The branch never changes after creation.
 */
export function toPriceListBody(values: PriceListFormValues, editing: boolean): SavePriceListDto {
  return {
    ...(editing ? {} : { branch_id: values.branchId || null }),
    name: values.name.trim(),
    markup_mode: values.markupMode,
    markup_percent: values.markupMode === "percent" ? toNumber(values.markupPercent) : null,
    markup_amount: values.markupMode === "amount" ? toNumber(values.markupAmount) : null,
    rounding_step: values.roundingStep ? toNumber(values.roundingStep) : null,
    ...(!values.branchId && !editing ? { currency_code: values.currency || null } : {}),
    effective_from: values.effectiveFrom || null,
  };
}

/*
 * What can be done with a list right now.
 */
export function priceListActions(list: Pick<PriceList, "status" | "generatedAt">, can: { manage: boolean; publish: boolean }) {
  const draft = list.status === "draft";

  return {
    edit: draft && can.manage,
    remove: draft && can.manage,
    generate: draft && can.manage,
    editRows: draft && can.manage,
    publish: draft && can.publish && Boolean(list.generatedAt),
    newVersion: list.status === "published" && can.manage,
  };
}

/*
 * DLV_PRICE_LIST_ORPHANED / DLV_PRICE_BELOW_BASE
 * carry the rows: shown in the dialog.
 */
export function problemRows(error: unknown): ProblemRow[] {
  const items = (toApiError(error).data ?? {}).items;

  if (!Array.isArray(items)) {
    return [];
  }

  return items.map((item: Record<string, unknown>) => ({
    id: String(item.id ?? ""),
    kind: (item.kind as RowKind) ?? "item",
    name: String(item.name ?? "—"),
    basePrice: num(item.base_price as string),
    price: num(item.price as string),
  }));
}

// ---------- catalogue + matching ----------
export function mapCatalogEntry(dto: CatalogEntryDto): CatalogEntry {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    price: num(dto.price),
    mapped: Boolean(dto.mapped),
  };
}

export function mapMapping(dto: MappingDto): Mapping {
  return {
    id: dto.id,
    kind: dto.kind,
    branchName: dto.branch_name ?? null,
    code: dto.provider_code,
    providerName: dto.provider_name ?? null,
    type: dto.mapping_type,
    source: dto.match_source,
    score: num(dto.similarity_score),
    isActive: dto.status === "active",
    components: (dto.components ?? []).map((component) => ({
      name: component.name ?? "—",
      quantity: num(component.quantity) ?? 1,
      broken: Boolean(component.archived) || (component.status !== undefined && component.status !== null && component.status !== "active"),
    })),
    modifierName: dto.modifier_option?.name ?? null,
    broken: Boolean(dto.broken),
  };
}

/*
 * A CSV from the platform → entries: a
 * header row naming code / name / price (any
 * order, English or Arabic), or three
 * columns in that order. Commas or
 * semicolons; quotes allowed.
 */
export interface CsvResult {
  entries: CatalogImportEntry[];
  errors: { line: number; reason: "code" | "name" | "price" | "duplicate" }[];
}

function splitLine(line: string, separator: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]!;

    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === separator && !quoted) {
      cells.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  cells.push(current.trim());

  return cells;
}

const HEADER: Record<string, "code" | "name" | "price"> = {
  code: "code",
  sku: "code",
  id: "code",
  "الرمز": "code",
  "الكود": "code",
  name: "name",
  "الاسم": "name",
  "اسم": "name",
  price: "price",
  "السعر": "price",
};

export function parseCatalogCsv(text: string): CsvResult {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim() !== "");

  if (lines.length === 0) {
    return { entries: [], errors: [] };
  }

  const separator = (lines[0]!.match(/;/g)?.length ?? 0) > (lines[0]!.match(/,/g)?.length ?? 0) ? ";" : ",";
  const first = splitLine(lines[0]!, separator).map((cell) => HEADER[cell.toLowerCase()]);
  const hasHeader = first.includes("code") && first.includes("name");
  const column = {
    code: hasHeader ? first.indexOf("code") : 0,
    name: hasHeader ? first.indexOf("name") : 1,
    price: hasHeader ? first.indexOf("price") : 2,
  };

  const entries: CatalogImportEntry[] = [];
  const errors: CsvResult["errors"] = [];
  const seen = new Set<string>();

  lines.slice(hasHeader ? 1 : 0).forEach((line, index) => {
    const cells = splitLine(line, separator);
    const lineNo = index + (hasHeader ? 2 : 1);
    const code = cells[column.code]?.trim() ?? "";
    const name = cells[column.name]?.trim() ?? "";
    const priceText = column.price >= 0 ? (cells[column.price]?.trim() ?? "") : "";

    if (!code) {
      errors.push({ line: lineNo, reason: "code" });

      return;
    }

    if (!name) {
      errors.push({ line: lineNo, reason: "name" });

      return;
    }

    if (priceText && !decimal.test(priceText)) {
      errors.push({ line: lineNo, reason: "price" });

      return;
    }

    if (seen.has(code.toLowerCase())) {
      errors.push({ line: lineNo, reason: "duplicate" });

      return;
    }

    seen.add(code.toLowerCase());
    entries.push({ code, name, ...(priceText ? { price: toNumber(priceText) } : {}) });
  });

  return { entries, errors };
}

/*
 * "92%" from a 0–1 score.
 */
export const scorePercent = (score: number | null): number | null => (score === null ? null : Math.round(score * 100));
