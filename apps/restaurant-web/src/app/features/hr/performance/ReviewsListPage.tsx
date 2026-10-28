import {
  ListChecks,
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
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
  FormField,
  InfoBanner,
  SegmentedControl,
} from "@onsetway/ui";

import {
  PERF,
  REVIEW_STATUSES,
  ReviewCard,
  useReviewCriteria,
  useReviews,
  type ReviewStatus,
} from "@onsetway/self-service";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  BranchFilter,
} from "../../attendance/components/attendance-ui";

import {
  EmployeePicker,
} from "../employees/components/EmployeePicker";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * PERFORMANCE REVIEWS — /hr/performance-reviews
 * ==========================================
 *
 * GET /hr/performance-reviews
 * (hr.performance.view): status tabs ("All"
 * first: drafts · sent · acknowledged),
 * branch and employee. A review opens its
 * page.
 *
 * "New review" (hr.performance.review). With
 * no active criteria yet, a banner points to
 * Settings → Review criteria first.
 */
export function ReviewsListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  const navigate =
    useNavigate();

  const canReview =
    useCan(PERF.review);

  const canConfigure =
    useCan(PERF.configure);

  const list =
    useListUrlState([
      "status",
      "branch",
      "employee",
    ]);

  const status: ReviewStatus | undefined =
    REVIEW_STATUSES.find((entry) => entry === list.filters.status);

  const query =
    useReviews({
      status,
      branchId: list.filters.branch ?? undefined,
      employeeId: list.filters.employee ?? undefined,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const criteria =
    useReviewCriteria(false, canReview);

  const noCriteria =
    canReview && criteria.isSuccess && criteria.data.filter((entry) => entry.active).length === 0;

  const rows =
    query.data?.items ?? [];

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(1, Math.ceil(total / PAGE_SIZE));

  const filtered =
    Boolean(list.filters.branch || list.filters.employee);

  return (
    <ListPageTemplate
      title={t("list.title")}
      description={t("list.description")}
      total={query.data ? total : undefined}
      primaryAction={
        canReview && !noCriteria ? (
          <Link
            to="/hr/performance-reviews/new"
            className={buttonVariants()}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("list.new")}
          </Link>
        ) : undefined
      }
      filters={
        <div className="scrollbar-none w-full overflow-x-auto lg:w-auto">
          <div className="min-w-max">
            <SegmentedControl
              aria-label={t("list.statusLabel")}
              dir={i18n.dir()}
              size="sm"
              value={status ?? "all"}
              onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
              options={[
                { value: "all", label: t("list.all") },
                ...REVIEW_STATUSES.map((entry) => ({ value: entry, label: t(`statuses.${entry}Plural`) })),
              ]}
            />
          </div>
        </div>
      }
      summary={
        <div className="space-y-3">
          {noCriteria && (
            <InfoBanner
              tone="warning"
              icon={<ListChecks />}
              title={t("list.noCriteria")}
              description={t("list.noCriteriaHint")}
              action={
                canConfigure ? (
                  <Link
                    to="/settings/review-criteria"
                    className={buttonVariants({ size: "sm", variant: "outline" })}
                  >
                    {t("list.openCriteria")}
                  </Link>
                ) : undefined
              }
            />
          )}
          <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <BranchFilter
              value={list.filters.branch}
              onChange={(next) => list.setFilter("branch", next)}
            />
            <FormField
              id="review-employee-filter"
              label={t("list.employee")}
            >
              <EmployeePicker
                id="review-employee-filter"
                value={list.filters.employee ?? ""}
                selectedLabel={list.filters.employee ? rows[0]?.employeeName : undefined}
                onChange={(id) => list.setFilter("employee", id || null)}
              />
            </FormField>
          </div>
        </div>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={filtered}
      onClearFilters={() => list.setFilters({ branch: null, employee: null })}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <TrendingUp
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t(status ? `list.empty.${status}` : "list.empty.all"),
        description: canReview && !noCriteria && !status ? t("list.emptyHint") : undefined,
      }}
      pagination={{
        page: Math.min(list.page, pageCount),
        pageCount,
        onPageChange: list.setPage,
      }}
    >
      <ul className="grid gap-3 p-3 lg:grid-cols-2">
        {rows.map((review) => (
          <ReviewCard
            key={review.id}
            review={review}
            showEmployee
            onOpen={() => navigate(`/hr/performance-reviews/${review.id}`)}
          />
        ))}
      </ul>
    </ListPageTemplate>
  );
}
