import {
  useState,
} from "react";

import {
  ClipboardCheck,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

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
  money4,
} from "./recipes-logic";

import {
  formatMenuPrice,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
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
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useMenuSettings,
} from "../menu/menu-common";

import {
  Section,
} from "../menu/menu-ui";

import {
  CompareView,
} from "./RecipeHistoryTab";

import {
  TextSheet,
} from "./RecipeDetailPage";

import {
  useCompareVersions,
  useCostComparison,
  usePendingApprovals,
  useRecipe,
  useVersionStep,
  type PendingApproval,
  type RecipeCost,
  useRecipeName,
} from "./recipes-common";

import {
  LevelBadge,
} from "./recipes-ui";

function CostColumn({
  title,
  cost,
  currency,
}: {
  title: string;
  cost: RecipeCost | null;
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

  return (
    <div className="space-y-2 rounded-card border border-border p-3">
      <p className="type-caption text-fg-secondary">{title}</p>
      {cost ? (
        <>
          <p className="type-section-title">{formatMenuPrice(money4(cost.cost_per_unit), currency, language)}</p>
          {!cost.cost_complete && <Badge variant="warning">{t("cost.noCost")}</Badge>}
          <ul className="space-y-1 type-caption">
            {(cost.food_cost ?? []).map((row) => (
              <li
                key={row.channel}
                className="flex items-center justify-between gap-2"
              >
                <span>{t(`channels.${row.channel}`, { defaultValue: row.channel })}</span>
                <LevelBadge
                  level={row.level}
                  pct={row.food_cost_pct}
                />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="type-body-sm text-fg-secondary">{t("approvals.noCurrent")}</p>
      )}
    </div>
  );
}

/*
 * Before approving: cost now and after, and what
 * the version changed.
 */
function ReviewSheet({
  row,
  onOpenChange,
}: {
  row: PendingApproval;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const nameOf =
    useRecipeName();

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const settings =
    useMenuSettings();

  const recipe =
    useRecipe(row.recipe_id);

  const cost =
    useCostComparison(row.recipe_id);

  const compare =
    useCompareVersions(row.recipe_id, recipe.data?.current_version?.id ?? "", row.version_id);

  const step =
    useVersionStep();

  const [
    rejecting,
    setRejecting,
  ] =
    useState(false);

  const currency =
    cost.data?.proposed?.currency_code ?? settings.data?.base_currency ?? "";

  const diff =
    cost.data?.cost_per_unit_diff_pct;

  return (
    <>
      <FormSheet
        open
        onOpenChange={onOpenChange}
        title={t("approvals.reviewTitle", { name: nameOf(row), no: row.version_no })}
        description={t("approvals.submittedBy", { name: row.submitted_by_name, time: formatDateTime(row.submitted_at, language) })}
        submitLabel={t("approvals.approve")}
        submitDisabled={!row.can_approve}
        isSubmitting={step.isPending}
        isDirty={false}
        size="lg"
        onSubmit={async () => {
          try {
            await step.mutateAsync({ id: row.recipe_id, versionId: row.version_id, step: "approve" });
            toast.success(t("versions.done.approve"));
            onOpenChange();
          } catch (error) {
            showError(error);
          }
        }}
      >
        {!row.can_approve && <p className="type-body-sm text-fg-secondary">{t("approvals.cannotApprove")}</p>}

        <Section
          title={t("approvals.costTitle")}
          description={diff ? t("approvals.costDiff", { pct: `${Number(diff) > 0 ? "+" : ""}${Number(diff).toFixed(1)}` }) : undefined}
        >
          {cost.isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : cost.isError ? (
            <QueryErrorState
              error={cost.error}
              onRetry={() => {
                void cost.refetch();
              }}
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <CostColumn
                title={t("approvals.before")}
                cost={cost.data.current}
                currency={currency}
              />
              <CostColumn
                title={t("approvals.after")}
                cost={cost.data.proposed}
                currency={currency}
              />
            </div>
          )}
        </Section>

        <Section title={t("approvals.changesTitle")}>
          {row.is_new_recipe || !recipe.data?.current_version ? (
            <p className="type-body-sm text-fg-secondary">{t("approvals.newRecipe")}</p>
          ) : compare.isPending ? (
            <Skeleton className="h-24 w-full" />
          ) : compare.isError ? (
            <QueryErrorState
              error={compare.error}
              onRetry={() => {
                void compare.refetch();
              }}
            />
          ) : (
            <CompareView compare={compare.data} />
          )}
        </Section>

        <div className="flex flex-wrap justify-between gap-2">
          <Link
            to={`/recipes/${row.recipe_id}`}
            className="type-body-sm text-brand-primary underline-offset-4 hover:underline"
          >
            {t("approvals.openRecipe")}
          </Link>
          {row.can_approve && (
            <Button
              variant="destructive-outline"
              onClick={() => setRejecting(true)}
            >
              {t("approvals.reject")}
            </Button>
          )}
        </div>
      </FormSheet>

      {rejecting && (
        <TextSheet
          title={t("approvals.rejectTitle", { name: nameOf(row) })}
          label={t("approvals.reason")}
          submitLabel={t("approvals.reject")}
          destructive
          isSubmitting={step.isPending}
          onOpenChange={() => setRejecting(false)}
          onSubmit={async (reason) => {
            try {
              await step.mutateAsync({ id: row.recipe_id, versionId: row.version_id, step: "reject", reason });
              toast.success(t("versions.done.reject"));
              setRejecting(false);
              onOpenChange();
            } catch (error) {
              showError(error);
            }
          }}
        />
      )}
    </>
  );
}

/*
 * ==========================================
 * RECIPE APPROVALS — /recipes/approvals (§5)
 * ==========================================
 *
 * Every version waiting. Only an approver who
 * didn't send it gets the buttons.
 */
export function RecipeApprovalsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const nameOf =
    useRecipeName();

  const language =
    i18n.resolvedLanguage ?? "en";

  const query =
    usePendingApprovals();

  const [
    reviewing,
    setReviewing,
  ] =
    useState<PendingApproval | null>(null);

  const rows =
    query.data ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("approvals.title")}
        description={t("approvals.description")}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={false}
        onClearFilters={() => undefined}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <ClipboardCheck
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("approvals.empty"),
          description: t("approvals.emptyHint"),
        }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("list.name")}</TableHead>
                <TableHead>{t("list.type")}</TableHead>
                <TableHead>{t("list.scope")}</TableHead>
                <TableHead>{t("approvals.sentBy")}</TableHead>
                <TableHead>{t("common.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.version_id}>
                  <TableCell>
                    <bdi className="font-semibold text-fg">{nameOf(row)}</bdi>
                    <span className="block type-caption text-fg-secondary">{row.is_new_recipe ? t("approvals.isNew") : t("versions.number", { no: row.version_no })}</span>
                  </TableCell>
                  <TableCell>{t(`types.${row.recipe_type}`)}</TableCell>
                  <TableCell><bdi>{row.branch_name ?? t("list.headOffice")}</bdi></TableCell>
                  <TableCell>
                    <bdi>{row.submitted_by_name}</bdi>
                    <span className="block type-caption text-fg-secondary">{formatDateTime(row.submitted_at, language)}</span>
                  </TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant={row.can_approve ? "primary" : "outline"}
                      onClick={() => setReviewing(row)}
                    >
                      {row.can_approve ? t("approvals.review") : t("approvals.view")}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {reviewing && (
        <ReviewSheet
          row={reviewing}
          onOpenChange={() => setReviewing(null)}
        />
      )}
    </>
  );
}
