/*
 * ==========================================
 * PRODUCTION PLANNING — PAGE RULES (no requests)
 * K3_PPL
 * ==========================================
 */
export type PlanStatus = "draft" | "approved" | "frozen" | "closed" | "cancelled";

export type PlanAction = "approve" | "freeze" | "cancel" | "close" | "revise";

export interface PlanPerms {
  approve: boolean;
  freeze: boolean;
  update: boolean;
  create: boolean;
}

/*
 * draft → approved → frozen → closed, or
 * cancelled. A frozen plan changes through a
 * revision (a new linked plan).
 */
export function planActions(status: PlanStatus, perms: PlanPerms): PlanAction[] {
  const out: PlanAction[] = [];

  if (status === "draft") {
    if (perms.approve) out.push("approve");
    if (perms.update) out.push("cancel");
  }

  if (status === "approved") {
    if (perms.freeze) out.push("freeze");
    if (perms.update) out.push("cancel");
  }

  if (status === "frozen") {
    if (perms.update) out.push("close");
    if (perms.create) out.push("revise");
  }

  return out;
}

export function planTone(status: PlanStatus): "neutral" | "info" | "success" | "warning" | "danger" {
  return ({ draft: "neutral", approved: "info", frozen: "warning", closed: "success", cancelled: "danger" } as const)[status] ?? "neutral";
}

export function linesEditable(status: PlanStatus): boolean {
  return status === "draft";
}

export function fulfillmentTone(state: string | null | undefined): "neutral" | "info" | "success" | "warning" {
  if (state === "fulfilled") return "success";
  if (state === "partial") return "info";
  if (state === "over") return "warning";

  return "neutral";
}

export function capacityTone(status: string | null | undefined): "success" | "warning" | "danger" | "neutral" {
  if (status === "ok") return "success";
  if (status === "warning") return "warning";
  if (status === "overloaded") return "danger";

  return "neutral";
}

// ---------- recipe change cycle (§7) ----------
export type ProposalStatus =
  | "draft"
  | "cost_evaluated"
  | "trial_documented"
  | "chef_review"
  | "cfo_review"
  | "approved"
  | "scheduled"
  | "published"
  | "rolled_back"
  | "rejected"
  | "cancelled";

export type ProposalAction = "evaluateCost" | "trial" | "sensory" | "chef" | "cfo" | "training" | "publish" | "rollback" | "cancel" | "extend";

export interface ProposalPerms {
  manage: boolean;
  chef: boolean;
  cfo: boolean;
  publish: boolean;
  rollback: boolean;
}

export function proposalActions(status: ProposalStatus, perms: ProposalPerms): ProposalAction[] {
  const out: ProposalAction[] = [];

  if (perms.manage) {
    if (status === "draft" || status === "cost_evaluated") out.push("evaluateCost");
    if (status === "cost_evaluated" || status === "trial_documented") out.push("trial");
    if (status === "trial_documented") out.push("sensory");
    if (status === "approved" || status === "scheduled") out.push("training");
  }

  if (status === "chef_review" && perms.chef) out.push("chef");
  if (status === "cfo_review" && perms.cfo) out.push("cfo");
  if (status === "approved" && perms.publish) out.push("publish");
  if (status === "published" && perms.rollback) out.push("rollback");
  if (status === "published" && perms.manage) out.push("extend");

  if (perms.manage && ["draft", "cost_evaluated", "trial_documented", "chef_review", "cfo_review", "approved", "scheduled"].includes(status)) out.push("cancel");

  return out;
}

export function proposalTone(status: ProposalStatus): "neutral" | "info" | "success" | "warning" | "danger" {
  if (status === "published" || status === "approved") return "success";
  if (status === "rejected" || status === "cancelled" || status === "rolled_back") return "danger";
  if (status === "chef_review" || status === "cfo_review" || status === "scheduled") return "warning";

  return status === "draft" ? "neutral" : "info";
}

export const SENSORY = ["taste", "texture", "appearance", "aroma", "consistency"] as const;

export type SensoryScores = Record<(typeof SENSORY)[number], number>;

/*
 * The overall score is the average; it passes
 * at the settings' pass score (3.5 by default).
 */
export function sensoryOverall(scores: SensoryScores): number {
  const values = SENSORY.map((key) => scores[key]);

  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 100) / 100;
}

export function sensoryPassed(scores: SensoryScores, passScore = 3.5): boolean {
  return sensoryOverall(scores) >= passScore;
}

/*
 * A rejection needs a note (REJECTION_NOTE_REQUIRED).
 */
export function decisionProblem(decision: string, note: string): "note" | null {
  return decision === "rejected" && !note.trim() ? "note" : null;
}

/*
 * A publish date: empty = now; a past day is
 * refused.
 */
export function publishDateProblem(date: string, today: string): "past" | null {
  return date && date < today ? "past" : null;
}
