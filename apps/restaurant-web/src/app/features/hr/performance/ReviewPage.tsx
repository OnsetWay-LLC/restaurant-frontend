import {
  useMemo,
  useState,
} from "react";

import {
  flushSync,
} from "react-dom";

import {
  ArrowRight,
  BadgeCheck,
  CalendarRange,
  Clock3,
  ExternalLink,
  Info,
  ListChecks,
  Lock,
  Save,
  Send,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  ChoiceChip,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  liveScores,
  missingCriteria,
  missingFromError,
  overallScore,
  OverallScore,
  PERF,
  PERIOD_PRESETS,
  presetPeriod,
  REVIEW_TEXT_MAX,
  ReviewBreakdown,
  reviewActions,
  reviewPeriodText,
  reviewSchema,
  ReviewStatusBadge,
  reviewToForm,
  sortCriteria,
  toReviewCreate,
  toReviewUpdate,
  useReview,
  useReviewCriteria,
  useSaveReview,
  useSubmitReview,
  type PerformanceReview,
  type ReviewCriterion,
  type ReviewFormValues,
} from "@onsetway/self-service";

import {
  todayDay,
} from "../../../lib/calendar-day";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  FormAlertBox,
} from "../../../templates/FormAlertBox";

import {
  LeavePageGuard,
} from "../../../templates/LeavePageGuard";

import {
  useMe,
} from "../../attendance/decisions/use-my-employee";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

import {
  EmployeePicker,
} from "../employees/components/EmployeePicker";

import {
  HR,
} from "../hr-permissions";

import {
  CriterionScoreCard,
} from "./components/CriterionScoreCard";

const LIST = "/hr/performance-reviews";

function BackLink({
  to = LIST,
}: {
  to?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 type-body-sm text-fg-secondary hover:text-brand-primary"
    >
      <ArrowRight
        aria-hidden="true"
        className="size-4 ltr:rotate-180"
      />
      {t("page.back")}
    </Link>
  );
}

/*
 * ==========================================
 * A PERFORMANCE REVIEW
 * /hr/performance-reviews/new
 *   (?employee=&name= from an employee file)
 * /hr/performance-reviews/:reviewId
 * ==========================================
 *
 * HR v1.2 §5.
 *
 * - A new review, or my own draft → the
 *   editor (ReviewEditor)
 * - Sent / acknowledged, or someone else's
 *   draft → read only (ReviewView): only the
 *   reviewer edits (403 NOT_THE_REVIEWER),
 *   and a sent review never changes
 */
