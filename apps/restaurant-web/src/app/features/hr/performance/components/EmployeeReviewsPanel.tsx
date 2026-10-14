import {
  Plus,
  TrendingUp,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
  EmptyState,
  ErrorState,
  Skeleton,
  StatTile,
} from "@onsetway/ui";

import {
  OverallScore,
  PERF,
  ReviewCard,
  reviewPeriodText,
  usePerfLocale,
  useReviews,
} from "@onsetway/self-service";

import {
  useMe,
} from "../../../attendance/decisions/use-my-employee";

const LIMIT = 50;

/*
 * ==========================================
 * ONE EMPLOYEE'S REVIEWS
 * ==========================================
 *
 * The employee file's tab: GET /hr/
 * performance-reviews?employee_id (newest
 * first), the latest sent score on top, and
 * "New review" with the employee already
 * chosen (hr.performance.review) — not on my
 * own file (403 CANNOT_REVIEW_SELF).
 */
export function EmployeeReviewsPanel({
  employeeId,
  employeeName,
}: {
  employeeId: string;
  employeeName: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  const locale =
    usePerfLocale();

  const navigate =
    useNavigate();

  const me =
    useMe();

  const canReview =
    useCan(PERF.review) && me.employeeId !== employeeId;

  const query =
    useReviews({
      employeeId,
      page: 1,
      limit: LIMIT,
    });

  const rows =
    [...(query.data?.items ?? [])].sort((a, b) => b.periodTo.localeCompare(a.periodTo));

  const latest =
    rows.find((row) => row.status !== "draft" && row.overall !== null);

  const params =
    new URLSearchParams({ employee: employeeId, name: employeeName });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-body-sm text-fg-secondary">{t("profile.description")}</p>
        {canReview && (
          <Link
            to={`/hr/performance-reviews/new?${params.toString()}`}
            className={buttonVariants({ size: "sm" })}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("list.new")}
          </Link>
        )}
      </div>

      {latest && (
        <StatTile
          tone="info"
          icon={<TrendingUp />}
          label={t("profile.latest", { period: reviewPeriodText(latest.periodFrom, latest.periodTo, locale) })}
          value={<OverallScore value={latest.overall} size="md" />}
        />
      )}

      {query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : query.isError ? (
        <ErrorState
          title={t("profile.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("mine.retry")}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={
            <TrendingUp
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("profile.empty")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              onOpen={() => navigate(`/hr/performance-reviews/${review.id}`)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
