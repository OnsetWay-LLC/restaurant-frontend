import {
  z,
} from "zod";

import {
  addDays,
  isCalendarDay,
} from "../../../../lib/calendar-day";

import {
  apiGet,
  apiSend,
  DECIMAL,
  toNumber,
  usePurMutation,
  usePurQuery,
} from "../../pur-api";

/*
 * ==========================================
 * SUPPLIER CONTACTS, ITEMS & SCORE (PUR §5)
 * ==========================================
 *
 *   GET/POST /purchasing/suppliers/:id/contacts · DELETE …/:contactId
 *   GET/POST /purchasing/suppliers/:id/items · PATCH/DELETE …/:itemId
 *   GET /purchasing/suppliers/:id/score?from&to       pur.report.view
 *   GET /purchasing/suppliers-scoring?from&to         pur.report.view
 */
export interface SupplierContact {
  id: string;
  name: string;
  job_title: string | null;
  phone: string | null;
  email: string | null;
  is_primary: boolean;
}

export interface SupplierItem {
  id: string;
  item_id: string;
  item_name?: string | null;
  uom_id: string;
  uom_code?: string | null;
  supplier_item_code: string | null;
  agreed_price: string | null;
  currency_code: string | null;
  tax_group_code: string | null;
  min_order_qty: string | null;
  lead_time_days: number | null;
  is_preferred: boolean;
  valid_from: string | null;
  valid_to: string | null;
  is_active?: boolean;
  notes: string | null;
}

export interface SupplierScore {
  supplier_id: string;
  supplier_name: string;
  receipts: number;
  on_time_pct: string | null;
  reject_pct: string | null;
  price_adherence_pct: string | null;
  return_pct: string | null;
  score: string | null;
  grade: Grade | null;
}

export type Grade = "A" | "B" | "C" | "D";

// ---------- contacts ----------
const EMAIL = /^\S+@\S+\.\S+$/;

export const contactSchema = z.object({
  name: z.string().trim().min(1, "contacts.errors.name").max(150, "contacts.errors.tooLong"),
  job_title: z.string().trim().max(100, "contacts.errors.tooLong"),
  phone: z.string().trim().max(40, "contacts.errors.tooLong"),
  email: z.string().trim().refine((value) => !value || EMAIL.test(value), "contacts.errors.email"),
  is_primary: z.boolean(),
});

export type ContactValues = z.infer<typeof contactSchema>;

export const EMPTY_CONTACT: ContactValues = { name: "", job_title: "", phone: "", email: "", is_primary: false };

export function contactBody(values: ContactValues) {
  return {
    name: values.name.trim(),
    ...(values.job_title.trim() ? { job_title: values.job_title.trim() } : {}),
    ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
    ...(values.email.trim() ? { email: values.email.trim() } : {}),
    is_primary: values.is_primary,
  };
}

// ---------- items & agreed prices ----------
export const itemSchema = z
  .object({
    item_id: z.string().min(1, "items.errors.item"),
    uom_id: z.string().min(1, "items.errors.unit"),
    supplier_item_code: z.string().trim().max(100, "items.errors.tooLong"),
    agreed_price: z.string().trim(),
    tax_group_code: z.string(),
    min_order_qty: z.string().trim(),
    lead_time_days: z.string().trim(),
    is_preferred: z.boolean(),
    valid_from: z.string(),
    valid_to: z.string(),
    notes: z.string().trim().max(500, "items.errors.tooLong"),
  })
  .superRefine((values, context) => {
    for (const key of ["agreed_price", "min_order_qty"] as const) {
      if (values[key] && !DECIMAL.test(values[key])) context.addIssue({ code: "custom", path: [key], message: "items.errors.number" });
    }

    if (values.lead_time_days && (!/^\d+$/.test(values.lead_time_days) || Number(values.lead_time_days) > 365)) {
      context.addIssue({ code: "custom", path: ["lead_time_days"], message: "items.errors.days" });
    }

    for (const key of ["valid_from", "valid_to"] as const) {
      if (values[key] && !isCalendarDay(values[key])) context.addIssue({ code: "custom", path: [key], message: "items.errors.date" });
    }

    if (values.valid_from && values.valid_to && values.valid_from > values.valid_to) {
      context.addIssue({ code: "custom", path: ["valid_to"], message: "items.errors.range" });
    }
  });

export type ItemValues = z.infer<typeof itemSchema>;

export function itemValues(row?: SupplierItem | null): ItemValues {
  const plain = (value: string | null) => (value === null ? "" : String(Number(value)));

  return {
    item_id: row?.item_id ?? "",
    uom_id: row?.uom_id ?? "",
    supplier_item_code: row?.supplier_item_code ?? "",
    agreed_price: plain(row?.agreed_price ?? null),
    tax_group_code: row?.tax_group_code ?? "",
    min_order_qty: plain(row?.min_order_qty ?? null),
    lead_time_days: row?.lead_time_days === null || row?.lead_time_days === undefined ? "" : String(row.lead_time_days),
    is_preferred: row?.is_preferred ?? false,
    valid_from: row?.valid_from ?? "",
    valid_to: row?.valid_to ?? "",
    notes: row?.notes ?? "",
  };
}

/*
 * Numbers go as JSON numbers (§0.2). On a new
 * row empty fields are left out. On an edit
 * only what changed goes: an emptied field as
 * null (the minimum quantity takes no null:
 * 0), and never the item or unit (§3.3).
 */
