/*
 * ==========================================
 * POSTING RULES — TYPES (N7 §3)
 * ==========================================
 */
export interface RuleLine {
  mapping_key?: string | null;
  account_id?: string | null;
  account_code?: string | null;
  account_name?: string | null;
  weight_pct: string | number;
  amount_field?: string | null;
  description?: string | null;
}

export type ConditionJson = Record<string, unknown>;

export interface PostingRule {
  id: string;
  book_branch_id?: string | null;
  event_key: string;
  name: string;
  description?: string | null;
  condition_json?: ConditionJson | null;
  composite_fields?: Record<string, string[]> | null;
  debit_lines: RuleLine[];
  credit_lines: RuleLine[];
  is_active?: boolean;
  active?: boolean;
  updated_at?: string | null;
}

/*
 * The catalogue: wired:false = rules for it
 * are saved but not applied yet.
 */
export interface PostingEvent {
  event_key: string;
  label?: string | null;
  name?: string | null;
  label_ar?: string | null;
  label_en?: string | null;
  wired: boolean;
  amount_fields?: string[] | null;
  fields?: string[] | null;
}

export interface PreviewLine {
  side?: "debit" | "credit" | string;
  account_id?: string | null;
  account_code?: string | null;
  account_name?: string | null;
  mapping_key?: string | null;
  amount: string;
  description?: string | null;
}

export interface RulePreview {
  matched?: boolean;
  rule_id?: string | null;
  fallback?: boolean;
  balanced?: boolean;
  lines?: PreviewLine[];
  debit_lines?: PreviewLine[];
  credit_lines?: PreviewLine[];
  message?: string | null;
}
