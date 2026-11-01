import {
  useState,
} from "react";

import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  ChefHat,
  ImageOff,
  Languages,
  Pencil,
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
  mediaUrl,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  FileDropzone,
  FormField,
  IconButton,
  InfoBanner,
  PageHeader,
  Select,
  Skeleton,
  Switch,
  toast,
  TreeList,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  apiMediaBase,
} from "../../../lib/media-base";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  imageProblem,
  MNU,
  namesBody,
  namesError,
  pickName,
  rowsFromWindows,
  scheduleProblem,
  SHORT_NAME_MAX,
  useMenuSettings,
  windowsFromRows,
  type Names,
  type ScheduleRow,
} from "../menu-common";

import {
  NamesFields,
  ScheduleEditor,
} from "../menu-ui";

import {
  useMenuLanguages,
} from "../use-menu-languages";

import {
  flattenCategories,
  moveCategory,
  parentChoices,
  useCategories,
  useCategoryImage,
  useCategorySchedule,
  useDeleteCategory,
  useReorderCategories,
  useSaveCategory,
  useSaveCategorySchedule,
  type Category,
} from "./categories";

/*
 * ==========================================
 * MENU CATEGORIES — /menu/categories
 * ==========================================
 *
 * The tree guests browse. A picture here is what
 * the design shows when its section pictures are
 * set to "own".
 */
