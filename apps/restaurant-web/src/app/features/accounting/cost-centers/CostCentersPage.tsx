import {
  useMemo,
  useState,
} from "react";

import {
  BarChart3,
  Network,
  Pencil,
  Plus,
  Power,
  Settings2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  FormField,
  IconButton,
  Input,
  SegmentedControl,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../lib/idempotency";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  N7,
} from "../n7-common";

import {
  useN7ErrorToast,
} from "../n7-errors";

import {
  BranchSelect,
  FilterBox,
  ToneBadge,
} from "../n7-ui";

import {
  useBranchName,
} from "../n7-hooks";

import {
  useCostCenters,
  useSaveCostCenter,
} from "./cost-centers.api";

import {
  centerBody,
  centerName,
  centerProblems,
  descendantIds,
  flattenCenters,
  type CenterRow,
  type CenterValues,
} from "./cost-centers.logic";

import type {
  CostCenter,
} from "./cost-centers.types";

function CenterSheet({
  center,
  parentId,
  rows,
  onClose,
}: {
  center: CostCenter | null;
  parentId?: string;
  rows: readonly CenterRow[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useN7ErrorToast();
  const save = useSaveCostCenter();
  const idempotency = useIdempotencyKey();
  const isNew = !center;
  const [values, setValues] = useState<CenterValues>({ branch_id: center?.branch_id ?? "", parent_id: center?.parent_id ?? parentId ?? "", code: center?.code ?? "", name_ar: center?.name_ar ?? "", name_en: center?.name_en ?? "" });
  const [tried, setTried] = useState(false);
  const problems = centerProblems(values, isNew);
  const set = (patch: Partial<CenterValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof CenterValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const blocked = center ? descendantIds(rows, center.id) : new Set<string>();
  const parents = rows.filter((row) => row.center.status === "active" && !blocked.has(row.center.id));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={isNew ? t("costCenters.add") : t("costCenters.edit")}
      description={isNew ? t("costCenters.addHint") : t("costCenters.editHint")}
      submitLabel={isNew ? t("costCenters.create") : t("common.save")}
      isSubmitting={save.isPending}
      isDirty={Boolean(values.code || values.name_ar || values.name_en)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        const body = centerBody(values, center);

        if (!isNew && !Object.keys(body).length) {
          onClose();

          return;
        }

        try {
          await save.mutateAsync({ id: center?.id, body, key: isNew ? idempotency.key : undefined });
          toast.success(t("costCenters.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
          if (isNew && !shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      {isNew && (
        <>
          <FormField id="cc-code" label={t("costCenters.code")} description={t("costCenters.codeHint")} required error={error("code")}>
            <Input id="cc-code" dir="ltr" maxLength={30} value={values.code} onChange={(event) => set({ code: event.target.value })} />
          </FormField>
          <FormField id="cc-parent" label={t("costCenters.parent")}>
            <Select aria-label={t("costCenters.parent")} dir={i18n.dir()} value={values.parent_id || "none"} onValueChange={(next) => set({ parent_id: next === "none" ? "" : next })} options={[{ value: "none", label: t("costCenters.topLevel") }, ...parents.map((row) => ({ value: row.center.id, label: `${"— ".repeat(row.depth)}${centerName(row.center, language)}` }))]} />
          </FormField>
          <FormField id="cc-branch" label={t("n7.branch")} description={t("costCenters.branchHint")}>
            <BranchSelect value={values.branch_id} onChange={(id) => set({ branch_id: id })} allLabel={t("costCenters.anyBranch")} />
          </FormField>
        </>
      )}
      <FormField id="cc-ar" label={t("n7.nameAr")} required error={error("name_ar")}>
        <Input id="cc-ar" dir="rtl" maxLength={150} value={values.name_ar} onChange={(event) => set({ name_ar: event.target.value })} />
      </FormField>
      <FormField id="cc-en" label={t("n7.nameEn")} error={error("name_en")}>
        <Input id="cc-en" dir="ltr" maxLength={150} value={values.name_en} onChange={(event) => set({ name_en: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * COST CENTERS — /accounting/cost-centers
 * ==========================================
 *
 * N7 §4: a tree of centers (the level is
 * worked out by the server). Never deleted —
 * only turned off. Links to the report and
 * to the default center per account.
 */
export function CostCentersPage() {
  const { t } = useTranslation("restaurant/accounting");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(N7.centerManage);
  const canReport = useCan(N7.centerReport);
  const showError = useN7ErrorToast();
  const branchName = useBranchName();
  const save = useSaveCostCenter();
  const [status, setStatus] = useState("active");
  const [branch, setBranch] = useState("");
  const [view, setView] = useState("tree");
  const [editing, setEditing] = useState<{ center: CostCenter | null; parentId?: string } | null>(null);
  const query = useCostCenters({ status: status === "all" ? undefined : status, branch_id: branch || undefined });
  const rows = useMemo(() => flattenCenters(query.data ?? []), [query.data]);
  const shown = view === "tree" ? rows : [...rows].sort((a, b) => a.center.code.localeCompare(b.center.code));

  return (
    <>
      <ListPageTemplate
        title={t("costCenters.title")}
        description={t("costCenters.description")}
        total={rows.length}
        primaryAction={
          <div className="flex flex-wrap gap-2">
            {canReport && <Link to="/accounting/cost-centers/report" className={buttonVariants({ variant: "outline" })}><BarChart3 aria-hidden="true" className="size-4" />{t("costCenters.report.title")}</Link>}
            <Link to="/accounting/cost-centers/defaults" className={buttonVariants({ variant: "outline" })}><Settings2 aria-hidden="true" className="size-4" />{t("costCenters.defaults.title")}</Link>
            {canManage && <Button onClick={() => setEditing({ center: null })}><Plus aria-hidden="true" className="size-4" />{t("costCenters.add")}</Button>}
          </div>
        }
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <SegmentedControl aria-label={t("costCenters.view")} dir={i18n.dir()} size="sm" value={view} onValueChange={setView} options={[{ value: "tree", label: t("costCenters.views.tree") }, { value: "flat", label: t("costCenters.views.flat") }]} />
            <FilterBox wide><BranchSelect value={branch} onChange={setBranch} allLabel={t("n7.allBranches")} /></FilterBox>
            <FilterBox>
              <Select aria-label={t("n7.status")} dir={i18n.dir()} value={status} onValueChange={setStatus} options={[{ value: "all", label: t("n7.allStatuses") }, { value: "active", label: t("costCenters.statuses.active") }, { value: "inactive", label: t("costCenters.statuses.inactive") }]} />
            </FilterBox>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(branch) || status !== "active"}
        onClearFilters={() => { setBranch(""); setStatus("active"); }}
        isEmpty={rows.length === 0}
        empty={{ icon: <Network aria-hidden="true" className="size-6" />, title: t("costCenters.empty"), description: t("costCenters.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("costCenters.center")}</TableHead>
                <TableHead>{t("n7.branch")}</TableHead>
                <TableHead>{t("n7.status")}</TableHead>
                {canManage && <TableHead><span className="sr-only">{t("n7.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((row) => (
                <TableRow key={row.center.id}>
                  <TableCell>
                    <div style={{ paddingInlineStart: view === "tree" ? `${row.depth * 1.25}rem` : undefined }}>
                      <span className={`text-fg ${row.hasChildren ? "font-semibold" : "font-medium"}`}><bdi>{centerName(row.center, language)}</bdi></span>
                      <p className="type-caption text-fg-secondary"><bdi dir="ltr">{row.center.code}</bdi></p>
                    </div>
                  </TableCell>
                  <TableCell><bdi>{row.center.branch_id ? branchName(row.center.branch_id) : t("costCenters.anyBranch")}</bdi></TableCell>
                  <TableCell><ToneBadge tone={row.center.status === "active" ? "success" : "neutral"}>{t(`costCenters.statuses.${row.center.status}`, { defaultValue: "—" })}</ToneBadge></TableCell>
                  {canManage && (
                    <TableCell>
                      <div className="flex gap-1">
                        <IconButton variant="ghost" aria-label={t("costCenters.edit")} icon={<Pencil />} onClick={() => setEditing({ center: row.center })} />
                        {row.center.status === "active" && <IconButton variant="ghost" aria-label={t("costCenters.addChild")} icon={<Plus />} onClick={() => setEditing({ center: null, parentId: row.center.id })} />}
                        <IconButton
                          variant="ghost"
                          aria-label={row.center.status === "active" ? t("costCenters.deactivate") : t("costCenters.activate")}
                          icon={<Power />}
                          disabled={save.isPending}
                          onClick={async () => {
                            const next = row.center.status === "active" ? "inactive" : "active";

                            try {
                              await save.mutateAsync({ id: row.center.id, body: { status: next } });
                              toast.success(next === "active" ? t("costCenters.activated") : t("costCenters.deactivated"));
                            } catch (failure) {
                              showError(failure);
                            }
                          }}
                        />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && <CenterSheet center={editing.center} parentId={editing.parentId} rows={rows} onClose={() => setEditing(null)} />}
    </>
  );
}
