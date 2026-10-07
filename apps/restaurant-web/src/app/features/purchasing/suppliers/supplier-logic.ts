import {
  z,
} from "zod";

import type {
  CreateSupplierRequestDto,
  Supplier,
  SupplierDto,
  SupplierStatus,
  UpdateSupplierRequestDto,
} from "./suppliers.types";

export function mapSupplier(dto: SupplierDto): Supplier {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    taxNo: dto.tax_registration_no ?? null,
    phone: dto.phone ?? null,
    email: dto.email ?? null,
    paymentTermsDays: dto.payment_terms_days ?? 0,
    category: dto.category ?? null,
    status: dto.status,
    blacklistReason: dto.blacklist_reason ?? null,
    payableAccountId: dto.payable_account_id ?? null,
    payableAccountCode: dto.payable_account_code ?? null,
    payableAccountName: dto.payable_account_name ?? null,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at ?? null,
  };
}

/*
 * ==========================================
 * SUPPLIER FORM (§1.3) — messages are keys
 * in restaurant/purchasing
 * ==========================================
 *
 *   name            required, ≤ 200
 *   tax number      ≤ 50, unique (server)
 *   phone           ≤ 30
 *   email           a valid address
 *   payment terms   0–365 days (default 0 =
 *                   cash on delivery)
 *   category        ≤ 50
 */
export const supplierFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "suppliers.form.errors.nameRequired")
    .max(200, "suppliers.form.errors.tooLong"),
  taxNo: z.string().trim().max(50, "suppliers.form.errors.tooLong"),
  phone: z
    .string()
    .trim()
    .max(30, "suppliers.form.errors.tooLong")
    .regex(/^[+\d\s()-]*$/, "suppliers.form.errors.phoneInvalid"),
  email: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || z.email().safeParse(value).success,
      "suppliers.form.errors.emailInvalid",
    ),
  paymentTermsDays: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || (/^\d+$/.test(value) && Number(value) <= 365),
      "suppliers.form.errors.termsInvalid",
    ),
  category: z.string().trim().max(50, "suppliers.form.errors.tooLong"),
});

export type SupplierFormValues = z.infer<typeof supplierFormSchema>;

export const NEW_SUPPLIER: SupplierFormValues = {
  name: "",
  taxNo: "",
  phone: "",
  email: "",
  paymentTermsDays: "",
  category: "",
};

export function supplierToForm(supplier: Supplier): SupplierFormValues {
  return {
    name: supplier.name,
    taxNo: supplier.taxNo ?? "",
    phone: supplier.phone ?? "",
    email: supplier.email ?? "",
    paymentTermsDays: String(supplier.paymentTermsDays),
    category: supplier.category ?? "",
  };
}

/*
 * Empty optional fields aren't sent.
 */
export function toCreateSupplierRequest(values: SupplierFormValues): CreateSupplierRequestDto {
  const body: CreateSupplierRequestDto = { name: values.name.trim() };

  const taxNo = values.taxNo.trim();
  const phone = values.phone.trim();
  const email = values.email.trim();
  const category = values.category.trim();
  const terms = values.paymentTermsDays.trim();

  if (taxNo) body.tax_registration_no = taxNo;
  if (phone) body.phone = phone;
  if (email) body.email = email;
  if (category) body.category = category;
  if (terms) body.payment_terms_days = Number(terms);

  return body;
}

/*
 * Only what changed; a field emptied → null
 * (clears it). Renaming also renames the
 * supplier's account (server).
 */
export function buildSupplierPatch(
  supplier: Supplier,
  values: SupplierFormValues,
): UpdateSupplierRequestDto {
  const patch: UpdateSupplierRequestDto = {};

  const name = values.name.trim();

  if (name && name !== supplier.name) {
    patch.name = name;
  }

  const text = (
    key: "tax_registration_no" | "phone" | "email" | "category",
    now: string | null,
    typed: string,
  ) => {
    const next = typed.trim() || null;

    if (next !== (now ?? null)) {
      patch[key] = next;
    }
  };

  text("tax_registration_no", supplier.taxNo, values.taxNo);
  text("phone", supplier.phone, values.phone);
  text("email", supplier.email, values.email);
  text("category", supplier.category, values.category);

  const terms = values.paymentTermsDays.trim() === "" ? 0 : Number(values.paymentTermsDays);

  if (terms !== supplier.paymentTermsDays) {
    patch.payment_terms_days = terms;
  }

  return patch;
}

/*
 * ==========================================
 * STATUS (§1.3 PATCH)
 * ==========================================
 *
 *   active       → stop (inactive) · blacklist
 *   inactive     → reactivate · blacklist
 *   blacklisted  → reactivate · stop
 *
 * A blacklist needs a reason (cleared when
 * the supplier goes back to active /
 * inactive). No delete: stop instead.
 */
export type SupplierStatusAction = "activate" | "deactivate" | "blacklist";

export function supplierStatusActions(status: SupplierStatus): SupplierStatusAction[] {
  switch (status) {
    case "active":
      return ["deactivate", "blacklist"];
    case "inactive":
      return ["activate", "blacklist"];
    case "blacklisted":
      return ["activate", "deactivate"];
  }
}

export function statusPatch(
  action: SupplierStatusAction,
  reason = "",
): UpdateSupplierRequestDto {
  switch (action) {
    case "activate":
      return { status: "active" };
    case "deactivate":
      return { status: "inactive" };
    case "blacklist":
      return { status: "blacklisted", blacklist_reason: reason.trim() };
  }
}

export const BLACKLIST_REASON_MIN = 3;

export const BLACKLIST_REASON_MAX = 500;