export function CategoriesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const canCreate =
    useCan(MNU.categoryCreate);

  const canUpdate =
    useCan(MNU.categoryUpdate);

  const canSchedule =
    useCan(MNU.availability);

  const query =
    useCategories();

  const settings =
    useMenuSettings();

  const reorder =
    useReorderCategories();

  const remove =
    useDeleteCategory();

  const showError =
    useErrorToast();

  const [
    editing,
    setEditing,
  ] =
    useState<{ category?: Category; parentId?: string } | null>(null);

  const [
    scheduling,
    setScheduling,
  ] =
    useState<Category | null>(null);

  const [
    removing,
    setRemoving,
  ] =
    useState<Category | null>(null);

  const tree =
    query.data ?? [];

  const primary =
    settings.data?.primary_language;

  const missing =
    settings.data?.missing_primary_names.categories ?? 0;

  const move =
    (id: string, direction: -1 | 1) => {
      const items = moveCategory(tree, id, direction);

      if (items) reorder.mutateAsync(items).catch(showError);
    };

  const nodes =
    flattenCategories(tree).map((category) => ({
      id: category.id,
      parentId: category.parent_category_id,
      content: (
        <span className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="flex min-w-0 items-center gap-2">
          {category.image_url ? (
            <img
              alt=""
              src={mediaUrl(category.image_url, apiMediaBase()) ?? undefined}
              className="size-8 shrink-0 rounded-control object-cover"
            />
          ) : (
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-control bg-surface-muted text-fg-muted">
              <ImageOff
                aria-hidden="true"
                className="size-4"
              />
            </span>
          )}
          <span className="min-w-0">
            <bdi className="block truncate type-body-sm font-semibold text-fg">{pickName(category, language, primary)}</bdi>
            <span className="type-caption text-fg-muted">{t("categories.itemCount", { count: category.item_count })}</span>
          </span>
        </span>
        <span className="flex shrink-0 flex-wrap items-center gap-1 sm:justify-end">
          {category.status === "inactive" && <Badge variant="neutral">{t("shared.inactive")}</Badge>}
          {canUpdate && (
            <>
              <IconButton
                variant="ghost"
                aria-label={t("categories.moveUp")}
                icon={<ArrowUp />}
                onClick={() => move(category.id, -1)}
              />
              <IconButton
                variant="ghost"
                aria-label={t("categories.moveDown")}
                icon={<ArrowDown />}
                onClick={() => move(category.id, 1)}
              />
            </>
          )}
          {canSchedule && (
            <IconButton
              variant="ghost"
              aria-label={t("categories.schedule")}
              icon={<CalendarClock />}
              onClick={() => setScheduling(category)}
            />
          )}
          {canCreate && category.level < 3 && category.status === "active" && (
            <IconButton
              variant="ghost"
              aria-label={t("categories.addChild")}
              icon={<Plus />}
              onClick={() => setEditing({ parentId: category.id })}
            />
          )}
          {canUpdate && (
            <>
              <IconButton
                variant="ghost"
                aria-label={t("categories.edit")}
                icon={<Pencil />}
                onClick={() => setEditing({ category })}
              />
              <IconButton
                variant="ghost"
                aria-label={t("categories.delete")}
                icon={<Trash2 />}
                onClick={() => setRemoving(category)}
              />
            </>
          )}
        </span>
        </span>
      ),
    }));

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("categories.title")}
        description={t("categories.description")}
        actions={
          canCreate ? (
            <Button onClick={() => setEditing({})}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("categories.add")}
            </Button>
          ) : undefined
        }
      />

      {missing > 0 && (
        <InfoBanner
          tone="warning"
          icon={<Languages />}
          title={t("shared.missingNames", { count: missing })}
        />
      )}

      {query.isPending ? (
        <Skeleton className="h-72 rounded-card" />
      ) : query.isError ? (
        <QueryErrorState
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : tree.length === 0 ? (
        <EmptyState
          icon={
            <ChefHat
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("categories.empty")}
          description={t("categories.emptyHint")}
        />
      ) : (
        <div className="rounded-card border border-border bg-surface p-2">
          <TreeList
            aria-label={t("categories.title")}
            nodes={nodes}
            collapsible={{
              expandLabel: () => t("categories.expand"),
              collapseLabel: () => t("categories.collapse"),
            }}
          />
        </div>
      )}

      {editing && (
        <CategorySheet
          tree={tree}
          category={editing.category}
          parentId={editing.parentId}
          onOpenChange={() => setEditing(null)}
        />
      )}

      {scheduling && (
        <ScheduleSheet
          category={scheduling}
          onOpenChange={() => setScheduling(null)}
        />
      )}

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={() => setRemoving(null)}
          title={t("categories.deleteTitle", { name: pickName(removing, language, primary) })}
          description={t("categories.deleteDescription")}
          cancelLabel={t("shared.cancel")}
          confirmLabel={t("categories.delete")}
          confirmLoadingLabel={t("shared.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(removing.id);
            toast.success(t("categories.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </section>
  );
}

function CategorySheet({
  tree,
  category,
  parentId,
  onOpenChange,
}: {
  tree: readonly Category[];
  category?: Category;
  parentId?: string;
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

  const languages =
    useMenuLanguages();

  const save =
    useSaveCategory();

  const image =
    useCategoryImage();

  const showError =
    useErrorToast();

  const {
    branches,
  } =
    useBranchContext();

  const inherited =
    parentId ? flattenCategories(tree).find((row) => row.id === parentId) : undefined;

  const [
    names,
    setNames,
  ] =
    useState<Names>(category?.names ?? (category ? { [languages[0] ?? "ar"]: category.name } : {}));

  const [
    branchId,
    setBranchId,
  ] =
    useState<string>(category?.branch_id ?? inherited?.branch_id ?? "all");

  const [
    parent,
    setParent,
  ] =
    useState<string>(parentId ?? "none");

  const [
    active,
    setActive,
  ] =
    useState(category?.status !== "inactive");

  const [
    file,
    setFile,
  ] =
    useState<File | null>(null);

  const nameProblem =
    namesError(names, languages, SHORT_NAME_MAX);

  const fileProblem =
    file ? imageProblem(file) : null;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={category ? t("categories.editTitle") : t("categories.add")}
      description={t("categories.formDescription")}
      submitLabel={category ? t("shared.save") : t("categories.add")}
      submitDisabled={Boolean(nameProblem || fileProblem)}
      isSubmitting={save.isPending || image.isPending}
      isDirty
      onSubmit={async () => {
        try {
          const changed = namesBody(names, category ? (category.names ?? { [languages[0] ?? "ar"]: category.name }) : null);
          const status = active ? "active" : "inactive";
          const body: Record<string, unknown> = category
            ? { ...(Object.keys(changed).length ? { names: changed } : {}), ...(status !== category.status ? { status } : {}) }
            : { names: changed, ...(branchId !== "all" ? { branch_id: branchId } : {}), ...(parent !== "none" ? { parent_category_id: parent } : {}) };
          const saved = !category || Object.keys(body).length ? await save.mutateAsync({ id: category?.id, body }) : category;

          if (file) await image.mutateAsync({ id: saved.id, file });

          toast.success(t("categories.saved"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
      size="md"
    >
      <NamesFields
        id="category-name"
        label={t("shared.name")}
        value={names}
        languages={languages}
        max={SHORT_NAME_MAX}
        error={nameProblem ? t(nameProblem) : undefined}
        onChange={setNames}
      />

      {!category && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="category-parent"
            label={t("categories.parent")}
          >
            <Select
              aria-label={t("categories.parent")}
              dir={i18n.dir()}
              value={parent}
              onValueChange={(value) => {
                setParent(value);

                const row = flattenCategories(tree).find((other) => other.id === value);

                if (row?.branch_id) setBranchId(row.branch_id);
              }}
              options={[
                { value: "none", label: t("categories.noParent") },
                ...parentChoices(tree, branchId === "all" ? null : branchId).map((row) => ({ value: row.id, label: pickName(row, language) })),
              ]}
            />
          </FormField>
          <FormField
            id="category-branch"
            label={t("shared.branch")}
          >
            <Select
              aria-label={t("shared.branch")}
              dir={i18n.dir()}
              value={branchId}
              disabled={Boolean(inherited?.branch_id)}
              onValueChange={setBranchId}
              options={[{ value: "all", label: t("shared.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
            />
          </FormField>
        </div>
      )}

      {category && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3">
          <span className="type-body-sm font-semibold text-fg">{t("categories.active")}</span>
          <Switch
            checked={active}
            onCheckedChange={setActive}
          />
        </label>
      )}

      <FormField
        id="category-image"
        label={t("categories.image")}
        error={fileProblem ? t(fileProblem) : undefined}
      >
        <FileDropzone
          id="category-image"
          file={file}
          accept="image/png,image/jpeg,image/webp"
          onFileChange={setFile}
          title={t("shared.dropImage")}
          hint={t("categories.imageHint")}
          removeLabel={t("shared.removeFile")}
        />
      </FormField>

      {category?.has_image && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            image
              .mutateAsync({ id: category.id, file: null })
              .then(() => toast.success(t("categories.imageRemoved")))
              .catch(showError);
          }}
        >
          {t("categories.removeImage")}
        </Button>
      )}
    </FormSheet>
  );
}

function ScheduleSheet({
  category,
  onOpenChange,
}: {
  category: Category;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const query =
    useCategorySchedule(category.id, true);

  return (
    <>
      {query.data && (
        <ScheduleForm
          category={category}
          initial={rowsFromWindows(query.data.windows)}
          onOpenChange={onOpenChange}
        />
      )}
      {query.isError && (
        <ConfirmDialog
          open
          onOpenChange={onOpenChange}
          title={t("categories.schedule")}
          description={t("shared.loadFailed")}
          cancelLabel={t("shared.cancel")}
          confirmLabel={t("shared.cancel")}
          onConfirm={async () => undefined}
        />
      )}
    </>
  );
}

function ScheduleForm({
  category,
  initial,
  onOpenChange,
}: {
  category: Category;
  initial: ScheduleRow[];
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const save =
    useSaveCategorySchedule();

  const showError =
    useErrorToast();

  const [
    rows,
    setRows,
  ] =
    useState(initial);

  const problem =
    scheduleProblem(rows);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("categories.scheduleTitle", { name: category.name })}
      description={t("categories.scheduleHint")}
      submitLabel={t("shared.save")}
      submitDisabled={Boolean(problem)}
      isSubmitting={save.isPending}
      isDirty
      onSubmit={async () => {
        try {
          await save.mutateAsync({ id: category.id, windows: windowsFromRows(rows) });
          toast.success(t("categories.scheduleSaved"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
      size="md"
    >
      <ScheduleEditor
        rows={rows}
        onChange={setRows}
      />
      {problem && <p className="type-caption text-fg-secondary">{t(problem)}</p>}
    </FormSheet>
  );
}
