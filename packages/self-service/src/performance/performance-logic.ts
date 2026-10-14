import {
  z,
} from "zod";

import type {
  CreateCriterionDto,
  CreateReviewDto,
  PerformanceReview,
  PerformanceReviewDto,
  ReviewCriterion,
  ReviewCriterionDto,
  ReviewScore,
  ReviewScoreBody,
  ReviewStatus,
  UpdateCriterionDto,
  UpdateReviewDto,
} from "./performance.types";

const num = (value: string | number | null | undefined): number | null =>
  value === null || value === undefined || value === "" ? null : Number(value);

const text = (value: string | null | undefined): string | null => (value && value.trim() ? value : null);

// ---------- mapping ----------
export function mapCriterion(dto: ReviewCriterionDto): ReviewCriterion {
  return {
    id: dto.id,
    name: dto.name,
    description: text(dto.description),
    weight: num(dto.weight) ?? 1,
    active: dto.is_active,
    sortOrder: dto.sort_order ?? 0,
  };
}

export function mapReview(dto: PerformanceReviewDto): PerformanceReview {
  return {
    id: dto.id,
    employeeId: dto.employee_id,
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    branchId: dto.branch_id,
    periodFrom: dto.period_from,
    periodTo: dto.period_to,
    status: dto.status,
    overall: num(dto.overall_score),
    strengths: text(dto.strengths),
    improvements: text(dto.improvements),
    reviewerComment: text(dto.reviewer_comment),
    employeeComment: text(dto.employee_comment),
    reviewerUserId: dto.reviewer_user_id,
    reviewerName: dto.reviewer_name,
    submittedAt: dto.submitted_at,
    acknowledgedAt: dto.acknowledged_at,
    createdAt: dto.created_at,
    scores: dto.scores
      ? dto.scores.map((score) => ({
          criterionId: score.criterion_id,
          criterionName: score.criterion_name,
          weight: num(score.weight) ?? 1,
          score: score.score,
          comment: text(score.comment),
        }))
      : null,
  };
}

/*
 * Active first, then by order and name.
 */
export function sortCriteria(criteria: readonly ReviewCriterion[], locale = "en"): ReviewCriterion[] {
  return [...criteria].sort(
    (a, b) => Number(b.active) - Number(a.active) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, locale),
  );
}

// ---------- the score ----------
/*
 * Weighted average, two decimals (§5):
 * Σ(score × weight) ÷ Σ(weights). Only the
 * criteria already scored count — the screen
 * shows it growing as the reviewer goes.
 * null when nothing is scored.
 */
export function overallScore(scores: readonly { score: number; weight: number }[]): number | null {
  const scored = scores.filter((entry) => entry.score >= 1 && entry.score <= 5 && entry.weight > 0);
  const weights = scored.reduce((total, entry) => total + entry.weight, 0);

  if (weights === 0) {
    return null;
  }

  const sum = scored.reduce((total, entry) => total + entry.score * entry.weight, 0);

  return Math.round((sum / weights) * 100) / 100;
}

/*
 * Each active criterion's share of the
 * score, in whole percent: weights 2, 1, 1
 * → 50, 25, 25.
 */
export function weightShares(criteria: readonly Pick<ReviewCriterion, "id" | "weight" | "active">[]): Map<string, number> {
  const active = criteria.filter((criterion) => criterion.active && criterion.weight > 0);
  const total = active.reduce((sum, criterion) => sum + criterion.weight, 0);

  return new Map(active.map((criterion) => [criterion.id, total ? Math.round((criterion.weight / total) * 100) : 0]));
}

/*
 * 4.25 → "very good" band (the word under
 * the stars): rounded to the nearest star.
 */
export function scoreBand(score: number | null): 1 | 2 | 3 | 4 | 5 | null {
  if (score === null || Number.isNaN(score)) {
    return null;
  }

  return Math.min(5, Math.max(1, Math.round(score))) as 1 | 2 | 3 | 4 | 5;
}

// ---------- who does what ----------
export const REVIEW_TONE: Record<ReviewStatus, "pending" | "info" | "success"> = {
  draft: "pending",
  submitted: "info",
  acknowledged: "success",
};

/*
 * A draft is edited and sent only by whoever
 * wrote it (403 NOT_THE_REVIEWER for anyone
 * else), with hr.performance.review. Sent
 * reviews are read only.
 */
export function reviewActions(
  review: Pick<PerformanceReview, "status" | "reviewerUserId">,
  { canReview, userId }: { canReview: boolean; userId: string | null },
) {
  const draft = review.status === "draft";
  const mine = Boolean(userId) && review.reviewerUserId === userId;

  return {
    edit: draft && canReview && mine,
    submit: draft && canReview && mine,
    someoneElsesDraft: draft && !mine,
  };
}

