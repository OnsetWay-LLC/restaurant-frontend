import {
  makeArea,
} from "../production/kit/area";

import {
  createIdempotencyKey,
} from "../../lib/idempotency";

/*
 * ==========================================
 * QUALITY — SHARED (K4_QLT)
 * ==========================================
 *
 * Everything under /quality/…. Values are
 * computed by the server (qty × batch cost) and
 * never sent. Offline-safe creates carry a
 * client_generated_id (8–64 chars).
 */
export const QLT = {
  wasteReasonView: "qlt.waste_reason.view",
  wasteReasonConfigure: "qlt.waste_reason.configure",
  wastePolicyView: "qlt.waste_policy.view",
  wastePolicyConfigure: "qlt.waste_policy.configure",
  wasteView: "qlt.waste_log.view",
  wasteCreate: "qlt.waste_log.create",
  wasteApprove: "qlt.waste_log.approve",
  wasteVoid: "qlt.waste_log.void",
  haccpConfigure: "qlt.haccp.configure",
  haccpView: "qlt.haccp_check.view",
  haccpCreate: "qlt.haccp_check.create",
  trace: "qlt.traceability.view",
  holdView: "qlt.batch_hold.view",
  holdCreate: "qlt.batch_hold.create",
  holdRelease: "qlt.batch_hold.release",
  holdEscalate: "qlt.batch_hold.escalate",
  holdClose: "qlt.batch_hold.close",
  mealView: "qlt.staff_meal.view",
  mealCreate: "qlt.staff_meal.create",
  mealApprove: "qlt.staff_meal.approve",
  mealVoid: "qlt.staff_meal.void",
  mealLimits: "qlt.staff_meal_limit.configure",
  complaintView: "qlt.complaint.view",
  complaintCreate: "qlt.complaint.create",
  complaintResolve: "qlt.complaint.resolve",
  complianceView: "qlt.recipe_compliance.view",
  complianceCreate: "qlt.recipe_compliance.create",
  varianceView: "qlt.variance.view",
  varianceCompute: "qlt.variance.compute",
  costAllocation: "qlt.cost_allocation.view",
  segregationView: "qlt.segregation_rule.view",
  segregationConfigure: "qlt.segregation_rule.configure",
  alertView: "qlt.alert.view",
  alertAcknowledge: "qlt.alert.acknowledge",
  alertConfigure: "qlt.alert.configure",
  settingsView: "qlt.settings.view",
  settingsConfigure: "qlt.settings.configure",
} as const;

export const qlt = makeArea("quality", ["inventory"]);

export const Q = "/quality";

/*
 * An id for a create the server can replay
 * safely (offline / double click).
 */
export function clientId(): string {
  return `web-${createIdempotencyKey()}`;
}

export interface WasteReason {
  id: string;
  code: string;
  name_ar?: string | null;
  name_en?: string | null;
  stages: string[];
  is_active: boolean;
  sort_order?: number;
}

export interface WasteLog {
  id: string;
  branch_id: string;
  branch_name?: string | null;
  warehouse_name?: string | null;
  batch_id: string;
  batch_no?: string | null;
  item_name?: string | null;
  stage: string;
  reason_code: string;
  reason_name?: string | null;
  qty: string;
  unit_cost?: string | null;
  cost_value?: string | null;
  status: string;
  self_approved?: boolean;
  created_by_name?: string | null;
  created_at?: string;
  notes?: string | null;
}

export interface ControlPoint {
  id: string;
  branch_id: string;
  template_id?: string | null;
  code?: string | null;
  name: string;
  kind: string;
  min_temp?: string | null;
  max_temp?: string | null;
  interval_minutes?: number | null;
  is_active?: boolean;
}

export interface HaccpTemplate {
  id: string;
  branch_id: string;
  name: string;
  interval_minutes: number;
}

export interface TempLog {
  id: string;
  control_point_id: string;
  control_point_name?: string | null;
  reading: string;
  status: "normal" | "breach";
  source?: string | null;
  corrects_log_id?: string | null;
  recorded_by_name?: string | null;
  recorded_at?: string;
  created_at?: string;
  notes?: string | null;
}

