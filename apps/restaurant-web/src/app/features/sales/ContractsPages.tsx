import {
  useState,
} from "react";

import {
  FileSignature,
  FileText,
  Flag,
  Plus,
  Trash2,
} from "lucide-react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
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
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../lib/idempotency";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  Fact,
} from "../banking/banking-ui";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  SAL,
  useContract,
  useContractAction,
  useContracts,
  useCreateContract,
  type Milestone,
  type SalesContract,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  useBranchName,
  useDay,
  useDefaultBranch,
  useToday,
} from "./sales-hooks";

import {
  BILLING_SCHEDULES,
  CONTRACT_STATUSES,
  contractBody,
  contractProblems,
  emptyContract,
  isMonth,
  numberOf,
  type BillingSchedule,
  type ContractValues,
} from "./sales-logic";

import {
  BranchSelect,
  CustomerName,
  DocNo,
  Money,
  SalCustomerPicker,
  SalStatusBadge,
  StatusSelect,
} from "./sales-ui";

const LIMIT = 25;

/*
 * ==========================================
 * CONTRACTS — /sales/contracts (§9)
 * ==========================================
 *
 * Billing for an operational (catering)
 * contract: once, by milestones or monthly.
 * Monthly ones get draft invoices from the
 * daily job.
 */
export function ContractsPage() {
  const { t } = useTranslation("restaurant/sales");
  const day = useDay();
  const branchName = useBranchName();
  const canCreate = useCan(SAL.contractCreate);
  const list = useListUrlState(["status", "branch"]);
  const [creating, setCreating] = useState(false);
  const query = useContracts({ status: list.filters.status, branch_id: list.filters.branch, page: list.page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("contracts.title")}
        description={t("contracts.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("contracts.add")}
            </Button>
          ) : undefined
        }
        filters={
          <>
            <StatusSelect label={t("fields.status")} statuses={CONTRACT_STATUSES} value={list.filters.status} onChange={(value) => list.setFilter("status", value)} />
            <div className="sm:w-48">
              <BranchSelect value={list.filters.branch ?? ""} allLabel={t("common.allBranches")} onChange={(value) => list.setFilter("branch", value || null)} />
            </div>
          </>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.filters.status || list.filters.branch)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <FileSignature aria-hidden="true" className="size-6" />, title: t("contracts.empty"), description: t("contracts.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("fields.number")}</TableHead>
                <TableHead>{t("fields.customer")}</TableHead>
                <TableHead>{t("fields.branch")}</TableHead>
                <TableHead>{t("fields.schedule")}</TableHead>
                <TableHead>{t("fields.startDate")}</TableHead>
                <TableHead>{t("fields.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><DocNo to={`/sales/contracts/${row.id}`}>{numberOf(row) === "—" ? t("contracts.open") : numberOf(row)}</DocNo></TableCell>
                  <TableCell><CustomerName id={row.customer_id} name={row.customer_name} /></TableCell>
                  <TableCell>{branchName(row.branch_id)}</TableCell>
                  <TableCell>{t(`schedule.${row.billing_schedule}`)}</TableCell>
                  <TableCell>{day(row.start_date)}</TableCell>
                  <TableCell><SalStatusBadge status={row.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <ContractSheet onClose={() => setCreating(false)} />}
    </>
  );
}

let milestoneSeq = 0;

function ContractSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const navigate = useNavigate();
  const showError = useSalErrorToast();
  const today = useToday();
  const defaultBranch = useDefaultBranch();
  const create = useCreateContract();
  const [customerName, setCustomerName] = useState("");
  const [values, setValues] = useState<ContractValues>(() => emptyContract(defaultBranch, today));
  const [tried, setTried] = useState(false);
  const problems = contractProblems(values);
  const shown = (key: keyof ContractValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof ContractValues>(key: K, value: ContractValues[K]) => setValues({ ...values, [key]: value });
  const setMilestone = (index: number, patch: Partial<ContractValues["milestones"][number]>) => set("milestones", values.milestones.map((row, at) => (at === index ? { ...row, ...patch } : row)));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("contracts.newTitle")}
      description={t("contracts.formHint")}
      submitLabel={t("contracts.create")}
      isSubmitting={create.isPending}
      isDirty={tried || Boolean(values.customer_id || values.external_operational_contract_id)}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const row = await create.mutateAsync(contractBody(values));

          toast.success(t("contracts.created"));
          onClose();
          navigate(`/sales/contracts/${row.id}`);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="sc-customer" label={t("fields.customer")} required error={shown("customer_id")}>
          <SalCustomerPicker
            id="sc-customer"
            value={values.customer_id}
            selectedLabel={customerName || undefined}
            invalid={Boolean(shown("customer_id"))}
            onPick={(picked) => {
              setCustomerName(picked?.name ?? "");
              set("customer_id", picked?.id ?? "");
            }}
          />
        </FormField>
        <FormField id="sc-branch" label={t("fields.branch")} required error={shown("branch_id")}>
          <BranchSelect value={values.branch_id} invalid={Boolean(shown("branch_id"))} onChange={(value) => set("branch_id", value)} />
        </FormField>
      </div>
      <FormField id="sc-ref" label={t("fields.operationalContract")} description={t("contracts.refHint")} required error={shown("external_operational_contract_id")}>
        <Input id="sc-ref" dir="ltr" value={values.external_operational_contract_id} onChange={(event) => set("external_operational_contract_id", event.target.value)} />
      </FormField>
      <label className="flex items-start gap-2 rounded-card border border-border p-3 type-body-sm text-fg">
        <Checkbox checked={values.ctr_verified} onCheckedChange={(checked) => set("ctr_verified", checked === true)} />
        <span>
          {t("contracts.verified")}
          <span className="block type-caption text-fg-secondary">{t("contracts.verifiedHint")}</span>
        </span>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="sc-schedule" label={t("fields.schedule")} required>
          <Select aria-label={t("fields.schedule")} dir={i18n.dir()} value={values.billing_schedule} onValueChange={(value) => set("billing_schedule", value as BillingSchedule)} options={BILLING_SCHEDULES.map((value) => ({ value, label: t(`schedule.${value}`) }))} />
        </FormField>
        <FormField id="sc-terms" label={t("fields.paymentTerms")} error={shown("payment_terms_days")}>
          <Input id="sc-terms" inputMode="numeric" dir="ltr" value={values.payment_terms_days} onChange={(event) => set("payment_terms_days", event.target.value)} />
        </FormField>
        <FormField id="sc-start" label={t("fields.startDate")} required error={shown("start_date")}>
          <Input id="sc-start" type="date" dir="ltr" value={values.start_date} onChange={(event) => set("start_date", event.target.value)} />
        </FormField>
        <FormField id="sc-end" label={t("fields.endDate")} error={shown("end_date")}>
          <Input id="sc-end" type="date" dir="ltr" min={values.start_date || undefined} value={values.end_date} onChange={(event) => set("end_date", event.target.value)} />
        </FormField>
      </div>
      <FormField id="sc-desc" label={t("fields.billingDescription")} error={shown("billing_description")}>
        <Input id="sc-desc" maxLength={300} value={values.billing_description} onChange={(event) => set("billing_description", event.target.value)} />
      </FormField>
      {values.billing_schedule !== "milestone" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="sc-amount" label={t("fields.billingAmount")} required error={shown("billing_amount")}>
            <Input id="sc-amount" inputMode="decimal" dir="ltr" value={values.billing_amount} onChange={(event) => set("billing_amount", event.target.value)} />
          </FormField>
          {values.billing_schedule === "monthly_recurring" && (
            <FormField id="sc-day" label={t("fields.billingDay")} description={t("contracts.dayHint")} error={shown("billing_day")}>
              <Input id="sc-day" inputMode="numeric" dir="ltr" value={values.billing_day} onChange={(event) => set("billing_day", event.target.value)} />
            </FormField>
          )}
        </div>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="type-body font-semibold text-fg">{t("contracts.milestones")}</h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={values.milestones.length >= 200}
              onClick={() => {
                milestoneSeq += 1;
                set("milestones", [...values.milestones, { key: `ms-${milestoneSeq}`, milestone_ref: "", description: "", amount: "", due_date: "" }]);
              }}
            >
              <Plus aria-hidden="true" className="size-4" />
              {t("contracts.addMilestone")}
            </Button>
          </div>
          {values.milestones.map((row, index) => (
            <div key={row.key} className="grid gap-3 rounded-card border border-border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <FormField id={`ms-ref-${row.key}`} label={t("fields.milestoneRef")} required>
                <Input id={`ms-ref-${row.key}`} maxLength={100} value={row.milestone_ref} onChange={(event) => setMilestone(index, { milestone_ref: event.target.value })} />
              </FormField>
              <FormField id={`ms-desc-${row.key}`} label={t("fields.description")} required>
                <Input id={`ms-desc-${row.key}`} maxLength={300} value={row.description} onChange={(event) => setMilestone(index, { description: event.target.value })} />
              </FormField>
              <FormField id={`ms-amount-${row.key}`} label={t("fields.amount")} required>
                <Input id={`ms-amount-${row.key}`} inputMode="decimal" dir="ltr" value={row.amount} onChange={(event) => setMilestone(index, { amount: event.target.value })} />
              </FormField>
              <FormField id={`ms-due-${row.key}`} label={t("fields.dueDate")}>
                <Input id={`ms-due-${row.key}`} type="date" dir="ltr" value={row.due_date} onChange={(event) => setMilestone(index, { due_date: event.target.value })} />
              </FormField>
              <IconButton type="button" variant="ghost" aria-label={t("contracts.removeMilestone", { number: index + 1 })} icon={<Trash2 />} onClick={() => set("milestones", values.milestones.filter((_, at) => at !== index))} />
            </div>
          ))}
          {shown("milestones") && <p className="type-caption text-danger">{shown("milestones")}</p>}
        </section>
      )}
    </FormSheet>
  );
}

