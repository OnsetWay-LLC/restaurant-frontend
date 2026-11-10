import {
  useState,
} from "react";

import {
  Archive,
  ClipboardList,
  Coins,
  GitBranch,
  History,
  Image,
  Pencil,
  Repeat,
  Undo2,
  Zap,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  Select,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  NAME_MAX,
  namesBody,
  namesError,
  type Names,
} from "../menu/menu-common";

import {
  NamesFields,
} from "../menu/menu-ui";

import {
  useMenuLanguages,
} from "../menu/use-menu-languages";

import {
  RecipeAuto86Tab,
} from "./RecipeAuto86Tab";

import {
  RecipeCardTab,
} from "./RecipeCardTab";

import {
  RecipeCostTab,
} from "./RecipeCostTab";

import {
  RecipeHistoryTab,
} from "./RecipeHistoryTab";

import {
  RecipeSubstitutesTab,
} from "./RecipeSubstitutesTab";

import {
  RecipeVersionTab,
} from "./RecipeVersionTab";

import {
  RCP,
  useArchiveRecipe,
  useBranchCopy,
  useDeleteVersion,
  useNewVersion,
  usePendingApprovals,
  useRecipe,
  useRecipeName,
  useRenameRecipe,
  useRevertToHeadOffice,
  useVersionStep,
  type RecipeDetail,
  type VersionStep,
} from "./recipes-common";

import {
  shownVersion,
  versionActions,
  type VersionAction,
} from "./recipes-logic";

import {
  VersionBadge,
} from "./recipes-ui";

/*
 * A short text asked before an action: a new
 * name, a reason to reject.
 */
export function TextSheet({
  title,
  label,
  initial = "",
  submitLabel,
  destructive = false,
  isSubmitting,
  onSubmit,
  onOpenChange,
}: {
  title: string;
  label: string;
  initial?: string;
  submitLabel: string;
  destructive?: boolean;
  isSubmitting: boolean;
  onSubmit: (text: string) => Promise<void>;
  onOpenChange: () => void;
}) {
  const [
    text,
    setText,
  ] =
    useState(initial);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={title}
      submitLabel={submitLabel}
      submitVariant={destructive ? "destructive" : "primary"}
      submitDisabled={!text.trim() || text.trim() === initial}
      isSubmitting={isSubmitting}
      isDirty={text !== initial}
      size="sm"
      onSubmit={() => onSubmit(text.trim())}
    >
      <FormField
        id="text-sheet"
        label={label}
        required
      >
        <Input
          id="text-sheet"
          maxLength={300}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </FormField>
    </FormSheet>
  );
}

/*
 * Q2 §1: the recipe's name in each menu
 * language; only what changed goes out.
 */
function RenameSheet({
  recipe,
  isSubmitting,
  onSubmit,
  onOpenChange,
}: {
  recipe: RecipeDetail;
  isSubmitting: boolean;
  onSubmit: (names: Names) => Promise<void>;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const languages =
    useMenuLanguages();

  const before =
    recipe.names && Object.keys(recipe.names).length ? recipe.names : { [languages[0] ?? "ar"]: recipe.name };

  const [
    names,
    setNames,
  ] =
    useState<Names>(before);

  const [
    tried,
    setTried,
  ] =
    useState(false);

  const body =
    namesBody(names, before);

  const problem =
    namesError(names, languages, NAME_MAX);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("detail.renameTitle")}
      submitLabel={t("common.save")}
      submitDisabled={!Object.keys(body).length}
      isSubmitting={isSubmitting}
      isDirty={Object.keys(body).length > 0}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        await onSubmit(body);
      }}
    >
      <NamesFields
        id="recipe-rename"
        label={t("list.name")}
        value={names}
        languages={languages}
        max={NAME_MAX}
        error={tried && problem ? t("errors.name") : undefined}
        onChange={setNames}
      />
    </FormSheet>
  );
}

