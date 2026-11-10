import {
  useState,
} from "react";

import {
  ArrowDown,
  ArrowUp,
  ListPlus,
  Pencil,
  Plus,
  Scale,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  BUILDER_KINDS,
  type BuilderKind,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  Checkbox,
  FormField,
  IconButton,
  Input,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  MNU,
  pickName,
  SHORT_NAME_MAX,
} from "../menu-common";

import {
  NamesFields,
} from "../menu-ui";

import {
  useMenuLanguages,
} from "../use-menu-languages";

import {
  createBody,
  editPlan,
  groupProblem,
  groupValues,
  guessLayerKind,
  hasLayers,
  newOption,
  useCreateGroup,
  useEditGroup,
  useGroupItems,
  useModifierGroups,
  type GroupValues,
  type ModifierGroup,
  type OptionValues,
} from "./modifiers";

import {
  OptionIngredientsSheet,
} from "../../recipes/OptionIngredientsSheet";

import {
  OptionLayerFields,
} from "./OptionLayerFields";

/*
 * ==========================================
 * ADD-ON GROUPS — /menu/modifiers
 * ==========================================
 *
 * A group is made once (size, extra cheese…) and
 * linked to any number of items.
 */
export function ModifierGroupsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const canCreate =
    useCan(MNU.modifierCreate);

  const canUpdate =
    useCan(MNU.modifierUpdate);

  const canRecipes =
    useCan("rcp.recipe.view");

  const {
    t: tRecipes,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const [
    ingredients,
    setIngredients,
  ] =
    useState<ModifierGroup | null>(null);

  const list =
    useListUrlState([]);

  const query =
    useModifierGroups();

  const [
    editing,
    setEditing,
  ] =
    useState<ModifierGroup | "new" | null>(null);

  const [
    showingItems,
    setShowingItems,
  ] =
    useState<ModifierGroup | null>(null);

  const needle =
    list.search.trim().toLowerCase();

  const rows =
    (query.data ?? []).filter((group) => !needle || pickName(group, language).toLowerCase().includes(needle));

  return (
    <>
      <ListPageTemplate
        title={t("modifiers.title")}
        description={t("modifiers.description")}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setEditing("new")}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("modifiers.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("modifiers.search") }}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <ListPlus
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("modifiers.empty"),
          description: t("modifiers.emptyHint"),
        }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("shared.name")}</TableHead>
                <TableHead>{t("modifiers.options")}</TableHead>
                <TableHead>{t("modifiers.selection")}</TableHead>
                <TableHead className="text-end">{t("modifiers.usedBy")}</TableHead>
                <TableHead><span className="sr-only">{t("shared.actions")}</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((group) => (
                <TableRow key={group.id}>
                  <TableCell>
                    <bdi className="font-semibold text-fg">{pickName(group, language)}</bdi>
                    {group.status === "inactive" && <Badge variant="neutral" className="ms-2">{t("shared.inactive")}</Badge>}
                  </TableCell>
                  <TableCell className="max-w-72 truncate"><bdi>{new Intl.ListFormat(language, { style: "narrow" }).format(group.options.filter((option) => option.status === "active").map((option) => pickName(option, language)))}</bdi></TableCell>
                  <TableCell>
                    {t(group.is_required ? "modifiers.requiredRange" : "modifiers.optionalRange", { min: group.min_select, max: group.max_select })}
                  </TableCell>
                  <TableCell className="text-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowingItems(group)}
                    >
                      {t("modifiers.itemCount", { count: group.item_count ?? 0 })}
                    </Button>
                  </TableCell>
                  <TableCell className="text-end">
                    <span className="inline-flex gap-1">
                      {canRecipes && (
                        <IconButton
                          variant="ghost"
                          aria-label={tRecipes("options.open", { name: pickName(group, language) })}
                          icon={<Scale />}
                          onClick={() => setIngredients(group)}
                        />
                      )}
                      {canUpdate && (
                        <IconButton
                          variant="ghost"
                          aria-label={t("modifiers.edit")}
                          icon={<Pencil />}
                          onClick={() => setEditing(group)}
                        />
                      )}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && (
        <GroupSheet
          group={editing === "new" ? undefined : editing}
          onOpenChange={() => setEditing(null)}
        />
      )}

      {showingItems && (
        <ItemsSheet
          group={showingItems}
          onOpenChange={() => setShowingItems(null)}
        />
      )}

      {ingredients && (
        <OptionIngredientsSheet
          group={ingredients}
          onOpenChange={() => setIngredients(null)}
        />
      )}
    </>
  );
}

