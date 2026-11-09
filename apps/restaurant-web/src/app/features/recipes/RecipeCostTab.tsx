import {
  Fragment,
  useState,
} from "react";

import {
  RefreshCw,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  formatMenuPrice,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  InfoBanner,
  SegmentedControl,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useMenuSettings,
} from "../menu/menu-common";

import {
  Section,
} from "../menu/menu-ui";

import {
  RCP,
  useCostSnapshots,
  useRecalculate,
  useRecipeCost,
  type CostLine,
  type RecipeCost,
  type RecipeDetail,
  useUnitLabel,
} from "./recipes-common";

import {
  plainQty,
  money4,
} from "./recipes-logic";

import {
  LevelBadge,
} from "./recipes-ui";

/*
 * Lines of a recipe, with the lines of each prep
 * recipe inside it indented under its row.
 */
function CostLines({
  lines,
  currency,
  depth = 0,
}: {
  lines: readonly CostLine[];
  currency: string;
  depth?: number;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const unit =
    useUnitLabel();

  return (
    <>
      {lines.map((line) => (
        <Fragment key={line.ingredient_id}>
          <TableRow>
            <TableCell>
              <span
                className="flex flex-wrap items-center gap-2"
                style={{ paddingInlineStart: `${depth * 1.25}rem` }}
              >
                <bdi className={depth ? "text-fg-secondary" : "font-semibold text-fg"}>{line.item_name}</bdi>
                {line.unit_cost_source === "sub_recipe" && <Badge variant="info">{t("ingredients.subRecipe")}</Badge>}
                {line.unit_cost_source === "missing" && <Badge variant="warning">{t("cost.noCost")}</Badge>}
                {line.is_optional && <Badge variant="neutral">{t("ingredients.optionalShort")}</Badge>}
              </span>
            </TableCell>
            <TableCell dir="ltr" className="text-end">{`${plainQty(line.base_qty)} ${unit(line.base_uom_code)}`}</TableCell>
            <TableCell>{formatMenuPrice(money4(line.unit_cost), currency, language)}</TableCell>
            <TableCell className="font-semibold">{formatMenuPrice(money4(line.line_cost), currency, language)}</TableCell>
          </TableRow>
          {line.sub_recipe && (
            <CostLines
              lines={line.sub_recipe.lines}
              currency={currency}
              depth={depth + 1}
            />
          )}
        </Fragment>
      ))}
    </>
  );
}

/*
 * One version's cost: per line, per portion, and
 * food cost per channel.
 */
export function CostView({
  cost,
  currency,
}: {
  cost: RecipeCost;
  currency: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const unit =
    useUnitLabel();

  return (
    <div className="space-y-5">
      {!cost.cost_complete && (
        <InfoBanner
          tone="warning"
          title={t("cost.incomplete")}
        />
      )}
      {cost.currency_mismatch && (
        <InfoBanner
          tone="info"
          title={t("cost.currencyMismatch")}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-card border border-border bg-surface p-4">
          <p className="type-caption text-fg-secondary">{t("cost.perUnit", { qty: plainQty(cost.output_qty), unit: unit(cost.output_uom_code) })}</p>
          <p className="type-section-title text-fg">{formatMenuPrice(money4(cost.cost_per_unit), currency, language)}</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4">
          <p className="type-caption text-fg-secondary">{t("cost.total")}</p>
          <p className="type-section-title text-fg">{formatMenuPrice(money4(cost.cost_total), currency, language)}</p>
        </div>
      </div>

      {cost.food_cost && (
        <Section
          title={t("cost.foodCostTitle")}
          description={t("cost.foodCostHint", { warning: plainQty(cost.thresholds.warning_pct), critical: plainQty(cost.thresholds.critical_pct) })}
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("cost.channel")}</TableHead>
                  <TableHead>{t("cost.price")}</TableHead>
                  <TableHead>{t("cost.foodCost")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cost.food_cost.map((row) => (
                  <TableRow key={row.channel}>
                    <TableCell>{t(`channels.${row.channel}`, { defaultValue: row.channel })}</TableCell>
                    <TableCell>{row.price === null ? t("cost.openPrice") : formatMenuPrice(money4(row.price), currency, language)}</TableCell>
                    <TableCell>
                      <LevelBadge
                        level={row.level}
                        pct={row.food_cost_pct}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Section>
      )}

      <Section title={t("cost.linesTitle")}>
        {cost.lines.length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("ingredients.none")}</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("ingredients.item")}</TableHead>
                  <TableHead>{t("ingredients.deducted")}</TableHead>
                  <TableHead>{t("cost.unitCost")}</TableHead>
                  <TableHead>{t("cost.lineCost")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <CostLines
                  lines={cost.lines}
                  currency={currency}
                />
              </TableBody>
            </Table>
          </div>
        )}
      </Section>
    </div>
  );
}

/*
 * ==========================================
 * RECIPE — COST (§8, v1.5 §3.8)
 * ==========================================
 *
 * Worked out each time from the stock's average
 * cost, so it follows price changes by itself.
 */
export function RecipeCostTab({
  recipe,
}: {
  recipe: RecipeDetail;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const canUpdate =
    useCan(RCP.update);

  const settings =
    useMenuSettings();

  const hasBoth =
    Boolean(recipe.current_version && recipe.open_version);

  const [
    which,
    setWhich,
  ] =
    useState<"current" | "open">("current");

  const versionId =
    which === "open" ? recipe.open_version?.id : recipe.current_version?.id;

  const cost =
    useRecipeCost(recipe.id, versionId);

  const snapshots =
    useCostSnapshots(recipe.id);

  const recalc =
    useRecalculate();

  const currency =
    cost.data?.currency_code ?? settings.data?.base_currency ?? "";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {hasBoth ? (
          <SegmentedControl
            aria-label={t("cost.which")}
            dir={i18n.dir()}
            value={which}
            onValueChange={(value) => setWhich(value as "current" | "open")}
            options={[{ value: "current", label: t("cost.current") }, { value: "open", label: t("cost.open") }]}
          />
        ) : (
          <span />
        )}
        {canUpdate && recipe.current_version && (
          <Button
            variant="outline"
            size="sm"
            disabled={recalc.isPending}
            onClick={() => {
              void recalc
                .mutateAsync(recipe.id)
                .then(() => toast.success(t("cost.recalculated")))
                .catch(showError);
            }}
          >
            <RefreshCw
              aria-hidden="true"
              className="size-4"
            />
            {t("cost.recalculate")}
          </Button>
        )}
      </div>

      {cost.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : cost.isError ? (
        <QueryErrorState
          error={cost.error}
          onRetry={() => {
            void cost.refetch();
          }}
        />
      ) : (
        <CostView
          cost={cost.data}
          currency={currency}
        />
      )}

      <Section
        title={t("cost.snapshotsTitle")}
        description={t("cost.snapshotsHint")}
      >
        {(snapshots.data ?? []).length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("cost.noSnapshots")}</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("cost.when")}</TableHead>
                  <TableHead>{t("list.version")}</TableHead>
                  <TableHead>{t("cost.reason")}</TableHead>
                  <TableHead>{t("cost.perPortion")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(snapshots.data ?? []).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{formatDateTime(row.computed_at, language)}</TableCell>
                    <TableCell>{t("versions.number", { no: row.version_no })}</TableCell>
                    <TableCell>{t(`cost.reasons.${row.reason}`)}</TableCell>
                    <TableCell>
                      {formatMenuPrice(money4(row.cost_per_unit), currency, language)}
                      {!row.cost_complete && <Badge variant="warning" className="ms-2">{t("cost.noCost")}</Badge>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>
    </div>
  );
}