/*
 * Bill a period (monthly, "YYYY-MM") or a
 * milestone; one-time bills the whole amount.
 */
function GenerateInvoiceSheet({
  contract,
  milestone,
  onClose,
}: {
  contract: SalesContract;
  milestone?: Milestone;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const navigate = useNavigate();
  const showError = useSalErrorToast();
  const today = useToday();
  const action = useContractAction();
  const { key, renew } = useIdempotencyKey();
  const [period, setPeriod] = useState(today.slice(0, 7));
  const monthly = contract.billing_schedule === "monthly_recurring";
  const bad = monthly && !isMonth(period);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("contracts.generateTitle")}
      description={milestone ? t("contracts.generateMilestone", { name: milestone.description }) : t("contracts.generateHint")}
      submitLabel={t("contracts.generate")}
      isSubmitting={action.isPending}
      isDirty={false}
      size="sm"
      onSubmit={async () => {
        if (bad) return;

        try {
          const reply = await action.mutateAsync({ id: contract.id, action: "actions/generate-invoice", key, body: { ...(monthly ? { billing_period: period } : {}), ...(milestone?.id ? { milestone_id: milestone.id } : {}) } });

          renew();
          toast.success(t("contracts.generated"));
          onClose();

          if (reply?.id) navigate(`/sales/invoices/${reply.id}`);
        } catch (error) {
          if (!shouldKeepIdempotencyKey(error)) renew();
          showError(error);
        }
      }}
    >
      {monthly && (
        <FormField id="gen-period" label={t("fields.billingPeriod")} required error={bad ? t("validation.month") : undefined}>
          <Input id="gen-period" type="month" dir="ltr" value={period} onChange={(event) => setPeriod(event.target.value)} />
        </FormField>
      )}
      <InfoBanner tone="info" title={t("contracts.draftNote")} />
    </FormSheet>
  );
}

