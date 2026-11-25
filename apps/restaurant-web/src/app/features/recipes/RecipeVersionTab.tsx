import {
  useState,
} from "react";

import {
  Layers,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  Section,
} from "../menu/menu-ui";

import {
  useAddIngredient,
  useDeleteIngredient,
  usePatchIngredient,
  usePatchVersion,
  type IngredientLine,
  type RecipeDetail,
  type VersionDetail,
  useUnitLabel,
} from "./recipes-common";

import {
  emptyLine,
  lineBody,
  lineProblems,
  ingredientsInputTotal,
  plainQty,
  yieldBody,
  yieldProblems,
  yieldValues,
  type LineValues,
  type YieldValues,
} from "./recipes-logic";

import {
  IngredientPicker,
  UnitSelect,
} from "./recipes-ui";

import {
  useAllUnits,
} from "../inventory/uom/uom.queries";

/*
 * Add or change one ingredient line. The item of
 * a saved line can't change: remove it and add
 * another.
 */
function LineSheet({
  recipe,
  version,
  line,
  onOpenChange,
}: {
  recipe: RecipeDetail;
  version: VersionDetail;
  line: IngredientLine | null;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const showError =
    useErrorToast();

  const add =
    useAddIngredient();

  const patch =
    usePatchIngredient();

  const [
    values,
    setValues,
  ] =
    useState<LineValues>(() =>
      line
        ? { itemId: line.inventory_item_id, qty: plainQty(line.net_qty), uomId: line.uom_id, shrinkage: plainQty(line.shrinkage_pct), optional: line.is_optional, notes: line.notes ?? "" }
        : emptyLine(),
    );

  const [
    itemName,
    setItemName,
  ] =
    useState(line?.item_name ?? "");

  const [
    tried,
    setTried,
  ] =
    useState(false);

  const problems =
    lineProblems(values);

  const shown =
    (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key]) : undefined);

  /*
   * P3 §4: the same ingredient twice → 409
   * DUPLICATE_INGREDIENT. Say so before sending:
   * change the existing line's quantity.
   */
  const duplicate =
    !line && Boolean(values.itemId) && version.ingredients.some((row) => row.inventory_item_id === values.itemId);

  const set =
    (next: Partial<LineValues>) => setValues((current) => ({ ...current, ...next }));

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={line ? t("ingredients.editTitle") : t("ingredients.addTitle")}
      description={t("ingredients.formHint")}
      submitLabel={line ? t("common.save") : t("ingredients.add")}
      isSubmitting={add.isPending || patch.isPending}
      isDirty
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length || duplicate) return;

        try {
          if (line) await patch.mutateAsync({ id: recipe.id, versionId: version.id, lineId: line.id, body: lineBody(values, false) });
          else await add.mutateAsync({ id: recipe.id, versionId: version.id, body: { ...lineBody(values, true), sort_order: version.ingredients.length } });

          toast.success(t("ingredients.saved"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField
        id="line-item"
        label={t("ingredients.item")}
        required
        error={shown("item") ?? (duplicate ? t("ingredients.duplicate") : undefined)}
      >
        <IngredientPicker
          id="line-item"
          allowCreate
          value={values.itemId}
          selectedLabel={itemName}
          disabled={Boolean(line)}
          isInvalid={Boolean(shown("item"))}
          onPick={(row) => {
            setItemName(row.name);
            set({ itemId: row.id, uomId: row.base_uom_id });
          }}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="line-qty"
          label={t("ingredients.netQty")}
          description={t("ingredients.netQtyHint")}
          required
          error={shown("qty")}
        >
          <Input
            id="line-qty"
            inputMode="decimal"
            dir="ltr"
            value={values.qty}
            onChange={(event) => set({ qty: event.target.value })}
          />
        </FormField>
        <FormField
          id="line-uom"
          label={t("ingredients.unit")}
          required
          error={shown("uom")}
        >
          <UnitSelect
            itemId={values.itemId || null}
            label={t("ingredients.unit")}
            value={values.uomId}
            disabled={!values.itemId}
            onChange={(uomId) => set({ uomId })}
          />
        </FormField>
        <FormField
          id="line-shrink"
          label={t("ingredients.shrinkage")}
          description={t("ingredients.shrinkageHint")}
          error={shown("shrinkage")}
        >
          <Input
            id="line-shrink"
            inputMode="decimal"
            dir="ltr"
            value={values.shrinkage}
            onChange={(event) => set({ shrinkage: event.target.value })}
          />
        </FormField>
      </div>
      <label className="flex items-center gap-2 type-body-sm text-fg">
        <Checkbox
          checked={values.optional}
          onCheckedChange={(checked) => set({ optional: checked === true })}
        />
        {t("ingredients.optional")}
      </label>
      <FormField
        id="line-notes"
        label={t("ingredients.notes")}
      >
        <Input
          id="line-notes"
          maxLength={200}
          value={values.notes}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </FormField>
    </FormSheet>
  );
}

/*
 * Yield, real input and output, and portion
 * size of a draft.
 */
function YieldForm({
  recipe,
  version,
  editable,
  suggestedInput,
}: {
  recipe: RecipeDetail;
  version: VersionDetail;
  editable: boolean;

  /*
   * The ingredients' total in the yield unit:
   * fills «what went in» while it's empty.
   */
  suggestedInput: number | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const showError =
    useErrorToast();

  const save =
    usePatchVersion();

  const [
    values,
    setValues,
  ] =
    useState<YieldValues>(() => {
      const start = yieldValues(version);

      return !start.input && suggestedInput !== null && editable ? { ...start, input: plainQty(String(suggestedInput)) } : start;
    });

  /*
   * Filled from the ingredients and not saved
   * yet: say so under the field.
   */
  const inputFromIngredients =
    !version.total_input_qty && suggestedInput !== null && values.input === plainQty(String(suggestedInput));

  const [
    dirty,
    setDirty,
  ] =
    useState(false);

  const problems =
    yieldProblems(values);

  const set =
    (next: Partial<YieldValues>) => {
      setDirty(true);
      setValues((current) => ({ ...current, ...next }));
    };

  const shown =
    (key: keyof typeof problems) => (dirty && problems[key] ? t(problems[key]) : undefined);

  const field =
    (key: "yieldQty" | "expected" | "input" | "output" | "portion" | "tolerance", label: string, hint?: string, error?: string) => (
      <FormField
        id={`yield-${key}`}
        label={label}
        description={hint}
        error={error}
      >
        <Input
          id={`yield-${key}`}
          inputMode="decimal"
          dir="ltr"
          disabled={!editable}
          value={values[key]}
          onChange={(event) => set({ [key]: event.target.value })}
        />
      </FormField>
    );

  return (
    <Section
      title={t("version.yieldTitle")}
      description={t(recipe.recipe_type === "prep" ? "version.yieldPrepHint" : "version.yieldMenuHint")}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {field("yieldQty", t("version.yieldQty"), undefined, shown("yieldQty"))}
        <FormField
          id="yield-unit"
          label={t("version.yieldUnit")}
          error={shown("yieldUomId")}
        >
          <UnitSelect
            itemId={recipe.recipe_type === "prep" ? recipe.output_item_id : null}
            label={t("version.yieldUnit")}
            value={values.yieldUomId}
            disabled={!editable}
            onChange={(yieldUomId) => set({ yieldUomId })}
          />
        </FormField>
        {field("expected", t("version.expected"), t("version.expectedHint"), shown("expected"))}
        {field(
          "input",
          t("version.inputLabel"),
          inputFromIngredients ? t("version.inputFilled", { qty: values.input }) : t("version.inputHint"),
          shown("io"),
        )}
        {field("output", t("version.outputLabel"), t("version.outputHint"))}
        <FormField
          id="yield-actual"
          label={t("version.actual")}
        >
          <p className="pt-2 type-body font-semibold text-fg">{version.actual_yield_pct ? `${plainQty(version.actual_yield_pct)}%` : "—"}</p>
        </FormField>
        {field("portion", t("version.portion"), t("version.portionHint"), shown("portion"))}
        <FormField
          id="yield-portion-unit"
          label={t("version.portionUnit")}
        >
          <UnitSelect
            label={t("version.portionUnit")}
            value={values.portionUomId}
            disabled={!editable}
            onChange={(portionUomId) => set({ portionUomId })}
          />
        </FormField>
        {field("tolerance", t("version.tolerance"), version.portion_min && version.portion_max ? t("version.portionRange", { min: plainQty(version.portion_min), max: plainQty(version.portion_max) }) : t("version.toleranceHint"), shown("tolerance"))}
      </div>
      <FormField
        id="yield-notes"
        label={t("version.notes")}
      >
        <Textarea
          id="yield-notes"
          rows={2}
          maxLength={1000}
          disabled={!editable}
          value={values.notes}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </FormField>
      {editable && (
        <div className="flex justify-end">
          <Button
            size="sm"
            disabled={!dirty || Object.keys(problems).length > 0 || save.isPending}
            onClick={() => {
              void save
                .mutateAsync({ id: recipe.id, versionId: version.id, body: yieldBody(values, false) })
                .then(() => {
                  setDirty(false);
                  toast.success(t("version.saved"));
                })
                .catch(showError);
            }}
          >
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
    </Section>
  );
}

/*
 * ==========================================
 * RECIPE — THE VERSION (§3, §4)
 * ==========================================
 *
 * A draft is edited here line by line; an
 * approved version only reads. The server works
 * out the gross and deducted quantities.
 */
/*
 * Warnings fixed in the ingredients (the
 * «Go to ingredients» button shows only for
 * these; the yield ones are right below).
 */
const INGREDIENT_WARNINGS: readonly string[] = ["NO_INGREDIENTS", "DUPLICATE_INGREDIENT", "SHRINKAGE_NOT_SET", "HIGH_SHRINKAGE", "YIELD_DATA_MISSING"];

export function RecipeVersionTab({
  recipe,
  version,
  editable,
}: {
  recipe: RecipeDetail;
  version: VersionDetail;
  editable: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const showError =
    useErrorToast();

  const remove =
    useDeleteIngredient();

  const unit =
    useUnitLabel();

  const [
    editing,
    setEditing,
  ] =
    useState<IngredientLine | "new" | null>(null);

  const lines =
    [...version.ingredients].sort((a, b) => a.sort_order - b.sort_order);

  const units =
    useAllUnits();

  const suggestedInput =
    ingredientsInputTotal(lines, version.yield_uom_id, units.data ?? []);

  return (
    <div className="space-y-5">
      {version.warnings.length > 0 && (
        <InfoBanner
          tone="warning"
          title={t("warnings.title")}
          description={version.warnings.map((code) => t(`warnings.${code}`, { defaultValue: code })).join(" · ")}
          action={
            version.warnings.some((code) => INGREDIENT_WARNINGS.includes(code)) ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => document.getElementById("recipe-ingredients")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            >
              {t("warnings.goToIngredients")}
            </Button>
            ) : undefined
          }
        />
      )}

      <div
        id="recipe-ingredients"
        className="scroll-mt-24"
      >
        <Section
          title={t("ingredients.title")}
          description={version.levels > 1 ? t("ingredients.levels", { count: version.levels }) : t("ingredients.hint")}
          aside={
            editable ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditing("new")}
              >
                <Plus
                  aria-hidden="true"
                  className="size-4"
                />
                {t("ingredients.add")}
              </Button>
            ) : undefined
          }
        >
          {lines.length === 0 ? (
            <p className="type-body-sm text-fg-secondary">{t("ingredients.none")}</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("ingredients.item")}</TableHead>
                    <TableHead>{t("ingredients.netQty")}</TableHead>
                    <TableHead>{t("ingredients.shrinkage")}</TableHead>
                    <TableHead>{t("ingredients.gross")}</TableHead>
                    <TableHead>{t("ingredients.deducted")}</TableHead>
                    {editable && <TableHead>{t("common.actions")}</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((line) => (
                    <TableRow key={line.id}>
                      <TableCell>
                        <span className="flex flex-wrap items-center gap-2">
                          <bdi className="font-semibold text-fg">{line.item_name}</bdi>
                          {line.prep_recipe_id && (
                            <Link
                              to={`/recipes/${line.prep_recipe_id}`}
                              className="inline-flex items-center gap-1 type-caption text-brand-primary underline-offset-4 hover:underline"
                            >
                              <Layers
                                aria-hidden="true"
                                className="size-3.5"
                              />
                              {t("ingredients.subRecipe")}
                            </Link>
                          )}
                          {line.is_optional && <Badge variant="neutral">{t("ingredients.optionalShort")}</Badge>}
                          {line.warnings.map((code) => (
                            <Badge
                              key={code}
                              variant="warning"
                            >
                              {t(`warnings.${code}`, { defaultValue: code })}
                            </Badge>
                          ))}
                        </span>
                        {line.notes && <span className="block type-caption text-fg-secondary">{line.notes}</span>}
                      </TableCell>
                      <TableCell dir="ltr" className="text-end">{`${plainQty(line.net_qty)} ${unit(line.uom_code)}`}</TableCell>
                      <TableCell>{line.shrinkage_pct && Number(line.shrinkage_pct) > 0 ? `${plainQty(line.shrinkage_pct)}%` : "—"}</TableCell>
                      <TableCell dir="ltr" className="text-end">{`${plainQty(line.gross_qty)} ${unit(line.uom_code)}`}</TableCell>
                      <TableCell dir="ltr" className="text-end">{`${plainQty(line.base_qty)} ${unit(line.base_uom_code)}`}</TableCell>
                      {editable && (
                        <TableCell>
                          <span className="flex gap-1">
                            <IconButton
                              variant="ghost"
                              aria-label={t("ingredients.edit", { name: line.item_name })}
                              icon={<Pencil />}
                              onClick={() => setEditing(line)}
                            />
                            <IconButton
                              variant="ghost"
                              aria-label={t("ingredients.remove", { name: line.item_name })}
                              icon={<Trash2 />}
                              disabled={remove.isPending}
                              onClick={() => {
                                void remove
                                  .mutateAsync({ id: recipe.id, versionId: version.id, lineId: line.id })
                                  .then(() => toast.success(t("ingredients.removed")))
                                  .catch(showError);
                              }}
                            />
                          </span>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Section>
      </div>

      <YieldForm
        key={`${version.id}-${version.updated_at ?? version.created_at}-${suggestedInput ?? ""}`}
        recipe={recipe}
        version={version}
        editable={editable}
        suggestedInput={suggestedInput}
      />

      {editing && (
        <LineSheet
          recipe={recipe}
          version={version}
          line={editing === "new" ? null : editing}
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}
