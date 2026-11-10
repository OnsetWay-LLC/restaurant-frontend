import {
  useState,
} from "react";

import {
  ArrowLeftRight,
  CheckCheck,
  Play,
  Plus,
  RotateCcw,
  Undo2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Button,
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
  createIdempotencyKey,
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../lib/idempotency";

import {
  currencyDecimals,
  formatMoney,
  useMoney,
} from "../../../lib/money";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  Pager,
} from "../../../templates/Pager";

import {
  AccountPicker,
} from "../../accounting/components/accounting-ui";

import {
  ORG,
  useBranchAccounts,
  useCreateIc,
  useIcAction,
  useIcTransactions,
  useReconciliations,
  useResolveReconciliation,
  useRunReconciliation,
} from "./governance-api";

import {
  useOrgErrorToast,
} from "./governance-errors";

import {
  IC_TONE,
  RECON_TONE,
  icActions,
  icBody,
  icCurrencyOf,
  icProblems,
  pageCount,
  rangeProblem,
  toneOf,
  type IcValues,
} from "./governance.logic";

import {
  IC_STATUSES,
  IC_TYPES,
  RECON_STATUSES,
  type IntercompanyTransaction,
  type IntercompanyReconciliation,
} from "./governance-types";

import {
  BranchChecklist,
  BranchSelect,
  Day,
  DayFilter,
  FilterBox,
  ReasonSheet,
  TabbedPage,
  TableState,
  ToneBadge,
} from "./governance-ui";

import {
  useBranchNames,
  useGt,
  useLanguage,
} from "./governance-hooks";

const LIMIT = 50;

function withoutKey(map: Record<string, string>, id: string): Record<string, string> {
  const next = { ...map };

  delete next[id];

  return next;
}

