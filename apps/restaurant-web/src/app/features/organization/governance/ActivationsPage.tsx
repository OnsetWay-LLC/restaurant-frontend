import {
  useState,
} from "react";

import {
  Ban,
  Pencil,
  Plus,
  Power,
  ShieldCheck,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  todayDay,
} from "@onsetway/app-kit";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Button,
  CheckboxList,
  FormField,
  IconButton,
  InfoBanner,
  Input,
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
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ORG,
  checkPostingGuard,
  useActivations,
  useCreateActivation,
  useRevokeActivation,
  useUpdateActivation,
} from "./governance-api";

import {
  useOrgErrorToast,
} from "./governance-errors";

import {
  ACTIVATION_TONE,
  activationProblems,
  activationRequest,
  activationRevocable,
  rangeProblem,
  toneOf,
  type ActivationValues,
} from "./governance.logic";

import {
  ACTIVATION_STATUSES,
  type Activation,
  type PostingGuardResult,
} from "./governance-types";

import {
  BranchChecklist,
  BranchSelect,
  Day,
  FilterBox,
  PageShell,
  ReasonSheet,
  TableState,
  ToneBadge,
} from "./governance-ui";

import {
  useBranchNames,
  useGt,
  useModules,
} from "./governance-hooks";

function NewActivationSheet({ onClose }: { onClose: () => void }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const create = useCreateActivation();
  const { modules, labelOf } = useModules();
  const [values, setValues] = useState<ActivationValues>({ branch_ids: [], module_codes: [], activated_from: todayDay(), activated_to: "", notes: "" });
  const [tried, setTried] = useState(false);
  const problems = activationProblems(values);
  const single = values.branch_ids.length <= 1 && values.module_codes.length <= 1;
  const set = (patch: Partial<ActivationValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("activations.add")}
      description={t("activations.addHint")}
      submitLabel={single ? t("activations.activate") : t("activations.activateBulk", { count: values.branch_ids.length * values.module_codes.length })}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.branch_ids.length || values.module_codes.length || values.notes)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await create.mutateAsync(activationRequest(values));
          toast.success(t("activations.created"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="act-branches" label={t("common.branches")} required error={error("branch_ids")}>
        <BranchChecklist value={values.branch_ids} onChange={(ids) => set({ branch_ids: ids })} invalid={Boolean(error("branch_ids"))} />
      </FormField>
      <FormField id="act-modules" label={t("activations.modules")} required error={error("module_codes")}>
        <CheckboxList
          aria-label={t("activations.modules")}
          options={modules.map((row) => ({ value: row.code, label: labelOf(row.code) }))}
          value={values.module_codes}
          onValueChange={(codes) => set({ module_codes: codes })}
          selectAllLabel={t("activations.allModules")}
          isInvalid={Boolean(error("module_codes"))}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="act-from" label={t("activations.from")} required error={error("activated_from")}>
          <Input id="act-from" type="date" dir="ltr" value={values.activated_from} onChange={(event) => set({ activated_from: event.target.value })} />
        </FormField>
        <FormField id="act-to" label={t("activations.to")} description={t("activations.toHint")} error={error("activated_to")}>
          <Input id="act-to" type="date" dir="ltr" value={values.activated_to} onChange={(event) => set({ activated_to: event.target.value })} />
        </FormField>
      </div>
      {single ? (
        <FormField id="act-notes" label={t("common.notes")} error={error("notes")}>
          <Textarea id="act-notes" rows={2} maxLength={500} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />
        </FormField>
      ) : (
        <p className="type-caption text-fg-secondary">{t("activations.bulkNoNotes")}</p>
      )}
    </FormSheet>
  );
}

