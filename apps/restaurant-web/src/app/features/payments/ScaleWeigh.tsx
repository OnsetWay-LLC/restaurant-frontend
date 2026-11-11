import {
  useState,
} from "react";

import {
  Scale as ScaleIcon,
  Weight,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  Select,
} from "@onsetway/ui";

import {
  SCL,
  useScales,
  useWeighScale,
} from "./payments-api";

import {
  formatWeight,
} from "./payments.logic";

import type {
  Scale,
  WeightUnit,
} from "./payments-types";

import {
  defaultScaleId,
  isRetryable,
  quantityText,
  scaleChoices,
  weighProblem,
  weighQuery,
  type WeighProblem,
  type WeighResult,
} from "./scale-weigh.logic";

import {
  Card,
  Fact,
  ToneBadge,
} from "./payments-ui";

const RETRY_MS = 1_000;

const LAST_SCALE = "ow.scales.last";

function rememberedScale(): string | null {
  try {
    return window.localStorage.getItem(LAST_SCALE);
  } catch {
    return null;
  }
}

function rememberScale(id: string) {
  try {
    window.localStorage.setItem(LAST_SCALE, id);
  } catch {
    // private window: nothing to remember
  }
}

/*
 * One weigh with the §8.2 rules: a moving
 * weight is asked once more a second later; a
 * refused weigh keeps its own message.
 */
