import {
  useMemo,
  useState,
} from "react";

import {
  GitFork,
  History,
  Move,
  Save,
  XCircle,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  todayDay,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Skeleton,
  Textarea,
  TreeList,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  CONTRACT_TYPES,
} from "../branches/branches.types";

import {
  ORG,
  useCancelRestructure,
  useHierarchy,
  useHierarchyHistory,
  useLinkRules,
  useRestructure,
  useSaveLinkRules,
} from "./governance-api";

import {
  useOrgErrorToast,
} from "./governance-errors";

import {
  HISTORY_TONE,
  hierarchyRows,
  linkRuleProblem,
  parentWithin,
  restructureMode,
  restructureProblems,
  ruleMatrix,
  subtreeOf,
  toggleRule,
  toneOf,
  type HierarchyRow,
  type RestructureValues,
} from "./governance.logic";

import type {
  ContractLinkRule,
  HierarchyHistoryRow,
} from "./governance-types";

import {
  BranchSelect,
  Day,
  DayFilter,
  FilterBox,
  TabbedPage,
  TableState,
  ToneBadge,
} from "./governance-ui";

import {
  useBranchNames,
  useGt,
} from "./governance-hooks";

function RestructureSheet({ branch, rows, parents, onClose }: { branch: HierarchyRow; rows: readonly HierarchyRow[]; parents: Map<string, string | null>; onClose: () => void }) {
  const { t } = useGt();
  const { t: tOrg } = useTranslation("restaurant/organization");
  const linkRules = useLinkRules().data ?? [];
  const branches = useBranchNames();
  const showError = useOrgErrorToast();
  const restructure = useRestructure();
  const today = todayDay();
  const [values, setValues] = useState<RestructureValues>({ new_parent_branch_id: "", effective_date: today, reason: "" });
  const [tried, setTried] = useState(false);
  const ruleProblem = linkRuleProblem(linkRules, branch.contractType, rows.find((row) => row.id === values.new_parent_branch_id)?.contractType);
  const problems = restructureProblems(values, today);
  const typeLabel = (type: string) => tOrg(`contractTypes.${type}.label`, { defaultValue: type });
  const blocked = subtreeOf(parents, branch.id);
  const set = (patch: Partial<RestructureValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const parentError = error("new_parent_branch_id") ?? (ruleProblem ? t("hierarchy.linkRule", { parent: typeLabel(ruleProblem.parent), child: typeLabel(ruleProblem.child) }) : undefined);
  const name = branch.name ?? branches.nameOf(branch.id);
  const mode = restructureMode(values.effective_date, today);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("hierarchy.restructure")}
      description={t("hierarchy.restructureHint", { name })}
      submitLabel={mode === "now" ? t("hierarchy.moveNow") : t("hierarchy.schedule")}
      isSubmitting={restructure.isPending}
      isDirty={Boolean(values.new_parent_branch_id || values.reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length || ruleProblem) return;

        try {
          await restructure.mutateAsync({ branchId: branch.id, body: { new_parent_branch_id: values.new_parent_branch_id, effective_date: values.effective_date, reason: values.reason.trim() || undefined } });
          toast.success(mode === "now" ? t("hierarchy.moved") : t("hierarchy.scheduled"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="rs-parent" label={t("hierarchy.newParent")} required error={parentError}>
        <BranchSelect value={values.new_parent_branch_id} onChange={(id) => set({ new_parent_branch_id: id })} invalid={Boolean(parentError)} exclude={[...blocked, ...(parents.get(branch.id) ? [parents.get(branch.id) as string] : [])]} />
      </FormField>
      <FormField id="rs-date" label={t("hierarchy.effectiveDate")} required error={error("effective_date")}>
        <Input id="rs-date" type="date" dir="ltr" min={today} value={values.effective_date} onChange={(event) => set({ effective_date: event.target.value })} />
      </FormField>
      <InfoBanner tone="info" title={mode === "now" ? t("hierarchy.nowTitle") : t("hierarchy.scheduledTitle")} description={mode === "now" ? t("hierarchy.nowHint") : t("hierarchy.scheduledHint")} />
      <FormField id="rs-reason" label={t("common.reason")} error={error("reason")}>
        <Textarea id="rs-reason" rows={2} maxLength={500} value={values.reason} onChange={(event) => set({ reason: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function StructureTab() {
  const { t } = useGt();
  const { t: tOrg } = useTranslation("restaurant/organization");
  const canRestructure = useCan(ORG.branchRestructure);
  const branches = useBranchNames();
  const [asOf, setAsOf] = useState("");
  const [moving, setMoving] = useState<HierarchyRow | null>(null);
  const query = useHierarchy(asOf);
  const rows = useMemo(() => hierarchyRows(query.data ?? []), [query.data]);
  const parents = useMemo(() => parentWithin(rows, (row) => row.parentId), [rows]);
  const nameOf = (row: HierarchyRow | undefined) => (row ? row.name ?? branches.nameOf(row.id) : "");

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <DayFilter id="hier-as-of" label={t("hierarchy.asOf")} value={asOf} onChange={setAsOf} />
        <p className="type-caption text-fg-secondary">{asOf ? t("hierarchy.asOfHint") : t("hierarchy.todayHint")}</p>
      </div>
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("hierarchy.empty")} icon={<GitFork aria-hidden="true" className="size-6" />}>
        <TreeList
          aria-label={t("hierarchy.title")}
          nodes={rows.map((row) => ({
            id: row.id,
            parentId: parents.get(row.id) ?? null,
            emphasis: row.isHeadOffice,
            content: (
              <div className="min-w-0">
                <span className="font-medium text-fg"><bdi>{nameOf(row)}</bdi></span>
                {row.contractType && <p className="type-caption text-fg-secondary">{tOrg(`contractTypes.${row.contractType}.label`, { defaultValue: row.contractType })}</p>}
              </div>
            ),
            aside: (
              <div className="flex items-center gap-1">
                {row.isHeadOffice && <Badge variant="primary">{tOrg("fields.headOffice")}</Badge>}
                {canRestructure && !row.isHeadOffice && !asOf && <IconButton variant="ghost" aria-label={t("hierarchy.restructure")} icon={<Move />} onClick={() => setMoving(row)} />}
              </div>
            ),
          }))}
          collapsible={{
            defaultExpandedDepth: 3,
            expandLabel: (node) => t("common.expand", { name: nameOf(rows.find((row) => row.id === node.id)) }),
            collapseLabel: (node) => t("common.collapse", { name: nameOf(rows.find((row) => row.id === node.id)) }),
          }}
        />
      </TableState>

      {moving && <RestructureSheet branch={moving} rows={rows} parents={parents} onClose={() => setMoving(null)} />}
    </div>
  );
}

function HistoryTab() {
  const { t } = useGt();
  const canRestructure = useCan(ORG.branchRestructure);
  const branches = useBranchNames();
  const cancel = useCancelRestructure();
  const showError = useOrgErrorToast();
  const [branch, setBranch] = useState("");
  const [cancelling, setCancelling] = useState<HierarchyHistoryRow | null>(null);
  const query = useHierarchyHistory(branch);
  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      <FilterBox wide><BranchSelect value={branch} onChange={setBranch} /></FilterBox>
      {!branch ? (
        <p className="type-body-sm text-fg-secondary">{t("hierarchy.pickBranch")}</p>
      ) : (
        <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("hierarchy.noHistory")} icon={<History aria-hidden="true" className="size-6" />}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("hierarchy.effectiveDate")}</TableHead>
                <TableHead>{t("hierarchy.move")}</TableHead>
                <TableHead>{t("common.reason")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {canRestructure && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><Day value={row.effective_date} /></TableCell>
                  <TableCell>
                    <bdi>{row.old_parent_branch_id ? branches.nameOf(row.old_parent_branch_id) : t("hierarchy.noParent")}</bdi> <span aria-hidden="true" className="inline-block rtl:rotate-180">→</span> <bdi>{row.new_parent_branch_id ? branches.nameOf(row.new_parent_branch_id) : t("hierarchy.noParent")}</bdi>
                  </TableCell>
                  <TableCell><bdi>{row.reason || "—"}</bdi></TableCell>
                  <TableCell><ToneBadge tone={toneOf(HISTORY_TONE, row.status)}>{t(`hierarchy.statuses.${row.status}`, { defaultValue: row.status })}</ToneBadge></TableCell>
                  {canRestructure && (
                    <TableCell>
                      {row.status === "scheduled" && <IconButton variant="ghost" aria-label={t("hierarchy.cancelMove")} icon={<XCircle />} onClick={() => setCancelling(row)} />}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableState>
      )}

      {cancelling && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setCancelling(null)}
          title={t("hierarchy.cancelMove")}
          description={t("hierarchy.cancelMoveHint")}
          cancelLabel={t("common.back")}
          confirmLabel={t("hierarchy.cancelMove")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await cancel.mutateAsync({ branchId: branch, historyId: cancelling.id });
            toast.success(t("hierarchy.moveCancelled"));
            setCancelling(null);
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

function RulesEditor({ initial }: { initial: ContractLinkRule[] }) {
  const { t } = useGt();
  const { t: tOrg } = useTranslation("restaurant/organization");
  const canEdit = useCan(ORG.branchRestructure);
  const showError = useOrgErrorToast();
  const save = useSaveLinkRules();
  const start = useMemo(() => ruleMatrix(initial, CONTRACT_TYPES), [initial]);
  const [rules, setRules] = useState<ContractLinkRule[]>(start);
  const allowed = (parent: string, child: string) => rules.find((rule) => rule.parent_contract_type === parent && rule.child_contract_type === child)?.is_allowed ?? false;
  const label = (type: string) => tOrg(`contractTypes.${type}.label`, { defaultValue: type });
  const dirty = JSON.stringify(start) !== JSON.stringify(rules);

  return (
    <>
      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("rules.parentChild")}</TableHead>
              {CONTRACT_TYPES.map((child) => <TableHead key={child}>{label(child)}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {CONTRACT_TYPES.map((parent) => (
              <TableRow key={parent}>
                <TableCell className="font-medium text-fg">{label(parent)}</TableCell>
                {CONTRACT_TYPES.map((child) => (
                  <TableCell key={child}>
                    <Checkbox
                      aria-label={t("rules.cell", { parent: label(parent), child: label(child) })}
                      checked={allowed(parent, child)}
                      disabled={!canEdit}
                      onCheckedChange={() => setRules((current) => toggleRule(current, parent, child))}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {canEdit && (
        <div className="flex justify-end">
          <Button
            disabled={!dirty || save.isPending}
            onClick={async () => {
              try {
                await save.mutateAsync(rules);
                toast.success(t("rules.saved"));
              } catch (failure) {
                showError(failure);
              }
            }}
          >
            <Save aria-hidden="true" className="size-4" />
            {t("common.save")}
          </Button>
        </div>
      )}
    </>
  );
}

function RulesTab() {
  const { t } = useGt();
  const query = useLinkRules();

  return (
    <div className="space-y-3">
      <p className="type-body-sm text-fg-secondary">{t("rules.hint")}</p>
      {query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <RulesEditor key={query.dataUpdatedAt} initial={query.data ?? []} />
      )}
    </div>
  );
}

/*
 * ==========================================
 * BRANCH HIERARCHY — /organization/hierarchy (N6 §8)
 * ==========================================
 *
 * Move a branch under another parent (today =
 * now, a later day = scheduled), see and cancel
 * scheduled moves, and set which ownership
 * types may sit under which.
 */
export function HierarchyPage() {
  const { t } = useGt();

  return (
    <TabbedPage
      title={t("hierarchy.title")}
      description={t("hierarchy.description")}
      tabs={[
        { value: "structure", label: t("hierarchy.tabs.structure"), content: <StructureTab /> },
        { value: "history", label: t("hierarchy.tabs.history"), content: <HistoryTab /> },
        { value: "rules", label: t("hierarchy.tabs.rules"), content: <RulesTab /> },
      ]}
    />
  );
}
