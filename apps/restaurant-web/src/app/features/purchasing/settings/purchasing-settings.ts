import {
  apiGet,
  apiSend,
  DECIMAL,
  toNumber,
  usePurMutation,
  usePurQuery,
} from "../pur-api";

/*
 * ==========================================
 * PURCHASING SETTINGS (PUR v1.0 §4)
 * ==========================================
 *
 *   GET /purchasing/settings   pur.settings.view
 *   PUT /purchasing/settings   pur.settings.configure — only what changed
 */
export interface PurchasingSettings {
  price_tolerance_pct: string;
  qty_tolerance_pct: string;
  tolerance_amount: string;
  over_receipt_pct: string;
  over_receipt_requires_approval: boolean;
  unlinked_return_requires_approval: boolean;
  award_justification_threshold: string;
  rfq_link_valid_days: number;
  qc_required: boolean;
  block_unmatched_invoice: boolean;
  require_po: boolean;
  default_payment_terms_days: number;
  /* P2: a goods receipt dated after today is refused unless this is on (default off). */
  allow_future_receipt_date?: boolean;
  /*
   * 2026-11-16: the tax group a quoted line
   * gets when neither the line nor the
   * supplier's agreement names one (supplier
   * replies don't ask). Empty → those quotes
   * answer TAX_GROUP_REQUIRED.
   */
  default_tax_group_code?: string | null;
  updated_at?: string | null;
}

const PERCENT = /^\d+([.,]\d{1,2})?$/;

export const PERCENT_FIELDS = ["price_tolerance_pct", "qty_tolerance_pct", "over_receipt_pct"] as const;

export const AMOUNT_FIELDS = ["tolerance_amount", "award_justification_threshold"] as const;

export const DAY_FIELDS = ["rfq_link_valid_days", "default_payment_terms_days"] as const;

export const SWITCH_FIELDS = ["over_receipt_requires_approval", "unlinked_return_requires_approval", "qc_required", "allow_future_receipt_date", "block_unmatched_invoice", "require_po"] as const;

export type SettingsDraft = Record<(typeof PERCENT_FIELDS)[number] | (typeof AMOUNT_FIELDS)[number] | (typeof DAY_FIELDS)[number], string> & Record<(typeof SWITCH_FIELDS)[number], boolean> & { default_tax_group_code: string };

export type SettingsBody = Partial<Record<Exclude<keyof SettingsDraft, "default_tax_group_code">, number | boolean>> & { default_tax_group_code?: string | null };

export function settingsDraft(settings: PurchasingSettings): SettingsDraft {
  const plain = (value: string) => String(Number(value));

  return {
    price_tolerance_pct: plain(settings.price_tolerance_pct),
    qty_tolerance_pct: plain(settings.qty_tolerance_pct),
    over_receipt_pct: plain(settings.over_receipt_pct),
    tolerance_amount: plain(settings.tolerance_amount),
    award_justification_threshold: plain(settings.award_justification_threshold),
    rfq_link_valid_days: String(settings.rfq_link_valid_days),
    default_payment_terms_days: String(settings.default_payment_terms_days),
    over_receipt_requires_approval: settings.over_receipt_requires_approval,
    unlinked_return_requires_approval: settings.unlinked_return_requires_approval,
    qc_required: settings.qc_required,
    allow_future_receipt_date: settings.allow_future_receipt_date ?? false,
    block_unmatched_invoice: settings.block_unmatched_invoice,
    require_po: settings.require_po,
    default_tax_group_code: settings.default_tax_group_code ?? "",
  };
}

/*
 * Field → error key (§1): percentages 0–100
 * with 2 decimals, amounts ≥ 0, days whole
 * 1–90 (link) / 0–365 (terms).
 */
export function settingsProblems(draft: SettingsDraft): Partial<Record<keyof SettingsDraft, string>> {
  const out: Partial<Record<keyof SettingsDraft, string>> = {};

  for (const key of PERCENT_FIELDS) {
    if (!PERCENT.test(draft[key]) || toNumber(draft[key]) > 100) out[key] = "settings.errors.percent";
  }

  for (const key of AMOUNT_FIELDS) {
    if (!DECIMAL.test(draft[key])) out[key] = "settings.errors.amount";
  }

  if (!/^\d+$/.test(draft.rfq_link_valid_days) || Number(draft.rfq_link_valid_days) < 1 || Number(draft.rfq_link_valid_days) > 90) out.rfq_link_valid_days = "settings.errors.days";
  if (!/^\d+$/.test(draft.default_payment_terms_days) || Number(draft.default_payment_terms_days) > 365) out.default_payment_terms_days = "settings.errors.days";

  return out;
}

/*
 * PUT body: only what changed — numbers as
 * JSON numbers (§0-أ: settings take numbers).
 */
export function settingsBody(draft: SettingsDraft, settings: PurchasingSettings): SettingsBody {
  const base = settingsDraft(settings);
  const out: SettingsBody = {};

  for (const key of Object.keys(draft) as (keyof SettingsDraft)[]) {
    if (draft[key] === base[key]) continue;

    if (key === "default_tax_group_code") {
      out.default_tax_group_code = draft.default_tax_group_code || null;
      continue;
    }

    out[key] = typeof draft[key] === "boolean" ? (draft[key] as boolean) : toNumber(String(draft[key]));
  }

  return out;
}

export function usePurchasingSettings(enabled = true) {
  return usePurQuery(["settings"], () => apiGet<PurchasingSettings>("/purchasing/settings"), enabled);
}

export function useSavePurchasingSettings() {
  return usePurMutation((body: SettingsBody) => apiSend<PurchasingSettings>("put", "/purchasing/settings", body));
}
