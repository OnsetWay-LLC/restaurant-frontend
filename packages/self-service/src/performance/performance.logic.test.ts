import { describe, expect, it } from "vitest";

import {
  canAcknowledge,
  criterionSchema,
  criterionToForm,
  mapCriterion,
  mapReview,
  missingCriteria,
  missingFromError,
  nextSortOrder,
  overallScore,
  presetPeriod,
  reviewActions,
  reviewSchema,
  reviewToForm,
  scoreBand,
  sortCriteria,
  toCriterionCreate,
  toCriterionUpdate,
  toReviewCreate,
  toReviewUpdate,
  weightShares,
} from "./performance-logic";

import type { PerformanceReviewDto, ReviewCriterion } from "./performance.types";

const criterion = (id: string, weight: number, extra: Partial<ReviewCriterion> = {}): ReviewCriterion => ({
  id,
  name: id,
  description: null,
  weight,
  active: true,
  sortOrder: 1,
  ...extra,
});

const DTO: PerformanceReviewDto = {
  id: "r1",
  employee_id: "e1",
  employee_code: "EMP-00002",
  employee_full_name: "Ahmad Saleh",
  branch_id: "b1",
  period_from: "2026-07-01",
  period_to: "2026-09-30",
  status: "acknowledged",
  overall_score: "4.25",
  strengths: "ملتزم",
  improvements: "السرعة",
  reviewer_comment: null,
  employee_comment: "شكراً",
  reviewer_user_id: "u-manager",
  reviewer_name: "Lina",
  submitted_at: "2026-10-01T09:00:00Z",
  acknowledged_at: "2026-10-02T09:00:00Z",
  created_at: "2026-09-30T09:00:00Z",
  scores: [
    { id: "s1", criterion_id: "c1", criterion_name: "الالتزام بالدوام", weight: "2.00", score: 5, comment: null },
    { id: "s2", criterion_id: "c2", criterion_name: "التعامل مع الزبائن", weight: "1.00", score: 3, comment: null },
    { id: "s3", criterion_id: "c3", criterion_name: "النظافة", weight: "1.00", score: 4, comment: "" },
  ],
};

describe("overall score (weighted average, §5)", () => {
  it("matches the contract example: (5×2 + 3 + 4) ÷ 4 = 4.25", () => {
    expect(overallScore([{ score: 5, weight: 2 }, { score: 3, weight: 1 }, { score: 4, weight: 1 }])).toBe(4.25);
  });

  it("counts only scored criteria and rounds to two decimals", () => {
    expect(overallScore([{ score: 4, weight: 1 }, { score: 0, weight: 3 }])).toBe(4);
    expect(overallScore([{ score: 5, weight: 1 }, { score: 4, weight: 1 }, { score: 4, weight: 1 }])).toBe(4.33);
    expect(overallScore([{ score: 3, weight: 0.5 }, { score: 5, weight: 1.5 }])).toBe(4.5);
  });

  it("is empty with nothing scored", () => {
    expect(overallScore([])).toBeNull();
    expect(overallScore([{ score: 0, weight: 2 }])).toBeNull();
  });

  it("gives the word band of the nearest star", () => {
    expect(scoreBand(4.25)).toBe(4);
    expect(scoreBand(4.5)).toBe(5);
    expect(scoreBand(1.2)).toBe(1);
    expect(scoreBand(null)).toBeNull();
  });
});

describe("criteria", () => {
  it("maps the weight from a string", () => {
    expect(mapCriterion({ id: "c1", name: "الالتزام", description: null, weight: "2.00", is_active: true, sort_order: 1 })).toEqual({
      id: "c1",
      name: "الالتزام",
      description: null,
      weight: 2,
      active: true,
      sortOrder: 1,
    });
  });

  it("shows each active criterion's share: 2, 1, 1 → 50, 25, 25", () => {
    const shares = weightShares([criterion("a", 2), criterion("b", 1), criterion("c", 1), criterion("off", 5, { active: false })]);

    expect(Object.fromEntries(shares)).toEqual({ a: 50, b: 25, c: 25 });
  });

  it("sorts active first, then by order", () => {
    const sorted = sortCriteria([
      criterion("b", 1, { sortOrder: 2 }),
      criterion("off", 1, { sortOrder: 0, active: false }),
      criterion("a", 1, { sortOrder: 1 }),
    ]);

    expect(sorted.map((entry) => entry.id)).toEqual(["a", "b", "off"]);
    expect(nextSortOrder(sorted)).toBe(3);
  });

  it("validates the weight 0.01–100 and the order", () => {
    const ok = { ...criterionToForm(null), name: "النظافة" };

    expect(criterionSchema.safeParse(ok).success).toBe(true);
    expect(criterionSchema.safeParse({ ...ok, weight: "0" }).success).toBe(false);
    expect(criterionSchema.safeParse({ ...ok, weight: "100.5" }).success).toBe(false);
    expect(criterionSchema.safeParse({ ...ok, weight: "1.234" }).success).toBe(false);
    expect(criterionSchema.safeParse({ ...ok, weight: "0.01" }).success).toBe(true);
    expect(criterionSchema.safeParse({ ...ok, sortOrder: "x" }).success).toBe(false);
    expect(criterionSchema.safeParse({ ...ok, name: " " }).success).toBe(false);
  });

  it("creates with contract fields only", () => {
    expect(toCriterionCreate({ name: " النظافة ", description: "", weight: "1.5", sortOrder: "3", active: true })).toEqual({
      name: "النظافة",
      weight: 1.5,
      sort_order: 3,
    });
  });

  it("updates only what changed (empty → 422 NOTHING_TO_UPDATE)", () => {
    const before = criterion("c1", 2, { name: "الالتزام", description: "وصف" });

    expect(toCriterionUpdate(criterionToForm(before), before)).toEqual({});
    expect(toCriterionUpdate({ ...criterionToForm(before), weight: "3", active: false, description: "" }, before)).toEqual({
      weight: 3,
      is_active: false,
      description: null,
    });
  });
});