function BranchCopySheet({
  recipe,
  onOpenChange,
}: {
  recipe: RecipeDetail;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const navigate =
    useNavigate();

  const showError =
    useErrorToast();

  const copy =
    useBranchCopy();

  const {
    branches,
  } =
    useBranchContext();

  const [
    branchId,
    setBranchId,
  ] =
    useState("");

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("branch.copyTitle")}
      description={t("branch.copyHint")}
      submitLabel={t("branch.copy")}
      submitDisabled={!branchId}
      isSubmitting={copy.isPending}
      isDirty={Boolean(branchId)}
      size="sm"
      onSubmit={async () => {
        try {
          const created = await copy.mutateAsync({ id: recipe.id, branchId });

          toast.success(t("branch.copied"));
          onOpenChange();
          navigate(`/recipes/${created.id}`);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField
        id="copy-branch"
        label={t("common.branch")}
        required
      >
        <Select
          aria-label={t("common.branch")}
          dir={i18n.dir()}
          value={branchId}
          placeholder={t("branch.chooseBranch")}
          onValueChange={setBranchId}
          options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
        />
      </FormField>
    </FormSheet>
  );
}

const ACTION_STEP: Partial<Record<VersionAction, VersionStep>> = { submit: "submit", withdraw: "withdraw", approve: "approve" };

/*
 * ==========================================
 * RECIPE — /recipes/:id (§3–§14)
 * ==========================================
 *
 * The version on screen is the open one (draft
 * or waiting for approval), else the approved
 * one. The bar under the header moves it along.
 */
export function RecipeDetailPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const {
    id = "",
  } =
    useParams();

  const language =
    i18n.resolvedLanguage ?? "en";

  const navigate =
    useNavigate();

  const showError =
    useErrorToast();

  const query =
    useRecipe(id);

  const nameOf =
    useRecipeName();

  /*
   * Q2 §2: the server says can_approve on the
   * open version; the pending list is only
   * asked when an older server leaves it out.
   */
  const pending =
    usePendingApprovals(Boolean(query.data?.open_version && query.data.open_version.can_approve === undefined));

  const canUpdate =
    useCan(RCP.update);

  const step =
    useVersionStep();

  const newVersion =
    useNewVersion();

  const discard =
    useDeleteVersion();

  const rename =
    useRenameRecipe();

  const archive =
    useArchiveRecipe();

  const revert =
    useRevertToHeadOffice();

  const [
    sheet,
    setSheet,
  ] =
    useState<"rename" | "reject" | "copy" | "archive" | "revert" | "discard" | null>(null);

  const recipe =
    query.data;

  const version =
    recipe ? shownVersion(recipe) : null;

  const canApprove =
    recipe?.open_version?.can_approve ?? Boolean(recipe?.open_version && (pending.data ?? []).some((row) => row.version_id === recipe.open_version?.id && row.can_approve));

  const actions =
    recipe ? versionActions(recipe, { canUpdate, canApprove }) : [];

  const notFound =
    (query.error as { response?: { status?: number } } | null)?.response?.status === 404;

  const busy =
    step.isPending || newVersion.isPending || discard.isPending;

  const run =
    async (action: VersionAction) => {
      if (!recipe) return;

      try {
        if (action === "newVersion") await newVersion.mutateAsync(recipe.id);
        else if (ACTION_STEP[action] && recipe.open_version) await step.mutateAsync({ id: recipe.id, versionId: recipe.open_version.id, step: ACTION_STEP[action] });

        toast.success(t(`versions.done.${action}`));
      } catch (error) {
        showError(error);
      }
    };

  const bar =
    recipe && version ? (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-3">
        <span className="flex flex-wrap items-center gap-2 type-body-sm text-fg-secondary">
          <VersionBadge
            status={version.status}
            versionNo={version.version_no}
          />
          {version.submitted_at && version.status === "pending_approval" && t("versions.submittedAt", { time: formatDateTime(version.submitted_at, language) })}
          {version.approved_at && version.status === "approved" && t("versions.approvedAt", { time: formatDateTime(version.approved_at, language) })}
          {recipe.open_version && recipe.current_version && t("versions.currentIs", { no: recipe.current_version.version_no })}
        </span>
        <span className="flex flex-wrap gap-2">
          {actions.includes("newVersion") && (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => {
                void run("newVersion");
              }}
            >
              <Pencil
                aria-hidden="true"
                className="size-4"
              />
              {t("versions.actions.newVersion")}
            </Button>
          )}
          {actions.includes("discard") && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setSheet("discard")}
            >
              {t("versions.actions.discard")}
            </Button>
          )}
          {actions.includes("withdraw") && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => {
                void run("withdraw");
              }}
            >
              {t("versions.actions.withdraw")}
            </Button>
          )}
          {actions.includes("reject") && (
            <Button
              size="sm"
              variant="destructive-outline"
              disabled={busy}
              onClick={() => setSheet("reject")}
            >
              {t("approvals.reject")}
            </Button>
          )}
          {actions.includes("approve") && (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => {
                void run("approve");
              }}
            >
              {t("approvals.approve")}
            </Button>
          )}
          {actions.includes("submit") && (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => {
                void run("submit");
              }}
            >
              {t("versions.actions.submit")}
            </Button>
          )}
        </span>
      </div>
    ) : null;

  const editable =
    actions.includes("edit");

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : query.isPending ? "loading" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/recipes", label: t("detail.back") }}
        header={{
          title: recipe ? <bdi>{nameOf(recipe)}</bdi> : "",
          subtitle: recipe ? (
            <span className="flex flex-wrap items-center gap-2">
              <span>{t(`types.${recipe.recipe_type}`)}</span>
              <span aria-hidden="true">·</span>
              {recipe.recipe_type === "menu" && recipe.menu_item_id ? (
                <Link
                  to={`/menu/items/${recipe.menu_item_id}`}
                  className="text-brand-primary underline-offset-4 hover:underline"
                >
                  <bdi>{recipe.menu_item_name}</bdi>
                </Link>
              ) : (
                <bdi>{recipe.output_item_name}</bdi>
              )}
              <span aria-hidden="true">·</span>
              <bdi>{recipe.branch_name ?? t("list.headOffice")}</bdi>
            </span>
          ) : undefined,
          status: recipe ? <Badge variant={recipe.status === "active" ? "success" : "neutral"}>{t(`status.${recipe.status}`)}</Badge> : undefined,
          actions: recipe && canUpdate && recipe.status !== "archived" ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => setSheet("rename")}
              >
                {t("detail.rename")}
              </Button>
              {!recipe.branch_id && recipe.current_version && (
                <Button
                  variant="outline"
                  onClick={() => setSheet("copy")}
                >
                  <GitBranch
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("branch.copy")}
                </Button>
              )}
              {recipe.branch_id && (
                <Button
                  variant="outline"
                  onClick={() => setSheet("revert")}
                >
                  <Undo2
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("branch.revert")}
                </Button>
              )}
              <Button
                variant="destructive-outline"
                onClick={() => setSheet("archive")}
              >
                <Archive
                  aria-hidden="true"
                  className="size-4"
                />
                {t("detail.archive")}
              </Button>
            </div>
          ) : undefined,
        }}
        notices={
          recipe ? (
            <div className="space-y-3">
              {recipe.status === "archived" && <InfoBanner tone="warning" title={t("detail.archivedNotice")} />}
              {recipe.source_outdated && (
                <InfoBanner
                  tone="warning"
                  title={t("branch.outdated", { mine: recipe.source_version_no ?? "", latest: recipe.source_current_version_no ?? "" })}
                  description={t("branch.outdatedHint")}
                />
              )}
              {recipe.open_version?.rejection_reason && recipe.open_version.status === "draft" && (
                <InfoBanner
                  tone="warning"
                  title={t("versions.rejected")}
                  description={recipe.open_version.rejection_reason}
                />
              )}
              {recipe.status === "draft" && !recipe.open_version?.submitted_at && <InfoBanner tone="info" title={t("detail.newNeedsApproval")} />}
              {bar}
            </div>
          ) : undefined
        }
        tabsLabel={t("detail.tabsLabel")}
        tabs={[
          {
            value: "recipe",
            label: t("detail.tabs.recipe"),
            icon: <ClipboardList />,
            content: recipe && version ? (
              <RecipeVersionTab
                recipe={recipe}
                version={version}
                editable={editable}
              />
            ) : null,
          },
          {
            value: "cost",
            label: t("detail.tabs.cost"),
            icon: <Coins />,
            content: recipe ? <RecipeCostTab recipe={recipe} /> : null,
          },
          {
            value: "substitutes",
            label: t("detail.tabs.substitutes"),
            icon: <Repeat />,
            content: recipe ? <RecipeSubstitutesTab recipe={recipe} /> : null,
          },
          {
            value: "card",
            label: t("detail.tabs.card"),
            icon: <Image />,
            content: recipe ? <RecipeCardTab recipe={recipe} /> : null,
          },
          {
            value: "auto86",
            label: t("detail.tabs.auto86"),
            icon: <Zap />,
            hidden: recipe?.recipe_type !== "menu",
            content: recipe ? <RecipeAuto86Tab recipe={recipe} /> : null,
          },
          {
            value: "history",
            label: t("detail.tabs.history"),
            icon: <History />,
            content: recipe ? <RecipeHistoryTab recipe={recipe} /> : null,
          },
        ]}
      />

      {recipe && sheet === "rename" && (
        <RenameSheet
          recipe={recipe}
          isSubmitting={rename.isPending}
          onOpenChange={() => setSheet(null)}
          onSubmit={async (names) => {
            try {
              await rename.mutateAsync({ id: recipe.id, names });
              toast.success(t("detail.renamed"));
              setSheet(null);
            } catch (error) {
              showError(error);
            }
          }}
        />
      )}
      {recipe?.open_version && sheet === "reject" && (
        <TextSheet
          title={t("approvals.rejectTitle", { name: nameOf(recipe) })}
          label={t("approvals.reason")}
          submitLabel={t("approvals.reject")}
          destructive
          isSubmitting={step.isPending}
          onOpenChange={() => setSheet(null)}
          onSubmit={async (reason) => {
            try {
              await step.mutateAsync({ id: recipe.id, versionId: recipe.open_version?.id ?? "", step: "reject", reason });
              toast.success(t("versions.done.reject"));
              setSheet(null);
            } catch (error) {
              showError(error);
            }
          }}
        />
      )}
      {recipe && sheet === "copy" && (
        <BranchCopySheet
          recipe={recipe}
          onOpenChange={() => setSheet(null)}
        />
      )}
      {recipe && (sheet === "archive" || sheet === "revert" || sheet === "discard") && (
        <ConfirmDialog
          open
          onOpenChange={() => setSheet(null)}
          title={t(`detail.confirm.${sheet}.title`)}
          description={t(`detail.confirm.${sheet}.description`)}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(`detail.confirm.${sheet}.action`)}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            if (sheet === "archive") {
              await archive.mutateAsync(recipe.id);
              toast.success(t("detail.archived"));
            } else if (sheet === "revert") {
              const parent = await revert.mutateAsync(recipe.id);

              toast.success(t("branch.reverted"));
              navigate(`/recipes/${parent.id}`);
            } else if (recipe.open_version) {
              await discard.mutateAsync({ id: recipe.id, versionId: recipe.open_version.id });
              toast.success(t("versions.done.discard"));
            }
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
