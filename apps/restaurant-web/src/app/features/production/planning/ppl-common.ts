import type {
  Names,
} from "../../menu/menu-common";

import {
  makeArea,
} from "../kit/area";

import type {
  PlanStatus,
  ProposalStatus,
} from "./ppl-logic";

/*
 * ==========================================
 * PRODUCTION PLANNING — SHARED (K3_PPL)
 * ==========================================
 *
 * Plans, requirements, suggestions, schedule,
 * prep sheets, plan vs actual, the recipe
 * change cycle and the kitchen clarity board.
 * Quantities come back as 4-decimal strings,
 * dates as YYYY-MM-DD.
 */
export const PPL = {
  settingsView: "ppl.settings.view",
  settingsConfigure: "ppl.settings.configure",
  config: "ppl.config.manage",
  planView: "ppl.plan.view",
  planCreate: "ppl.plan.create",
  planUpdate: "ppl.plan.update",
  planApprove: "ppl.plan.approve",
  planFreeze: "ppl.plan.freeze",
  requirement: "ppl.requirement.manage",
  schedule: "ppl.schedule.manage",
  prepView: "ppl.prepsheet.view",
  prepIssue: "ppl.prepsheet.issue",
  execution: "ppl.execution.manage",
  changeView: "ppl.recipe_change.view",
  changeManage: "ppl.recipe_change.manage",
  approveChef: "ppl.recipe_change.approve_chef",
  approveCfo: "ppl.recipe_change.approve_cfo",
  publish: "ppl.recipe_change.publish",
  rollback: "ppl.recipe.rollback",
  clarityView: "ppl.clarity.view",
  clarityBranch: "ppl.clarity.view_branch",
  waste: "ppl.waste.attribute",
  action: "ppl.action.manage",
  alertView: "ppl.alert.view",
} as const;

export const ppl = makeArea("planning", ["production", "recipes"]);

export const PLANS = "/production-plans";
export const PCONFIG = "/production-plans/config";
export const PROPOSALS = "/production-plans/recipe-change-proposals";
/*
 * The contract names this "kitchen-clarity"
 * without a prefix (K3 §8).
 */
export const CLARITY = "/kitchen-clarity";

export interface PlanRow {
  id: string;
  branch_id: string;
  branch_name?: string | null;
  plan_type: "daily" | "weekly";
  period_start: string;
  period_end?: string | null;
  status: PlanStatus;
  parent_plan_id?: string | null;
  notes?: string | null;
  lines_count?: number;
  created_at?: string;
}

export interface PlanLine {
  id: string;
  recipe_id: string;
  recipe_name?: string | null;
  recipe_names?: Names | null;
  plan_date?: string | null;
  planned_qty: string;
  suggested_qty?: string | null;
  uom_code?: string | null;
  deviation_note?: string | null;
  note?: string | null;
  station_id?: string | null;
  station_name?: string | null;
  recipe_unavailable?: boolean;
}

export interface PlanDetail extends PlanRow {
  lines: PlanLine[];
  warnings?: string[];
}

export interface Requirement {
  item_id: string;
  item_name: string;
  kind: "raw" | "intermediate";
  level: number;
  gross_qty: string;
  stock_qty: string;
  incoming_qty: string;
  net_qty: string;
  needed_date?: string | null;
  uom_code?: string | null;
}

export interface Suggestion {
  id: string;
  item_name?: string | null;
  kind: "transfer" | "purchase";
  from_branch_id?: string | null;
  from_branch_name?: string | null;
  supplier_id?: string | null;
  supplier_name?: string | null;
  shortage_qty: string;
  suggested_qty: string;
  order_by_date?: string | null;
  flags?: string[];
  status: string;
}

export interface ScheduleSlot {
  id: string;
  line_id?: string;
  recipe_name?: string | null;
  recipe_names?: Names | null;
  date?: string | null;
  plan_date?: string | null;
  station_id?: string | null;
  station_name?: string | null;
  shift_template_id?: string | null;
  minutes?: number | string | null;
}

export interface Bottleneck {
  station_id?: string | null;
  station_name?: string | null;
  date?: string | null;
  load_minutes: number | string;
  capacity_minutes: number | string | null;
  util_pct?: string | number | null;
  status: "ok" | "warning" | "overloaded" | "no_capacity_defined";
  alternatives?: { station_id?: string; station_name?: string | null }[];
}

