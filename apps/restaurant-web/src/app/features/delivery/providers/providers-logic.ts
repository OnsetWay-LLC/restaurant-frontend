import {
  z,
} from "zod";

import {
  isValidPhone,
} from "@onsetway/ui";

import {
  PHONE_INVALID_KEY,
} from "../../../lib/phone";

import {
  BEARERS,
  CALC_TYPES,
  COMMISSION_BASES,
  FEE_TYPES,
  INTEGRATION_MODES,
  PROVIDER_TYPES,
  SCOPE_TYPES,
  SETTLEMENT_CYCLES,
  type CommissionRule,
  type CommissionRuleDto,
  type FeePolicy,
  type FeePolicyDto,
  type Provider,
  type ProviderDto,
  type SaveFeePolicyDto,
  type SaveProviderDto,
  type SaveRuleDto,
  type SaveTermsDto,
  type Terms,
  type TermsDto,
} from "./providers.types";

const num = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

const toNumber = (value: string): number => Number(value.trim().replace(",", "."));

const orNull = (value: string): string | null => value.trim() || null;

const decimal = /^\d+([.,]\d{1,4})?$/;

// ---------- mappers ----------
export function mapTerms(dto: TermsDto): Terms {
  return {
    id: dto.id,
    cycle: dto.settlement_cycle,
    graceDays: dto.settlement_grace_days ?? 0,
    collection: dto.collection_mode,
    taxTreatment: dto.commission_tax_treatment,
    taxRate: num(dto.commission_tax_rate),
    priceTolerance: num(dto.price_tolerance),
    from: dto.effective_from,
    to: dto.effective_to ?? null,
    notes: dto.notes ?? null,
  };
}

export function mapProvider(dto: ProviderDto): Provider {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    type: dto.provider_type,
    integration: dto.integration_mode,
    taxNumber: dto.tax_number ?? null,
    contactName: dto.contact?.name ?? null,
    contactPhone: dto.contact?.phone ?? null,
    contactEmail: dto.contact?.email ?? null,
    receivableAccountId: dto.receivable_account_id ?? null,
    commissionAccountId: dto.commission_expense_account_id ?? null,
    apiKeyMask: dto.credentials?.api_key ?? null,
    webhookSecretMask: dto.credentials?.webhook_secret ?? null,
    rotatedAt: dto.credentials?.rotated_at ?? null,
    branches: (dto.branches ?? []).map((branch) => ({
      branchId: branch.branch_id,
      branchName: branch.branch_name ?? null,
      currency: branch.currency_code ?? null,
      storeId: branch.external_store_id ?? null,
      isActive: Boolean(branch.is_active),
    })),
    currentTerms: dto.current_terms ? mapTerms(dto.current_terms) : null,
    notes: dto.notes ?? null,
    isActive: Boolean(dto.is_active),
    archived: Boolean(dto.archived_at),
  };
}

export function mapRule(dto: CommissionRuleDto): CommissionRule {
  return {
    id: dto.id,
    name: dto.name ?? null,
    scopeType: dto.scope_type,
    scopeId: dto.scope_id ?? null,
    scopeValue: dto.scope_value ?? null,
    scopeLabel: dto.scope_label ?? null,
    calcType: dto.calc_type,
    ratePercent: num(dto.rate_percent),
    fixedAmount: num(dto.fixed_amount),
    tiers: (dto.tiers ?? []).map((tier) => ({ upTo: num(tier.up_to), type: tier.type, value: num(tier.value) ?? 0 })),
    base: dto.commission_base,
    cap: num(dto.cap_amount),
    priority: dto.priority ?? 0,
    from: dto.effective_from,
    to: dto.effective_to ?? null,
    notes: dto.notes ?? null,
    isActive: Boolean(dto.is_active),
  };
}

export function mapFeePolicy(dto: FeePolicyDto): FeePolicy {
  return {
    id: dto.id,
    feeType: dto.fee_type,
    bearer: dto.bearer,
    restaurantShare: num(dto.restaurant_share_percent),
    campaignCode: dto.campaign_code ?? null,
    campaignName: dto.campaign_name ?? null,
    from: dto.effective_from,
    to: dto.effective_to ?? null,
    isActive: Boolean(dto.is_active),
  };
}