/*
 * The employee acknowledges a review once it
 * is sent.
 */
export function canAcknowledge(review: Pick<PerformanceReview, "status">): boolean {
  return review.status === "submitted";
}

// ---------- dates ----------
const pad = (value: number) => String(value).padStart(2, "0");

const day = (year: number, month: number, date: number) => {
  const value = new Date(Date.UTC(year, month, date));

  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
};

export type PeriodPreset = "lastMonth" | "lastQuarter" | "lastHalf";

export const PERIOD_PRESETS: readonly PeriodPreset[] = ["lastMonth", "lastQuarter", "lastHalf"];

/*
 * The last full month / quarter / half year
 * before `today` ("YYYY-MM-DD").
 */
export function presetPeriod(preset: PeriodPreset, today: string): { from: string; to: string } {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7)) - 1;
  const span = preset === "lastMonth" ? 1 : preset === "lastQuarter" ? 3 : 6;
  const start = Math.floor(month / span) * span - span;

  return {
    from: day(year, start, 1),
    to: day(year, start + span, 0),
  };
}

// ---------- the review form ----------
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const REVIEW_TEXT_MAX = 2000;

export const SCORE_COMMENT_MAX = 500;

export const reviewSchema = z
  .object({
    employeeId: z.string(),
    periodFrom: z.string(),
    periodTo: z.string(),
    scores: z.array(
      z.object({
        criterionId: z.string(),
        score: z.number().int().min(0).max(5),
        comment: z.string().max(SCORE_COMMENT_MAX, "form.tooLong"),
      }),
    ),
    strengths: z.string().max(REVIEW_TEXT_MAX, "form.tooLong"),
    improvements: z.string().max(REVIEW_TEXT_MAX, "form.tooLong"),
    reviewerComment: z.string().max(REVIEW_TEXT_MAX, "form.tooLong"),
  })
  .superRefine((v, context) => {
    const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

    if (!v.employeeId) issue("employeeId", "form.employeeRequired");
    if (!DATE.test(v.periodFrom)) issue("periodFrom", "form.periodRequired");
    if (!DATE.test(v.periodTo)) issue("periodTo", "form.periodRequired");
    else if (DATE.test(v.periodFrom) && v.periodTo < v.periodFrom) issue("periodTo", "form.periodOrder");
  });

export type ReviewFormValues = z.infer<typeof reviewSchema>;

export type ReviewFormScore = ReviewFormValues["scores"][number];

/*
 * One row per active criterion (in order),
 * filled from the draft when editing. Scores
 * of criteria stopped since are dropped (the
 * server takes active ones only).
 */
export function reviewToForm(
  review: PerformanceReview | null,
  criteria: readonly ReviewCriterion[],
  preset?: { employeeId?: string; periodFrom?: string; periodTo?: string },
): ReviewFormValues {
  const saved = new Map((review?.scores ?? []).map((score) => [score.criterionId, score]));

  return {
    employeeId: review?.employeeId ?? preset?.employeeId ?? "",
    periodFrom: review?.periodFrom ?? preset?.periodFrom ?? "",
    periodTo: review?.periodTo ?? preset?.periodTo ?? "",
    scores: criteria
      .filter((criterion) => criterion.active)
      .map((criterion) => ({
        criterionId: criterion.id,
        score: saved.get(criterion.id)?.score ?? 0,
        comment: saved.get(criterion.id)?.comment ?? "",
      })),
    strengths: review?.strengths ?? "",
    improvements: review?.improvements ?? "",
    reviewerComment: review?.reviewerComment ?? "",
  };
}

/*
 * Active criteria still without a star —
 * sending needs all of them (422
 * MISSING_SCORES).
 */
export function missingCriteria(scores: readonly Pick<ReviewFormScore, "criterionId" | "score">[]): string[] {
  return scores.filter((entry) => entry.score < 1).map((entry) => entry.criterionId);
}

/*
 * 422 MISSING_SCORES → the criterion ids it
 * names (`missing: [{ id, name }]`).
 */
export function missingFromError(data: unknown): string[] {
  const missing = (data as { missing?: unknown } | undefined)?.missing;

  return Array.isArray(missing)
    ? missing.map((entry) => (entry && typeof entry === "object" ? String((entry as { id?: unknown }).id ?? "") : "")).filter(Boolean)
    : [];
}

