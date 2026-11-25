import {
  useMemo,
  useState,
} from "react";

import {
  Link,
} from "react-router-dom";

import {
  BarChart3,
  Network,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  ConfirmDialog,
  FormField,
  IconButton,
  Select,
  Textarea,
  TreeList,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ORG,
  useDeleteCostCenter,
  useOrgCostCenters,
  useSaveCostCenter,
} from "./governance-api";

import {
  errorCodeOf,
  useOrgErrorToast,
} from "./governance-errors";

import {
  COST_CENTER_MAX_DEPTH,
  allowedParents,
  costCenterBody,
  costCenterProblems,
  depthOf,
  flattenTree,
  hiddenCode,
  localName,
  parentWithin,
  type CostCenterValues,
} from "./governance.logic";

import type {
  OrgCostCenter,
} from "./governance-types";

import {
  BranchSelect,
  FilterBox,
  NameFields,
  PageShell,
  TableState,
  ToneBadge,
} from "./governance-ui";

import {
  useBranchNames,
  useGt,
  useLanguage,
} from "./governance-hooks";

function CostCenterSheet({
  center,
  parentId,
  branchId,
  rows,
  parents,
  onClose,
}: {
  center: OrgCostCenter | null;
  parentId: string;
  branchId: string;
  rows: OrgCostCenter[];
  parents: Map<string, string | null>;
  onClose: () => void;
}) {
  const { t } = useGt();
  const language = useLanguage();
  const showError = useOrgErrorToast();
  const save = useSaveCostCenter();
  const [values, setValues] = useState<CostCenterValues>({
    branch_id: center?.branch_id ?? branchId,
    parent_cost_center_id: center ? center.parent_cost_center_id ?? "" : parentId,
    name_ar: center?.name_ar ?? "",
    name_en: center?.name_en ?? "",
    description: center?.description ?? "",
  });
  const [tried, setTried] = useState(false);
  const problems = costCenterProblems(values);
  const set = (patch: Partial<CostCenterValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const options = allowedParents(rows.filter((row) => row.branch_id === values.branch_id), parents, center?.id ?? null, COST_CENTER_MAX_DEPTH);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={center ? t("costCenters.edit") : t("costCenters.add")}
      description={t("costCenters.formHint", { max: COST_CENTER_MAX_DEPTH })}
      submitLabel={center ? t("common.save") : t("costCenters.create")}
      isSubmitting={save.isPending}
      isDirty={Boolean(values.name_ar || values.name_en || values.description)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        const body = costCenterBody(values, center, hiddenCode(values.name_en || values.name_ar, "CC"));

        if (center && !Object.keys(body).length) {
          onClose();

          return;
        }

        try {
          await save.mutateAsync({ id: center?.id, body });
          toast.success(t("costCenters.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      {!center && (
        <FormField id="cc-branch" label={t("common.branch")} required error={error("branch_id")}>
          <BranchSelect value={values.branch_id} onChange={(id) => set({ branch_id: id, parent_cost_center_id: "" })} invalid={Boolean(error("branch_id"))} />
        </FormField>
      )}
      <FormField id="cc-parent" label={t("costCenters.parent")} description={t("costCenters.parentHint")}>
        <Select
          aria-label={t("costCenters.parent")}
          dir={i18n.dir()}
          value={values.parent_cost_center_id || "none"}
          onValueChange={(value) => set({ parent_cost_center_id: value === "none" ? "" : value })}
          options={[{ value: "none", label: t("costCenters.topLevel") }, ...options.map((row) => ({ value: row.id, label: `${"— ".repeat(depthOf(parents, row.id) - 1)}${localName(row, language)}` }))]}
        />
      </FormField>
      <NameFields idPrefix="cc-name" nameAr={values.name_ar} nameEn={values.name_en} onChange={set} errorAr={error("name_ar")} errorEn={error("name_en")} />
      <FormField id="cc-desc" label={t("common.description")} error={error("description")}>
        <Textarea id="cc-desc" rows={2} maxLength={500} value={values.description} onChange={(event) => set({ description: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * COST CENTERS — /organization/cost-centers (N6 §3)
 * ==========================================
 *
 * The organisation's cost-center tree per
 * branch (up to 8 levels). Accounting (N7)
 * reads the same centers; codes are made
 * from the name and never shown.
 */
export function OrgCostCentersPage() {
  const { t } = useGt();
  const language = useLanguage();
  const canManage = useCan(ORG.costCenterManage);
  const canSeeAccounting = useCan("acc.cost_center.view");
  const branches = useBranchNames();
  const remove = useDeleteCostCenter();
  const showError = useOrgErrorToast();
  const [branch, setBranch] = useState("");
  const [status, setStatus] = useState("all");
  const [editing, setEditing] = useState<{ center: OrgCostCenter | null; parentId: string } | null>(null);
  const [deleting, setDeleting] = useState<OrgCostCenter | null>(null);
  const query = useOrgCostCenters({ branch_id: branch || undefined, status: status === "all" ? undefined : status });
  const rows = useMemo(() => flattenTree(query.data ?? [], "parent_cost_center_id"), [query.data]);
  const parents = useMemo(() => parentWithin(rows, (row) => row.parent_cost_center_id), [rows]);

  const nodes = rows.map((row) => ({
    id: row.id,
    parentId: parents.get(row.id) ?? null,
    content: (
      <div className="min-w-0">
        <span className="font-medium text-fg"><bdi>{localName(row, language)}</bdi></span>
        <p className="type-caption text-fg-secondary">
          {!branch && <bdi>{branches.nameOf(row.branch_id)}</bdi>}
          {!branch && row.description ? " · " : null}
          {row.description && <bdi>{row.description}</bdi>}
        </p>
      </div>
    ),
    aside: (
      <div className="flex items-center gap-1">
        {row.status && row.status !== "active" && <ToneBadge tone="neutral">{t(`common.statuses.${row.status}`, { defaultValue: row.status })}</ToneBadge>}
        {canManage && depthOf(parents, row.id) < COST_CENTER_MAX_DEPTH && <IconButton variant="ghost" aria-label={t("costCenters.addChild")} icon={<Plus />} onClick={() => setEditing({ center: null, parentId: row.id })} />}
        {canManage && <IconButton variant="ghost" aria-label={t("costCenters.edit")} icon={<Pencil />} onClick={() => setEditing({ center: row, parentId: "" })} />}
        {canManage && <IconButton variant="ghost" aria-label={t("costCenters.delete")} icon={<Trash2 />} onClick={() => setDeleting(row)} />}
      </div>
    ),
  }));

  return (
    <PageShell
      title={t("costCenters.title")}
      description={t("costCenters.description")}
      actions={
        canManage || canSeeAccounting ? (
          <div className="flex flex-wrap gap-2">
            {/*
              * The same centers in Accounting, where
              * their figures and report live.
              */}
            {canSeeAccounting && (
              <Link to="/accounting/cost-centers" className={buttonVariants({ variant: "outline" })}>
                <BarChart3 aria-hidden="true" className="size-4" />
                {t("costCenters.reportButton")}
              </Link>
            )}
            {canManage && (
              <Button onClick={() => setEditing({ center: null, parentId: "" })}>
                <Plus aria-hidden="true" className="size-4" />
                {t("costCenters.add")}
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <FilterBox wide><BranchSelect value={branch} onChange={setBranch} withAll /></FilterBox>
        <FilterBox>
          <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={setStatus} options={[{ value: "all", label: t("common.all") }, { value: "active", label: t("common.statuses.active") }, { value: "inactive", label: t("common.statuses.inactive") }]} />
        </FilterBox>
      </div>
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("costCenters.empty")} emptyHint={t("costCenters.emptyHint")} icon={<Network aria-hidden="true" className="size-6" />}>
        <TreeList
          aria-label={t("costCenters.title")}
          nodes={nodes}
          collapsible={{
            defaultExpandedDepth: 3,
            expandLabel: (node) => t("common.expand", { name: localName(rows.find((row) => row.id === node.id), language) }),
            collapseLabel: (node) => t("common.collapse", { name: localName(rows.find((row) => row.id === node.id), language) }),
          }}
        />
      </TableState>

      {editing && <CostCenterSheet center={editing.center} parentId={editing.parentId} branchId={branch || (editing.parentId ? rows.find((row) => row.id === editing.parentId)?.branch_id ?? "" : "")} rows={rows} parents={parents} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={t("costCenters.delete")}
          description={t("costCenters.deleteHint", { name: localName(deleting, language) })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("costCenters.delete")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.success(t("costCenters.deleted"));
            setDeleting(null);
          }}
          onConfirmError={(failure) => {
            if (errorCodeOf(failure) === "COST_CENTER_IN_USE") toast.error(t("costCenters.inUse"));
            else showError(failure);
          }}
        />
      )}
    </PageShell>
  );
}
