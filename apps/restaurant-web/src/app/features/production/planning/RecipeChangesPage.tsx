import {
  useState,
} from "react";

import {
  Plus,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  PageHeader,
  toast,
} from "@onsetway/ui";

import {
  useRecipe,
  useRecipeName,
  useRecipes,
} from "../../recipes/recipes-common";

import {
  FilterRow,
  FilterSelect,
  Pill,
  QueryBlock,
  RowsTable,
  SpecSheet,
} from "../kit/kit";

import {
  PPL,
  PROPOSALS,
  ppl,
  type Proposal,
} from "./ppl-common";

import {
  proposalTone,
  type ProposalStatus,
} from "./ppl-logic";

const PROPOSAL_STATUSES: ProposalStatus[] = ["draft", "cost_evaluated", "trial_documented", "chef_review", "cfo_review", "approved", "scheduled", "published", "rolled_back", "rejected", "cancelled"];

/*
 * A proposal ties a recipe to the draft
 * version the chef made in the recipe screen.
 */
function NewProposalSheet({ onOpenChange }: { onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/production");
  const navigate = useNavigate();
  const nameOf = useRecipeName();
  const recipes = useRecipes({ status: "active" });
  const [recipeId, setRecipeId] = useState("");
  const recipe = useRecipe(recipeId);
  const draft = recipe.data?.open_version?.status === "draft" ? recipe.data.open_version : null;
  const send = ppl.useAreaSend<Proposal>();

  return (
    <SpecSheet
      title={t("changes.new")}
      description={t("changes.newHint")}
      specs={[
        { key: "recipe_id", label: t("orders.recipe"), kind: "select", required: true, options: (recipes.data ?? []).map((row) => ({ value: row.id, label: nameOf(row) })) },
        { key: "rationale", label: t("changes.rationale"), kind: "textarea", required: true, minLength: 3 },
        { key: "yield_impact_note", label: t("changes.yieldImpact"), kind: "textarea" },
      ]}
      onValuesChange={(values) => setRecipeId(values.recipe_id ?? "")}
      extra={(values) => {
        if (!values.recipe_id || recipe.isPending) return null;

        return draft ? <InfoBanner title={t("changes.draftFound", { no: draft.version_no })} /> : <InfoBanner tone="warning" title={t("changes.noDraft")} />;
      }}
      onSubmit={async (values) => {
        if (!draft) throw new Error("no draft");

        try {
          const proposal = await send.mutateAsync({ path: PROPOSALS, body: { recipe_id: values.recipe_id, proposed_version_id: draft.id, rationale: values.rationale.trim(), ...(values.yield_impact_note?.trim() ? { yield_impact_note: values.yield_impact_note.trim() } : {}) } });

          if (proposal?.id) navigate(`/production/recipe-changes/${proposal.id}`);
        } catch (error) {
          const api = toApiError(error);
          const existing = (api.data as { existing_proposal_id?: string } | undefined)?.existing_proposal_id;

          if (api.code === "CHANGE_CYCLE_IN_PROGRESS" && existing) {
            toast.info(t("changes.inProgress"));
            navigate(`/production/recipe-changes/${existing}`);

            return;
          }

          throw error;
        }
      }}
      onOpenChange={onOpenChange}
    />
  );
}

/*
 * ==========================================
 * RECIPE CHANGES — /production/recipe-changes (K3 §7)
 * ==========================================
 */
export function RecipeChangesPage() {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const nameOf = useRecipeName();
  const canManage = useCan(PPL.changeManage);
  const [status, setStatus] = useState("");
  const [making, setMaking] = useState(false);
  const query = ppl.useAreaList<Proposal>(["proposals", status], PROPOSALS, { status: status || undefined });
  const rows = query.data ?? [];

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("changes.title")}
        description={t("changes.description")}
        actions={
          canManage ? (
            <Button onClick={() => setMaking(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("changes.new")}
            </Button>
          ) : undefined
        }
      />
      <FilterRow>
        <FilterSelect
          label={t("orders.status")}
          value={status}
          options={PROPOSAL_STATUSES.map((value) => ({ value, label: t(`changes.statuses.${value}`) }))}
          onChange={setStatus}
        />
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("changes.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            {
              key: "recipe",
              label: t("orders.recipe"),
              render: (row) => (
                <Link
                  to={`/production/recipe-changes/${row.id}`}
                  className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"
                >
                  <bdi>{nameOf(row)}</bdi>
                </Link>
              ),
            },
            { key: "version", label: t("changes.version"), render: (row) => (row.proposed_version_no ? t("changes.versionNo", { no: row.proposed_version_no }) : "—") },
            { key: "status", label: t("orders.status"), render: (row) => <Pill tone={proposalTone(row.status)}>{t(`changes.statuses.${row.status}`)}</Pill> },
            { key: "by", label: t("changes.by"), render: (row) => <bdi>{row.created_by_name ?? "—"}</bdi> },
            { key: "when", label: t("orders.created"), render: (row) => (row.created_at ? formatDateTime(row.created_at, language) : "—") },
          ]}
        />
      </QueryBlock>
      {making && <NewProposalSheet onOpenChange={() => setMaking(false)} />}
    </section>
  );
}