function scoreBodies(scores: readonly ReviewFormScore[]): ReviewScoreBody[] {
  return scores
    .filter((entry) => entry.score >= 1)
    .map((entry) => ({
      criterion_id: entry.criterionId,
      score: entry.score,
      ...(entry.comment.trim() ? { comment: entry.comment.trim() } : {}),
    }));
}

/*
 * POST /hr/performance-reviews: only what the
 * contract takes; empty texts left out.
 */
export function toReviewCreate(v: ReviewFormValues): CreateReviewDto {
  const body: CreateReviewDto = {
    employee_id: v.employeeId,
    period_from: v.periodFrom,
    period_to: v.periodTo,
  };
  const scores = scoreBodies(v.scores);

  if (scores.length) body.scores = scores;
  if (v.strengths.trim()) body.strengths = v.strengths.trim();
  if (v.improvements.trim()) body.improvements = v.improvements.trim();
  if (v.reviewerComment.trim()) body.reviewer_comment = v.reviewerComment.trim();

  return body;
}

/*
 * PATCH /hr/performance-reviews/:id (draft):
 * scores replace all the old ones; a text
 * emptied is cleared (null). The employee
 * can't change once saved.
 */
export function toReviewUpdate(v: ReviewFormValues): UpdateReviewDto {
  return {
    period_from: v.periodFrom,
    period_to: v.periodTo,
    scores: scoreBodies(v.scores),
    strengths: v.strengths.trim() || null,
    improvements: v.improvements.trim() || null,
    reviewer_comment: v.reviewerComment.trim() || null,
  };
}

/*
 * The scores of a review joined with today's
 * criteria (the review keeps the name and
 * weight it was given — §5).
 */
export function liveScores(
  form: readonly ReviewFormScore[],
  criteria: readonly ReviewCriterion[],
): (ReviewScore & { share: number })[] {
  const byId = new Map(criteria.map((criterion) => [criterion.id, criterion]));
  const shares = weightShares(criteria);

  return form.map((entry) => {
    const criterion = byId.get(entry.criterionId);

    return {
      criterionId: entry.criterionId,
      criterionName: criterion?.name ?? "",
      weight: criterion?.weight ?? 1,
      score: entry.score,
      comment: entry.comment || null,
      share: shares.get(entry.criterionId) ?? 0,
    };
  });
}

// ---------- the criterion form ----------
const WEIGHT = /^\d{1,3}(\.\d{1,2})?$/;

export const criterionSchema = z
  .object({
    name: z.string().trim().min(1, "criteria.form.nameRequired").max(100, "form.tooLong"),
    description: z.string().trim().max(500, "form.tooLong"),
    weight: z.string().trim(),
    sortOrder: z.string().trim(),
    active: z.boolean(),
  })
  .superRefine((v, context) => {
    const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

    if (!WEIGHT.test(v.weight) || Number(v.weight) < 0.01 || Number(v.weight) > 100) issue("weight", "criteria.form.weightRange");
    if (v.sortOrder && !/^\d{1,4}$/.test(v.sortOrder)) issue("sortOrder", "criteria.form.orderNumber");
  });

export type CriterionFormValues = z.infer<typeof criterionSchema>;

export function criterionToForm(criterion: ReviewCriterion | null, nextOrder = 0): CriterionFormValues {
  return {
    name: criterion?.name ?? "",
    description: criterion?.description ?? "",
    weight: criterion ? String(criterion.weight) : "1",
    sortOrder: String(criterion?.sortOrder ?? nextOrder),
    active: criterion?.active ?? true,
  };
}

export function toCriterionCreate(v: CriterionFormValues): CreateCriterionDto {
  return {
    name: v.name.trim(),
    ...(v.description.trim() ? { description: v.description.trim() } : {}),
    weight: Number(v.weight),
    ...(v.sortOrder ? { sort_order: Number(v.sortOrder) } : {}),
  };
}

/*
 * PATCH sends only what changed (an empty
 * body is 422 NOTHING_TO_UPDATE).
 */
export function toCriterionUpdate(v: CriterionFormValues, before: ReviewCriterion): UpdateCriterionDto {
  const body: UpdateCriterionDto = {};
  const description = v.description.trim() || null;

  if (v.name.trim() !== before.name) body.name = v.name.trim();
  if (description !== before.description) body.description = description;
  if (Number(v.weight) !== before.weight) body.weight = Number(v.weight);
  if (v.sortOrder && Number(v.sortOrder) !== before.sortOrder) body.sort_order = Number(v.sortOrder);
  if (v.active !== before.active) body.is_active = v.active;

  return body;
}

export function nextSortOrder(criteria: readonly ReviewCriterion[]): number {
  return criteria.reduce((max, criterion) => Math.max(max, criterion.sortOrder), 0) + 1;
}
