import {
  useMemo,
  useState,
} from "react";

import {
  Calculator,
  ExternalLink,
  Percent,
  Plus,
  RotateCcw,
  Send,
  Store,
  Trash2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  todayDay,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  SectionCard,
  Select,
  Skeleton,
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
  Amount,
} from "../../accounting/components/accounting-ui";

import {
  useBranchList,
} from "../branches/branches.queries";

import type {
  Branch,
} from "../branches/branches.types";

import {
  Day,
  TabbedPage,
  TableState,
} from "../governance/governance-ui";

import {
  useAddFrnRate,
  useCalculateFrnRun,
  useFrnRates,
  useFrnRunAction,
  useFrnRuns,
  useFrnSettings,
  useParentBookAccounts,
  useSaveFrnSettings,
} from "./franchise-api";

import {
  defaultRunMonth,
  monthOf,
  newestFirst,
  nextMonthStart,
  percentText,
  rateDateProblem,
  rateOn,
  ratePercentProblem,
  runActions,
  runMonthProblem,
  STATUS_TONE,
} from "./franchise.logic";

import {
  FRN,
  FRN_RUN_STATUSES,
  type FrnAccountRef,
  type FrnRun,
  type FrnRunStatus,
} from "./franchise.types";

const ALL = "__all__";
const NONE = "__none__";

const useFt = () => useTranslation("restaurant/organization", { keyPrefix: "franchise" });

const accountLabel = (account: FrnAccountRef | null | undefined) => {
  if (!account) return "—";

  const name = (i18n.resolvedLanguage ?? "en").startsWith("ar") ? account.name_ar || account.name || account.name_en : account.name_en || account.name || account.name_ar;

  return [account.code, name].filter(Boolean).join(" · ") || "—";
};

/*
 * Franchise branches (contract type
 * franchise) and the parent's book (the head
 * office).
 */
function useFranchiseBranches() {
  const query = useBranchList("all");
  const branches = useMemo(() => query.data ?? [], [query.data]);

  return {
    query,
    franchise: branches.filter((branch) => branch.contractType === "franchise" && branch.status === "active"),
    headOffice: branches.find((branch) => branch.isHeadOffice) ?? null,
    nameOf: (id: string) => branches.find((branch) => branch.id === id)?.name ?? "—",
  };
}

// ---------- monthly runs ----------

function CalculateSheet({ branches, onClose }: { branches: Branch[]; onClose: () => void }) {
  const { t } = useFt();
  const showError = useErrorToast();
  const calculate = useCalculateFrnRun();
  const today = todayDay();
  const [branchId, setBranchId] = useState(branches.length === 1 ? branches[0].id : "");
  const [month, setMonth] = useState(defaultRunMonth(today));
  const [tried, setTried] = useState(false);
  const monthProblem = runMonthProblem(month, today);
  const branchProblem = branchId ? null : "franchise.errors.branchRequired";

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("calculate.title")}
      description={t("calculate.hint")}
      submitLabel={t("calculate.submit")}
      isSubmitting={calculate.isPending}
      isDirty={Boolean(branchId)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (monthProblem || branchProblem) return;

        try {
          const run = await calculate.mutateAsync({ branch_id: branchId, period_month: month });

          toast.success(t("calculate.done", { fee: run.fee_amount ?? "0", currency: run.currency_code ?? "" }));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="frn-branch" label={t("branch")} required error={tried && branchProblem ? i18n.t(`restaurant/organization:${branchProblem}`) : undefined}>
        <Select
          aria-label={t("branch")}
          dir={i18n.dir()}
          value={branchId}
          placeholder={t("chooseBranch")}
          onValueChange={setBranchId}
          options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
        />
      </FormField>
      <FormField id="frn-month" label={t("month")} required description={t("calculate.monthHint")} error={tried && monthProblem ? i18n.t(`restaurant/organization:${monthProblem}`) : undefined}>
        <Input id="frn-month" type="month" dir="ltr" max={monthOf(today)} value={month} onChange={(event) => setMonth(event.target.value)} />
      </FormField>
      <InfoBanner tone="info" title={t("calculate.formulaTitle")} description={t("calculate.formula")} />
    </FormSheet>
  );
}

