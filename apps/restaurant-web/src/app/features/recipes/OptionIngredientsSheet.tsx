import {
  useState,
} from "react";

import {
  Plus,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  formatMenuPrice,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  FormField,
  IconButton,
  Input,
  Select,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  pickName,
  useMenuSettings,
} from "../menu/menu-common";

import type {
  ModifierGroup,
} from "../menu/modifiers/modifiers";

import {
  RCP,
  useOptionIngredients,
  useSaveOptionIngredients,
  type OptionIngredients,
} from "./recipes-common";

import {
  lineProblems,
  optionLinesBody,
  optionLinesProblem,
  plainQty,
  type OptionLineValues,
  money4,
} from "./recipes-logic";

import {
  IngredientPicker,
  UnitSelect,
} from "./recipes-ui";

let seq = 0;

function linesOf(data: OptionIngredients): (OptionLineValues & { name: string })[] {
  return data.lines.map((line) => {
    seq += 1;

    return { key: `line-${seq}`, name: line.item_name, itemId: line.inventory_item_id, direction: line.direction, qty: plainQty(line.net_qty), uomId: line.uom_id, shrinkage: line.shrinkage_pct && Number(line.shrinkage_pct) > 0 ? plainQty(line.shrinkage_pct) : "", optional: false, notes: "" };
  });
}