function GroupSheet({
  group,
  onOpenChange,
}: {
  group?: ModifierGroup;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const languages =
    useMenuLanguages();

  const primary =
    languages[0] ?? "ar";

  const create =
    useCreateGroup();

  const edit =
    useEditGroup();

  const showError =
    useErrorToast();

  const [
    values,
    setValues,
  ] =
    useState<GroupValues>(() => (group ? groupValues(group, primary) : { names: {}, min: "0", max: "1", required: false, active: true, options: [newOption()] }));

  const {
    t: tBranding,
  } =
    useTranslation(
      "restaurant/menu-branding",
    );

  /*
   * Layers (M1 v2.1 §3.5) are shown when the
   * group has some or the owner turns them on;
   * the dish kind only narrows the picker.
   */
  const [
    layersOn,
    setLayersOn,
  ] =
    useState(() => hasLayers(values));

  const [
    layerKind,
    setLayerKind,
  ] =
    useState<BuilderKind>(() => guessLayerKind(values.options) ?? "burger");

  const problem =
    groupProblem(values, languages);

  const set =
    (patch: Partial<GroupValues>) => setValues((current) => ({ ...current, ...patch }));

  const setOption =
    (key: string, patch: Partial<OptionValues>) => setValues((current) => ({ ...current, options: current.options.map((option) => (option.key === key ? { ...option, ...patch } : option)) }));

  const swap =
    (index: number, to: number) => {
      const options = [...values.options];
      const here = options[index];
      const there = options[to];

      if (!here || !there) return;

      options[index] = there;
      options[to] = here;
      set({ options });
    };

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={group ? t("modifiers.editTitle") : t("modifiers.add")}
      description={t("modifiers.formDescription")}
      submitLabel={group ? t("shared.save") : t("modifiers.add")}
      submitDisabled={Boolean(problem)}
      isSubmitting={create.isPending || edit.isPending}
      isDirty
      onSubmit={async () => {
        try {
          if (group) await edit.mutateAsync({ id: group.id, plan: editPlan(values, group, primary) });
          else await create.mutateAsync(createBody(values));

          toast.success(t("modifiers.saved"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
      size="lg"
    >
      <NamesFields
        id="group-name"
        label={t("shared.name")}
        value={values.names}
        languages={languages}
        max={SHORT_NAME_MAX}
        onChange={(names) => set({ names })}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <FormField
          id="group-min"
          label={t("modifiers.min")}
        >
          <Input
            id="group-min"
            inputMode="numeric"
            dir="ltr"
            value={values.min}
            onChange={(event) => set({ min: event.target.value })}
          />
        </FormField>
        <FormField
          id="group-max"
          label={t("modifiers.max")}
        >
          <Input
            id="group-max"
            inputMode="numeric"
            dir="ltr"
            value={values.max}
            onChange={(event) => set({ max: event.target.value })}
          />
        </FormField>
        <label className="flex items-center justify-between gap-3 self-end rounded-card border border-border p-3">
          <span className="type-body-sm font-semibold text-fg">{t("modifiers.required")}</span>
          <Switch
            checked={values.required}
            onCheckedChange={(required) => set({ required, min: required && values.min === "0" ? "1" : values.min })}
          />
        </label>
      </div>

      {group && (
        <label className="flex items-center justify-between gap-3 rounded-card border border-border p-3">
          <span className="type-body-sm font-semibold text-fg">{t("modifiers.groupActive")}</span>
          <Switch
            checked={values.active}
            onCheckedChange={(active) => set({ active })}
          />
        </label>
      )}

      <section className="space-y-3 rounded-card border border-border p-3">
        <label className="flex items-center justify-between gap-3">
          <span>
            <span className="block type-body-sm font-semibold text-fg">{t("modifiers.layer.title")}</span>
            <span className="type-caption text-fg-secondary">{t("modifiers.layer.hint")}</span>
          </span>
          <Switch
            checked={layersOn}
            onCheckedChange={(on) => {
              setLayersOn(on);

              // off: the options stop drawing (pictures stay until removed)
              if (!on) set({ options: values.options.map((option) => ({ ...option, layerArt: "", layerCount: "" })) });
            }}
          />
        </label>
        {layersOn && (
          <FormField
            id="layer-kind"
            label={t("modifiers.layer.kind")}
            description={t("modifiers.layer.kindHint")}
            className="gap-1 sm:w-64"
          >
            <Select
              aria-label={t("modifiers.layer.kind")}
              dir={i18n.dir()}
              value={layerKind}
              onValueChange={(kind) => setLayerKind(kind as BuilderKind)}
              options={BUILDER_KINDS.map((kind) => ({ value: kind, label: tBranding(`builder.kinds.${kind}`) }))}
            />
          </FormField>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="type-body font-semibold text-fg">{t("modifiers.options")}</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => set({ options: [...values.options, newOption()] })}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("modifiers.addOption")}
          </Button>
        </div>
        {values.options.map((option, index) => (
          <div
            key={option.key}
            className="space-y-3 rounded-card border border-border p-3"
          >
            <NamesFields
              id={`option-${option.key}`}
              label={t("modifiers.optionName")}
              value={option.names}
              languages={languages}
              max={SHORT_NAME_MAX}
              onChange={(names) => setOption(option.key, { names })}
            />
            <div className="flex flex-wrap items-end gap-4">
              <FormField
                id={`price-${option.key}`}
                label={t("modifiers.price")}
                description={t("modifiers.priceHint")}
                className="gap-1 sm:w-48"
              >
                <Input
                  id={`price-${option.key}`}
                  inputMode="decimal"
                  dir="ltr"
                  value={option.price}
                  onChange={(event) => setOption(option.key, { price: event.target.value })}
                />
              </FormField>
              <label className="flex items-center gap-2 pb-2 type-body-sm text-fg">
                <Checkbox
                  checked={option.isDefault}
                  onCheckedChange={(checked) => setOption(option.key, { isDefault: checked === true })}
                />
                {t("modifiers.isDefault")}
              </label>
              {option.id ? (
                <label className="flex items-center gap-2 pb-2 type-body-sm text-fg">
                  <Switch
                    aria-label={t("modifiers.optionActive")}
                    checked={option.active}
                    onCheckedChange={(active) => setOption(option.key, { active })}
                  />
                  {t("modifiers.optionActive")}
                </label>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={values.options.length === 1}
                  onClick={() => set({ options: values.options.filter((row) => row.key !== option.key) })}
                >
                  {t("modifiers.removeOption")}
                </Button>
              )}
              <span className="ms-auto flex gap-1">
                <IconButton
                  type="button"
                  variant="ghost"
                  aria-label={t("categories.moveUp")}
                  icon={<ArrowUp />}
                  disabled={index === 0}
                  onClick={() => swap(index, index - 1)}
                />
                <IconButton
                  type="button"
                  variant="ghost"
                  aria-label={t("categories.moveDown")}
                  icon={<ArrowDown />}
                  disabled={index === values.options.length - 1}
                  onClick={() => swap(index, index + 1)}
                />
              </span>
            </div>
            {layersOn && (
              <OptionLayerFields
                option={option}
                kind={layerKind}
                onChange={(patch) => setOption(option.key, patch)}
              />
            )}
          </div>
        ))}
      </section>

      {problem && <p className="type-caption text-danger">{t(problem)}</p>}
    </FormSheet>
  );
}

function ItemsSheet({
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
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const query =
    useGroupItems(group.id, true);

  const items =
    query.data?.items ?? [];

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("modifiers.usedByTitle", { name: pickName(group, language) })}
      submitLabel={t("shared.close")}
      isSubmitting={false}
      isDirty={false}
      onSubmit={async () => onOpenChange()}
      size="sm"
    >
      {items.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("modifiers.noItems")}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.item_id}
              className="rounded-card border border-border p-3 type-body-sm text-fg"
            >
              <bdi>{pickName({ name: item.item_name, names: item.names }, language)}</bdi>
            </li>
          ))}
        </ul>
      )}
    </FormSheet>
  );
}