function ReverseSheet({ run, onClose }: { run: FrnRun; onClose: () => void }) {
  const { t } = useFt();
  const showError = useErrorToast();
  const action = useFrnRunAction();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const missing = !reason.trim();

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("reverse.title", { no: run.run_no ?? "" })}
      description={t("reverse.hint")}
      submitLabel={t("reverse.submit")}
      isSubmitting={action.isPending}
      isDirty={Boolean(reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (missing) return;

        try {
          await action.mutateAsync({ id: run.id, action: "reverse", reason: reason.trim() });
          toast.success(t("reverse.done"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="frn-reason" label={t("reverse.reason")} required error={tried && missing ? t("reverse.reasonRequired") : undefined}>
        <Textarea id="frn-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function RunsTab() {
  const { t } = useFt();
  const showError = useErrorToast();
  const canCalculate = useCan(FRN.runManage);
  const canPost = useCan(FRN.runPost);
  const { query: branchesQuery, franchise, nameOf } = useFranchiseBranches();
  const settings = useFrnSettings();
  const [branch, setBranch] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [month, setMonth] = useState("");
  const runs = useFrnRuns({
    branch_id: branch === ALL ? undefined : branch,
    status: status === ALL ? undefined : (status as FrnRunStatus),
    period_month: month || undefined,
  });
  const action = useFrnRunAction();
  const [calculating, setCalculating] = useState(false);
  const [confirm, setConfirm] = useState<{ run: FrnRun; action: "post" | "delete" } | null>(null);
  const [reversing, setReversing] = useState<FrnRun | null>(null);
  const rows = runs.data ?? [];
  const accountsMissing = settings.isSuccess && (!settings.data?.royalty_revenue_account_id || !settings.data?.receivable_account_id);

  if (branchesQuery.isPending) return <Skeleton className="h-48 w-full" />;

  if (franchise.length === 0) {
    return (
      <div className="rounded-card border border-border bg-surface py-8">
        <EmptyState icon={<Store aria-hidden="true" />} title={t("noFranchiseTitle")} description={t("noFranchiseHint")} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <FormField id="frn-f-branch" label={t("branch")} className="gap-1 sm:w-56">
          <Select aria-label={t("branch")} dir={i18n.dir()} value={branch} onValueChange={setBranch} options={[{ value: ALL, label: t("allBranches") }, ...franchise.map((row) => ({ value: row.id, label: row.name }))]} />
        </FormField>
        <FormField id="frn-f-status" label={t("status")} className="gap-1 sm:w-44">
          <Select aria-label={t("status")} dir={i18n.dir()} value={status} onValueChange={setStatus} options={[{ value: ALL, label: t("allStatuses") }, ...FRN_RUN_STATUSES.map((value) => ({ value, label: t(`statuses.${value}`) }))]} />
        </FormField>
        <FormField id="frn-f-month" label={t("month")} className="gap-1 sm:w-44">
          <Input id="frn-f-month" type="month" dir="ltr" value={month} onChange={(event) => setMonth(event.target.value)} />
        </FormField>
        {canCalculate && (
          <Button className="sm:ms-auto" onClick={() => setCalculating(true)}>
            <Calculator aria-hidden="true" className="size-4" />
            {t("calculate.button")}
          </Button>
        )}
      </div>

      {accountsMissing && <InfoBanner tone="warning" title={t("accountsMissingTitle")} description={t("accountsMissingHint")} />}

      <TableState query={runs} isEmpty={rows.length === 0} emptyTitle={t("noRuns")} emptyHint={t("noRunsHint")} icon={<Percent aria-hidden="true" className="size-6" />}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("columns.run")}</TableHead>
                <TableHead>{t("branch")}</TableHead>
                <TableHead>{t("month")}</TableHead>
                <TableHead>{t("columns.posNet")}</TableHead>
                <TableHead>{t("columns.salesNet")}</TableHead>
                <TableHead>{t("columns.netSales")}</TableHead>
                <TableHead>{t("columns.rate")}</TableHead>
                <TableHead>{t("columns.fee")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                <TableHead><span className="sr-only">{t("columns.actions")}</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((run) => {
                const allowed = runActions(run.status).filter((item) => (item === "delete" ? canCalculate : canPost));

                return (
                  <TableRow key={run.id}>
                    <TableCell className="whitespace-nowrap font-medium" dir="ltr">{run.run_no ?? "—"}</TableCell>
                    <TableCell><bdi>{run.branch_name ?? nameOf(run.branch_id)}</bdi></TableCell>
                    <TableCell className="whitespace-nowrap" dir="ltr">{run.period_month}</TableCell>
                    <TableCell><Amount value={run.pos_net ?? null} /></TableCell>
                    <TableCell><Amount value={run.sales_net ?? null} /></TableCell>
                    <TableCell><Amount value={run.net_sales ?? null} /></TableCell>
                    <TableCell className="tabular-nums">{percentText(run.rate_percent)}</TableCell>
                    <TableCell><Amount value={run.fee_amount ?? null} strong /></TableCell>
                    <TableCell>
                      <Badge variant={STATUS_TONE[run.status] ?? "neutral"}>{t(`statuses.${run.status}`, { defaultValue: run.status })}</Badge>
                      {run.status === "reversed" && run.reverse_reason && <p className="mt-1 type-caption text-fg-secondary"><bdi>{run.reverse_reason}</bdi></p>}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        {run.journal_entry_id && (
                          <Link to={`/accounting/journal-entries/${run.journal_entry_id}`} className="inline-flex items-center gap-1 type-caption font-semibold text-brand-primary hover:underline">
                            <ExternalLink aria-hidden="true" className="size-3.5" />
                            {t("entry")}
                          </Link>
                        )}
                        {run.reversal_entry_id && (
                          <Link to={`/accounting/journal-entries/${run.reversal_entry_id}`} className="inline-flex items-center gap-1 type-caption font-semibold text-fg-secondary hover:underline">
                            <ExternalLink aria-hidden="true" className="size-3.5" />
                            {t("reversalEntry")}
                          </Link>
                        )}
                        {allowed.includes("post") && <IconButton variant="ghost" aria-label={t("post.button")} icon={<Send />} onClick={() => setConfirm({ run, action: "post" })} />}
                        {allowed.includes("delete") && <IconButton variant="ghost" aria-label={t("delete.button")} icon={<Trash2 />} onClick={() => setConfirm({ run, action: "delete" })} />}
                        {allowed.includes("reverse") && <IconButton variant="ghost" aria-label={t("reverse.button")} icon={<RotateCcw />} onClick={() => setReversing(run)} />}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </TableState>

      {calculating && <CalculateSheet branches={franchise} onClose={() => setCalculating(false)} />}
      {reversing && <ReverseSheet run={reversing} onClose={() => setReversing(null)} />}
      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setConfirm(null);
          }}
          title={t(`${confirm.action}.title`, { no: confirm.run.run_no ?? "" })}
          description={t(`${confirm.action}.hint`, { fee: confirm.run.fee_amount ?? "0", currency: confirm.run.currency_code ?? "" })}
          cancelLabel={t("cancel")}
          confirmLabel={t(`${confirm.action}.button`)}
          confirmVariant={confirm.action === "delete" ? "destructive" : "primary"}
          onConfirm={async () => {
            await action.mutateAsync({ id: confirm.run.id, action: confirm.action });
            toast.success(t(`${confirm.action}.done`));
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

// ---------- settings ----------

function AccountsCard() {
  const { t } = useFt();
  const showError = useErrorToast();
  const canManage = useCan(FRN.settings);
  const { headOffice } = useFranchiseBranches();
  const settings = useFrnSettings();
  const save = useSaveFrnSettings();
  const revenue = useParentBookAccounts(headOffice?.id ?? "", "revenue");
  const assets = useParentBookAccounts(headOffice?.id ?? "", "asset");
  const [draft, setDraft] = useState<{ revenue: string; receivable: string } | null>(null);
  const saved = { revenue: settings.data?.royalty_revenue_account_id ?? "", receivable: settings.data?.receivable_account_id ?? "" };
  const value = draft ?? saved;
  const dirty = draft !== null && (draft.revenue !== saved.revenue || draft.receivable !== saved.receivable);
  const options = (rows: { id: string; code: string; name: string }[], current: FrnAccountRef | null | undefined) => {
    const list = rows.map((row) => ({ value: row.id, label: `${row.code} · ${row.name}` }));

    return [{ value: NONE, label: t("settings.noAccount") }, ...(current && !list.some((row) => row.value === current.id) ? [{ value: current.id, label: accountLabel(current) }] : []), ...list];
  };

  return (
    <SectionCard
      title={t("settings.accountsTitle")}
      actions={
        canManage ? (
          <Button
            size="sm"
            disabled={!dirty}
            isLoading={save.isPending}
            onClick={() => {
              void save
                .mutateAsync({ royalty_revenue_account_id: value.revenue || null, receivable_account_id: value.receivable || null })
                .then(() => {
                  setDraft(null);
                  toast.success(t("settings.saved"));
                })
                .catch(showError);
            }}
          >
            {t("settings.save")}
          </Button>
        ) : undefined
      }
    >
      {settings.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <div className="space-y-3">
          <p className="type-body-sm text-fg-secondary">{t("settings.accountsHint")}</p>
          <div className="grid gap-3 md:grid-cols-2">
            <FormField id="frn-revenue" label={t("settings.revenueAccount")} description={t("settings.revenueHint")}>
              <Select
                aria-label={t("settings.revenueAccount")}
                dir={i18n.dir()}
                disabled={!canManage}
                value={value.revenue || NONE}
                onValueChange={(next) => setDraft({ ...value, revenue: next === NONE ? "" : next })}
                options={options(revenue.data ?? [], settings.data?.royalty_revenue_account)}
              />
            </FormField>
            <FormField id="frn-receivable" label={t("settings.receivableAccount")} description={t("settings.receivableHint")}>
              <Select
                aria-label={t("settings.receivableAccount")}
                dir={i18n.dir()}
                disabled={!canManage}
                value={value.receivable || NONE}
                onValueChange={(next) => setDraft({ ...value, receivable: next === NONE ? "" : next })}
                options={options(assets.data ?? [], settings.data?.receivable_account)}
              />
            </FormField>
          </div>
        </div>
      )}
    </SectionCard>
  );
}

function RateSheet({ branch, onClose }: { branch: Branch; onClose: () => void }) {
  const { t } = useFt();
  const showError = useErrorToast();
  const add = useAddFrnRate();
  const rates = useFrnRates(branch.id);
  const today = todayDay();
  const [rate, setRate] = useState("");
  const [from, setFrom] = useState(nextMonthStart(today));
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const rateProblem = ratePercentProblem(rate);
  const dateProblem = rateDateProblem(from, today, rates.data ?? []);
  const text = (key: string | null) => (tried && key ? i18n.t(`restaurant/organization:${key}`) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("rates.addTitle", { name: branch.name })}
      description={t("rates.addHint")}
      submitLabel={t("rates.add")}
      isSubmitting={add.isPending}
      isDirty={Boolean(rate || reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (rateProblem || dateProblem) return;

        try {
          await add.mutateAsync({ branchId: branch.id, body: { rate_percent: Number(rate), effective_from: from, reason: reason.trim() || undefined } });
          toast.success(t("rates.added"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="frn-rate" label={t("rates.percent")} required description={t("rates.percentHint")} error={text(rateProblem)}>
        <Input id="frn-rate" inputMode="decimal" dir="ltr" value={rate} placeholder="7.5" onChange={(event) => setRate(event.target.value)} />
      </FormField>
      <FormField id="frn-from" label={t("rates.from")} required description={t("rates.fromHint")} error={text(dateProblem)}>
        <Input id="frn-from" type="date" dir="ltr" min={`${monthOf(today)}-01`} value={from} onChange={(event) => setFrom(event.target.value)} />
      </FormField>
      <FormField id="frn-rate-reason" label={t("rates.reason")}>
        <Textarea id="frn-rate-reason" rows={2} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function BranchRates({ branch, onAdd }: { branch: Branch; onAdd?: () => void }) {
  const { t } = useFt();
  const query = useFrnRates(branch.id);
  const rates = newestFirst(query.data ?? []);
  const today = todayDay();
  const current = rateOn(rates, today);

  return (
    <SectionCard
      title={<bdi>{branch.name}</bdi>}
      icon={<Store aria-hidden="true" />}
      actions={
        onAdd ? (
          <Button size="sm" variant="outline" onClick={onAdd}>
            <Plus aria-hidden="true" className="size-4" />
            {t("rates.add")}
          </Button>
        ) : undefined
      }
    >
      <div className="space-y-3">
        <p className="type-body-sm">
          {t("rates.current")} <strong className="tabular-nums">{current ? percentText(current.rate_percent) : t("rates.none")}</strong>
        </p>
        <TableState query={query} isEmpty={rates.length === 0} emptyTitle={t("rates.empty")} emptyHint={t("rates.emptyHint")}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("rates.percent")}</TableHead>
                <TableHead>{t("rates.from")}</TableHead>
                <TableHead>{t("rates.reason")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rates.map((rate, index) => (
                <TableRow key={rate.id ?? `${rate.effective_from}-${index}`}>
                  <TableCell className="tabular-nums font-medium">{percentText(rate.rate_percent)}</TableCell>
                  <TableCell><Day value={rate.effective_from} /></TableCell>
                  <TableCell className="type-body-sm text-fg-secondary"><bdi>{rate.reason || "—"}</bdi></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableState>
      </div>
    </SectionCard>
  );
}

function SettingsTab() {
  const { t } = useFt();
  const canManage = useCan(FRN.settings);
  const { query, franchise } = useFranchiseBranches();
  const [adding, setAdding] = useState<Branch | null>(null);

  return (
    <div className="space-y-4">
      <AccountsCard />
      <h2 className="type-title-sm font-semibold text-fg">{t("rates.title")}</h2>
      {query.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : franchise.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-8">
          <EmptyState icon={<Store aria-hidden="true" />} title={t("noFranchiseTitle")} description={t("noFranchiseHint")} />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {franchise.map((branch) => (
            <BranchRates key={branch.id} branch={branch} onAdd={canManage ? () => setAdding(branch) : undefined} />
          ))}
        </div>
      )}
      {adding && <RateSheet branch={adding} onClose={() => setAdding(null)} />}
    </div>
  );
}

/*
 * ==========================================
 * FRANCHISE FEES — /organization/franchise-fees (FRN)
 * ==========================================
 *
 * Monthly runs (calculate → post → reverse)
 * and the settings (two accounts of the
 * parent's book + a rate history per
 * franchise branch).
 */
export function FranchiseFeesPage() {
  const { t } = useFt();

  return (
    <TabbedPage
      title={t("title")}
      description={t("description")}
      tabs={[
        { value: "runs", label: t("tabs.runs"), content: <RunsTab /> },
        { value: "settings", label: t("tabs.settings"), content: <SettingsTab /> },
      ]}
    />
  );
}
