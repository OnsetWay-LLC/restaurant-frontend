import {
  useState,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Select,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useN7ErrorToast,
} from "../n7-errors";

import {
  useCostCenterNames,
  useEntryTags,
  useSaveEntryTags,
} from "./cost-centers.api";

import {
  tagBody,
} from "./cost-centers.logic";

import type {
  EntryTag,
} from "./cost-centers.types";

export interface TagLine {
  line_no: number;
  label: string;
}

/*
 * ==========================================
 * TAG AN ENTRY'S LINES (N7 §4, PUT /tags)
 * ==========================================
 *
 * A cost center (or none) and up to two free
 * dimensions and a project per line. Posted
 * entries don't change: tags live beside them
 * with a change log. Closed period → 409
 * PERIOD_CLOSED; a reversed entry → 409
 * ENTRY_REVERSED. `lines` = the lines to
 * show (all of the entry, or one).
 */
export function CostCenterTagsSheet({
  entryId,
  lines,
  onClose,
}: {
  entryId: string;
  lines: readonly TagLine[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const showError = useN7ErrorToast();
  const centers = useCostCenterNames();
  const current = useEntryTags(entryId);
  const save = useSaveEntryTags();
  const [edits, setEdits] = useState<Record<number, Partial<EntryTag>>>({});
  const tags: EntryTag[] | null = current.data
    ? lines.map((line) => {
        const found = current.data.find((tag) => tag.line_no === line.line_no);

        return { line_no: line.line_no, cost_center_id: found?.cost_center_id ?? null, dimension_1: found?.dimension_1 ?? "", dimension_2: found?.dimension_2 ?? "", project_code: found?.project_code ?? "", ...edits[line.line_no] };
      })
    : null;

  const update = (lineNo: number, patch: Partial<EntryTag>) => setEdits((current) => ({ ...current, [lineNo]: { ...current[lineNo], ...patch } }));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("costCenters.tags.title")}
      description={t("costCenters.tags.hint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={Object.keys(edits).length > 0}
      size="md"
      onSubmit={async () => {
        if (!tags) return;

        try {
          await save.mutateAsync(tagBody(entryId, tags));
          toast.success(t("costCenters.tags.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      {!tags ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        tags.map((tag) => {
          const line = lines.find((row) => row.line_no === tag.line_no);

          return (
            <fieldset key={tag.line_no} className="space-y-3 rounded-input border border-border p-3">
              <legend className="px-1 type-body-sm font-semibold text-fg"><bdi>{line?.label ?? "—"}</bdi></legend>
              <FormField id={`tag-${tag.line_no}-cc`} label={t("costCenters.center")} className="gap-1">
                <Select aria-label={t("costCenters.center")} dir={i18n.dir()} value={tag.cost_center_id || "none"} onValueChange={(next) => update(tag.line_no, { cost_center_id: next === "none" ? null : next })} options={[{ value: "none", label: t("costCenters.none") }, ...centers.options()]} />
              </FormField>
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField id={`tag-${tag.line_no}-d1`} label={t("costCenters.tags.dimension1")} className="gap-1">
                  <Input id={`tag-${tag.line_no}-d1`} maxLength={60} value={tag.dimension_1 ?? ""} onChange={(event) => update(tag.line_no, { dimension_1: event.target.value })} />
                </FormField>
                <FormField id={`tag-${tag.line_no}-d2`} label={t("costCenters.tags.dimension2")} className="gap-1">
                  <Input id={`tag-${tag.line_no}-d2`} maxLength={60} value={tag.dimension_2 ?? ""} onChange={(event) => update(tag.line_no, { dimension_2: event.target.value })} />
                </FormField>
                <FormField id={`tag-${tag.line_no}-pr`} label={t("costCenters.tags.project")} className="gap-1">
                  <Input id={`tag-${tag.line_no}-pr`} dir="ltr" maxLength={60} value={tag.project_code ?? ""} onChange={(event) => update(tag.line_no, { project_code: event.target.value })} />
                </FormField>
              </div>
            </fieldset>
          );
        })
      )}
    </FormSheet>
  );
}
