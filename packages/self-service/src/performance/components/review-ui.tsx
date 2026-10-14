import type {
  ReactNode,
} from "react";

import {
  CalendarRange,
  MessageSquareQuote,
  ThumbsUp,
  TrendingUp,
  UserRound,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  RatingStars,
  StatusBadge,
} from "@onsetway/ui";

import {
  REVIEW_TONE,
  scoreBand,
} from "../performance-logic";

import type {
  PerformanceReview,
  ReviewScore,
  ReviewStatus,
} from "../performance.types";

/*
 * ==========================================
 * PERFORMANCE REVIEWS — SHARED BITS
 * ==========================================
 *
 * Used by the HR screens, the employee file
 * and «My account» (same look, same words).
 */
export function usePerfLocale() {
  return i18n.resolvedLanguage ?? "en";
}

/*
 * 4.25 → "4.25" (in the user's digits).
 */
export function formatScore(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);
}

/*
 * "1 Jul – 30 Sep 2026".
 */
export function reviewPeriodText(from: string, to: string, locale: string): string {
  const at = (day: string) => new Date(`${day}T00:00:00Z`);

  try {
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).formatRange(at(from), at(to));
  } catch {
    return `${from} – ${to}`;
  }
}

/*
 * The 5 words under the stars, 1 → 5.
 */
export function useScoreLabels(): string[] {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  return [1, 2, 3, 4, 5].map((score) => t(`scores.${score}`));
}

export function ReviewStatusBadge({
  status,
}: {
  status: ReviewStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  return (
    <StatusBadge status={REVIEW_TONE[status]}>
      {t(`statuses.${status}`)}
    </StatusBadge>
  );
}

/*
 * ★★★★☆ 4.25 · Very good — or "Not scored
 * yet".
 */
export function OverallScore({
  value,
  size = "sm",
  showBand = true,
}: {
  value: number | null;
  size?: "sm" | "md" | "lg";
  showBand?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  const locale =
    usePerfLocale();

  const band =
    scoreBand(value);

  if (value === null || band === null) {
    return <span className="type-body-sm text-fg-muted">{t("card.notScored")}</span>;
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <RatingStars
        value={value}
        size={size}
        label={t("card.outOf", { score: formatScore(value, locale) })}
      />
      <span className={`font-bold tabular-nums text-fg ${size === "lg" ? "type-section-title" : "type-body-sm"}`}>
        {formatScore(value, locale)}
      </span>
      {showBand && <span className="type-caption font-medium text-fg-secondary">{t(`scores.${band}`)}</span>}
    </span>
  );
}

/*
 * One review in a list: who (optional), the
 * period, the score, the status, the reviewer.
 */
export function ReviewCard({
  review,
  showEmployee = false,
  onOpen,
  highlight = false,
  footer,
}: {
  review: PerformanceReview;
  showEmployee?: boolean;
  onOpen?: () => void;
  /*
   * Waiting for the employee: a soft frame.
   */
  highlight?: boolean;
  footer?: ReactNode;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  const locale =
    usePerfLocale();

  const period =
    reviewPeriodText(review.periodFrom, review.periodTo, locale);

  const body = (
    <>
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-primary [&>svg]:size-5"
        >
          <TrendingUp />
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          {showEmployee && (
            <p className="type-caption text-fg-muted">
              <bdi className="font-semibold text-fg-secondary">{review.employeeName}</bdi>
              {" · "}
              <bdi
                dir="ltr"
                className="whitespace-nowrap"
              >
                {review.employeeCode}
              </bdi>
            </p>
          )}
          <p className="flex items-center gap-1.5 font-semibold text-fg">
            <CalendarRange
              aria-hidden="true"
              className="size-4 shrink-0 text-fg-muted"
            />
            {period}
          </p>
        </div>
        <ReviewStatusBadge status={review.status} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <OverallScore value={review.overall} />
        {review.reviewerName && (
          <span className="inline-flex items-center gap-1 type-caption text-fg-muted">
            <UserRound
              aria-hidden="true"
              className="size-3.5"
            />
            {t("card.by", { name: review.reviewerName })}
          </span>
        )}
      </div>
    </>
  );

  return (
    <li
      className={`rounded-[1.25rem] border bg-surface shadow-xs dark:shadow-none ${
        highlight ? "border-info/40 ring-1 ring-info/20" : "border-border"
      }`}
    >
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="block w-full space-y-3 rounded-[1.25rem] p-4 text-start transition-colors hover:bg-surface-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          {body}
        </button>
      ) : (
        <div className="space-y-3 p-4">{body}</div>
      )}
      {footer && <div className="border-t border-border px-4 py-3">{footer}</div>}
    </li>
  );
}

function TextBlock({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 type-caption font-semibold text-fg-secondary [&>svg]:size-4">
        {icon}
        {title}
      </p>
      <p
        dir="auto"
        className="whitespace-pre-line rounded-xl bg-surface-muted px-3 py-2 type-body-sm text-fg"
      >
        {children}
      </p>
    </div>
  );
}

/*
 * One criterion: its name and weight (as
 * given when reviewed), the stars and the
 * reviewer's note.
 */
export function ScoreRow({
  score,
}: {
  score: ReviewScore;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  const locale =
    usePerfLocale();

  return (
    <li className="space-y-1.5 rounded-2xl border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-fg">
          {score.criterionName}
          <span className="ms-2 type-caption font-normal text-fg-muted">
            {t("criteria.weightShort", { weight: formatScore(score.weight, locale) })}
          </span>
        </p>
        <span className="inline-flex items-center gap-2">
          <RatingStars
            value={score.score}
            label={t("card.outOf", { score: formatScore(score.score, locale) })}
          />
          <span className="type-caption font-medium text-fg-secondary">{t(`scores.${score.score}`)}</span>
        </span>
      </div>
      {score.comment && (
        <p
          dir="auto"
          className="type-body-sm text-fg-secondary"
        >
          {score.comment}
        </p>
      )}
    </li>
  );
}

/*
 * The whole review, read only: the score,
 * each criterion, the texts and the
 * employee's answer.
 */
export function ReviewBreakdown({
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-soft/60 px-4 py-3">
        <span className="type-body-sm font-semibold text-fg">{t("card.overall")}</span>
        <OverallScore
          value={review.overall}
          size="md"
        />
      </div>

      {review.scores && review.scores.length > 0 ? (
        <ul className="space-y-2">
          {review.scores.map((score) => (
            <ScoreRow
              key={score.criterionId}
              score={score}
            />
          ))}
        </ul>
      ) : (
        review.scores && <p className="type-body-sm text-fg-muted">{t("card.noScores")}</p>
      )}

      {review.strengths && (
        <TextBlock
          icon={<ThumbsUp aria-hidden="true" />}
          title={t("fields.strengths")}
        >
          {review.strengths}
        </TextBlock>
      )}
      {review.improvements && (
        <TextBlock
          icon={<TrendingUp aria-hidden="true" />}
          title={t("fields.improvements")}
        >
          {review.improvements}
        </TextBlock>
      )}
      {review.reviewerComment && (
        <TextBlock
          icon={<MessageSquareQuote aria-hidden="true" />}
          title={t("fields.reviewerComment")}
        >
          {review.reviewerComment}
        </TextBlock>
      )}
      {review.employeeComment && (
        <TextBlock
          icon={<UserRound aria-hidden="true" />}
          title={t("fields.employeeComment")}
        >
          {review.employeeComment}
        </TextBlock>
      )}
    </div>
  );
}
