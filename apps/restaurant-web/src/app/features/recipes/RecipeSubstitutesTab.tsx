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
  Badge,
  Button,
  FormField,
  IconButton,
  Input,
  Select,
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
  Section,
} from "../menu/menu-ui";

import {
  RCP,
  useAddSubstitute,
  useSubstituteStep,
  useSubstitutes,
  type RecipeDetail,
  type Substitute,
} from "./recipes-common";

import {
  isPositive,
  plainQty,
  shownVersion,
  toNum,
} from "./recipes-logic";

import {
  IngredientPicker,
} from "./recipes-ui";

const TONE = { approved: "success", pending_approval: "warning", rejected: "danger" } as const;

function AddSheet({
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

  const showError =
    useErrorToast();

  const add =
    useAddSubstitute();

  const lines =
    shownVersion(recipe)?.ingredients ?? [];

  const [
    original,
    setOriginal,
  ] =
    useState("");

  const [
    substitute,
    setSubstitute,
  ] =
    useState<{ id: string; name: string } | null>(null);

  const [
    ratio,
    setRatio,
  ] =
    useState("1");

  const [
    notes,
    setNotes,
  ] =
    useState("");

  const [
    tried,
    setTried,
  ] =
    useState(false);

  const problems = {
    original: !original ? "errors.original" : undefined,
    substitute: !substitute ? "errors.item" : substitute.id === original ? "errors.sameItem" : undefined,
    ratio: !isPositive(ratio) ? "errors.positive" : undefined,
  };

  const shown =
    (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key]) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("substitutes.addTitle")}
      description={t("substitutes.addHint")}
      submitLabel={t("substitutes.add")}
      isSubmitting={add.isPending}
      isDirty={Boolean(original || substitute)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.values(problems).some(Boolean)) return;

        try {
          const row = await add.mutateAsync({ id: recipe.id, body: { original_item_id: original, substitute_item_id: substitute?.id, conversion_ratio: toNum(ratio), ...(notes.trim() ? { notes: notes.trim() } : {}) } });

          toast.success(t(row.status === "approved" ? "substitutes.addedApproved" : "substitutes.addedPending"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField
        id="sub-original"
        label={t("substitutes.original")}
        required
        error={shown("original")}
      >
        <Select
          aria-label={t("substitutes.original")}
          dir={i18n.dir()}
          value={original}
          placeholder={t("substitutes.chooseOriginal")}
          onValueChange={setOriginal}
          options={[...new Map(lines.map((line) => [line.inventory_item_id, line.item_name])).entries()].map(([value, label]) => ({ value, label }))}
        />
      </FormField>
      <FormField
        id="sub-item"
        label={t("substitutes.substitute")}
        required
        error={shown("substitute")}
      >
        <IngredientPicker
          id="sub-item"
          value={substitute?.id ?? ""}
          selectedLabel={substitute?.name}
          onPick={(row) => setSubstitute({ id: row.id, name: row.name })}
        />
      </FormField>
      <FormField
        id="sub-ratio"
        label={t("substitutes.ratio")}
        description={t("substitutes.ratioHint")}
        error={shown("ratio")}
      >
        <Input
          id="sub-ratio"
          inputMode="decimal"
          dir="ltr"
          value={ratio}
          onChange={(event) => setRatio(event.target.value)}
        />
      </FormField>
      <FormField
        id="sub-notes"
        label={t("ingredients.notes")}
      >
        <Input
          id="sub-notes"
          maxLength={300}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </FormField>
    </FormSheet>
  );
}

function RejectSheet({
  recipeId,
  row,
  onOpenChange,
}: {
  recipeId: string;
  row: Substitute;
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

  const step =
    useSubstituteStep();

  const [
    reason,
    setReason,
  ] =
    useState("");

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("substitutes.rejectTitle", { name: row.substitute_item_name })}
      submitLabel={t("approvals.reject")}
      submitVariant="destructive"
      submitDisabled={!reason.trim()}
      isSubmitting={step.isPending}
      isDirty={Boolean(reason)}
      size="sm"
      onSubmit={async () => {
        try {
          await step.mutateAsync({ id: recipeId, substituteId: row.id, step: "reject", reason: reason.trim() });
          toast.success(t("substitutes.rejected"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField
        id="sub-reject"
        label={t("approvals.reason")}
        required
      >
        <Input
          id="sub-reject"
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * RECIPE — SUBSTITUTES (§10, v1.5 §3.5)
 * ==========================================
 *
 * What the kitchen may use when an ingredient
 * runs out. One that costs too much more waits
 * for an approver; only approved ones are used.
 */
export function RecipeSubstitutesTab({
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

  const showError =
    useErrorToast();

  const canUpdate =
    useCan(RCP.update);

  const query =
    useSubstitutes(recipe.id);

  const step =
    useSubstituteStep();

  const [
    adding,
    setAdding,
  ] =
    useState(false);

  const [
    rejecting,
    setRejecting,
  ] =
    useState<Substitute | null>(null);

  const run =
    (row: Substitute, action: "approve" | "delete") =>
      void step
        .mutateAsync({ id: recipe.id, substituteId: row.id, step: action })
        .then(() => toast.success(t(action === "approve" ? "substitutes.approved" : "substitutes.removed")))
        .catch(showError);

  const editable =
    canUpdate && recipe.status !== "archived";

  return (
    <Section
      title={t("substitutes.title")}
      description={t("substitutes.hint")}
      aside={
        editable ? (
          <Button
            size="sm"
            variant="outline"
            disabled={!(shownVersion(recipe)?.ingredients.length)}
            onClick={() => setAdding(true)}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("substitutes.add")}
          </Button>
        ) : undefined
      }
    >
      {query.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : query.isError ? (
        <QueryErrorState
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : query.data.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("substitutes.none")}</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("substitutes.original")}</TableHead>
                <TableHead>{t("substitutes.substitute")}</TableHead>
                <TableHead>{t("substitutes.ratio")}</TableHead>
                <TableHead>{t("substitutes.costChange")}</TableHead>
                <TableHead>{t("list.status")}</TableHead>
                <TableHead>{t("common.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><bdi>{row.original_item_name}</bdi></TableCell>
                  <TableCell>
                    <bdi className="font-semibold text-fg">{row.substitute_item_name}</bdi>
                    {row.rejection_reason && <span className="block type-caption text-danger">{t("approvals.reasonIs", { reason: row.rejection_reason })}</span>}
                  </TableCell>
                  <TableCell dir="ltr" className="text-end">{plainQty(row.conversion_ratio)}</TableCell>
                  <TableCell>
                    {row.cost_delta_pct === null ? (
                      <span className="text-fg-muted">{t("substitutes.noCompare")}</span>
                    ) : (
                      <Badge variant={Number(row.cost_delta_pct) > 0 ? "warning" : "success"}>{t("substitutes.delta", { pct: `${Number(row.cost_delta_pct) > 0 ? "+" : ""}${Number(row.cost_delta_pct).toFixed(1)}` })}</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={TONE[row.status]}>{t(`substitutes.status.${row.status}`)}</Badge>
                    {row.status === "approved" && !row.approved_by && <span className="block type-caption text-fg-secondary">{t("substitutes.autoApproved")}</span>}
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1">
                      {row.status === "pending_approval" && row.can_approve !== false && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={step.isPending}
                            onClick={() => run(row, "approve")}
                          >
                            {t("approvals.approve")}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setRejecting(row)}
                          >
                            {t("approvals.reject")}
                          </Button>
                        </>
                      )}
                      {editable && (
                        <IconButton
                          variant="ghost"
                          aria-label={t("substitutes.remove", { name: row.substitute_item_name })}
                          icon={<Trash2 />}
                          disabled={step.isPending}
                          onClick={() => run(row, "delete")}
                        />
                      )}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {adding && (
        <AddSheet
          recipe={recipe}
          onOpenChange={() => setAdding(false)}
        />
      )}
      {rejecting && (
        <RejectSheet
          recipeId={recipe.id}
          row={rejecting}
          onOpenChange={() => setRejecting(null)}
        />
      )}
    </Section>
  );
}