describe("reviews", () => {
  it("maps the detail (numbers, empty texts → null)", () => {
    const review = mapReview(DTO);

    expect(review.overall).toBe(4.25);
    expect(review.scores?.[0]).toEqual({ criterionId: "c1", criterionName: "الالتزام بالدوام", weight: 2, score: 5, comment: null });
    expect(review.scores?.[2].comment).toBeNull();
    expect(review.reviewerComment).toBeNull();
    expect(mapReview({ ...DTO, scores: undefined }).scores).toBeNull();
  });

  it("only the reviewer edits and sends a draft", () => {
    const draft = { status: "draft" as const, reviewerUserId: "u1" };

    expect(reviewActions(draft, { canReview: true, userId: "u1" })).toEqual({ edit: true, submit: true, someoneElsesDraft: false });
    expect(reviewActions(draft, { canReview: true, userId: "u2" })).toEqual({ edit: false, submit: false, someoneElsesDraft: true });
    expect(reviewActions(draft, { canReview: false, userId: "u1" }).edit).toBe(false);
    expect(reviewActions({ status: "submitted", reviewerUserId: "u1" }, { canReview: true, userId: "u1" }).edit).toBe(false);
  });

  it("the employee acknowledges a sent review only", () => {
    expect(canAcknowledge({ status: "submitted" })).toBe(true);
    expect(canAcknowledge({ status: "acknowledged" })).toBe(false);
    expect(canAcknowledge({ status: "draft" })).toBe(false);
  });

  it("builds the form from today's active criteria (stopped ones dropped)", () => {
    const review = mapReview({ ...DTO, status: "draft" });
    const form = reviewToForm(review, [criterion("c1", 2), criterion("c3", 1), criterion("c2", 1, { active: false }), criterion("c4", 1)]);

    expect(form.scores).toEqual([
      { criterionId: "c1", score: 5, comment: "" },
      { criterionId: "c3", score: 4, comment: "" },
      { criterionId: "c4", score: 0, comment: "" },
    ]);
    expect(missingCriteria(form.scores)).toEqual(["c4"]);
  });

  it("reads the criteria named by 422 MISSING_SCORES", () => {
    expect(missingFromError({ code: "MISSING_SCORES", missing: [{ id: "c4", name: "النظافة" }] })).toEqual(["c4"]);
    expect(missingFromError({ code: "OTHER" })).toEqual([]);
    expect(missingFromError(undefined)).toEqual([]);
  });

  it("validates the employee and the period", () => {
    const base = reviewToForm(null, [criterion("c1", 1)], { employeeId: "e1", periodFrom: "2026-07-01", periodTo: "2026-09-30" });

    expect(reviewSchema.safeParse(base).success).toBe(true);
    expect(reviewSchema.safeParse({ ...base, employeeId: "" }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...base, periodTo: "2026-06-30" }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...base, periodFrom: "" }).success).toBe(false);
  });

  it("creates with contract fields only (unscored and empty texts left out)", () => {
    const v = {
      ...reviewToForm(null, [criterion("c1", 2), criterion("c2", 1)], { employeeId: "e1", periodFrom: "2026-07-01", periodTo: "2026-09-30" }),
      strengths: " ملتزم ",
    };

    v.scores[0] = { criterionId: "c1", score: 5, comment: " دائمًا في الوقت " };

    expect(toReviewCreate(v)).toEqual({
      employee_id: "e1",
      period_from: "2026-07-01",
      period_to: "2026-09-30",
      scores: [{ criterion_id: "c1", score: 5, comment: "دائمًا في الوقت" }],
      strengths: "ملتزم",
    });
  });

  it("updates a draft: all scores replaced, emptied texts cleared, employee fixed", () => {
    const v = reviewToForm(mapReview({ ...DTO, status: "draft" }), [criterion("c1", 2)]);
    const body = toReviewUpdate({ ...v, improvements: "" });

    expect(body).toEqual({
      period_from: "2026-07-01",
      period_to: "2026-09-30",
      scores: [{ criterion_id: "c1", score: 5 }],
      strengths: "ملتزم",
      improvements: null,
      reviewer_comment: null,
    });
    expect("employee_id" in body).toBe(false);
  });
});

describe("period shortcuts", () => {
  it("the last full month, quarter and half year", () => {
    expect(presetPeriod("lastMonth", "2026-10-14")).toEqual({ from: "2026-09-01", to: "2026-09-30" });
    expect(presetPeriod("lastQuarter", "2026-10-14")).toEqual({ from: "2026-07-01", to: "2026-09-30" });
    expect(presetPeriod("lastHalf", "2026-10-14")).toEqual({ from: "2026-01-01", to: "2026-06-30" });
  });

  it("crosses into last year in January", () => {
    expect(presetPeriod("lastMonth", "2026-01-05")).toEqual({ from: "2025-12-01", to: "2025-12-31" });
    expect(presetPeriod("lastQuarter", "2026-02-10")).toEqual({ from: "2025-10-01", to: "2025-12-31" });
    expect(presetPeriod("lastHalf", "2026-03-01")).toEqual({ from: "2025-07-01", to: "2025-12-31" });
    expect(presetPeriod("lastMonth", "2028-03-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });
});
