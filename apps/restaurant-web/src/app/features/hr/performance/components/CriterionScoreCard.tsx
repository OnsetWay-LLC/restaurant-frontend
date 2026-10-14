import {
  useState,
} from "react";

import {
  AlertCircle,
  MessageSquarePlus,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  RatingInput,
  Textarea,
} from "@onsetway/ui";

import {
  formatScore,
  SCORE_COMMENT_MAX,
  useScoreLabels,
  type ReviewCriterion,
} from "@onsetway/self-service";

/*
 * ==========================================
 * ONE CRITERION ON THE REVIEW FORM
 * ==========================================
 *
 * Its name, what it means, its weight and
 * share of the overall score, 5 big stars with
 * the word under them, and an optional note
 * (opened on demand to keep the form short).
 * Red when sending found it without a score.
 */
export function CriterionScoreCard({
  criterion,
  share,
  score,
  comment,
  missing,
  onScore,
  onComment,
}: {
  criterion: ReviewCriterion;
  share: number;
  score: number;
  comment: string;
  missing: boolean;
  onScore: (score: number) => void;
  onComment: (comment: string) => void;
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

  const labels =
    useScoreLabels();

  const [
    noteOpen,
    setNoteOpen,
  ] =
    useState(Boolean(comment));

  const noteId =
    `criterion-note-${criterion.id}`;

  return (
    <li
      id={`criterion-${criterion.id}`}
      className={`scroll-mt-24 space-y-3 rounded-[1.25rem] border bg-surface p-4 shadow-xs transition-colors dark:shadow-none ${
        missing ? "border-danger/60 ring-1 ring-danger/30" : score ? "border-brand-primary/30" : "border-border"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold text-fg">{criterion.name}</p>
          {criterion.description && (
            <p
              dir="auto"
              className="type-body-sm text-fg-secondary"
            >
              {criterion.description}
            </p>
          )}
        </div>
        <span
          className="shrink-0 rounded-full bg-surface-muted px-2.5 py-0.5 type-caption font-medium text-fg-secondary"
          title={t("criteria.weightShort", { weight: formatScore(criterion.weight, locale) })}
        >
          {t("criteria.share", { share })}
        </span>
      </div>

      <RatingInput
        aria-label={criterion.name}
        value={score}
        onChange={onScore}
        labels={labels}
        emptyLabel={t("form.notScored")}
        dir={i18n.dir()}
        isInvalid={missing}
      />

      {missing && (
        <p className="flex items-center gap-1.5 type-caption font-medium text-danger">
          <AlertCircle
            aria-hidden="true"
            className="size-3.5"
          />
          {t("form.scoreRequired")}
        </p>
      )}

      {noteOpen ? (
        <div className="space-y-1">
          <label
            htmlFor={noteId}
            className="type-caption font-medium text-fg-secondary"
          >
            {t("form.note")}
          </label>
          <Textarea
            id={noteId}
            rows={2}
            dir="auto"
            maxLength={SCORE_COMMENT_MAX}
            placeholder={t("form.notePlaceholder")}
            value={comment}
            onChange={(event) => onComment(event.target.value)}
          />
        </div>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setNoteOpen(true)}
        >
          <MessageSquarePlus
            aria-hidden="true"
            className="size-4"
          />
          {t("form.addNote")}
        </Button>
      )}
    </li>
  );
}
