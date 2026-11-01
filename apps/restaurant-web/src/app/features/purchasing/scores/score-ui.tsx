import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  FormField,
  Input,
  Meter,
} from "@onsetway/ui";

import {
  axisTone,
  GRADE_TONE,
  SCORE_AXES,
  type SupplierScore,
} from "../suppliers/extras/supplier-extras";

/*
 * ==========================================
 * SUPPLIER SCORE PIECES (BR-PUR-15)
 * ==========================================
 *
 * Grade badge (A ≥ 90 · B ≥ 75 · C ≥ 60 · D),
 * the four axes as bars, and the from/to
 * fields — shared by the supplier's tab and
 * the all-suppliers page.
 */
export function GradeBadge({
  score,
}: {
  score: Pick<SupplierScore, "grade" | "score">;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  if (!score.grade) return <Badge variant="neutral">{t("score.noData")}</Badge>;

  return (
    <Badge variant={GRADE_TONE[score.grade]}>
      {t("score.grade", { grade: score.grade })}
      <span
        dir="ltr"
        className="tabular-nums"
      >
        {Number(score.score).toFixed(1)}
      </span>
    </Badge>
  );
}

export function ScoreAxes({
  score,
}: {
  score: SupplierScore;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {SCORE_AXES.map((axis) => {
        const value = score[axis.key];

        return (
          <li
            key={axis.key}
            className="space-y-1.5"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="type-body-sm text-fg">
                {t(`score.axes.${axis.key}`)}
                <span className="ms-1.5 type-caption text-fg-muted">{t("score.weight", { weight: axis.weight })}</span>
              </span>
              <span
                dir="ltr"
                className="type-body-sm font-semibold tabular-nums text-fg"
              >
                {value === null ? "—" : `${Number(value).toFixed(1)}%`}
              </span>
            </div>
            <Meter
              label={t(`score.axes.${axis.key}`)}
              value={value === null ? 0 : Number(value)}
              max={100}
              tone={axisTone(value, axis.good)}
            />
          </li>
        );
      })}
    </ul>
  );
}

export function ScoreRange({
  idPrefix,
  from,
  to,
  onChange,
}: {
  idPrefix: string;
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  return (
    <div className="flex flex-wrap items-end gap-3">
      <FormField
        id={`${idPrefix}-from`}
        label={t("score.from")}
        className="gap-1 sm:w-44"
      >
        <Input
          id={`${idPrefix}-from`}
          type="date"
          value={from}
          max={to || undefined}
          onChange={(event) => onChange({ from: event.target.value, to })}
        />
      </FormField>
      <FormField
        id={`${idPrefix}-to`}
        label={t("score.to")}
        className="gap-1 sm:w-44"
      >
        <Input
          id={`${idPrefix}-to`}
          type="date"
          value={to}
          min={from || undefined}
          onChange={(event) => onChange({ from, to: event.target.value })}
        />
      </FormField>
    </div>
  );
}
