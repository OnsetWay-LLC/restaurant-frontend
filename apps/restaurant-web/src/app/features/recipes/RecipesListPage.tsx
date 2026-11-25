import {
  useState,
} from "react";

import {
  ChefHat,
  Plus,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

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
  Badge,
  Button,
  Combobox,
  FormField,
  Input,
  SegmentedControl,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  NAME_MAX,
  namesBody,
  namesError,
  pickName,
  type Names,
} from "../menu/menu-common";

import {
  NamesFields,
} from "../menu/menu-ui";

import {
  useMenuLanguages,
} from "../menu/use-menu-languages";

import {
  useItems,
} from "../menu/items/items";

import {
  RCP,
  useCreateRecipe,
  useRecipeName,
  useRecipes,
  type RecipeRow,
  type RecipeType,
} from "./recipes-common";

import {
  isPositive,
  toNum,
} from "./recipes-logic";

import {
  IngredientPicker,
  UnitSelect,
  VersionBadge,
} from "./recipes-ui";

const STATUS_TONE = { draft: "neutral", active: "success", archived: "neutral" } as const;

/*
 * A new head-office recipe: for a menu item, or
 * a prep recipe that makes a stock item. Version 1
 * starts as a draft; ingredients come next.
 */
function NewRecipeSheet({
  initialItem,
  onOpenChange,
}: {
  initialItem?: { id: string; name: string } | null;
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

  const navigate =
    useNavigate();

  const showError =
    useErrorToast();

  const create =
    useCreateRecipe();

  const [
    type,
    setType,
  ] =
    useState<RecipeType>("menu");

  const languages =
    useMenuLanguages();

  /*
   * Q2 §1: the name in each menu language; the
   * first is required.
   */
  const [
    names,
    setNames,
  ] =
    useState<Names>(() => (initialItem?.name ? { [languages[0] ?? language]: initialItem.name } : {}));

  const hasName =
    Object.values(names).some((value) => value.trim());

  const fillNames =
    (from: Names) => {
      if (!hasName) setNames(Object.fromEntries(languages.flatMap((code) => (from[code] ? [[code, from[code]]] : []))));
    };

  const [
    itemId,
    setItemId,
  ] =
    useState(initialItem?.id ?? "");

  const [
    output,
    setOutput,
  ] =
    useState<{ id: string; name: string; uomId: string } | null>(null);

  const [
    yieldQty,
    setYieldQty,
  ] =
    useState("1");

  const [
    yieldUom,
    setYieldUom,
  ] =
    useState("");

  const [
    search,
    setSearch,
  ] =
    useState("");

  const term =
    useDebouncedValue(search);

  const items =
    useItems({ search: term || undefined, limit: 50 });

  const [
    tried,
    setTried,
  ] =
    useState(false);

  const problems = {
    name: namesError(names, languages, NAME_MAX) ? "errors.name" : undefined,
    target: type === "menu" ? (!itemId ? "errors.menuItem" : undefined) : !output ? "errors.outputItem" : undefined,
    yieldQty: !isPositive(yieldQty) ? "errors.positive" : undefined,
    yieldUom: !yieldUom ? "errors.unit" : undefined,
  };

  const shown =
    (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key]) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("list.newTitle")}
      description={t("list.newDescription")}
      submitLabel={t("list.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(hasName || itemId || output)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.values(problems).some(Boolean)) return;

        try {
          const recipe = await create.mutateAsync({
            recipe_type: type,
            names: namesBody(names),
            ...(type === "menu" ? { menu_item_id: itemId } : { output_item_id: output?.id }),
            yield_qty: toNum(yieldQty),
            yield_uom_id: yieldUom,
          });

          onOpenChange();
          navigate(`/recipes/${recipe.id}`);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField
        id="recipe-type"
        label={t("list.type")}
      >
        <SegmentedControl
          aria-label={t("list.type")}
          value={type}
          onValueChange={(value) => {
            setType(value as RecipeType);
            setYieldUom("");
          }}
          options={[{ value: "menu", label: t("types.menu") }, { value: "prep", label: t("types.prep") }]}
        />
      </FormField>
      <p className="type-caption text-fg-secondary">{t(`types.${type}Hint`)}</p>
      <NamesFields
        id="recipe-name"
        label={t("list.name")}
        value={names}
        languages={languages}
        max={NAME_MAX}
        error={shown("name")}
        onChange={setNames}
      />
      {type === "menu" ? (
        <FormField
          id="recipe-item"
          label={t("list.menuItem")}
          required
          error={shown("target")}
        >
          <Combobox
            id="recipe-item"
            aria-label={t("list.menuItem")}
            value={itemId}
            selectedLabel={initialItem?.id === itemId ? initialItem.name : undefined}
            placeholder={t("list.chooseMenuItem")}
            emptyLabel={t("list.noMenuItems")}
            isLoading={items.isFetching}
            onQueryChange={setSearch}
            onValueChange={(id) => {
              const row = items.data?.items.find((item) => item.id === id);

              setItemId(id);
              if (row) fillNames(row.names ?? { [languages[0] ?? language]: pickName(row, language) });
            }}
            options={(items.data?.items ?? []).map((item) => ({ value: item.id, label: pickName(item, language), description: item.category_name ?? undefined }))}
          />
        </FormField>
      ) : (
        <FormField
          id="recipe-output"
          label={t("list.outputItem")}
          description={t("list.outputHint")}
          required
          error={shown("target")}
        >
          <IngredientPicker
            id="recipe-output"
            allowCreate
            value={output?.id ?? ""}
            selectedLabel={output?.name}
            onPick={(row) => {
              setOutput({ id: row.id, name: row.name, uomId: row.base_uom_id });
              setYieldUom(row.base_uom_id);
              fillNames({ [languages[0] ?? language]: row.name });
            }}
          />
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="recipe-yield"
          label={t("version.yieldQty")}
          description={t(type === "menu" ? "version.yieldMenuHint" : "version.yieldPrepHint")}
          required
          error={shown("yieldQty")}
        >
          <Input
            id="recipe-yield"
            inputMode="decimal"
            dir="ltr"
            value={yieldQty}
            onChange={(event) => setYieldQty(event.target.value)}
          />
        </FormField>
        <FormField
          id="recipe-yield-uom"
          label={t("version.yieldUnit")}
          required
          error={shown("yieldUom")}
        >
          <UnitSelect
            itemId={type === "prep" ? output?.id : null}
            label={t("version.yieldUnit")}
            value={yieldUom}
            onChange={setYieldUom}
          />
        </FormField>
      </div>
    </FormSheet>
  );
}

function versionCell(row: RecipeRow) {
  return (
    <span className="flex flex-wrap gap-1">
      {row.current_version_no !== null && (
        <VersionBadge
          status="approved"
          versionNo={row.current_version_no}
        />
      )}
      {row.open_version_no !== null && row.open_version_status && (
        <VersionBadge
          status={row.open_version_status}
          versionNo={row.open_version_no}
        />
      )}
    </span>
  );
}

/*
 * ==========================================
 * RECIPES — /recipes (§3)
 * ==========================================
 */
export function RecipesListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const canCreate =
    useCan(RCP.create);

  const nameOf =
    useRecipeName();

  const {
    branches,
  } =
    useBranchContext();

  const list =
    useListUrlState(["type", "status", "scope"]);

  const [
    params,
    setParams,
  ] =
    useSearchParams();

  /*
   * From an item's page: start a recipe for it.
   */
  const fromItem =
    params.get("item") ? { id: params.get("item") ?? "", name: params.get("itemName") ?? "" } : null;

  const [
    creating,
    setCreating,
  ] =
    useState(Boolean(fromItem));

  const query =
    useRecipes({ search: list.search || undefined, recipe_type: list.filters.type, status: list.filters.status, branch_id: list.filters.scope });

  const rows =
    query.data ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("list.title")}
        description={t("list.description")}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("list.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("list.search") }}
        filters={
          <>
            <Select
              aria-label={t("list.type")}
              dir={i18n.dir()}
              value={list.filters.type ?? "all"}
              onValueChange={(value) => list.setFilter("type", value === "all" ? null : value)}
              options={[{ value: "all", label: t("list.allTypes") }, { value: "menu", label: t("types.menu") }, { value: "prep", label: t("types.prep") }]}
            />
            <Select
              aria-label={t("list.status")}
              dir={i18n.dir()}
              value={list.filters.status ?? "all"}
              onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
              options={[{ value: "all", label: t("list.allStatuses") }, ...(["draft", "active", "archived"] as const).map((status) => ({ value: status, label: t(`status.${status}`) }))]}
            />
            <Select
              aria-label={t("list.scope")}
              dir={i18n.dir()}
              value={list.filters.scope ?? "all"}
              onValueChange={(value) => list.setFilter("scope", value === "all" ? null : value)}
              options={[{ value: "all", label: t("list.allScopes") }, { value: "head_office", label: t("list.headOffice") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
            />
          </>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search || list.filters.type || list.filters.status || list.filters.scope)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <ChefHat
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("list.empty"),
          description: t("list.emptyHint"),
        }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("list.name")}</TableHead>
                <TableHead>{t("list.type")}</TableHead>
                <TableHead>{t("list.makes")}</TableHead>
                <TableHead>{t("list.scope")}</TableHead>
                <TableHead>{t("list.status")}</TableHead>
                <TableHead>{t("list.version")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      to={`/recipes/${row.id}`}
                      className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"
                    >
                      <bdi>{nameOf(row)}</bdi>
                    </Link>
                    {row.source_outdated && <Badge variant="warning" className="ms-2">{t("branch.outdatedShort")}</Badge>}
                  </TableCell>
                  <TableCell>{t(`types.${row.recipe_type}`)}</TableCell>
                  <TableCell><bdi>{row.menu_item_name ?? row.output_item_name}</bdi></TableCell>
                  <TableCell><bdi>{row.branch_name ?? t("list.headOffice")}</bdi></TableCell>
                  <TableCell><Badge variant={STATUS_TONE[row.status]}>{t(`status.${row.status}`)}</Badge></TableCell>
                  <TableCell>{versionCell(row)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && canCreate && (
        <NewRecipeSheet
          initialItem={fromItem}
          onOpenChange={() => {
            setCreating(false);

            if (fromItem) {
              setParams((current) => {
                const next = new URLSearchParams(current);

                next.delete("item");
                next.delete("itemName");

                return next;
              }, { replace: true });
            }
          }}
        />
      )}
    </>
  );
}