function EditActivationSheet({ activation, onClose }: { activation: Activation; onClose: () => void }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const update = useUpdateActivation();
  const [from, setFrom] = useState(activation.activated_from.slice(0, 10));
  const [to, setTo] = useState(activation.activated_to?.slice(0, 10) ?? "");
  const [notes, setNotes] = useState(activation.notes ?? "");
  const [tried, setTried] = useState(false);
  const problem = rangeProblem(from, to, true);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("activations.edit")}
      submitLabel={t("common.save")}
      isSubmitting={update.isPending}
      isDirty={from !== activation.activated_from.slice(0, 10) || to !== (activation.activated_to?.slice(0, 10) ?? "") || notes !== (activation.notes ?? "")}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        const body: Record<string, unknown> = {};

        if (from !== activation.activated_from.slice(0, 10)) body.activated_from = from;
        if (to !== (activation.activated_to?.slice(0, 10) ?? "")) body.activated_to = to || null;
        if (notes.trim() !== (activation.notes ?? "")) body.notes = notes.trim() || null;
        if (!Object.keys(body).length) {
          onClose();

          return;
        }

        try {
          await update.mutateAsync({ id: activation.id, body });
          toast.success(t("activations.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="act-edit-from" label={t("activations.from")} required error={tried && problem && problem !== "errors.rangeOrder" ? t(problem) : undefined}>
          <Input id="act-edit-from" type="date" dir="ltr" value={from} onChange={(event) => setFrom(event.target.value)} />
        </FormField>
        <FormField id="act-edit-to" label={t("activations.to")} error={tried && problem === "errors.rangeOrder" ? t(problem) : undefined}>
          <Input id="act-edit-to" type="date" dir="ltr" value={to} onChange={(event) => setTo(event.target.value)} />
        </FormField>
      </div>
      <FormField id="act-edit-notes" label={t("common.notes")}>
        <Textarea id="act-edit-notes" rows={2} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * Would a posting by this branch / module on
 * this day pass the guard?
 */
function GuardCheckSheet({ onClose }: { onClose: () => void }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const { modules, labelOf } = useModules();
  const [branch, setBranch] = useState("");
  const [module, setModule] = useState("");
  const [date, setDate] = useState(todayDay());
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PostingGuardResult | null>(null);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("activations.guard")}
      description={t("activations.guardHint")}
      submitLabel={t("activations.check")}
      submitDisabled={!branch || !module || !date}
      isSubmitting={busy}
      isDirty={false}
      size="sm"
      onSubmit={async () => {
        setBusy(true);
        setResult(null);

        try {
          setResult(await checkPostingGuard({ branch_id: branch, module_code: module, date }));
        } catch (failure) {
          showError(failure);
        } finally {
          setBusy(false);
        }
      }}
    >
      <FormField id="guard-branch" label={t("common.branch")} required>
        <BranchSelect value={branch} onChange={(id) => { setBranch(id); setResult(null); }} />
      </FormField>
      <FormField id="guard-module" label={t("activations.module")} required>
        <Select aria-label={t("activations.module")} dir={i18n.dir()} value={module} placeholder={t("activations.chooseModule")} onValueChange={(value) => { setModule(value); setResult(null); }} options={modules.map((row) => ({ value: row.code, label: labelOf(row.code) }))} />
      </FormField>
      <FormField id="guard-date" label={t("common.date")} required>
        <Input id="guard-date" type="date" dir="ltr" value={date} onChange={(event) => { setDate(event.target.value); setResult(null); }} />
      </FormField>
      {result && (
        <InfoBanner
          tone={result.allowed ? "success" : "danger"}
          title={result.allowed ? t("activations.allowed") : t("activations.blocked")}
          description={[
            result.code ? t(`activations.guardCodes.${result.code}`, { defaultValue: result.reason ?? result.code }) : result.reason,
            result.enforce_activation === false ? t("activations.notEnforced") : null,
          ].filter(Boolean).join(" ")}
        />
      )}
    </FormSheet>
  );
}

/*
 * ==========================================
 * ACTIVATIONS — /organization/activations (N6 §7)
 * ==========================================
 *
 * Which modules each branch may post in, and
 * from / until when. Enforcement is off until
 * enforce_activation is turned on in the
 * organisation settings (then MODULE_NOT_ACTIVE).
 */
export function ActivationsPage() {
  const { t } = useGt();
  const canConfigure = useCan(ORG.activationConfigure);
  const canCheck = useCan(ORG.postingGuardCheck);
  const branches = useBranchNames();
  const { modules, labelOf } = useModules();
  const revoke = useRevokeActivation();
  const [branch, setBranch] = useState("");
  const [module, setModule] = useState("all");
  const [status, setStatus] = useState("all");
  const [creating, setCreating] = useState(false);
  const [checking, setChecking] = useState(false);
  const [editing, setEditing] = useState<Activation | null>(null);
  const [revoking, setRevoking] = useState<Activation | null>(null);
  const query = useActivations({ branch_id: branch || undefined, module_code: module === "all" ? undefined : module, status: status === "all" ? undefined : status });
  const rows = query.data ?? [];

  return (
    <PageShell
      title={t("activations.title")}
      description={t("activations.description")}
      actions={
        <div className="flex flex-wrap gap-2">
          {(canCheck || canConfigure) && (
            <Button variant="secondary" onClick={() => setChecking(true)}>
              <ShieldCheck aria-hidden="true" className="size-4" />
              {t("activations.guard")}
            </Button>
          )}
          {canConfigure && (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("activations.add")}
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <FilterBox wide><BranchSelect value={branch} onChange={setBranch} withAll /></FilterBox>
        <FilterBox>
          <Select aria-label={t("activations.module")} dir={i18n.dir()} value={module} onValueChange={setModule} options={[{ value: "all", label: t("activations.allModules") }, ...modules.map((row) => ({ value: row.code, label: labelOf(row.code) }))]} />
        </FilterBox>
        <FilterBox>
          <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={setStatus} options={[{ value: "all", label: t("common.all") }, ...ACTIVATION_STATUSES.map((value) => ({ value, label: t(`activations.statuses.${value}`) }))]} />
        </FilterBox>
      </div>
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("activations.empty")} emptyHint={t("activations.emptyHint")} icon={<Power aria-hidden="true" className="size-6" />}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("common.branch")}</TableHead>
              <TableHead>{t("activations.module")}</TableHead>
              <TableHead>{t("activations.period")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
              {canConfigure && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <span className="font-semibold text-fg"><bdi>{branches.nameOf(row.branch_id)}</bdi></span>
                  {row.notes && <p className="type-caption text-fg-secondary"><bdi>{row.notes}</bdi></p>}
                </TableCell>
                <TableCell><bdi>{labelOf(row.module_code)}</bdi></TableCell>
                <TableCell><span className="flex flex-wrap gap-1"><Day value={row.activated_from} /><span aria-hidden="true">–</span>{row.activated_to ? <Day value={row.activated_to} /> : <span>{t("overrides.openEnded")}</span>}</span></TableCell>
                <TableCell><ToneBadge tone={toneOf(ACTIVATION_TONE, row.status)}>{row.status ? t(`activations.statuses.${row.status}`, { defaultValue: row.status }) : "—"}</ToneBadge></TableCell>
                {canConfigure && (
                  <TableCell>
                    {activationRevocable(row.status) && (
                      <div className="flex gap-1">
                        <IconButton variant="ghost" aria-label={t("activations.edit")} icon={<Pencil />} onClick={() => setEditing(row)} />
                        <IconButton variant="ghost" aria-label={t("activations.revoke")} icon={<Ban />} onClick={() => setRevoking(row)} />
                      </div>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableState>

      {creating && <NewActivationSheet onClose={() => setCreating(false)} />}
      {checking && <GuardCheckSheet onClose={() => setChecking(false)} />}
      {editing && <EditActivationSheet activation={editing} onClose={() => setEditing(null)} />}
      {revoking && (
        <ReasonSheet
          title={t("activations.revoke")}
          description={t("activations.revokeHint", { module: labelOf(revoking.module_code), branch: branches.nameOf(revoking.branch_id) })}
          label={t("common.reason")}
          submitLabel={t("activations.revoke")}
          destructive
          optional
          onSubmit={async (reason) => {
            await revoke.mutateAsync({ id: revoking.id, body: reason ? { reason } : {} });
            toast.success(t("activations.revoked"));
          }}
          onClose={() => setRevoking(null)}
        />
      )}
    </PageShell>
  );
}