function LinesEditor({
  data,
  priceDelta,
  editable,
  onDone,
}: {
  data: OptionIngredients;
  priceDelta: string;
  editable: boolean;
  onDone: () => void;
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

  const settings =
    useMenuSettings();

  const save =
    useSaveOptionIngredients();

  const [
    lines,
    setLines,
  ] =
    useState(() => linesOf(data));

  const [
    tried,
    setTried,
  ] =
    useState(false);

  const currency =
    settings.data?.base_currency ?? "";

  const problem =
    optionLinesProblem(lines);

  const patch =
    (key: string, next: Partial<OptionLineValues & { name: string }>) => setLines((current) => current.map((line) => (line.key === key ? { ...line, ...next } : line)));

  const margin =
    Number(priceDelta) - Number(data.net_cost);

  return (
    <div className="space-y-4">
      <dl className="grid gap-2 rounded-card border border-border p-3 type-body-sm sm:grid-cols-4">
        {[
          [t("options.added"), formatMenuPrice(money4(data.cost_added), currency, language)],
          [t("options.saved"), formatMenuPrice(money4(data.cost_removed), currency, language)],
          [t("options.net"), formatMenuPrice(money4(data.net_cost), currency, language)],
          [t("options.price"), formatMenuPrice(money4(priceDelta), currency, language)],
        ].map(([label, text]) => (
          <div key={label}>
            <dt className="text-fg-secondary">{label}</dt>
            <dd className="font-semibold text-fg">{text}</dd>
          </div>
        ))}
      </dl>
      {data.lines.length > 0 && <Badge variant={margin >= 0 ? "success" : "warning"}>{t(margin >= 0 ? "options.covers" : "options.notCovers")}</Badge>}
      {data.lines.some((line) => line.cost_missing) && <p className="type-caption text-warning">{t("cost.incomplete")}</p>}

      <ul className="space-y-3">
        {lines.map((line) => {
          const errors = tried ? lineProblems(line) : {};

          return (
            <li
              key={line.key}
              className="space-y-3 rounded-card border border-border p-3"
            >
              <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <FormField
                  id={`${line.key}-item`}
                  label={t("ingredients.item")}
                  error={errors.item ? t(errors.item) : undefined}
                >
                  <IngredientPicker
                    id={`${line.key}-item`}
                    value={line.itemId}
                    selectedLabel={line.name}
                    disabled={!editable}
                    onPick={(row) => patch(line.key, { itemId: row.id, name: row.name, uomId: row.base_uom_id })}
                  />
                </FormField>
                <FormField
                  id={`${line.key}-direction`}
                  label={t("options.direction")}
                >
                  <Select
                    aria-label={t("options.direction")}
                    dir={i18n.dir()}
                    value={line.direction}
                    disabled={!editable}
                    onValueChange={(direction) => patch(line.key, { direction: direction as "add" | "remove" })}
                    options={[{ value: "add", label: t("options.add") }, { value: "remove", label: t("options.remove") }]}
                  />
                </FormField>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <FormField
                  id={`${line.key}-qty`}
                  label={t("ingredients.netQty")}
                  className="w-28 gap-1"
                  error={errors.qty ? t(errors.qty) : undefined}
                >
                  <Input
                    id={`${line.key}-qty`}
                    inputMode="decimal"
                    dir="ltr"
                    disabled={!editable}
                    value={line.qty}
                    onChange={(event) => patch(line.key, { qty: event.target.value })}
                  />
                </FormField>
                <FormField
                  id={`${line.key}-uom`}
                  label={t("ingredients.unit")}
                  className="min-w-36 gap-1"
                  error={errors.uom ? t(errors.uom) : undefined}
                >
                  <UnitSelect
                    itemId={line.itemId || null}
                    label={t("ingredients.unit")}
                    value={line.uomId}
                    disabled={!editable || !line.itemId}
                    onChange={(uomId) => patch(line.key, { uomId })}
                  />
                </FormField>
                <FormField
                  id={`${line.key}-shrink`}
                  label={t("ingredients.shrinkage")}
                  className="w-28 gap-1"
                  error={errors.shrinkage ? t(errors.shrinkage) : undefined}
                >
                  <Input
                    id={`${line.key}-shrink`}
                    inputMode="decimal"
                    dir="ltr"
                    disabled={!editable}
                    value={line.shrinkage}
                    onChange={(event) => patch(line.key, { shrinkage: event.target.value })}
                  />
                </FormField>
                {editable && (
                  <IconButton
                    type="button"
                    variant="ghost"
                    aria-label={t("ingredients.remove", { name: line.name })}
                    icon={<Trash2 />}
                    onClick={() => setLines((current) => current.filter((other) => other.key !== line.key))}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {lines.length === 0 && <p className="type-body-sm text-fg-secondary">{t("options.none")}</p>}
      {tried && problem && <p className="type-caption text-danger">{t(problem)}</p>}

      {editable && (
        <div className="flex flex-wrap justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={lines.length >= 50}
            onClick={() => {
              seq += 1;
              setLines((current) => [...current, { key: `line-${seq}`, name: "", itemId: "", direction: "add", qty: "", uomId: "", shrinkage: "", optional: false, notes: "" }]);
            }}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("options.addLine")}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={save.isPending}
            onClick={() => {
              setTried(true);

              if (problem) return;

              void save
                .mutateAsync({ optionId: data.modifier_option_id, lines: optionLinesBody(lines) })
                .then(() => {
                  toast.success(t("options.savedToast"));
                  onDone();
                })
                .catch(showError);
            }}
          >
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
    </div>
  );
}

/*
 * ==========================================
 * ADD-ON OPTION INGREDIENTS (§9)
 * ==========================================
 *
 * "Extra cheese" uses more cheese; "no onion"
 * saves onion. Saved straight away, no approval;
 * the whole list is sent each time.
 */
export function OptionIngredientsSheet({
  group,
  onOpenChange,
}: {
  group: ModifierGroup;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const canUpdate =
    useCan(RCP.update);

  const active =
    group.options.filter((option) => option.status === "active");

  const [
    optionId,
    setOptionId,
  ] =
    useState(active[0]?.id ?? "");

  const query =
    useOptionIngredients(optionId);

  const option =
    active.find((row) => row.id === optionId);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("options.title", { name: pickName(group, language) })}
      description={t("options.hint")}
      submitLabel={t("common.close")}
      isSubmitting={false}
      isDirty={false}
      size="lg"
      onSubmit={async () => onOpenChange()}
    >
      <FormField
        id="option-pick"
        label={t("options.option")}
      >
        <Select
          aria-label={t("options.option")}
          dir={i18n.dir()}
          value={optionId}
          onValueChange={setOptionId}
          options={active.map((row) => ({ value: row.id, label: pickName(row, language) }))}
        />
      </FormField>
      {query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <QueryErrorState
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : (
        <LinesEditor
          key={`${optionId}-${query.data.lines.map((line) => `${line.id}:${line.net_qty}`).join(",")}`}
          data={query.data}
          priceDelta={option?.price_delta ?? "0"}
          editable={canUpdate}
          onDone={() => undefined}
        />
      )}
    </FormSheet>
  );
}