export function ReviewPage() {
  const {
    reviewId,
  } =
    useParams();

  const [
    params,
  ] =
    useSearchParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const canReview =
    useCan(PERF.review);

  const me =
    useMe();

  const query =
    useReview(reviewId ?? null);

  const criteriaQuery =
    useReviewCriteria(false, canReview);

  const criteria =
    useMemo(
      () => sortCriteria((criteriaQuery.data ?? []).filter((entry) => entry.active), i18n.resolvedLanguage ?? "en"),
      [criteriaQuery.data],
    );

  const loadingReview =
    Boolean(reviewId) && query.isPending;

  const review =
    query.data ?? null;

  const actions =
    review ? reviewActions(review, { canReview, userId: me.userId }) : null;

  const editing =
    !reviewId || Boolean(actions?.edit);

  if (loadingReview || (editing && canReview && criteriaQuery.isPending)) {
    return (
      <div
        aria-busy="true"
        className="space-y-4"
      >
        <Skeleton className="h-16 rounded-card" />
        <Skeleton className="h-40 rounded-card" />
        <Skeleton className="h-64 rounded-card" />
      </div>
    );
  }

  if ((reviewId && query.isError) || (editing && criteriaQuery.isError)) {
    const notFound =
      reviewId && toApiError(query.error).status === 404;

    return (
      <div className="space-y-4">
        <BackLink />
        <div className="rounded-card border border-border bg-surface py-10">
          {notFound ? (
            <EmptyState
              icon={
                <Info
                  aria-hidden="true"
                  className="size-6"
                />
              }
              title={t("page.notFound")}
            />
          ) : (
            <ErrorState
              title={tCommon("composite.errorTitle")}
              description={tCommon("composite.errorDescription")}
              retryLabel={tCommon("composite.retry")}
              onRetry={() => {
                void query.refetch();
                void criteriaQuery.refetch();
              }}
            />
          )}
        </div>
      </div>
    );
  }

  if (review && !editing) {
    return <ReviewView review={review} />;
  }

  if (!canReview) {
    return (
      <div className="space-y-4">
        <BackLink />
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState
            icon={
              <Lock
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("page.cannotReview")}
          />
        </div>
      </div>
    );
  }

  if (criteria.length === 0) {
    return (
      <div className="space-y-4">
        <BackLink />
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState
            icon={
              <ListChecks
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("list.noCriteria")}
            description={t("list.noCriteriaHint")}
            action={
              <Link
                to="/settings/review-criteria"
                className={buttonVariants({ variant: "outline" })}
              >
                {t("list.openCriteria")}
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <ReviewEditor
      key={review?.id ?? "new"}
      review={review}
      criteria={criteria}
      myEmployeeId={me.employeeId}
      preset={{
        employeeId: params.get("employee") ?? undefined,
        employeeName: params.get("name") ?? undefined,
      }}
    />
  );
}

// ---------- read only ----------
function ReviewView({
  review,
}: {
  review: PerformanceReview;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canViewEmployee =
    useCan(HR.employeeView);

  const date = (value: string | null) =>
    value ? formatDay(value.slice(0, 10), locale) : "—";

  const me =
    useMe();

  const someoneElses =
    review.status === "draft" && review.reviewerUserId !== me.userId;

  return (
    <div className="space-y-5">
      <BackLink />

      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            {review.employeeName}
            <ReviewStatusBadge status={review.status} />
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <CalendarRange
                aria-hidden="true"
                className="size-4"
              />
              {reviewPeriodText(review.periodFrom, review.periodTo, locale)}
            </span>
            <bdi
              dir="ltr"
              className="type-caption text-fg-muted"
            >
              {review.employeeCode}
            </bdi>
          </span>
        }
        actions={
          canViewEmployee ? (
            <Link
              to={`/hr/employees/${review.employeeId}?tab=reviews`}
              className={buttonVariants({ variant: "outline" })}
            >
              <ExternalLink
                aria-hidden="true"
                className="size-4"
              />
              {t("page.openEmployee")}
            </Link>
          ) : undefined
        }
      />

      {someoneElses ? (
        <InfoBanner
          tone="neutral"
          icon={<Lock />}
          title={t("page.someoneElsesDraft", { name: review.reviewerName ?? "—" })}
          description={t("page.someoneElsesDraftHint")}
        />
      ) : review.status === "submitted" ? (
        <InfoBanner
          tone="info"
          icon={<Clock3 />}
          title={t("page.waitingEmployee", { date: date(review.submittedAt) })}
          description={t("page.readOnlyHint")}
        />
      ) : review.status === "acknowledged" ? (
        <InfoBanner
          tone="success"
          icon={<BadgeCheck />}
          title={t("page.acknowledgedOn", { name: review.employeeName, date: date(review.acknowledgedAt) })}
        />
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="rounded-card border border-border bg-surface p-4 shadow-xs sm:p-5 dark:shadow-none">
          <ReviewBreakdown review={review} />
        </section>

        <aside className="h-fit space-y-3 rounded-card border border-border bg-surface p-4 type-body-sm shadow-xs dark:shadow-none">
          <dl className="space-y-2">
            <div>
              <dt className="type-caption text-fg-muted">{t("page.reviewer")}</dt>
              <dd className="font-medium text-fg">{review.reviewerName ?? "—"}</dd>
            </div>
            <div>
              <dt className="type-caption text-fg-muted">{t("page.created")}</dt>
              <dd className="text-fg">{date(review.createdAt)}</dd>
            </div>
            <div>
              <dt className="type-caption text-fg-muted">{t("page.submitted")}</dt>
              <dd className="text-fg">{date(review.submittedAt)}</dd>
            </div>
            <div>
              <dt className="type-caption text-fg-muted">{t("page.acknowledged")}</dt>
              <dd className="text-fg">{date(review.acknowledgedAt)}</dd>
            </div>
          </dl>
          <p className="border-t border-border pt-3 type-caption text-fg-muted">{t("page.noPayEffect")}</p>
        </aside>
      </div>
    </div>
  );
}

// ---------- the editor ----------
function ReviewEditor({
  review,
  criteria,
  myEmployeeId,
  preset,
}: {
  review: PerformanceReview | null;
  criteria: ReviewCriterion[];
  myEmployeeId: string | null;
  preset: { employeeId?: string; employeeName?: string };
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const navigate =
    useNavigate();

  const save =
    useSaveReview();

  const send =
    useSubmitReview();

  const today =
    todayDay();

  const defaultPeriod =
    presetPeriod("lastQuarter", today);

  /*
   * Once saved (a new draft, then a failed
   * send), the next save updates it.
   */
  const [
    savedId,
    setSavedId,
  ] =
    useState<string | null>(review?.id ?? null);

  const [
    leaving,
    setLeaving,
  ] =
    useState(false);

  const [
    missing,
    setMissing,
  ] =
    useState<ReadonlySet<string>>(new Set());

  const [
    confirmOpen,
    setConfirmOpen,
  ] =
    useState(false);

  const [
    pending,
    setPending,
  ] =
    useState<"draft" | "send" | null>(null);

  const [
    employeeName,
    setEmployeeName,
  ] =
    useState<string | null>(review?.employeeName ?? preset.employeeName ?? null);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ReviewFormValues>({
      schema: reviewSchema,
      defaultValues: reviewToForm(review, criteria, {
        employeeId: preset.employeeId,
        periodFrom: defaultPeriod.from,
        periodTo: defaultPeriod.to,
      }),
      fieldCodes: {
        CANNOT_REVIEW_SELF: "employeeId",
        EMPLOYEE_NOT_FOUND: "employeeId",
        INVALID_DATE_RANGE: "periodTo",
      },
    });

  const {
    errors,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({
      control: form.control,
    }) as ReviewFormValues;

  const scores =
    useMemo(
      () => liveScores(values.scores ?? [], criteria),
      [values.scores, criteria],
    );

  const overall =
    overallScore(scores);

  const scoredCount =
    scores.filter((entry) => entry.score >= 1).length;

  const leaveTo = (path: string) => {
    flushSync(() => setLeaving(true));
    navigate(path, { replace: true });
  };

  const scrollToCriterion = (id: string) => {
    document.getElementById(`criterion-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  async function persist(v: ReviewFormValues): Promise<string> {
    const saved =
      await save.mutateAsync(
        savedId
          ? { id: savedId, update: toReviewUpdate(v) }
          : { id: null, create: toReviewCreate(v) },
      );

    setSavedId(saved.id);
    form.reset(v);

    return saved.id;
  }

  const onSaveDraft =
    submit(async (v) => {
      setPending("draft");

      try {
        const id =
          await persist(v);

        toast.success(t("form.savedDraft"));

        if (!review) {
          leaveTo(`${LIST}/${id}`);
        }
      } finally {
        setPending(null);
      }
    });

  /*
   * Send: check the form and that every
   * active criterion has a score, then ask.
   */
  const onAskSend = async () => {
    const valid =
      await form.trigger();

    const gaps =
      missingCriteria(form.getValues("scores"));

    setMissing(new Set(gaps));

    if (gaps.length > 0) {
      toast.warning(t("form.missingToast", { count: gaps.length }));
      scrollToCriterion(gaps[0]);

      return;
    }

    if (valid) {
      setConfirmOpen(true);
    }
  };

  const onSend =
    submit(async (v) => {
      setPending("send");

      try {
        const id =
          await persist(v);

        try {
          await send.mutateAsync(id);
        } catch (error) {
          const gaps =
            missingFromError(toApiError(error).data);

          if (gaps.length > 0) {
            setMissing(new Set(gaps));
            scrollToCriterion(gaps[0]);
          }

          toast.info(t("form.savedNotSent"));

          throw error;
        }

        toast.success(t("form.sent", { name: employeeName ?? "" }));
        leaveTo(`${LIST}/${id}`);
      } finally {
        setPending(null);
      }
    });

  const setScore = (index: number, score: number, criterionId: string) => {
    form.setValue(`scores.${index}.score`, score, { shouldDirty: true });

    if (score >= 1 && missing.has(criterionId)) {
      setMissing((current) => {
        const next = new Set(current);

        next.delete(criterionId);

        return next;
      });
    }
  };

  const busy =
    pending !== null;

  const buttons = (
    <>
      <Button
        type="button"
        variant="outline"
        isLoading={pending === "draft"}
        loadingText={t("form.saving")}
        disabled={busy}
        onClick={() => {
          void onSaveDraft();
        }}
      >
        <Save
          aria-hidden="true"
          className="size-4"
        />
        {t("form.saveDraft")}
      </Button>
      <Button
        type="button"
        isLoading={pending === "send"}
        loadingText={t("form.sending")}
        disabled={busy}
        onClick={() => {
          void onAskSend();
        }}
      >
        <Send
          aria-hidden="true"
          className="size-4"
        />
        {t("form.send")}
      </Button>
    </>
  );

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void onSaveDraft();
      }}
      className="space-y-5 pb-28 lg:pb-0"
    >
      <LeavePageGuard when={isDirty && !leaving} />

      <BackLink to={savedId ? `${LIST}/${savedId}` : LIST} />

      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            {review ? t("form.editTitle", { name: review.employeeName }) : t("form.newTitle")}
            {review && <ReviewStatusBadge status={review.status} />}
          </span>
        }
        description={t("form.description")}
      />

      <FormAlertBox alert={alert} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-5">
          {/* Who and when */}
          <section className="grid gap-4 rounded-card border border-border bg-surface p-4 shadow-xs sm:p-5 dark:shadow-none">
            {review ? (
              <div>
                <p className="type-caption text-fg-muted">{t("fields.employee")}</p>
                <p className="flex flex-wrap items-baseline gap-x-2 font-semibold text-fg">
                  {review.employeeName}
                  <bdi
                    dir="ltr"
                    className="type-caption font-normal text-fg-muted"
                  >
                    {review.employeeCode}
                  </bdi>
                </p>
              </div>
            ) : (
              <Controller
                control={form.control}
                name="employeeId"
                render={({ field }) => (
                  <FormField
                    id="review-employee"
                    label={t("fields.employee")}
                    description={t("form.employeeHint")}
                    required
                    error={fieldErrorText(errors.employeeId, t)}
                  >
                    <EmployeePicker
                      id="review-employee"
                      value={field.value}
                      selectedLabel={employeeName}
                      excludeId={myEmployeeId}
                      onChange={(id, name) => {
                        field.onChange(id);
                        setEmployeeName(name);
                      }}
                      isInvalid={Boolean(errors.employeeId)}
                    />
                  </FormField>
                )}
              />
            )}

            <div className="space-y-2">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="review-from"
                  label={t("fields.periodFrom")}
                  required
                  error={fieldErrorText(errors.periodFrom, t)}
                >
                  <Input
                    id="review-from"
                    type="date"
                    max={today}
                    isInvalid={Boolean(errors.periodFrom)}
                    {...form.register("periodFrom")}
                  />
                </FormField>
                <FormField
                  id="review-to"
                  label={t("fields.periodTo")}
                  required
                  error={fieldErrorText(errors.periodTo, t)}
                >
                  <Input
                    id="review-to"
                    type="date"
                    isInvalid={Boolean(errors.periodTo)}
                    {...form.register("periodTo")}
                  />
                </FormField>
              </div>
              <div
                role="group"
                aria-label={t("form.presets")}
                className="flex flex-wrap gap-1.5"
              >
                {PERIOD_PRESETS.map((entry) => {
                  const range =
                    presetPeriod(entry, today);

                  return (
                    <ChoiceChip
                      key={entry}
                      selected={values.periodFrom === range.from && values.periodTo === range.to}
                      onClick={() => {
                        form.setValue("periodFrom", range.from, { shouldDirty: true, shouldValidate: true });
                        form.setValue("periodTo", range.to, { shouldDirty: true, shouldValidate: true });
                      }}
                    >
                      {t(`form.presetNames.${entry}`)}
                    </ChoiceChip>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Criteria */}
          <section
            aria-labelledby="review-criteria"
            className="space-y-3"
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2
                id="review-criteria"
                className="type-section-title font-semibold text-fg"
              >
                {t("form.criteriaTitle")}
              </h2>
              <p className="type-caption text-fg-muted">{t("form.criteriaHint")}</p>
            </div>
            <ul className="space-y-3">
              {scores.map((entry, index) => {
                const criterion =
                  criteria.find((item) => item.id === entry.criterionId);

                return criterion ? (
                  <CriterionScoreCard
                    key={entry.criterionId}
                    criterion={criterion}
                    share={entry.share}
                    score={entry.score}
                    comment={values.scores?.[index]?.comment ?? ""}
                    missing={missing.has(entry.criterionId)}
                    onScore={(score) => setScore(index, score, entry.criterionId)}
                    onComment={(comment) => form.setValue(`scores.${index}.comment`, comment, { shouldDirty: true })}
                  />
                ) : null;
              })}
            </ul>
          </section>

          {/* Texts */}
          <section className="grid gap-4 rounded-card border border-border bg-surface p-4 shadow-xs sm:p-5 dark:shadow-none">
            {(["strengths", "improvements", "reviewerComment"] as const).map((name) => (
              <FormField
                key={name}
                id={`review-${name}`}
                label={t(`fields.${name}`)}
                description={t(`form.hints.${name}`)}
                error={fieldErrorText(errors[name], t)}
              >
                <Textarea
                  id={`review-${name}`}
                  rows={3}
                  dir="auto"
                  maxLength={REVIEW_TEXT_MAX}
                  isInvalid={Boolean(errors[name])}
                  {...form.register(name)}
                />
              </FormField>
            ))}
          </section>
        </div>

        {/* The score, live (sticky on wide screens) */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
            <div className="space-y-2">
              <p className="type-caption font-semibold uppercase tracking-wide text-fg-muted">{t("card.overall")}</p>
              <OverallScore
                value={overall}
                size="md"
              />
              <p className="type-caption text-fg-secondary">
                {t("form.progress", { scored: scoredCount, total: scores.length })}
              </p>
              <div
                aria-hidden="true"
                className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted"
              >
                <span
                  className="block h-full rounded-full bg-brand-primary transition-[width]"
                  style={{ width: `${scores.length ? (scoredCount / scores.length) * 100 : 0}%` }}
                />
              </div>
            </div>
            <p className="type-caption text-fg-muted">{t("form.overallHint")}</p>
            <div className="flex flex-col gap-2 [&>button]:w-full">{buttons}</div>
            <p className="border-t border-border pt-3 type-caption text-fg-muted">{t("page.noPayEffect")}</p>
          </div>
        </aside>
      </div>

      {/* Phones: the score and the buttons stay at hand */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <OverallScore
              value={overall}
              showBand={false}
            />
            <p className="type-caption text-fg-muted">{t("form.progress", { scored: scoredCount, total: scores.length })}</p>
          </div>
          <div className="flex gap-2">{buttons}</div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t("form.confirmTitle", { name: employeeName ?? "" })}
        description={t("form.confirmDescription")}
        cancelLabel={t("form.confirmCancel")}
        confirmLabel={t("form.send")}
        confirmLoadingLabel={t("form.sending")}
        confirmVariant="primary"
        onConfirm={async () => {
          await onSend();
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-muted px-3 py-2">
          <span className="type-body-sm text-fg-secondary">
            {reviewPeriodText(values.periodFrom, values.periodTo, locale)}
          </span>
          <OverallScore value={overall} />
        </div>
      </ConfirmDialog>
    </form>
  );
}