function MilestoneEventSheet({
  contract,
  milestone,
  onClose,
}: {
  contract: SalesContract;
  milestone: Milestone;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const action = useContractAction();
  const [event, setEvent] = useState<"completed" | "blocked">("completed");

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("contracts.eventTitle", { name: milestone.description })}
      submitLabel={t("common.save")}
      submitVariant={event === "blocked" ? "destructive" : "primary"}
      isSubmitting={action.isPending}
      isDirty={false}
      size="sm"
      onSubmit={async () => {
        try {
          await action.mutateAsync({ id: contract.id, action: "milestone-events", body: { milestone_ref: milestone.milestone_ref, event } });
          toast.success(t("contracts.eventSaved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="ms-event" label={t("fields.event")} required>
        <Select aria-label={t("fields.event")} dir={i18n.dir()} value={event} onValueChange={(value) => setEvent(value as typeof event)} options={[{ value: "completed", label: t("contracts.events.completed") }, { value: "blocked", label: t("contracts.events.blocked") }]} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * CONTRACT — /sales/contracts/:id (§9)
 * ==========================================
 */
export function ContractDetailPage() {
  const { t } = useTranslation("restaurant/sales");
  const { id = "" } = useParams();
  const day = useDay();
  const branchName = useBranchName();
  const showError = useSalErrorToast();
  const query = useContract(id);
  const contract = query.data && !query.isPlaceholderData ? query.data : undefined;
  const action = useContractAction();
  const canCreate = useCan(SAL.contractCreate);
  const canInvoice = useCan(SAL.invoiceCreate);
  const [dialog, setDialog] = useState<"complete" | "cancel" | "generate" | null>(null);
  const [milestone, setMilestone] = useState<{ row: Milestone; kind: "bill" | "event" } | null>(null);
  const notFound = query.isError && toApiError(query.error).status === 404;
  const active = contract?.status === "active";
  const number = contract ? (numberOf(contract) === "—" ? t("contracts.open") : numberOf(contract)) : "";

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !contract ? "loading" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/sales/contracts", label: t("contracts.title") }}
        tabsLabel={t("common.tabs")}
        header={{
          title: <span dir="ltr">{number}</span>,
          subtitle: contract ? <CustomerName id={contract.customer_id} name={contract.customer_name} /> : undefined,
          status: contract ? <SalStatusBadge status={contract.status} /> : undefined,
          actions:
            contract && active ? (
              <div className="flex flex-wrap items-center gap-2">
                {canInvoice && contract.billing_schedule !== "milestone" && <Button onClick={() => setDialog("generate")}>{t("contracts.generate")}</Button>}
                {canCreate && (
                  <>
                    <Button variant="outline" onClick={() => setDialog("complete")}>
                      {t("contracts.complete")}
                    </Button>
                    <Button variant="destructive-outline" onClick={() => setDialog("cancel")}>
                      {t("contracts.cancel")}
                    </Button>
                  </>
                )}
              </div>
            ) : undefined,
        }}
        notices={contract && (!contract.ctr_status || contract.ctr_status === "unknown") ? <InfoBanner tone="warning" title={t("contracts.ctrUnknown")} /> : undefined}
        tabs={
          contract
            ? [
                {
                  value: "details",
                  label: t("tabs.details"),
                  icon: <FileText />,
                  content: (
                    <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-3">
                      <Fact label={t("fields.branch")} value={branchName(contract.branch_id)} />
                      <Fact label={t("fields.schedule")} value={t(`schedule.${contract.billing_schedule}`)} />
                      <Fact label={t("fields.operationalContract")} value={<bdi dir="ltr">{contract.external_operational_contract_id}</bdi>} />
                      <Fact label={t("fields.startDate")} value={day(contract.start_date)} />
                      <Fact label={t("fields.endDate")} value={day(contract.end_date)} />
                      {contract.billing_amount != null && <Fact label={t("fields.billingAmount")} value={<Money value={contract.billing_amount} />} />}
                      {contract.billing_day != null && <Fact label={t("fields.billingDay")} value={String(contract.billing_day)} />}
                      {contract.payment_terms_days != null && <Fact label={t("fields.paymentTerms")} value={String(contract.payment_terms_days)} />}
                      {contract.last_billed_period && <Fact label={t("contracts.lastBilled")} value={<bdi dir="ltr">{contract.last_billed_period}</bdi>} />}
                      {contract.billing_description && <Fact label={t("fields.billingDescription")} value={contract.billing_description} />}
                    </dl>
                  ),
                },
                {
                  value: "milestones",
                  label: t("contracts.milestones"),
                  icon: <Flag />,
                  hidden: contract.billing_schedule !== "milestone",
                  content: !contract.milestones?.length ? (
                    <EmptyState title={t("contracts.noMilestones")} />
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("fields.milestoneRef")}</TableHead>
                            <TableHead>{t("fields.description")}</TableHead>
                            <TableHead>{t("fields.dueDate")}</TableHead>
                            <TableHead>{t("fields.status")}</TableHead>
                            <TableHead className="text-end">{t("fields.amount")}</TableHead>
                            <TableHead />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {contract.milestones.map((row) => (
                            <TableRow key={row.id ?? row.milestone_ref}>
                              <TableCell><bdi>{row.milestone_ref}</bdi></TableCell>
                              <TableCell>{row.description}</TableCell>
                              <TableCell>{day(row.due_date)}</TableCell>
                              <TableCell>{row.status ? <Badge variant={row.status === "blocked" ? "danger" : row.status === "billed" ? "success" : "neutral"}>{t(`milestoneStatus.${row.status}`, { defaultValue: t("status.unknown") })}</Badge> : "—"}</TableCell>
                              <TableCell className="text-end"><Money value={row.amount} /></TableCell>
                              <TableCell className="text-end">
                                {active && row.status !== "billed" && (
                                  <span className="inline-flex gap-1">
                                    {canInvoice && (
                                      <>
                                        <Button size="sm" variant="ghost" onClick={() => setMilestone({ row, kind: "event" })}>
                                          {t("contracts.recordEvent")}
                                        </Button>
                                        <Button size="sm" variant="outline" disabled={row.status === "blocked"} onClick={() => setMilestone({ row, kind: "bill" })}>
                                          {t("contracts.bill")}
                                        </Button>
                                      </>
                                    )}
                                  </span>
                                )}
                                {row.invoice_id && <DocNo to={`/sales/invoices/${row.invoice_id}`}>{t("contracts.openInvoice")}</DocNo>}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ),
                },
              ]
            : []
        }
      />

      {contract && dialog === "generate" && <GenerateInvoiceSheet contract={contract} onClose={() => setDialog(null)} />}
      {contract && milestone?.kind === "bill" && <GenerateInvoiceSheet contract={contract} milestone={milestone.row} onClose={() => setMilestone(null)} />}
      {contract && milestone?.kind === "event" && <MilestoneEventSheet contract={contract} milestone={milestone.row} onClose={() => setMilestone(null)} />}
      {contract && (dialog === "complete" || dialog === "cancel") && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={dialog === "complete" ? t("contracts.completeTitle", { number }) : t("contracts.cancelTitle", { number })}
          description={dialog === "complete" ? t("contracts.completeHint") : t("contracts.cancelHint")}
          cancelLabel={t("common.back")}
          confirmLabel={dialog === "complete" ? t("contracts.complete") : t("contracts.cancel")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant={dialog === "cancel" ? "destructive" : "primary"}
          onConfirm={async () => {
            await action.mutateAsync({ id: contract.id, action: dialog });
            toast.success(dialog === "complete" ? t("contracts.completed") : t("contracts.cancelled"));
            setDialog(null);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}