export interface PrepSheet {
  id: string;
  date?: string | null;
  station_name?: string | null;
  revision?: number;
  status?: string | null;
  issued_at?: string | null;
  changed_after_issue?: boolean;
  items?: { recipe_name?: string | null; item_name?: string | null; qty?: string | null; uom_code?: string | null }[];
}

export interface PlanActualLine {
  line_id: string;
  recipe_name?: string | null;
  recipe_names?: Names | null;
  plan_date?: string | null;
  planned_qty: string;
  actual_qty: string;
  fulfillment_pct?: string | null;
  state: "not_started" | "partial" | "fulfilled" | "over";
  links?: { id: string; source_type: "rcp_batch" | "prd_order" | "manual"; actual_qty?: string | null; variance_cause?: string | null; variance_note?: string | null }[];
}

export interface Proposal {
  id: string;
  recipe_id: string;
  recipe_name?: string | null;
  recipe_names?: Names | null;
  proposed_version_id: string;
  proposed_version_no?: number | null;
  status: ProposalStatus;
  rationale?: string | null;
  yield_impact_note?: string | null;
  created_by?: string | null;
  created_by_name?: string | null;
  created_at?: string;
  effective_date?: string | null;
}

export interface ProposalDetail extends Proposal {
  approvals?: { level: "chef" | "cfo"; decision: string; note?: string | null; by_name?: string | null; at?: string | null }[];
  trial_batches?: { id: string; batch_date?: string | null; quantity: string; yield_pct?: string | null; cost_total?: string | null; outcome: string; notes?: string | null }[];
  sensory_evaluations?: { id: string; trial_batch_id: string; overall?: string | number | null; passed?: boolean; comments?: string | null }[];
  training_sessions?: { id: string; station_name?: string | null; session_date?: string | null; attendee_count?: number; readiness_pct?: string | number | null; voided_at?: string | null; notes?: string | null }[];
  training_gate?: { ok?: boolean; missing_station_ids?: string[]; missing_station_names?: string[] } | null;
  monitoring?: { status?: string; days?: number; ends_on?: string | null; deviation_pct?: string | null } | null;
  rollbacks?: { id: string; reason?: string | null; at?: string | null }[];
  warnings?: string[];
  cost?: CostPreview | null;
}

export interface CostPreview {
  cost_current?: string | null;
  cost_proposed?: string | null;
  delta_pct?: string | null;
  cfo_required?: boolean;
  margin_impact?: { channel: string; food_cost_pct_current?: string | null; food_cost_pct_proposed?: string | null }[];
}

export interface ClarityDashboard {
  plans?: { id: string; plan_type?: string; period_start?: string; fulfillment_pct?: string | null; status?: string }[];
  bottlenecks_today?: Bottleneck[];
  open_alerts?: number;
  open_actions?: { info?: number; warning?: number; critical?: number };
  overdue_unattributed_waste?: number;
  waste_by_cause?: { root_cause: string; value?: string | null; count?: number }[];
  recipes_in_monitoring?: number;
  proposals_waiting?: number;
}

export interface PplAlert {
  id: string;
  type: string;
  status: string;
  title?: string | null;
  message?: string | null;
  created_at?: string;
}

export interface ImprovementAction {
  id: string;
  title: string;
  description?: string | null;
  status: "open" | "in_progress" | "done" | "cancelled";
  severity?: "info" | "warning" | "critical";
  owner_user_id?: string | null;
  owner_name?: string | null;
  due_date?: string | null;
}

export interface WasteAttribution {
  id: string;
  root_cause: string;
  recipe_name?: string | null;
  item_name?: string | null;
  station_name?: string | null;
  impact_value?: string | null;
  incident_at?: string | null;
  notes?: string | null;
  superseded_by?: string | null;
}

export interface UnattributedWaste {
  movement_id: string;
  item_name?: string | null;
  qty?: string | null;
  value?: string | null;
  occurred_at?: string | null;
  overdue?: boolean;
}

export const ROOT_CAUSES = ["recipe_defect", "execution_error", "forecast_error", "storage", "supplier_quality", "equipment", "other"] as const;