export function itemBody(values: ItemValues, row?: SupplierItem | null): Record<string, unknown> {
  const parsed: Record<string, unknown> = {
    item_id: values.item_id,
    uom_id: values.uom_id,
    supplier_item_code: values.supplier_item_code || null,
    agreed_price: values.agreed_price ? toNumber(values.agreed_price) : null,
    tax_group_code: values.tax_group_code || null,
    min_order_qty: values.min_order_qty ? toNumber(values.min_order_qty) : null,
    lead_time_days: values.lead_time_days ? Number(values.lead_time_days) : null,
    is_preferred: values.is_preferred,
    valid_from: values.valid_from || null,
    valid_to: values.valid_to || null,
    notes: values.notes || null,
  };

  if (!row) {
    return Object.fromEntries(Object.entries(parsed).filter(([key, value]) => value !== null && !(key === "is_preferred" && value === false)));
  }

  const base = itemValues(row);

  return Object.fromEntries(
    Object.entries({ ...parsed, min_order_qty: parsed.min_order_qty ?? 0 }).filter(
      ([key]) => key !== "item_id" && key !== "uom_id" && values[key as keyof ItemValues] !== base[key as keyof ItemValues],
    ),
  );
}

/*
 * Is the agreed price in force today?
 */
export function priceState(row: Pick<SupplierItem, "valid_from" | "valid_to" | "agreed_price">, today: string): "none" | "upcoming" | "active" | "expired" {
  if (row.agreed_price === null) return "none";
  if (row.valid_from && row.valid_from > today) return "upcoming";
  if (row.valid_to && row.valid_to < today) return "expired";

  return "active";
}

// ---------- score ----------
export const GRADE_TONE: Record<Grade, "success" | "info" | "warning" | "danger"> = {
  A: "success",
  B: "info",
  C: "warning",
  D: "danger",
};

/*
 * The four axes and their weights (BR-PUR-15);
 * "good" is the direction the bar should read
 * (rejects and returns: lower is better).
 */
export const SCORE_AXES = [
  { key: "on_time_pct", weight: 40, good: "high" },
  { key: "reject_pct", weight: 30, good: "low" },
  { key: "price_adherence_pct", weight: 20, good: "high" },
  { key: "return_pct", weight: 10, good: "low" },
] as const;

export function axisTone(value: string | null, good: "high" | "low"): "success" | "warning" | "danger" | "neutral" {
  if (value === null) return "neutral";

  const healthy = good === "high" ? Number(value) : 100 - Number(value);

  return healthy >= 90 ? "success" : healthy >= 70 ? "warning" : "danger";
}

export function sortScores(rows: SupplierScore[]): SupplierScore[] {
  const rank = (row: SupplierScore) => (row.score === null ? -1 : Number(row.score));

  return [...rows].sort((a, b) => rank(b) - rank(a) || a.supplier_name.localeCompare(b.supplier_name));
}

/*
 * The score is always asked for a period
 * (from & to): an emptied field falls back to
 * the last 90 days up to today.
 */
export const SCORE_DEFAULT_DAYS = 90;

export function scoreRange(range: { from?: string | null; to?: string | null }, today: string): { from: string; to: string } {
  const to = range.to || today;

  if (range.from) return { from: range.from, to };

  return { from: addDays(to, -SCORE_DEFAULT_DAYS), to };
}

// ---------- hooks ----------
export function useSupplierContacts(supplierId: string, enabled = true) {
  return usePurQuery(["supplier", supplierId, "contacts"], () => apiGet<SupplierContact[]>(`/purchasing/suppliers/${supplierId}/contacts`), enabled);
}

export function useAddContact(supplierId: string) {
  return usePurMutation((body: ReturnType<typeof contactBody>) => apiSend<SupplierContact>("post", `/purchasing/suppliers/${supplierId}/contacts`, body));
}

export function useDeleteContact(supplierId: string) {
  return usePurMutation((id: string) => apiSend<void>("delete", `/purchasing/suppliers/${supplierId}/contacts/${id}`));
}

export function useSupplierItems(supplierId: string, enabled = true) {
  return usePurQuery(["supplier", supplierId, "items"], () => apiGet<SupplierItem[]>(`/purchasing/suppliers/${supplierId}/items`), enabled);
}

export function useSaveSupplierItem(supplierId: string) {
  return usePurMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) =>
    id ? apiSend<SupplierItem>("patch", `/purchasing/suppliers/${supplierId}/items/${id}`, body) : apiSend<SupplierItem>("post", `/purchasing/suppliers/${supplierId}/items`, body),
  );
}

export function useDeleteSupplierItem(supplierId: string) {
  return usePurMutation((id: string) => apiSend<void>("delete", `/purchasing/suppliers/${supplierId}/items/${id}`));
}

export function useSupplierScore(supplierId: string, range: { from: string; to: string }, enabled = true) {
  return usePurQuery(["supplier", supplierId, "score", range], async () => (await apiGet<SupplierScore[]>(`/purchasing/suppliers/${supplierId}/score`, range))[0] ?? null, enabled);
}

export function useSupplierScores(range: { from: string; to: string }, enabled = true) {
  return usePurQuery(["scores", range], () => apiGet<SupplierScore[]>("/purchasing/suppliers-scoring", range), enabled);
}
