import {
  useMemo,
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  BarChart3,
  Layers,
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
  useDeleteDimension,
  useDeleteDimensionValue,
  useDimension,
  useDimensions,
  useSaveDimension,
  useSaveDimensionValue,
} from "./governance-api";

import {
  useOrgErrorToast,
} from "./governance-errors";

import {
  COST_CENTER_MAX_DEPTH,
  allowedParents,
  depthOf,
  flattenTree,
  hiddenCode,
  localName,
  namedProblems,
  parentWithin,
  type NamedValues,
} from "./governance.logic";

import type {
  Dimension,
  DimensionValue,
} from "./governance-types";

import {
  NameFields,
  PageShell,
  TableState,
} from "./governance-ui";

import {
  useGt,
  useLanguage,
} from "./governance-hooks";

function DimensionSheet({ dimension, onClose }: { dimension: Dimension | null; onClose: () => void }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const save = useSaveDimension();
  const [values, setValues] = useState<NamedValues>({ name_ar: dimension?.name_ar ?? "", name_en: dimension?.name_en ?? "", description: dimension?.description ?? "" });
  const [tried, setTried] = useState(false);
  const problems = namedProblems(values);
  const set = (patch: Partial<NamedValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={dimension ? t("dimensions.edit") : t("dimensions.add")}
      description={t("dimensions.formHint")}
      submitLabel={dimension ? t("common.save") : t("dimensions.create")}
      isSubmitting={save.isPending}
      isDirty={Boolean(values.name_ar || values.name_en || values.description)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        const names = { name_ar: values.name_ar.trim(), name_en: values.name_en.trim() || (dimension ? null : undefined), description: values.description.trim() || (dimension ? null : undefined) };

        try {
          await save.mutateAsync({ id: dimension?.id, body: dimension ? names : { code: hiddenCode(values.name_en || values.name_ar, "DIM"), ...names } });
          toast.success(t("dimensions.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <NameFields idPrefix="dim-name" nameAr={values.name_ar} nameEn={values.name_en} onChange={set} errorAr={error("name_ar")} errorEn={error("name_en")} />
      <FormField id="dim-desc" label={t("common.description")} error={error("description")}>
        <Textarea id="dim-desc" rows={2} maxLength={500} value={values.description} onChange={(event) => set({ description: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function ValueSheet({
  dimensionId,
  value,
  parentId,
  rows,
  parents,
  onClose,
}: {
  dimensionId: string;
  value: DimensionValue | null;
  parentId: string;
  rows: DimensionValue[];
  parents: Map<string, string | null>;
  onClose: () => void;
}) {
  const { t } = useGt();
  const language = useLanguage();
  const showError = useOrgErrorToast();
  const save = useSaveDimensionValue();
  const [values, setValues] = useState<NamedValues>({ name_ar: value?.name_ar ?? "", name_en: value?.name_en ?? "", description: "" });
  const [parent, setParent] = useState(value ? value.parent_value_id ?? "" : parentId);
  const [tried, setTried] = useState(false);
  const problems = namedProblems(values);
  const set = (patch: Partial<NamedValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const options = allowedParents(rows, parents, value?.id ?? null, COST_CENTER_MAX_DEPTH);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={value ? t("dimensions.editValue") : t("dimensions.addValue")}
      submitLabel={value ? t("common.save") : t("dimensions.createValue")}
      isSubmitting={save.isPending}
      isDirty={Boolean(values.name_ar || values.name_en)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        const body = value
          ? { name_ar: values.name_ar.trim(), name_en: values.name_en.trim() || null, parent_value_id: parent || null }
          : { parent_value_id: parent || undefined, code: hiddenCode(values.name_en || values.name_ar, "DV"), name_ar: values.name_ar.trim(), name_en: values.name_en.trim() || undefined };

        try {
          await save.mutateAsync({ dimensionId, id: value?.id, body });
          toast.success(t("dimensions.valueSaved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="dv-parent" label={t("dimensions.parentValue")}>
        <Select
          aria-label={t("dimensions.parentValue")}
          dir={i18n.dir()}
          value={parent || "none"}
          onValueChange={(next) => setParent(next === "none" ? "" : next)}
          options={[{ value: "none", label: t("dimensions.topLevel") }, ...options.map((row) => ({ value: row.id, label: `${"— ".repeat(depthOf(parents, row.id) - 1)}${localName(row, language)}` }))]}
        />
      </FormField>
      <NameFields idPrefix="dv-name" nameAr={values.name_ar} nameEn={values.name_en} onChange={set} errorAr={error("name_ar")} errorEn={error("name_en")} />
    </FormSheet>
  );
}

function ValuesPanel({ dimension, canManage }: { dimension: Dimension; canManage: boolean }) {
  const { t } = useGt();
  const language = useLanguage();
  const query = useDimension(dimension.id);
  const remove = useDeleteDimensionValue();
  const showError = useOrgErrorToast();
  const [editing, setEditing] = useState<{ value: DimensionValue | null; parentId: string } | null>(null);
  const [deleting, setDeleting] = useState<DimensionValue | null>(null);
  const rows = useMemo(() => flattenTree(query.data?.values ?? dimension.values ?? [], "parent_value_id"), [query.data, dimension.values]);
  const parents = useMemo(() => parentWithin(rows, (row) => row.parent_value_id), [rows]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="type-section-title text-fg"><bdi>{localName(dimension, language)}</bdi></h2>
          {dimension.description && <p className="type-caption text-fg-secondary"><bdi>{dimension.description}</bdi></p>}
        </div>
        {canManage && (
          <Button variant="secondary" onClick={() => setEditing({ value: null, parentId: "" })}>
            <Plus aria-hidden="true" className="size-4" />
            {t("dimensions.addValue")}
          </Button>
        )}
      </div>
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("dimensions.noValues")} icon={<Layers aria-hidden="true" className="size-6" />}>
        <TreeList
          aria-label={localName(dimension, language)}
          nodes={rows.map((row) => ({
            id: row.id,
            parentId: parents.get(row.id) ?? null,
            content: <span className="font-medium text-fg"><bdi>{localName(row, language)}</bdi></span>,
            aside: canManage ? (
              <div className="flex gap-1">
                <IconButton variant="ghost" aria-label={t("dimensions.addChildValue")} icon={<Plus />} onClick={() => setEditing({ value: null, parentId: row.id })} />
                <IconButton variant="ghost" aria-label={t("dimensions.editValue")} icon={<Pencil />} onClick={() => setEditing({ value: row, parentId: "" })} />
                <IconButton variant="ghost" aria-label={t("dimensions.deleteValue")} icon={<Trash2 />} onClick={() => setDeleting(row)} />
              </div>
            ) : undefined,
          }))}
          collapsible={{
            defaultExpandedDepth: 2,
            expandLabel: (node) => t("common.expand", { name: localName(rows.find((row) => row.id === node.id), language) }),
            collapseLabel: (node) => t("common.collapse", { name: localName(rows.find((row) => row.id === node.id), language) }),
          }}
        />
      </TableState>

      {editing && <ValueSheet dimensionId={dimension.id} value={editing.value} parentId={editing.parentId} rows={rows} parents={parents} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={t("dimensions.deleteValue")}
          description={t("dimensions.deleteValueHint", { name: localName(deleting, language) })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("dimensions.deleteValue")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync({ dimensionId: dimension.id, id: deleting.id });
            toast.success(t("dimensions.valueDeleted"));
            setDeleting(null);
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

/*
 * ==========================================
 * DIMENSIONS — /organization/dimensions (N6 §4)
 * ==========================================
 *
 * Analysis dimensions (region, brand, …) and
 * their value trees. The plan caps how many
 * dimensions a restaurant may have
 * (ENTITLEMENT_EXCEEDED).
 */
export function DimensionsPage() {
  const navigate = useNavigate();
  const { t } = useGt();
  const language = useLanguage();
  const canManage = useCan(ORG.dimensionManage);
  const query = useDimensions();
  const remove = useDeleteDimension();
  const showError = useOrgErrorToast();
  const rows = query.data ?? [];
  const [selectedId, setSelectedId] = useState("");
  const [editing, setEditing] = useState<Dimension | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<Dimension | null>(null);
  const selected = rows.find((row) => row.id === selectedId) ?? rows[0];

  return (
    <PageShell
      title={t("dimensions.title")}
      description={t("dimensions.description")}
      actions={
        canManage ? (
          <Button onClick={() => setEditing(null)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("dimensions.add")}
          </Button>
        ) : undefined
      }
    >
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("dimensions.empty")} emptyHint={t("dimensions.emptyHint")} icon={<Layers aria-hidden="true" className="size-6" />}>
        <div className="grid gap-4 p-3 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
          <ul className="space-y-1" aria-label={t("dimensions.title")}>
            {rows.map((row) => {
              const active = row.id === selected?.id;

              return (
                <li key={row.id} className={`flex items-center gap-1 rounded-button ${active ? "bg-surface-muted" : ""}`}>
                  <button type="button" aria-pressed={active} onClick={() => setSelectedId(row.id)} className="min-w-0 flex-1 truncate px-3 py-2 text-start type-body-sm font-medium text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded-button">
                    <bdi>{localName(row, language)}</bdi>
                  </button>
                  <IconButton variant="ghost" aria-label={t("dimensionReport.open", { name: localName(row, language) })} icon={<BarChart3 />} onClick={() => navigate(`/organization/dimension-report?dimension=${row.id}`)} />
                  {canManage && <IconButton variant="ghost" aria-label={t("dimensions.edit")} icon={<Pencil />} onClick={() => setEditing(row)} />}
                  {canManage && <IconButton variant="ghost" aria-label={t("dimensions.delete")} icon={<Trash2 />} onClick={() => setDeleting(row)} />}
                </li>
              );
            })}
          </ul>
          {selected && <ValuesPanel key={selected.id} dimension={selected} canManage={canManage} />}
        </div>
      </TableState>

      {editing !== undefined && <DimensionSheet dimension={editing} onClose={() => setEditing(undefined)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={t("dimensions.delete")}
          description={t("dimensions.deleteHint", { name: localName(deleting, language) })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("dimensions.delete")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.success(t("dimensions.deleted"));
            setDeleting(null);
          }}
          onConfirmError={showError}
        />
      )}
    </PageShell>
  );
}
