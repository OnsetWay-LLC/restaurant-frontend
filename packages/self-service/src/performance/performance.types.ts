/*
 * ==========================================
 * PERFORMANCE REVIEWS (HR v1.2 §5)
 * ==========================================
 *
 * draft (the reviewer edits) ──submit──►
 * submitted ──the employee acknowledges──►
 * acknowledged.
 *
 * Never touches pay (BR-HRM-24). Weights come
 * as strings ("2.00"), the overall score too
 * ("4.25"); mapped to numbers here.
 */
export const PERF = {
  view: "hr.performance.view",
  review: "hr.performance.review",
  configure: "hr.performance.configure",
} as const;

export const REVIEW_STATUSES = ["draft", "submitted", "acknowledged"] as const;

export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const SCORE_VALUES = [1, 2, 3, 4, 5] as const;

export type ScoreValue = (typeof SCORE_VALUES)[number];

// ---------- criteria ----------
export interface ReviewCriterionDto {
  id: string;
  name: string;
  description: string | null;
  weight: string;
  is_active: boolean;
  sort_order: number;
}

export interface ReviewCriterion {
  id: string;
  name: string;
  description: string | null;
  weight: number;
  active: boolean;
  sortOrder: number;
}

export interface CreateCriterionDto {
  name: string;
  description?: string;
  weight?: number;
  sort_order?: number;
}

export interface UpdateCriterionDto {
  name?: string;
  description?: string | null;
  weight?: number;
  is_active?: boolean;
  sort_order?: number;
}

// ---------- reviews ----------
export interface ReviewScoreDto {
  id?: string;
  criterion_id: string;
  criterion_name: string;
  weight: string;
  score: number;
  comment: string | null;
}

export interface PerformanceReviewDto {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_full_name: string;
  branch_id: string;
  period_from: string;
  period_to: string;
  status: ReviewStatus;
  overall_score: string | null;
  strengths: string | null;
  improvements: string | null;
  reviewer_comment: string | null;
  employee_comment: string | null;
  reviewer_user_id: string;
  reviewer_name: string | null;
  submitted_at: string | null;
  acknowledged_at: string | null;
  created_at: string;
  /*
   * In the detail; a list may leave it out.
   */
  scores?: ReviewScoreDto[];
}

export interface ReviewScore {
  criterionId: string;
  criterionName: string;
  weight: number;
  score: number;
  comment: string | null;
}

export interface PerformanceReview {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branchId: string;
  /*
   * "YYYY-MM-DD"
   */
  periodFrom: string;
  periodTo: string;
  status: ReviewStatus;
  overall: number | null;
  strengths: string | null;
  improvements: string | null;
  reviewerComment: string | null;
  employeeComment: string | null;
  reviewerUserId: string;
  reviewerName: string | null;
  submittedAt: string | null;
  acknowledgedAt: string | null;
  createdAt: string;
  /*
   * null when the list didn't send them.
   */
  scores: ReviewScore[] | null;
}

export interface ReviewScoreBody {
  criterion_id: string;
  score: number;
  comment?: string;
}

export interface CreateReviewDto {
  employee_id: string;
  period_from: string;
  period_to: string;
  scores?: ReviewScoreBody[];
  strengths?: string;
  improvements?: string;
  reviewer_comment?: string;
}

export type UpdateReviewDto = Partial<Omit<CreateReviewDto, "employee_id" | "strengths" | "improvements" | "reviewer_comment">> & {
  strengths?: string | null;
  improvements?: string | null;
  reviewer_comment?: string | null;
};

export interface AcknowledgeReviewDto {
  comment?: string;
}