// ---------- provider ----------
export const providerFormSchema = z.object({
  code: z.string().trim().min(1, "providers.form.errors.codeRequired").max(20, "providers.form.errors.tooLong").regex(/^[A-Za-z0-9_-]+$/, "providers.form.errors.codeFormat"),
  name: z.string().trim().min(1, "providers.form.errors.nameRequired").max(120, "providers.form.errors.tooLong"),
  type: z.enum(PROVIDER_TYPES),
  integration: z.enum(INTEGRATION_MODES),
  taxNumber: z.string().trim().max(50, "providers.form.errors.tooLong"),
  contactName: z.string().trim().max(120, "providers.form.errors.tooLong"),
  contactPhone: z.string().trim().refine((value) => value === "" || isValidPhone(value), PHONE_INVALID_KEY),
  contactEmail: z.string().trim().refine((value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "providers.form.errors.email"),
  receivableAccountId: z.string(),
  commissionAccountId: z.string(),
  notes: z.string().trim().max(500, "providers.form.errors.tooLong"),
});

export type ProviderFormValues = z.infer<typeof providerFormSchema>;

export function providerFormValues(provider: Provider | null): ProviderFormValues {
  return {
    code: provider?.code ?? "",
    name: provider?.name ?? "",
    type: provider?.type ?? "marketplace",
    integration: provider?.integration ?? "manual",
    taxNumber: provider?.taxNumber ?? "",
    contactName: provider?.contactName ?? "",
    contactPhone: provider?.contactPhone ?? "",
    contactEmail: provider?.contactEmail ?? "",
    receivableAccountId: provider?.receivableAccountId ?? "",
    commissionAccountId: provider?.commissionAccountId ?? "",
    notes: provider?.notes ?? "",
  };
}

/*
 * The code never changes after creation.
 */
export function toProviderBody(values: ProviderFormValues, editing: boolean): SaveProviderDto {
  return {
    ...(editing ? {} : { code: values.code.trim().toUpperCase() }),
    name: values.name.trim(),
    provider_type: values.type,
    integration_mode: values.integration,
    tax_number: orNull(values.taxNumber),
    contact: { name: orNull(values.contactName), phone: orNull(values.contactPhone), email: orNull(values.contactEmail) },
    receivable_account_id: values.receivableAccountId || null,
    commission_expense_account_id: values.commissionAccountId || null,
    notes: orNull(values.notes),
  };
}

// ---------- terms (a timeline) ----------
export type TermsState = "current" | "scheduled" | "past";

export function termsState(terms: Pick<Terms, "from" | "to">, today: string): TermsState {
  if (terms.from > today) {
    return "scheduled";
  }

  return terms.to && terms.to < today ? "past" : "current";
}

/*
 * Only the latest terms can be deleted, and
 * only before they start.
 */
export function canDeleteTerms(list: Terms[], terms: Terms, today: string): boolean {
  const latest = [...list].sort((a, b) => (a.from < b.from ? 1 : -1))[0];

  return latest?.id === terms.id && terms.from > today;
}

/*
 * The first terms may take any date; later
 * ones not in the past and after the latest.
 */
export function termsFormSchema(earliest: string | null) {
  return z
    .object({
      cycle: z.enum(SETTLEMENT_CYCLES),
      graceDays: z.string().trim().regex(/^\d{1,3}$/, "terms.errors.graceDays"),
      collection: z.enum(["provider_collects", "restaurant_collects"]),
      taxTreatment: z.enum(["taxable", "exempt"]),
      taxRate: z.string().trim(),
      priceTolerance: z.string().trim().refine((value) => value === "" || decimal.test(value), "terms.errors.amount"),
      from: z.string().min(1, "terms.errors.dateRequired"),
      notes: z.string().trim().max(500, "terms.errors.tooLong"),
    })
    .superRefine((values, context) => {
      if (values.taxTreatment === "taxable" && (!decimal.test(values.taxRate) || toNumber(values.taxRate) > 100)) {
        context.addIssue({ code: "custom", path: ["taxRate"], message: "terms.errors.taxRate" });
      }

      if (earliest && values.from && values.from <= earliest) {
        context.addIssue({ code: "custom", path: ["from"], message: "terms.errors.afterLatest" });
      }
    });
}

export type TermsFormValues = z.infer<ReturnType<typeof termsFormSchema>>;

export function termsFormValues(previous: Terms | null, today: string): TermsFormValues {
  return {
    cycle: previous?.cycle ?? "weekly",
    graceDays: String(previous?.graceDays ?? 3),
    collection: previous?.collection ?? "provider_collects",
    taxTreatment: previous?.taxTreatment ?? "taxable",
    taxRate: previous?.taxRate === null || previous?.taxRate === undefined ? "16" : String(previous.taxRate),
    priceTolerance: previous?.priceTolerance === null || previous?.priceTolerance === undefined ? "0.01" : String(previous.priceTolerance),
    from: today,
    notes: "",
  };
}

export function toTermsBody(values: TermsFormValues): SaveTermsDto {
  return {
    settlement_cycle: values.cycle,
    settlement_grace_days: Number(values.graceDays),
    collection_mode: values.collection,
    commission_tax_treatment: values.taxTreatment,
    commission_tax_rate: values.taxTreatment === "taxable" ? toNumber(values.taxRate) : null,
    price_tolerance: values.priceTolerance ? toNumber(values.priceTolerance) : null,
    effective_from: values.from,
    notes: orNull(values.notes),
  };
}

// ---------- commission rules ----------
/*
 * Which rule wins on a line (our decision,
 * DLV §5): the most precise scope first.
 */
export const SCOPE_PRECISION: Record<CommissionRule["scopeType"], number> = {
  menu_item: 5,
  category: 4,
  order_type: 3,
  branch: 2,
  provider: 1,
};

export const ruleFormSchema = z
  .object({
    name: z.string().trim().max(120, "rules.errors.tooLong"),
    scopeType: z.enum(SCOPE_TYPES),
    scopeId: z.string(),
    scopeLabel: z.string(),
    scopeValue: z.enum(["delivery", "pickup"]),
    calcType: z.enum(CALC_TYPES),
    ratePercent: z.string().trim(),
    fixedAmount: z.string().trim(),
    tiers: z.array(z.object({ upTo: z.string(), type: z.enum(["percent", "fixed"]), value: z.string() })),
    base: z.enum(COMMISSION_BASES),
    cap: z.string().trim(),
    priority: z.string().trim(),
    from: z.string().min(1, "rules.errors.dateRequired"),
    to: z.string(),
    notes: z.string().trim().max(500, "rules.errors.tooLong"),
    isActive: z.boolean(),
  })
  .superRefine((values, context) => {
    const add = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

    if ((values.scopeType === "branch" || values.scopeType === "category" || values.scopeType === "menu_item") && !values.scopeId) {
      add("scopeId", "rules.errors.scopeRequired");
    }

    if ((values.calcType === "percentage" || values.calcType === "hybrid") && (!decimal.test(values.ratePercent) || toNumber(values.ratePercent) > 100)) {
      add("ratePercent", "rules.errors.percent");
    }

    if ((values.calcType === "fixed_amount" || values.calcType === "hybrid") && !decimal.test(values.fixedAmount)) {
      add("fixedAmount", "rules.errors.amount");
    }

    if (values.calcType === "tiered") {
      let previous = -1;
      const bad = values.tiers.some((tier, index) => {
        const last = index === values.tiers.length - 1;

        if (!decimal.test(tier.value.trim()) || (tier.type === "percent" && toNumber(tier.value) > 100)) {
          return true;
        }

        if (last) {
          return false;
        }

        if (!decimal.test(tier.upTo.trim()) || toNumber(tier.upTo) <= previous) {
          return true;
        }

        previous = toNumber(tier.upTo);

        return false;
      });

      if (values.tiers.length < 1 || bad) {
        add("tiers", "rules.errors.tiers");
      }
    }

    if (values.cap && !decimal.test(values.cap)) {
      add("cap", "rules.errors.amount");
    }

    if (!/^-?\d{1,4}$/.test(values.priority)) {
      add("priority", "rules.errors.priority");
    }

    if (values.to && values.from && values.to < values.from) {
      add("to", "rules.errors.dateRange");
    }
  });

export type RuleFormValues = z.infer<typeof ruleFormSchema>;

export function ruleFormValues(rule: CommissionRule | null, today: string): RuleFormValues {
  return {
    name: rule?.name ?? "",
    scopeType: rule?.scopeType ?? "provider",
    scopeId: rule?.scopeId ?? "",
    scopeLabel: rule?.scopeLabel ?? "",
    scopeValue: rule?.scopeValue ?? "delivery",
    calcType: rule?.calcType ?? "percentage",
    ratePercent: rule?.ratePercent === null || rule?.ratePercent === undefined ? "" : String(rule.ratePercent),
    fixedAmount: rule?.fixedAmount === null || rule?.fixedAmount === undefined ? "" : String(rule.fixedAmount),
    tiers: rule?.tiers.length
      ? rule.tiers.map((tier) => ({ upTo: tier.upTo === null ? "" : String(tier.upTo), type: tier.type, value: String(tier.value) }))
      : [
          { upTo: "10", type: "percent", value: "5" },
          { upTo: "", type: "fixed", value: "1" },
        ],
    base: rule?.base ?? "net_before_tax",
    cap: rule?.cap === null || rule?.cap === undefined ? "" : String(rule.cap),
    priority: String(rule?.priority ?? 0),
    from: rule?.from ?? today,
    to: rule?.to ?? "",
    notes: rule?.notes ?? "",
    isActive: rule?.isActive ?? true,
  };
}

/*
 * The scope never changes after creation;
 * only the fields of the chosen calculation
 * go.
 */
export function toRuleBody(values: RuleFormValues, editing: boolean): SaveRuleDto {
  const percent = values.calcType === "percentage" || values.calcType === "hybrid";
  const fixed = values.calcType === "fixed_amount" || values.calcType === "hybrid";

  return {
    name: orNull(values.name),
    ...(editing
      ? {}
      : {
          scope_type: values.scopeType,
          ...(values.scopeType === "order_type" ? { scope_value: values.scopeValue } : {}),
          ...(["branch", "category", "menu_item"].includes(values.scopeType) ? { scope_id: values.scopeId } : {}),
        }),
    calc_type: values.calcType,
    rate_percent: percent ? toNumber(values.ratePercent) : null,
    fixed_amount: fixed ? toNumber(values.fixedAmount) : null,
    tiers:
      values.calcType === "tiered"
        ? values.tiers.map((tier, index) => ({
            up_to: index === values.tiers.length - 1 ? null : toNumber(tier.upTo),
            type: tier.type,
            value: toNumber(tier.value),
          }))
        : null,
    commission_base: values.base,
    cap_amount: values.cap ? toNumber(values.cap) : null,
    priority: Number(values.priority),
    effective_from: values.from,
    effective_to: values.to || null,
    notes: orNull(values.notes),
    ...(editing ? { is_active: values.isActive } : {}),
  };
}

// ---------- fee policies ----------
export const feePolicySchema = z
  .object({
    feeType: z.enum(FEE_TYPES),
    bearer: z.enum(BEARERS),
    share: z.string().trim(),
    campaignCode: z.string().trim().max(40, "fees.errors.tooLong"),
    campaignName: z.string().trim().max(120, "fees.errors.tooLong"),
    from: z.string().min(1, "fees.errors.dateRequired"),
    to: z.string(),
    isActive: z.boolean(),
  })
  .superRefine((values, context) => {
    if (values.bearer === "shared" && (!decimal.test(values.share) || toNumber(values.share) <= 0 || toNumber(values.share) >= 100)) {
      context.addIssue({ code: "custom", path: ["share"], message: "fees.errors.share" });
    }

    if (values.to && values.from && values.to < values.from) {
      context.addIssue({ code: "custom", path: ["to"], message: "fees.errors.dateRange" });
    }
  });

export type FeePolicyValues = z.infer<typeof feePolicySchema>;

export function feePolicyValues(policy: FeePolicy | null, today: string): FeePolicyValues {
  return {
    feeType: policy?.feeType ?? "delivery_fee",
    bearer: policy?.bearer ?? "customer",
    share: policy?.restaurantShare === null || policy?.restaurantShare === undefined ? "50" : String(policy.restaurantShare),
    campaignCode: policy?.campaignCode ?? "",
    campaignName: policy?.campaignName ?? "",
    from: policy?.from ?? today,
    to: policy?.to ?? "",
    isActive: policy?.isActive ?? true,
  };
}

/*
 * The fee and the campaign code never change
 * after creation (PATCH: bearer, share,
 * campaign name, dates, on / off).
 */
export function toFeePolicyBody(values: FeePolicyValues, editing: boolean): SaveFeePolicyDto {
  return {
    ...(editing ? { is_active: values.isActive } : { fee_type: values.feeType, campaign_code: orNull(values.campaignCode.toUpperCase()) }),
    bearer: values.bearer,
    restaurant_share_percent: values.bearer === "shared" ? toNumber(values.share) : null,
    campaign_name: orNull(values.campaignName),
    effective_from: values.from,
    effective_to: values.to || null,
  };
}

/*
 * Simulator warnings: NO_RULE_LINE_3 → a line
 * without a rule; NO_FEE_POLICY_SERVICE_FEE →
 * a fee with no policy.
 */
export function parseWarning(code: string): { kind: "noRule"; line: number } | { kind: "noPolicy"; fee: string } | { kind: "other"; code: string } {
  const line = /^NO_RULE_LINE_(\d+)$/.exec(code);

  if (line) {
    return { kind: "noRule", line: Number(line[1]) };
  }

  const fee = /^NO_FEE_POLICY_([A-Z_]+)$/.exec(code);

  if (fee) {
    return { kind: "noPolicy", fee: fee[1]!.toLowerCase() };
  }

  return { kind: "other", code };
}
