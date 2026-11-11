import {
  useMemo,
  useState,
} from "react";

import {
  Tags,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Button,
  CheckboxList,
  EmptyState,
  FormField,
  InfoBanner,
  SectionCard,
  Select,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  ORG,
  useDimension,
  useDimensions,
  useDimensionTags,
  useOrgCostCenters,
  useSaveDimensionTags,
} from "./governance-api";

import {
  useOrgErrorToast,
} from "./governance-errors";

import {
  DIMENSION_TAG_ENTITIES,
  flattenTree,
  localName,
  replaceDimensionPick,
  sameIdSet,
  type DimensionTagEntity,
} from "./governance.logic";

import type {
  Dimension,
  OrgCostCenter,
} from "./governance-types";

import {
  BranchSelect,
  PageShell,
} from "./governance-ui";

import {
  useGt,
  useLanguage,
} from "./governance-hooks";

/*
 * One dimension's values as ticks.
 */
function DimensionPick({
  dimension,
  picked,
  disabled,
  onChange,
}: {
  dimension: Dimension;
  picked: string[];
  disabled: boolean;
  onChange: (valueIds: string[], next: string[]) => void;
}) {
  const { t } = useGt();
  const language = useLanguage();
  const query = useDimension(dimension.id);
  const values = useMemo(() => flattenTree(query.data?.values ?? dimension.values ?? [], "parent_value_id").filter((row) => row.is_active !== false), [query.data, dimension.values]);
  const ids = values.map((row) => row.id);

  return (
    <fieldset className="min-w-0 space-y-2 rounded-card border border-border bg-surface p-3">
      <legend className="px-1 type-body-sm font-semibold text-fg"><bdi>{localName(dimension, language)}</bdi></legend>
      {query.isPending && !dimension.values ? (
        <Skeleton className="h-16 w-full" />
      ) : values.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("dimensionTags.noValues")}</p>
      ) : (
        <CheckboxList
          aria-label={localName(dimension, language)}
          options={values.map((row) => ({ value: row.id, label: localName(row, language), disabled }))}
          value={picked.filter((id) => ids.includes(id))}
          onValueChange={(next) => onChange(ids, next)}
        />
      )}
    </fieldset>
  );
}

/*
 * ==========================================
 * DIMENSION TAGS — /organization/dimension-tags (N6 §4)
 * ==========================================
 *
 * GET / PUT /dimension-tags: pick a record
 * (a branch or a cost center), tick the
 * dimension values it carries, save the whole
 * set. Nothing technical is shown.
 */
export function DimensionTagsPage() {
  const { t } = useGt();
  const language = useLanguage();
  const showError = useOrgErrorToast();
  const canEdit = useCan(ORG.dimensionManage);
  const [entityType, setEntityType] = useState<DimensionTagEntity>("branch");
  const [branchId, setBranchId] = useState("");
  const [centerId, setCenterId] = useState("");
  const [draft, setDraft] = useState<{ key: string; ids: string[] } | null>(null);
  const centers = useOrgCostCenters({ tree: true });
  const centerRows = useMemo(() => flattenTree<OrgCostCenter>(centers.data ?? [], "parent_cost_center_id"), [centers.data]);
  const dimensions = useDimensions();
  const entityId = entityType === "branch" ? branchId : centerId;
  const current = useDimensionTags(entityType, entityId);
  const save = useSaveDimensionTags();
  const key = `${entityType}:${entityId}`;
  const saved = current.data ?? [];
  const picked = draft?.key === key ? draft.ids : saved;
  const dirty = Boolean(entityId) && current.isSuccess && !sameIdSet(picked, saved);
  const activeDimensions = (dimensions.data ?? []).filter((row) => row.is_active !== false);

  return (
    <PageShell
      title={t("dimensionTags.title")}
      description={t("dimensionTags.description")}
      actions={
        canEdit && entityId ? (
          <Button
            isLoading={save.isPending}
            disabled={!dirty}
            onClick={() => {
              void save
                .mutateAsync({ entity_type: entityType, entity_id: entityId, value_ids: picked })
                .then(() => {
                  setDraft(null);
                  toast.success(t("dimensionTags.saved"));
                })
                .catch(showError);
            }}
          >
            {t("common.save")}
          </Button>
        ) : undefined
      }
    >
      <SectionCard title={t("dimensionTags.record")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="dt-type" label={t("dimensionTags.entityType")}>
            <Select
              aria-label={t("dimensionTags.entityType")}
              dir={i18n.dir()}
              value={entityType}
              onValueChange={(next) => {
                setEntityType(next as DimensionTagEntity);
                setDraft(null);
              }}
              options={DIMENSION_TAG_ENTITIES.map((value) => ({ value, label: t(`dimensionTags.entities.${value}`) }))}
            />
          </FormField>
          {entityType === "branch" ? (
            <FormField id="dt-branch" label={t("common.branch")}>
              <BranchSelect
                value={branchId}
                onChange={(next) => {
                  setBranchId(next);
                  setDraft(null);
                }}
              />
            </FormField>
          ) : (
            <FormField id="dt-center" label={t("dimensionTags.entities.cost_center")}>
              <Select
                aria-label={t("dimensionTags.entities.cost_center")}
                dir={i18n.dir()}
                value={centerId}
                placeholder={t("dimensionTags.chooseCenter")}
                onValueChange={(next) => {
                  setCenterId(next);
                  setDraft(null);
                }}
                options={centerRows.map((row) => ({ value: row.id, label: localName(row, language) }))}
              />
            </FormField>
          )}
        </div>
      </SectionCard>

      {!entityId ? (
        <InfoBanner tone="neutral" title={t("dimensionTags.pickFirst")} />
      ) : dimensions.isPending || current.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : activeDimensions.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-8">
          <EmptyState
            icon={<Tags aria-hidden="true" />}
            title={t("dimensionTags.noDimensions")}
          />
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {activeDimensions.map((dimension) => (
            <DimensionPick
              key={dimension.id}
              dimension={dimension}
              picked={picked}
              disabled={!canEdit || save.isPending}
              onChange={(valueIds, next) => setDraft({ key, ids: replaceDimensionPick(picked, valueIds, next) })}
            />
          ))}
        </div>
      )}
    </PageShell>
  );
}
