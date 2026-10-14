import {
  useState,
} from "react";

import {
  BadgeCheck,
  BellDot,
  Info,
  TrendingUp,
} from "lucide-react";

import {
  formatDay,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ErrorState,
  FormField,
  InfoBanner,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  canAcknowledge,
  REVIEW_TEXT_MAX,
} from "../performance-logic";

import {
  useAcknowledgeReview,
  useMyReviews,
} from "../performance.queries";

import type {
  PerformanceReview,
} from "../performance.types";

import {
  ReviewBreakdown,
  ReviewCard,
  reviewPeriodText,
  usePerfLocale,
} from "./review-ui";

/*
 * ==========================================
 * MY REVIEWS («My account» › Requests)
 * ==========================================
 *
 * GET /hr/me/performance-reviews — any
 * linked employee, no permission: the reviews
 * the manager sent me (never drafts). Waiting
 * ones come first, framed, with "I've read
 * it" (POST …/:id/acknowledge, an optional
 * comment). Reviews never change the salary.
 */
export function MyReviewsPanel() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  const query =
    useMyReviews();

  const [
    opened,
    setOpened,
  ] =
    useState<PerformanceReview | null>(null);

  /*
   * Waiting for me first, then newest.
   */
  const rows =
    [...(query.data ?? [])].sort(
      (a, b) =>
        Number(canAcknowledge(b)) - Number(canAcknowledge(a)) ||
        b.periodTo.localeCompare(a.periodTo),
    );

  const waiting =
    rows.filter(canAcknowledge).length;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-1.5 type-body-sm text-fg-secondary">
        <Info
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-fg-muted"
        />
        {t("mine.description")}
      </p>

      {waiting > 0 && (
        <InfoBanner
          tone="info"
          icon={<BellDot />}
          title={t("mine.waiting", { count: waiting })}
          description={t("mine.waitingHint")}
        />
      )}

      {query.isPending ? (
        <Skeleton className="h-40 w-full rounded-[1.25rem]" />
      ) : query.isError ? (
        <ErrorState
          title={t("mine.error")}
          retryLabel={t("mine.retry")}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : rows.length === 0 ? (
        <p className="flex items-center justify-center gap-2 rounded-2xl bg-surface-muted px-4 py-8 text-center type-body-sm text-fg-secondary">
          <TrendingUp
            aria-hidden="true"
            className="size-4"
          />
          {t("mine.empty")}
        </p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              highlight={canAcknowledge(review)}
              onOpen={() => setOpened(review)}
              footer={
                canAcknowledge(review) ? (
                  <p className="flex items-center gap-1.5 type-caption font-semibold text-info">
                    <BellDot
                      aria-hidden="true"
                      className="size-3.5"
                    />
                    {t("mine.openToAcknowledge")}
                  </p>
                ) : undefined
              }
            />
          ))}
        </ul>
      )}

      {opened && (
        <MyReviewSheet
          review={opened}
          onOpenChange={(open) => {
            if (!open) setOpened(null);
          }}
        />
      )}
    </div>
  );
}

/*
 * The whole review + "I've read it".
 */
function MyReviewSheet({
  review,
  onOpenChange,
}: {
  review: PerformanceReview;
  onOpenChange: (open: boolean) => void;
}) {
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

  const locale =
    usePerfLocale();

  const showError =
    useErrorToast();

  const acknowledge =
    useAcknowledgeReview();

  const [
    comment,
    setComment,
  ] =
    useState("");

  const waiting =
    canAcknowledge(review);

  async function confirm() {
    try {
      await acknowledge.mutateAsync({
        id: review.id,
        body: comment.trim() ? { comment: comment.trim() } : {},
      });

      toast.success(t("mine.acknowledged"));
      onOpenChange(false);
    } catch (error) {
      showError(error);
    }
  }

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={t("mine.sheetTitle", { period: reviewPeriodText(review.periodFrom, review.periodTo, locale) })}
        description={review.reviewerName ? t("card.by", { name: review.reviewerName }) : undefined}
        closeLabel={tCommon("overlay.close")}
        preventClose={acknowledge.isPending}
        dirtyGuard={{
          isDirty: waiting && comment.trim().length > 0,
          title: tCommon("overlay.unsavedTitle"),
          description: tCommon("overlay.unsavedDescription"),
          discardLabel: tCommon("overlay.discard"),
          keepEditingLabel: tCommon("overlay.keepEditing"),
        }}
      >
        <SheetBody className="space-y-5">
          <ReviewBreakdown review={review} />

          <p className="type-caption text-fg-muted">{t("mine.noPayEffect")}</p>

          {waiting ? (
            <FormField
              id="review-ack-comment"
              label={t("mine.commentLabel")}
              description={t("mine.commentHint")}
            >
              <Textarea
                id="review-ack-comment"
                rows={3}
                dir="auto"
                maxLength={REVIEW_TEXT_MAX}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
              />
            </FormField>
          ) : (
            review.acknowledgedAt && (
              <p className="flex items-center gap-1.5 type-body-sm font-medium text-success">
                <BadgeCheck
                  aria-hidden="true"
                  className="size-4"
                />
                {t("mine.acknowledgedOn", { date: formatDay(review.acknowledgedAt.slice(0, 10), locale) })}
              </p>
            )
          )}
        </SheetBody>

        <SheetFooter>
          <Button
            variant="outline"
            disabled={acknowledge.isPending}
            onClick={() => onOpenChange(false)}
          >
            {t("mine.close")}
          </Button>
          {waiting && (
            <Button
              isLoading={acknowledge.isPending}
              loadingText={t("mine.acknowledging")}
              onClick={() => {
                void confirm();
              }}
            >
              <BadgeCheck
                aria-hidden="true"
                className="size-4"
              />
              {t("mine.acknowledge")}
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