function useWeigh() {
  const weigh = useWeighScale();
  const showError = useErrorToast();
  const [problem, setProblem] = useState<WeighProblem | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (id: string, query: Record<string, string | number>): Promise<WeighResult | null> => {
    setBusy(true);
    setProblem(null);

    try {
      for (let attempt = 0; ; attempt += 1) {
        try {
          return await weigh.mutateAsync({ id, query });
        } catch (failure) {
          const found = weighProblem(toApiError(failure).code);

          if (isRetryable(found) && attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
            continue;
          }

          if (found) setProblem(found);
          else showError(failure);

          return null;
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return { run, busy, problem, clear: () => setProblem(null) };
}

function ProblemBanner({ problem }: { problem: WeighProblem }) {
  const { t } = useTranslation("restaurant/payments");

  return <InfoBanner tone={problem === "unstable" || problem === "used" ? "warning" : "danger"} title={t(`weigh.problems.${problem}.title`)} description={t(`weigh.problems.${problem}.hint`)} />;
}

/*
 * ==========================================
 * SCALE DETAIL — "WEIGH NOW"
 * ==========================================
 *
 * A live reading straight from the scale in its
 * own unit; nothing is consumed.
 */
export function WeighNowCard({ scale }: { scale: Scale }) {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const canRead = useCan(SCL.read);
  const weigh = useWeigh();
  const [result, setResult] = useState<WeighResult | null>(null);
  const offline = scale.is_active === false || !scale.online;

  if (!canRead) return null;

  return (
    <Card
      title={t("weigh.nowTitle")}
      description={t("weigh.nowHint")}
      aside={
        <Button size="sm" disabled={weigh.busy || offline} aria-busy={weigh.busy || undefined} onClick={() => void weigh.run(scale.id, weighQuery(scale.unit, scale.max_age_seconds)).then((found) => found && setResult(found))}>
          <Weight aria-hidden="true" className="size-4" />
          {weigh.busy ? t("weigh.reading") : t("weigh.now")}
        </Button>
      }
    >
      {offline && <InfoBanner tone="warning" title={t("weigh.offlineTitle", { name: scale.name })} description={t("weigh.offlineHint")} />}
      {weigh.problem && <ProblemBanner problem={weigh.problem} />}
      {result ? (
        <div className="space-y-3" aria-live="polite">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <p className="text-3xl font-bold tabular-nums text-fg"><bdi>{formatWeight(result.net, result.unit ?? scale.unit, language, scale.decimals ?? 3)}</bdi></p>
            <ToneBadge tone={result.stable === false ? "warning" : "success"}>{t(result.stable === false ? "scales.unstable" : "scales.stable")}</ToneBadge>
          </div>
          <dl className="grid gap-4 sm:grid-cols-4">
            <Fact label={t("scales.gross")} value={<bdi className="tabular-nums">{formatWeight(result.gross, result.unit ?? scale.unit, language)}</bdi>} />
            <Fact label={t("scales.tareShort")} value={<bdi className="tabular-nums">{formatWeight(result.tare, result.unit ?? scale.unit, language)}</bdi>} />
            <Fact label={t("scales.recordedAt")} value={result.recorded_at ? formatDateTime(result.recorded_at, language) : "—"} />
            <Fact label={t("weigh.age")} value={typeof result.age_seconds === "number" ? t("weigh.ageValue", { value: result.age_seconds.toLocaleString(language) }) : "—"} />
          </dl>
        </div>
      ) : (
        !offline && !weigh.problem && <p className="type-body-sm text-fg-secondary">{t("weigh.nowEmpty")}</p>
      )}
    </Card>
  );
}

export interface ScaleRead {
  readingId: string;
  qty: string;
}

/*
 * ==========================================
 * "READ FROM SCALE" — FOR ANY QUANTITY FIELD
 * ==========================================
 *
 * The branch's scales (online first, the last
 * one used remembered), asked in the field's
 * unit (the server converts). Hidden without
 * scl.scale.read; a unit that is not a weight
 * can't be read.
 */
export function ScaleReadButton({
  branchId,
  unit,
  onRead,
}: {
  branchId: string | null | undefined;
  unit: WeightUnit | null;
  onRead: (read: ScaleRead) => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const canRead = useCan(SCL.read);
  const scales = useScales(branchId ? { branch_id: branchId } : {}, canRead && Boolean(branchId));
  const choices = scaleChoices(scales.data, language);
  const [picked, setPicked] = useState<string | null>(null);
  const scaleId = picked && choices.some((row) => row.id === picked) ? picked : defaultScaleId(choices, rememberedScale());
  const scale = choices.find((row) => row.id === scaleId) ?? null;
  const weigh = useWeigh();
  const [last, setLast] = useState<string | null>(null);

  if (!canRead || !branchId) return null;

  if (!unit) return <p className="type-caption text-fg-secondary">{t("weigh.notWeightUnit")}</p>;

  if (!scales.isPending && choices.length === 0) return <p className="type-caption text-fg-secondary">{t("weigh.noScales")}</p>;

  const read = async () => {
    if (!scale) return;

    rememberScale(scale.id);

    const found = await weigh.run(scale.id, weighQuery(unit, scale.max_age_seconds));
    const qty = quantityText(found?.net);

    if (!found) return;

    if (!qty) {
      setLast(null);

      return;
    }

    setLast(formatWeight(qty, found.unit ?? unit, language));
    onRead({ readingId: found.reading_id, qty });
  };

  return (
    <div className="space-y-2 rounded-card border border-dashed border-border p-3">
      <div className="flex flex-wrap items-end gap-2">
        {choices.length > 1 && (
          <div className="min-w-40 flex-1">
            <Select
              aria-label={t("weigh.scale")}
              dir={i18n.dir()}
              value={scaleId || undefined}
              placeholder={t("weigh.chooseScale")}
              onValueChange={(value) => {
                setPicked(value);
                weigh.clear();
              }}
              options={choices.map((row) => ({ value: row.id, label: `${row.name} · ${t(row.online ? "scales.online" : "scales.offline")}` }))}
            />
          </div>
        )}
        <Button type="button" variant="outline" size="sm" disabled={!scale || !scale.online || weigh.busy} aria-busy={weigh.busy || undefined} onClick={() => void read()}>
          <ScaleIcon aria-hidden="true" className="size-4" />
          {weigh.busy ? t("weigh.reading") : choices.length === 1 && scale ? t("weigh.readFrom", { name: scale.name }) : t("weigh.read")}
        </Button>
        {last && <span className="type-caption text-fg-secondary" aria-live="polite">{t("weigh.filled", { weight: last })}</span>}
      </div>
      {scale && !scale.online && <InfoBanner tone="warning" title={t("weigh.offlineTitle", { name: scale.name })} description={t("weigh.offlineHint")} />}
      {weigh.problem && <ProblemBanner problem={weigh.problem} />}
    </div>
  );
}
