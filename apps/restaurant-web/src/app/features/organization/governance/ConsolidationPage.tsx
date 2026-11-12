import {
  useState,
} from "react";

import {
  Combine,
  Plus,
  Scissors,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../../lib/money";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ORG,
  useConsolidationRuns,
  useCreateRun,
  useEliminations,
} from "./governance-api";

import {
  errorCodeOf,
  useOrgErrorToast,
} from "./governance-errors";

import {
  RUN_OWNERSHIP_SCOPES,
  RUN_TONE,
  runBody,
  runProblems,
  toneOf,
  type RunValues,
} from "./governance.logic";

import type {
  EliminationEntry,
} from "./governance-types";

import {
  BranchChecklist,
  BranchSelect,
  Day,
  TabbedPage,
  TableState,
  ToneBadge,
} from "./governance-ui";

import {
  useBranchNames,
  useGt,
} from "./governance-hooks";

/*
 * Posted again for the same period → 409
 * CONSOLIDATION_ALREADY_POSTED; confirming
 * re-sends with confirm_new_version.
 * O1 §3: ownership scope (owned / all /
 * franchise) while no branches are ticked
 * (the server ignores it with branch_ids).
 */
function NewRunSheet({ onClose }: { onClose: () => void }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const create = useCreateRun();
  const [values, setValues] = useState<RunValues>({ period_start: "", period_end: "", mode: "draft", branch_ids: [], root_branch_id: "", notes: "", ownership_scope: "owned" });
  const [confirmVersion, setConfirmVersion] = useState(false);
  const [tried, setTried] = useState(false);
  const problems = runProblems(values);
  const set = (patch: Partial<RunValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setConfirmVersion(false);
  };
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("consolidation.add")}
      description={t("consolidation.addHint")}
      submitLabel={confirmVersion ? t("consolidation.createVersion") : t("consolidation.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.period_start || values.period_end || values.notes)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await create.mutateAsync(runBody(values, confirmVersion));
          toast.success(t("consolidation.created"));
          onClose();
        } catch (failure) {
          if (errorCodeOf(failure) === "CONSOLIDATION_ALREADY_POSTED" && !confirmVersion) {
            setConfirmVersion(true);

            return;
          }

          showError(failure);
        }
      }}
    >
      {confirmVersion && <InfoBanner tone="warning" title={t("consolidation.alreadyPosted")} description={t("consolidation.alreadyPostedHint")} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="run-start" label={t("common.periodStart")} required error={error("period_start")}>
          <Input id="run-start" type="date" dir="ltr" value={values.period_start} onChange={(event) => set({ period_start: event.target.value })} />
        </FormField>
        <FormField id="run-end" label={t("common.periodEnd")} required error={error("period_end")}>
          <Input id="run-end" type="date" dir="ltr" value={values.period_end} onChange={(event) => set({ period_end: event.target.value })} />
        </FormField>
      </div>
      <FormField id="run-mode" label={t("consolidation.mode")} description={t("consolidation.modeHint")}>
        <SegmentedControl
          aria-label={t("consolidation.mode")}
          dir={i18n.dir()}
          value={values.mode}
          onValueChange={(value) => set({ mode: value === "posted" ? "posted" : "draft" })}
          options={[{ value: "draft", label: t("consolidation.modes.draft") }, { value: "posted", label: t("consolidation.modes.posted") }]}
        />
      </FormField>
      <FormField id="run-root" label={t("consolidation.root")} description={t("consolidation.rootHint")}>
        <BranchSelect value={values.root_branch_id} onChange={(id) => set({ root_branch_id: id })} withAll placeholder={t("consolidation.wholeGroup")} />
      </FormField>
      {values.branch_ids.length === 0 && (
        <FormField id="run-ownership" label={t("consolidation.ownership.label")} description={t("consolidation.ownership.hint")}>
          <SegmentedControl
            aria-label={t("consolidation.ownership.label")}
            dir={i18n.dir()}
            size="sm"
            value={values.ownership_scope ?? "owned"}
            onValueChange={(value) => set({ ownership_scope: RUN_OWNERSHIP_SCOPES.find((scope) => scope === value) ?? "owned" })}
            options={RUN_OWNERSHIP_SCOPES.map((value) => ({ value, label: t(`consolidation.ownership.${value}`) }))}
          />
        </FormField>
      )}
      {!values.root_branch_id && (
        <FormField id="run-branches" label={t("common.branches")} description={t("consolidation.branchesHint")}>
          <BranchChecklist value={values.branch_ids} onChange={(ids) => set({ branch_ids: ids })} />
        </FormField>
      )}
      <FormField id="run-notes" label={t("common.notes")} error={error("notes")}>
        <Textarea id="run-notes" rows={2} maxLength={500} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function RunsTab() {
  const { t } = useGt();
  const canGenerate = useCan(ORG.consolidationGenerate);
  const branches = useBranchNames();
  const [mode, setMode] = useState("all");
  const [creating, setCreating] = useState(false);
  const query = useConsolidationRuns({ mode: mode === "all" ? undefined : mode });
  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="w-full sm:max-w-[12rem]">
          <Select aria-label={t("consolidation.mode")} dir={i18n.dir()} value={mode} onValueChange={setMode} options={[{ value: "all", label: t("common.all") }, { value: "draft", label: t("consolidation.modes.draft") }, { value: "posted", label: t("consolidation.modes.posted") }]} />
        </div>
        {canGenerate && (
          <Button className="sm:ms-auto" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("consolidation.add")}
          </Button>
        )}
      </div>
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("consolidation.empty")} emptyHint={t("consolidation.emptyHint")} icon={<Combine aria-hidden="true" className="size-6" />}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("reconciliations.period")}</TableHead>
              <TableHead>{t("consolidation.scope")}</TableHead>
              <TableHead>{t("consolidation.version")}</TableHead>
              <TableHead>{t("consolidation.mode")}</TableHead>
              <TableHead>{t("common.date")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link to={`/organization/consolidation/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                    <span className="flex flex-wrap gap-1"><Day value={row.period_start} /><span aria-hidden="true">–</span><Day value={row.period_end} /></span>
                  </Link>
                  {row.run_no && <p className="type-caption text-fg-muted"><bdi dir="ltr">{row.run_no}</bdi></p>}
                </TableCell>
                <TableCell>
                  <bdi>{row.root_branch_id ? branches.nameOf(row.root_branch_id) : row.branch_ids?.length ? t("consolidation.branchCount", { count: row.branch_ids.length }) : t("consolidation.wholeGroup")}</bdi>
                </TableCell>
                <TableCell className="tabular-nums">{row.version_no ?? "—"}</TableCell>
                <TableCell><ToneBadge tone={toneOf(RUN_TONE, row.status ?? row.mode)}>{t(`consolidation.modes.${row.status ?? row.mode}`, { defaultValue: row.status ?? row.mode })}</ToneBadge></TableCell>
                <TableCell><Day value={row.created_at} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableState>

      {creating && <NewRunSheet onClose={() => setCreating(false)} />}
    </div>
  );
}

export function EliminationTable({ rows, query }: { rows: EliminationEntry[]; query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown } }) {
  const { t } = useGt();
  const { format } = useMoney();
  const branches = useBranchNames();

  return (
    <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("consolidation.noEliminations")} icon={<Scissors aria-hidden="true" className="size-6" />}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("common.description")}</TableHead>
            <TableHead>{t("common.branches")}</TableHead>
            <TableHead>{t("common.amount")}</TableHead>
            <TableHead>{t("common.date")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell>
                <bdi>{row.description || row.account_name || "—"}</bdi>
                {row.description && row.account_name && <p className="type-caption text-fg-secondary"><bdi>{row.account_name}</bdi></p>}
              </TableCell>
              <TableCell>{row.from_branch_id || row.to_branch_id ? <span><bdi>{branches.nameOf(row.from_branch_id)}</bdi> <span aria-hidden="true">⇄</span> <bdi>{branches.nameOf(row.to_branch_id)}</bdi></span> : "—"}</TableCell>
              <TableCell className="tabular-nums">{format(row.amount ?? null)}</TableCell>
              <TableCell><Day value={row.created_at} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableState>
  );
}

/*
 * Entries belong to a run: pick one (newest
 * first), or start a run when there is none.
 */
function EliminationsTab() {
  const { t } = useGt();
  const runs = useConsolidationRuns({});
  const list = runs.data ?? [];
  const [picked, setPicked] = useState("");
  const runId = picked || list[0]?.id || "";
  const query = useEliminations(runId || undefined);

  if (!runs.isPending && list.length === 0) return <EmptyState icon={<Scissors aria-hidden="true" className="size-6" />} title={t("consolidation.eliminations.noRuns")} description={t("consolidation.eliminations.noRunsHint")} />;

  return (
    <div className="space-y-4">
      <FormField id="elim-run" label={t("consolidation.eliminations.run")} className="max-w-md">
        <Select
          aria-label={t("consolidation.eliminations.run")}
          dir={i18n.dir()}
          value={runId || undefined}
          placeholder={t("consolidation.eliminations.pickRun")}
          onValueChange={setPicked}
          options={list.map((row) => ({ value: row.id, label: `${row.run_no ?? ""} ${row.period_start} – ${row.period_end} · ${t(`consolidation.modes.${row.mode}`, { defaultValue: row.mode })}`.trim() }))}
        />
      </FormField>
      <EliminationTable rows={query.data ?? []} query={query} />
    </div>
  );
}

/*
 * ==========================================
 * CONSOLIDATION — /organization/consolidation (N6 §6)
 * ==========================================
 *
 * Group statements for a closed period, with
 * intercompany eliminations. Draft runs can be
 * redone freely; posting again makes a new
 * version.
 */
export function ConsolidationPage() {
  const { t } = useGt();

  return (
    <TabbedPage
      title={t("consolidation.title")}
      description={t("consolidation.description")}
      tabs={[
        { value: "runs", label: t("consolidation.tabs.runs"), content: <RunsTab /> },
        { value: "eliminations", label: t("consolidation.tabs.eliminations"), content: <EliminationsTab /> },
      ]}
    />
  );
}