function NewTransactionSheet({ onClose }: { onClose: () => void }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const create = useCreateIc();
  const idempotency = useIdempotencyKey();
  const branches = useBranchNames();
  const [values, setValues] = useState<IcValues>({ from_branch_id: "", to_branch_id: "", amount: "", transaction_type: "", from_account_id: "", to_account_id: "", entry_date: "", description: "" });
  const [tried, setTried] = useState(false);
  const fromAccounts = useBranchAccounts(values.from_branch_id);
  const toAccounts = useBranchAccounts(values.to_branch_id);
  const problems = icProblems(values);
  const currency = icCurrencyOf(branches.byId.get(values.from_branch_id), branches.byId.get(values.to_branch_id));
  const set = (patch: Partial<IcValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("intercompany.add")}
      description={t("intercompany.addHint")}
      submitLabel={t("intercompany.create")}
      submitDisabled={currency.mismatch}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.from_branch_id || values.amount || values.description)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length || currency.mismatch) return;

        try {
          await create.mutateAsync({ body: icBody(values, currency.currency), key: idempotency.key });
          toast.success(t("intercompany.created"));
          onClose();
        } catch (failure) {
          showError(failure);
          if (!shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="ic-from" label={t("intercompany.fromBranch")} required error={error("from_branch_id")}>
          <BranchSelect value={values.from_branch_id} onChange={(id) => set({ from_branch_id: id, from_account_id: "" })} invalid={Boolean(error("from_branch_id"))} />
        </FormField>
        <FormField id="ic-to" label={t("intercompany.toBranch")} required error={error("to_branch_id")}>
          <BranchSelect value={values.to_branch_id} onChange={(id) => set({ to_branch_id: id, to_account_id: "" })} invalid={Boolean(error("to_branch_id"))} exclude={values.from_branch_id ? [values.from_branch_id] : undefined} />
        </FormField>
      </div>
      {currency.mismatch && <InfoBanner tone="warning" title={t("intercompany.currencyMismatch")} description={t("intercompany.currencyMismatchHint")} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="ic-type" label={t("intercompany.type")} required error={error("transaction_type")}>
          <Select aria-label={t("intercompany.type")} dir={i18n.dir()} value={values.transaction_type} isInvalid={Boolean(error("transaction_type"))} placeholder={t("intercompany.chooseType")} onValueChange={(value) => set({ transaction_type: value })} options={IC_TYPES.map((value) => ({ value, label: t(`intercompany.types.${value}`) }))} />
        </FormField>
        <FormField id="ic-amount" label={currency.currency ? t("intercompany.amountIn", { currency: currency.currency }) : t("common.amount")} required error={error("amount")}>
          <Input id="ic-amount" dir="ltr" inputMode="decimal" value={values.amount} onChange={(event) => set({ amount: event.target.value.replace(/[^\d.,]/g, "") })} />
        </FormField>
      </div>
      <FormField id="ic-from-account" label={t("intercompany.fromAccount")} required error={error("from_account_id")}>
        <AccountPicker id="ic-from-account" accounts={fromAccounts.data ?? []} value={values.from_account_id} onChange={(id) => set({ from_account_id: id })} isInvalid={Boolean(error("from_account_id"))} disabled={!values.from_branch_id} placeholder={t("intercompany.chooseAccount")} />
      </FormField>
      <FormField id="ic-to-account" label={t("intercompany.toAccount")} required error={error("to_account_id")}>
        <AccountPicker id="ic-to-account" accounts={toAccounts.data ?? []} value={values.to_account_id} onChange={(id) => set({ to_account_id: id })} isInvalid={Boolean(error("to_account_id"))} disabled={!values.to_branch_id} placeholder={t("intercompany.chooseAccount")} />
      </FormField>
      <FormField id="ic-date" label={t("intercompany.entryDate")} description={t("intercompany.entryDateHint")} error={error("entry_date")}>
        <Input id="ic-date" type="date" dir="ltr" value={values.entry_date} onChange={(event) => set({ entry_date: event.target.value })} />
      </FormField>
      <FormField id="ic-desc" label={t("common.description")} error={error("description")}>
        <Textarea id="ic-desc" rows={2} maxLength={500} value={values.description} onChange={(event) => set({ description: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function TransactionsTab() {
  const { t } = useGt();
  const language = useLanguage();
  const { format } = useMoney();
  const canCreate = useCan(ORG.intercompanyCreate);
  const branches = useBranchNames();
  const action = useIcAction();
  const showError = useOrgErrorToast();
  const [branch, setBranch] = useState("");
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [reversing, setReversing] = useState<{ row: IntercompanyTransaction; key: string } | null>(null);
  const [retryKeys, setRetryKeys] = useState<Record<string, string>>({});
  const query = useIcTransactions({ branch_id: branch || undefined, status: status === "all" ? undefined : status, from: from || undefined, to: to || undefined }, page, LIMIT);
  const rows = query.data?.items ?? [];

  /*
   * One key per retry attempt; kept only when
   * the request never got an answer.
   */
  const retry = async (row: IntercompanyTransaction) => {
    const key = retryKeys[row.id] ?? createIdempotencyKey();

    setRetryKeys((current) => ({ ...current, [row.id]: key }));

    try {
      await action.mutateAsync({ id: row.id, action: "retry", key });
      toast.success(t("intercompany.retried"));
      setRetryKeys((current) => withoutKey(current, row.id));
    } catch (failure) {
      showError(failure);
      if (!shouldKeepIdempotencyKey(failure)) setRetryKeys((current) => withoutKey(current, row.id));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <FilterBox wide><BranchSelect value={branch} onChange={(id) => { setBranch(id); setPage(1); }} withAll /></FilterBox>
        <FilterBox>
          <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...IC_STATUSES.map((value) => ({ value, label: t(`intercompany.statuses.${value}`) }))]} />
        </FilterBox>
        <DayFilter id="ic-from-day" label={t("common.from")} value={from} onChange={(value) => { setFrom(value); setPage(1); }} />
        <DayFilter id="ic-to-day" label={t("common.to")} value={to} onChange={(value) => { setTo(value); setPage(1); }} />
        {canCreate && (
          <Button className="sm:ms-auto" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("intercompany.add")}
          </Button>
        )}
      </div>
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("intercompany.empty")} emptyHint={t("intercompany.emptyHint")} icon={<ArrowLeftRight aria-hidden="true" className="size-6" />}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("intercompany.route")}</TableHead>
              <TableHead>{t("intercompany.type")}</TableHead>
              <TableHead>{t("common.amount")}</TableHead>
              <TableHead>{t("common.date")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
              {canCreate && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const actions = icActions(row.status);

              return (
                <TableRow key={row.id}>
                  <TableCell>
                    <span className="font-semibold text-fg"><bdi>{branches.nameOf(row.from_branch_id)}</bdi> <span aria-hidden="true" className="inline-block rtl:rotate-180">→</span> <bdi>{branches.nameOf(row.to_branch_id)}</bdi></span>
                    {row.transaction_no && <p className="type-caption text-fg-muted"><bdi dir="ltr">{row.transaction_no}</bdi></p>}
                    {row.description && <p className="type-caption text-fg-secondary"><bdi>{row.description}</bdi></p>}
                    {row.status === "failed" && row.failure_reason && <p className="type-caption text-danger"><bdi>{row.failure_reason}</bdi></p>}
                  </TableCell>
                  <TableCell>{t(`intercompany.types.${row.transaction_type}`, { defaultValue: row.transaction_type })}</TableCell>
                  <TableCell className="tabular-nums whitespace-nowrap">{row.currency_code ? `${formatMoney(row.amount, language, currencyDecimals(row.currency_code))} ${row.currency_code}` : format(row.amount)}</TableCell>
                  <TableCell><Day value={row.entry_date ?? row.created_at} /></TableCell>
                  <TableCell><ToneBadge tone={toneOf(IC_TONE, row.status)}>{t(`intercompany.statuses.${row.status}`, { defaultValue: row.status })}</ToneBadge></TableCell>
                  {canCreate && (
                    <TableCell>
                      <div className="flex gap-1">
                        {actions.retry && <IconButton variant="ghost" aria-label={t("intercompany.retry")} icon={<RotateCcw />} disabled={action.isPending} onClick={() => void retry(row)} />}
                        {actions.reverse && <IconButton variant="ghost" aria-label={t("intercompany.reverse")} icon={<Undo2 />} onClick={() => setReversing({ row, key: createIdempotencyKey() })} />}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableState>
      <Pager page={page} pageCount={pageCount(query.data?.total ?? 0, LIMIT)} onPageChange={setPage} />

      {creating && <NewTransactionSheet onClose={() => setCreating(false)} />}
      {reversing && (
        <ReasonSheet
          title={t("intercompany.reverse")}
          description={t("intercompany.reverseHint")}
          label={t("common.reason")}
          submitLabel={t("intercompany.reverse")}
          destructive
          onSubmit={async (reason) => {
            try {
              await action.mutateAsync({ id: reversing.row.id, action: "reverse", body: { reason }, key: reversing.key });
            } catch (failure) {
              if (!shouldKeepIdempotencyKey(failure)) setReversing((current) => (current ? { ...current, key: createIdempotencyKey() } : current));
              throw failure;
            }

            toast.success(t("intercompany.reversed"));
          }}
          onClose={() => setReversing(null)}
        />
      )}
    </div>
  );
}

function RunReconciliationSheet({ onClose }: { onClose: () => void }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const run = useRunReconciliation();
  const idempotency = useIdempotencyKey();
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const problem = rangeProblem(start, end);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("reconciliations.run")}
      description={t("reconciliations.runHint")}
      submitLabel={t("reconciliations.run")}
      isSubmitting={run.isPending}
      isDirty={Boolean(start || end || branchIds.length)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await run.mutateAsync({ body: { period_start: start, period_end: end, branch_ids: branchIds.length ? branchIds : undefined }, key: idempotency.key });
          toast.success(t("reconciliations.ran"));
          onClose();
        } catch (failure) {
          showError(failure);
          if (!shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="rec-start" label={t("common.periodStart")} required error={tried && problem && problem !== "errors.rangeOrder" ? t(problem) : undefined}>
          <Input id="rec-start" type="date" dir="ltr" value={start} onChange={(event) => setStart(event.target.value)} />
        </FormField>
        <FormField id="rec-end" label={t("common.periodEnd")} required error={tried && problem === "errors.rangeOrder" ? t(problem) : undefined}>
          <Input id="rec-end" type="date" dir="ltr" value={end} onChange={(event) => setEnd(event.target.value)} />
        </FormField>
      </div>
      <FormField id="rec-branches" label={t("common.branches")} description={t("reconciliations.branchesHint")}>
        <BranchChecklist value={branchIds} onChange={setBranchIds} />
      </FormField>
    </FormSheet>
  );
}

function ReconciliationsTab() {
  const { t } = useGt();
  const { format } = useMoney();
  const canCreate = useCan(ORG.intercompanyCreate);
  const canReconcile = useCan(ORG.intercompanyReconcile);
  const canRun = canCreate || canReconcile;
  const branches = useBranchNames();
  const resolve = useResolveReconciliation();
  const [status, setStatus] = useState("all");
  const [running, setRunning] = useState(false);
  const [resolving, setResolving] = useState<IntercompanyReconciliation | null>(null);
  const query = useReconciliations({ status: status === "all" ? undefined : status });
  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <FilterBox>
          <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={setStatus} options={[{ value: "all", label: t("common.all") }, ...RECON_STATUSES.map((value) => ({ value, label: t(`reconciliations.statuses.${value}`) }))]} />
        </FilterBox>
        {canRun && (
          <Button className="sm:ms-auto" onClick={() => setRunning(true)}>
            <Play aria-hidden="true" className="size-4" />
            {t("reconciliations.run")}
          </Button>
        )}
      </div>
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("reconciliations.empty")} emptyHint={t("reconciliations.emptyHint")} icon={<CheckCheck aria-hidden="true" className="size-6" />}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("reconciliations.period")}</TableHead>
              <TableHead>{t("common.branches")}</TableHead>
              <TableHead>{t("reconciliations.variance")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
              {canRun && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const a = row.from_branch_id ?? row.branch_a_id;
              const b = row.to_branch_id ?? row.branch_b_id;

              return (
                <TableRow key={row.id}>
                  <TableCell><span className="flex flex-wrap gap-1"><Day value={row.period_start} /><span aria-hidden="true">–</span><Day value={row.period_end} /></span></TableCell>
                  <TableCell>{a || b ? <span><bdi>{branches.nameOf(a)}</bdi> <span aria-hidden="true">⇄</span> <bdi>{branches.nameOf(b)}</bdi></span> : t("common.allBranches")}</TableCell>
                  <TableCell className="tabular-nums">{format(row.variance_amount ?? row.variance ?? null)}</TableCell>
                  <TableCell>
                    <ToneBadge tone={toneOf(RECON_TONE, row.status)}>{t(`reconciliations.statuses.${row.status}`, { defaultValue: row.status })}</ToneBadge>
                    {row.resolution_reason && <p className="type-caption text-fg-secondary"><bdi>{row.resolution_reason}</bdi></p>}
                  </TableCell>
                  {canRun && (
                    <TableCell>
                      {row.status === "variance" && <IconButton variant="ghost" aria-label={t("reconciliations.resolve")} icon={<CheckCheck />} onClick={() => setResolving(row)} />}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableState>

      {running && <RunReconciliationSheet onClose={() => setRunning(false)} />}
      {resolving && (
        <ReasonSheet
          title={t("reconciliations.resolve")}
          description={t("reconciliations.resolveHint")}
          label={t("common.reason")}
          submitLabel={t("reconciliations.resolve")}
          onSubmit={async (reason) => {
            await resolve.mutateAsync({ id: resolving.id, body: { reason } });
            toast.success(t("reconciliations.resolved"));
          }}
          onClose={() => setResolving(null)}
        />
      )}
    </div>
  );
}

/*
 * ==========================================
 * INTERCOMPANY — /organization/intercompany (N6 §5)
 * ==========================================
 *
 * Transactions between branches post both
 * sides at once (Idempotency-Key on every
 * write; a failed posting can be retried).
 * Reconciliation compares both sides per
 * period.
 */
export function IntercompanyPage() {
  const { t } = useGt();

  return (
    <TabbedPage
      title={t("intercompany.title")}
      description={t("intercompany.description")}
      tabs={[
        { value: "transactions", label: t("intercompany.tabs.transactions"), content: <TransactionsTab /> },
        { value: "reconciliations", label: t("intercompany.tabs.reconciliations"), content: <ReconciliationsTab /> },
      ]}
    />
  );
}