export interface BatchHold {
  id: string;
  batch_id: string;
  batch_no?: string | null;
  item_name?: string | null;
  kind: "hold" | "recall";
  status: string;
  reason?: string | null;
  created_at?: string;
  created_by_name?: string | null;
}

export interface AffectedOrder {
  order_id: string;
  branch_id?: string;
  branch_name?: string | null;
  business_date?: string | null;
  daily_no?: number | string | null;
  line_id?: string;
  item_name?: string | null;
  qty?: string | null;
  depth?: number;
}

export interface StaffMeal {
  id: string;
  branch_id: string;
  kind: "staff_meal" | "hospitality" | "complimentary";
  employee_name?: string | null;
  item_name?: string | null;
  qty: string;
  cost_value?: string | null;
  status: string;
  pending_reason?: "daily_limit" | "monthly_limit" | null;
  created_by_name?: string | null;
  created_at?: string;
  notes?: string | null;
}

export interface MealLimit {
  id?: string;
  kind: string;
  employee_id?: string | null;
  employee_name?: string | null;
  daily_max_count: number | null;
  monthly_max_value: string | null;
}

export interface Complaint {
  id: string;
  branch_id: string;
  kind?: "complaint" | "return";
  category: string;
  severity: "info" | "warning" | "critical";
  status: string;
  description: string;
  menu_item_name?: string | null;
  customer_name?: string | null;
  order_daily_no?: number | string | null;
  resolution_note?: string | null;
  created_at?: string;
}

export interface ComplianceCheck {
  id: string;
  recipe_id: string;
  recipe_name?: string | null;
  recipe_version_no?: number | null;
  cook_name?: string | null;
  score: number | string;
  check_type?: string | null;
  created_at?: string;
}

export interface VarianceItem {
  item_id: string;
  item_name?: string | null;
  theoretical_qty: string;
  actual_qty: string;
  variance_qty: string;
  variance_pct?: string | null;
  unit_cost?: string | null;
  variance_value?: string | null;
  documented_qty?: string | null;
  unexplained_qty?: string | null;
  unexplained_value?: string | null;
  status: "ok" | "needs_review";
}

export interface CostAllocation {
  cogs?: string | null;
  categories?: { key: string; value: string; pct_of_cogs?: string | null }[];
  total_non_revenue?: string | null;
  total_pct_of_cogs?: string | null;
  insufficient_data?: boolean;
}

export interface SegregationRule {
  id: string;
  scope?: string;
  key?: string;
  is_enabled: boolean;
  exempt_branch_ids: string[];
  exemption_reason?: string | null;
}

export interface QualityAlert {
  id: string;
  event_type: string;
  severity: "info" | "warning" | "critical";
  title?: string | null;
  message?: string | null;
  entity_type?: string | null;
  entity_id?: string | null;
  status: "open" | "acknowledged";
  escalation_level?: number;
  escalated_at?: string | null;
  acknowledged_by_name?: string | null;
  acknowledged_at?: string | null;
  created_at?: string;
}

export interface AlertRule {
  id: string;
  event_type: string;
  is_enabled: boolean;
  severity: "info" | "warning" | "critical";
  escalate_after_minutes?: number | null;
}

export const STAGES = ["receiving", "storage", "prep", "cooking", "service", "expiry"] as const;
export const MEAL_KINDS = ["staff_meal", "hospitality", "complimentary"] as const;
export const COMPLAINT_CATEGORIES = ["foreign_object", "undercooked", "cold", "short_quantity", "suspected_poisoning", "other"] as const;
export const SEVERITIES = ["info", "warning", "critical"] as const;
export const POINT_KINDS = ["fridge", "freezer", "oven", "chiller", "hot_hold", "other"] as const;

export function wasteReasonName(reason: Pick<WasteReason, "name_ar" | "name_en"> | undefined, language: string): string {
  if (!reason) return "";

  return (language === "ar" ? reason.name_ar || reason.name_en : reason.name_en || reason.name_ar) ?? "";
}
